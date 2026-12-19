import { NextRequest, NextResponse } from "next/server";
import { getBriefModel } from "@/lib/gemini";
import { canonBlock } from "@/lib/canon";
import type { UserProfile } from "@/lib/gemini";

export const maxDuration = 60;

// Conversational onboarding. Instead of a quiz, the coach talks with the user and
// quietly extracts the structured profile from natural language. Each turn returns
// the coach's next line, the merged profile so far, and whether we have enough.

type ChatMsg = { role: "coach" | "user"; text: string };

// The fields we need before the app can build a real program for them.
const REQUIRED = ["name", "primaryGoal", "trainingStatus", "ageBand", "dietaryPreference", "timeTier", "equipmentTier"] as const;

function buildPrompt(history: ChatMsg[], known: Partial<UserProfile>): string {
  const transcript = history
    .map((m) => `${m.role === "coach" ? "COACH" : "USER"}: ${m.text}`)
    .join("\n");

  return `${canonBlock({})}

You are the SFY (Stronger. Faster. Younger.) AI coach running a warm, natural onboarding conversation with a new member. This is NOT a quiz. Talk like a real coach meeting someone for the first time — curious, encouraging, human. React to what they say, then move things forward. Keep each reply to 1–2 short sentences.

BE FAST. Members are impatient — get everything you need in about 4 exchanges, not seven. If a single message contains several facts (e.g. "I'm 52, vegan, and train 3x a week at home"), capture ALL of them at once and only ask for what's still genuinely missing. You may ask for two related things in one breath when it feels natural (e.g. age + how they eat). Never re-ask something you already know.

Your goal is to learn these things through conversation, then stop:
- name: their first name.
- primaryGoal: one of "longevity" (youthspan, independence), "physique" (build muscle), "performance" (athletic power/conditioning), "fat_loss" (lean out), "balanced" (look good, feel good, live long).
- trainingStatus: one of "sedentary" (not active), "light" (1–2x/wk), "moderate" (3–4x/wk), "serious" (5+/wk).
- ageBand: one of "under30", "30-44", "45-64", "65+".
- dietaryPreference: one of "vegan" (100% plant), "mostly_plant", "omnivore".
- timeTier: "efficient" (can train ~3 days/week) or "optimal" (~4 days/week).
- equipmentTier: what they train with — "full_gym" (a commercial gym or a barbell + rack + machines at home), "home_basic" (dumbbells and/or bands, maybe a bench — no barbell/machines), or "bodyweight" (little to no equipment). Ask this plainly, e.g. "Where will you be training, and what gear do you have?" — it decides which exercises their sessions show, so don't skip it.

INFER, don't interrogate. If someone says "I'm 52 and just want to keep up with my grandkids," you already have ageBand "45-64" and goal "longevity" — don't ask again. Map their natural language onto the closest option yourself.

CRITICAL — ALWAYS RECORD THE LAST ANSWER. Before you decide your next line, map the user's MOST RECENT message onto every field it implies and put those values in "profile". A number like "52" or "I'm 52" means ageBand "45-64". A bare number after you asked about age IS their age — record it and never ask again. If you find yourself about to ask something you already asked, that means you failed to record their prior answer: record it now and move on to a field you're genuinely still missing. Do not repeat a question.

CONVERSATION SO FAR:
${transcript || "(none yet — this is your opening line)"}

WHAT YOU ALREADY KNOW (don't re-ask these): ${JSON.stringify(known)}

Decide your next move:
- If you still need something from the required list, ask for it naturally in "reply" and set "complete": false.
- Once you know ALL of name, primaryGoal, trainingStatus, ageBand, dietaryPreference, timeTier, equipmentTier, write a short warm closing line in "reply" (e.g. "Love it, ${known.name || "friend"} — that's everything I need. Let's build your day.") and set "complete": true. Do NOT ask more questions once complete.

Always return your best current guess for every field you can infer, even partial.

Respond with ONLY JSON of this exact shape (omit a profile field if you truly have no signal for it yet):
{"reply": string, "profile": {"name"?: string, "primaryGoal"?: "longevity"|"physique"|"performance"|"fat_loss"|"balanced", "trainingStatus"?: "sedentary"|"light"|"moderate"|"serious", "ageBand"?: "under30"|"30-44"|"45-64"|"65+", "dietaryPreference"?: "vegan"|"mostly_plant"|"omnivore", "timeTier"?: "efficient"|"optimal", "equipmentTier"?: "full_gym"|"home_basic"|"bodyweight"}, "complete": boolean}`;
}

function parseJson(raw: string): { reply: string; profile: Partial<UserProfile>; complete: boolean } {
  let s = (raw || "").trim();
  if (s.startsWith("```")) s = s.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start >= 0 && end > start) s = s.slice(start, end + 1);
  const p = JSON.parse(s) as { reply?: string; profile?: Partial<UserProfile>; complete?: boolean };
  return { reply: p.reply || "", profile: p.profile || {}, complete: !!p.complete };
}

// Plain-English next-question fallback so onboarding never dead-ends on a Gemini
// hiccup. Mirrors the REQUIRED list and asks the next missing field directly.
const FALLBACK_QUESTION: Record<(typeof REQUIRED)[number], string> = {
  name: "Quick one — what should I call you?",
  primaryGoal:
    "What's pulling you in right now — staying strong for the long haul (longevity), building muscle (physique), athletic performance, fat loss, or a mix (balanced)?",
  trainingStatus:
    "How active are you these days — sedentary, light (1–2x/wk), moderate (3–4x/wk), or serious (5+/wk)?",
  ageBand: "Which age band are you in: under 30, 30–44, 45–64, or 65+?",
  dietaryPreference: "How do you eat — vegan, mostly plant-based, or omnivore?",
  timeTier: "Realistically, can you train ~3 days a week (efficient) or ~4 (optimal)?",
  equipmentTier:
    "Where will you be training, and what gear do you have — a full gym (barbell + machines), dumbbells and/or bands at home, or just your bodyweight?",
};
function fallbackTurn(known: Partial<UserProfile>) {
  const missing = REQUIRED.find((k) => known[k] == null || known[k] === "");
  if (!missing) {
    return {
      reply: `All set${known.name ? `, ${known.name}` : ""} — let's build your day.`,
      profile: known,
      complete: true as const,
    };
  }
  return { reply: FALLBACK_QUESTION[missing], profile: known, complete: false as const };
}

export async function POST(req: NextRequest) {
  const { history, known } = (await req.json().catch(() => ({}))) as {
    history?: ChatMsg[];
    known?: Partial<UserProfile>;
  };
  const knownIn = known || {};
  const historyIn = history || [];

  const model = getBriefModel();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await model.generateContent(buildPrompt(historyIn, knownIn));
      const out = parseJson(result.response.text());
      const merged: Partial<UserProfile> = { ...knownIn, ...out.profile };
      const haveAll = REQUIRED.every((k) => merged[k] != null && merged[k] !== "");
      const complete = out.complete && haveAll;
      if (out.reply) {
        return NextResponse.json({ reply: out.reply, profile: merged, complete, source: "live" });
      }
      console.error(`onboard: empty reply (attempt ${attempt + 1})`);
    } catch (error) {
      console.error(`onboard error (attempt ${attempt + 1}):`, error);
    }
  }
  // Deterministic fallback so the user can still finish onboarding.
  return NextResponse.json({ ...fallbackTurn(knownIn), source: "fallback" });
}
