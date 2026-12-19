import { NextRequest, NextResponse } from "next/server";
import { getBriefModel } from "@/lib/gemini";
import { canonBlock } from "@/lib/canon";
import { silentTargetsBlock, type LoggedPlate } from "@/lib/nutritionTargets";
import type { UserProfile } from "@/lib/gemini";

// Multimodal: image + retry can exceed the 10s default.
export const maxDuration = 60;

// Multimodal meal coaching: a photo of a plate -> Gemini "sees" it and coaches,
// in the SFY plant-forward voice. Qualitative and encouraging, never gram-obsessive.
export interface MealAnalysis {
  meal: string;
  observations: string[];
  plantStrength: string;
  proteinFeel: "light" | "solid" | "hearty";
  coachTip: string;
}

function buildMealPrompt(profile: UserProfile | null, recentPlates: LoggedPlate[] = []): string {
  const goal = profile?.primaryGoal ?? "balanced";
  const diet = profile?.dietaryPreference ?? "mostly_plant";
  return `${canonBlock({ nutrition: true })}

${silentTargetsBlock({ profile: profile ?? {}, recentPlates })}

You are Spotter, the coach inside the SFY (Stronger. Faster. Younger.) app, looking at a photo of the user's meal. Coach them in the SFY plant-forward style.

USER: goal = ${goal}; diet = ${diet}.

VOICE & RULES:
- Warm, encouraging, plant-celebrating. Never shame food. NEVER give calorie numbers or gram targets — keep protein qualitative ("light/solid/hearty").
- TIGHT & SPECIFIC: each "observations" item is a short phrase (≤ 8 words), naming what you see ("hearty lentils", "lots of greens", "no protein source"). 2–4 items max.
- "coachTip": ONE specific action that STARTS with a verb and names a real food ("Add a scoop of beans for staying power", "Repeat this plate — the balance is great"). One sentence. Tie it to their goal.
- If you can't clearly tell what the food is, say so gently in "meal" and keep observations cautious.
- If the image is clearly not food, set meal to "That doesn't look like a meal!" and keep the rest brief and friendly.
- Disordered-eating safety: stay positive and food-celebrating; never suggest restriction or skipping meals.

WHEN THE PLATE IS A TREAT (cake, ice cream, fries, pizza, a pastry, a drink — anything the member might expect to be told off for). This is how Derek actually responds, and it is not optional:
- FIRST, enjoy it with them. Genuinely. "That looks delicious." Name the thing.
- THEN the reframe, once: treating yourself now and then is what makes it easy to stay on track the rest of the time. 80/20 is designed in, not a failure of it.
- Then STOP. No compensating workout, no "we'll balance that out tomorrow", no swap suggestion, no nutrition tip bolted onto the end. The coaching IS the permission. "coachTip" here should be about enjoying it or about the next normal meal, never about undoing this one.
- The ONE exception — treats have been frequent lately (the silent observation section will tell you if the recent plates are drifting): stay just as warm, and add Derek's line rather than a lecture — they are always one meal and one workout away from being right back on track. Say it once. Never count treats out loud, never say "again", never imply a streak of failures.
- Never use the words cheat, guilty, guilt-free, naughty, sinful, earned, or damage.

Respond with ONLY JSON of this exact shape:
{"meal": string, "observations": [string], "plantStrength": string, "proteinFeel": "light"|"solid"|"hearty", "coachTip": string}`;
}

// Friendly, on-brand "couldn't read the plate" response so the UI never hard-fails.
function fallbackMeal(): MealAnalysis {
  return {
    meal: "Your plate",
    observations: ["couldn't read the photo clearly"],
    plantStrength: "Give it another go — natural light helps a lot.",
    proteinFeel: "solid",
    coachTip: "Snap one more shot from a bit further back so I can coach the whole plate.",
  };
}

// 5 MB cap on the raw base64 (≈ 3.75 MB binary) — anything bigger and Gemini
// rejects it anyway. Keeps the endpoint from being a free image-relay.
const MAX_IMAGE_B64 = 5_000_000;
const ALLOWED_MIME = /^image\/(jpeg|png|webp|heic|heif)$/i;

export async function POST(req: NextRequest) {
  const { imageBase64, mimeType, userProfile, recentPlates } = (await req.json().catch(() => ({}))) as {
    imageBase64?: string;
    mimeType?: string;
    userProfile?: UserProfile | null;
    /** The member's last few analysed plates, so this one is coached in context
     * rather than in isolation. Client-held (localStorage `sfy_meals_<uid>`). */
    recentPlates?: LoggedPlate[];
  };

  if (!imageBase64) {
    return NextResponse.json({ error: "no_image" }, { status: 400 });
  }
  if (imageBase64.length > MAX_IMAGE_B64) {
    return NextResponse.json({ error: "image_too_large" }, { status: 413 });
  }
  const mt = mimeType || "image/jpeg";
  if (!ALLOWED_MIME.test(mt)) {
    return NextResponse.json({ error: "unsupported_image_type" }, { status: 415 });
  }

  const model = getBriefModel();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await model.generateContent([
        { text: buildMealPrompt(userProfile ?? null, Array.isArray(recentPlates) ? recentPlates : []) },
        { inlineData: { mimeType: mt, data: imageBase64 } },
      ]);
      let s = result.response.text().trim();
      if (s.startsWith("```")) s = s.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
      const analysis = JSON.parse(s) as MealAnalysis;
      if (analysis && analysis.meal) {
        return NextResponse.json({ analysis, source: "live" });
      }
      console.error(`meal: parsed but empty (attempt ${attempt + 1}); raw: ${s.slice(0, 200)}`);
    } catch (error) {
      // Detailed logging: Derek reported every photo falling back to "better
      // lighting" — the Vercel function logs for THIS line are the diagnosis.
      const e = error as { message?: string; status?: number; statusText?: string };
      console.error(
        `meal error (attempt ${attempt + 1}): status=${e.status ?? "?"} ${e.statusText ?? ""} msg=${(e.message || String(error)).slice(0, 300)} imgLen=${imageBase64.length} mime=${mt}`
      );
    }
  }
  return NextResponse.json({ analysis: fallbackMeal(), source: "fallback" });
}
