import { NextRequest, NextResponse } from "next/server";
import { getBriefModel } from "@/lib/gemini";
import { checkRateLimit } from "@/lib/rateLimit";
import { canonBlock } from "@/lib/canon";
import type { UserProfile } from "@/lib/gemini";

export const maxDuration = 60;

// "Youthspan" snapshot — synthesizes a few self-reported capability markers into a
// directional 0–100 score + narrative. The SFY "Younger" north star. NOT medical.
export interface YouthspanInputs {
  age?: number;
  // The SFY longevity tests
  balanceSeconds?: number;
  floorSitRise?: number; // /10
  deadHangSeconds?: number;
  chairStandSeconds?: number; // lower = better
  reactionMs?: number; // lower = better (reaction-time game)
  // Supporting markers
  pushups?: number;
  sitToStand?: number;
  trainingDays?: number;
  sleepHours?: number;
  restingHR?: number;
  bpSystolic?: number;
  bpDiastolic?: number;
}

export interface YouthspanResult {
  score: number;
  label: string;
  summary: string;
  drivers: { label: string; note: string; trend: "strength" | "watch" }[];
  topLever: string;
  encouragement: string;
}

function buildPrompt(profile: UserProfile | null, inputs: YouthspanInputs): string {
  return `${canonBlock({ longevity: true })}

You are the SFY (Stronger. Faster. Younger.) coach producing a "Youthspan Snapshot" — a motivating, directional read on how well someone is defending the capabilities that decline with age (strength, power, balance, aerobic base, recovery). This is the "Younger" pillar.

USER: goal = ${profile?.primaryGoal ?? "balanced"}, age band = ${profile?.ageBand ?? "unknown"}.

SELF-REPORTED MARKERS (any may be missing). For the five tests, the "excellent" target is in parentheses:
- Age: ${inputs.age ?? "unknown"}
- Single-leg balance, eyes open, seconds (excellent 45–60): ${inputs.balanceSeconds ?? "unknown"}
- Floor sit-to-stand score /10 (excellent 8–10): ${inputs.floorSitRise ?? "unknown"}
- Dead hang, seconds (excellent 90–120): ${inputs.deadHangSeconds ?? "unknown"}
- 5× chair sit-to-stand, seconds, LOWER is better (excellent <6): ${inputs.chairStandSeconds ?? "unknown"}
- Reaction time, ms, LOWER is better (excellent <250): ${inputs.reactionMs ?? "unknown"}
- Max push-ups in a row: ${inputs.pushups ?? "unknown"}
- Sit-to-stand reps in 30s: ${inputs.sitToStand ?? "unknown"}
- Training days / week: ${inputs.trainingDays ?? "unknown"}
- Sleep hours / night: ${inputs.sleepHours ?? "unknown"}
- Resting heart rate (lower generally better in healthy range): ${inputs.restingHR ?? "unknown"}
- Blood pressure: ${inputs.bpSystolic ?? "?"}/${inputs.bpDiastolic ?? "?"} (≈120/80 ideal; do not alarm — flag gently if high and suggest confirming with a clinician)

PRODUCE A YOUTHSPAN SNAPSHOT:
- "score": integer 0–100. A motivating composite of how well they're holding onto age-resilient capability for someone their age. Be encouraging but honest; don't default everyone to the same number.
- "label": 2–4 word band, e.g. "Strong & resilient", "Solid base", "Room to build".
- "summary": max 2 warm sentences explaining the score in plain language.
- "drivers": 2–4 items. Each {label, note (short phrase, ≤ 12 words), trend: "strength" (going well) or "watch" (biggest opportunity)}.
- "topLever": the SINGLE highest-leverage action this week. START with a verb, name the specific thing and a number if you can ("Hold a single-leg balance for 30s daily"). One sentence.
- "encouragement": one short closing line.

RULES:
- This is directional and motivational, NOT a medical or clinical biological-age measurement — frame it that way in the summary.
- Never alarm. Never diagnose. If markers are sparse, say the snapshot will sharpen as they add data.
- Strength and balance are the headline levers for staying "younger"; weight them.
- Punctuation in every text field: no em dashes, no en dashes, no spaced hyphens and no arrows. Use a period, comma or colon instead. Write number ranges as "8 to 10".

Respond with ONLY JSON of this exact shape:
{"score": number, "label": string, "summary": string, "drivers": [{"label": string, "note": string, "trend": "strength"|"watch"}], "topLever": string, "encouragement": string}`;
}

// Directional fallback so the snapshot NEVER hard-fails (Gemini cold start /
// bad JSON / safety filter). Scores from whatever markers are present.
function fallbackYouthspan(inputs: YouthspanInputs): YouthspanResult {
  const pts = (v: number | undefined, strong: number, ok: number, lower = false): number | null => {
    if (v == null || Number.isNaN(v)) return null;
    if (lower) return v <= strong ? 2 : v <= ok ? 1 : 0;
    return v >= strong ? 2 : v >= ok ? 1 : 0;
  };
  const markers: { label: string; p: number | null }[] = [
    { label: "Balance", p: pts(inputs.balanceSeconds, 45, 20) },
    { label: "Get up off the floor", p: pts(inputs.floorSitRise, 8, 6) },
    { label: "Grip / dead hang", p: pts(inputs.deadHangSeconds, 60, 20) },
    { label: "Leg power", p: pts(inputs.chairStandSeconds, 6, 9, true) },
    { label: "Reaction time", p: pts(inputs.reactionMs, 250, 400, true) },
    { label: "Upper-body strength", p: pts(inputs.pushups, 15, 5) },
  ].filter((m) => m.p !== null);

  const avg = markers.length ? markers.reduce((a, m) => a + (m.p as number), 0) / markers.length : 1;
  const score = Math.max(0, Math.min(100, Math.round(45 + avg * 25)));
  const label = score >= 75 ? "Strong & resilient" : score >= 55 ? "Solid base" : "Room to build";
  const weakest = markers.slice().sort((a, b) => (a.p as number) - (b.p as number))[0];

  return {
    score,
    label,
    summary: markers.length
      ? "A directional read from the markers you logged: motivational, not medical. It'll sharpen as you add more."
      : "Add a few test numbers and this snapshot will come to life. It's directional and motivational, not medical.",
    drivers: markers.map((m) => ({
      label: m.label,
      note: (m.p as number) >= 2 ? "Looking strong." : (m.p as number) === 1 ? "Solid, room to grow." : "Biggest opportunity.",
      trend: (m.p as number) >= 1 ? ("strength" as const) : ("watch" as const),
    })),
    topLever: weakest
      ? `Spend 5 minutes a day on ${weakest.label.toLowerCase()}. It's your highest-leverage gain right now.`
      : "Log your five test numbers so the coach can find your highest-leverage move.",
    encouragement: "Small, steady work moves this number. You've got it.",
  };
}

export async function POST(req: NextRequest) {
  // Rate-limited as of 2026-08-10, when /snapshot made this route reachable by
  // strangers with no account. It runs a 60-second model call, so unmetered
  // public access is a budget incident waiting to happen — and the submission
  // asks for API usage records, which makes a spike expensive twice over.
  // 12 per 10 minutes per IP: far above a real person taking the battery, or
  // retaking it, and well below anything worth scripting.
  const rl = checkRateLimit(req, { key: "youthspan", limit: 12, windowMs: 600_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
    );
  }

  const { userProfile, inputs } = (await req.json().catch(() => ({}))) as {
    userProfile?: UserProfile | null;
    inputs?: YouthspanInputs;
  };
  const safeInputs = inputs ?? {};
  const model = getBriefModel();

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await model.generateContent(buildPrompt(userProfile ?? null, safeInputs));
      let s = result.response.text().trim();
      if (s.startsWith("```")) s = s.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
      const parsed = JSON.parse(s) as YouthspanResult;
      if (parsed && typeof parsed.score !== "undefined" && Array.isArray(parsed.drivers)) {
        parsed.score = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0)));
        return NextResponse.json({ result: parsed, source: "live" });
      }
      console.error(`youthspan: unparseable result (attempt ${attempt + 1})`);
    } catch (error) {
      console.error(`youthspan error (attempt ${attempt + 1}):`, error);
    }
  }

  return NextResponse.json({ result: fallbackYouthspan(safeInputs), source: "fallback" });
}
