import { CANON_METHOD, CANON_VOICE } from "@/lib/canon";

export function buildPrompt(dayText: string, weekPhaseHint: string, regressionsOn: boolean): string {
  return CANON_METHOD + "\n" + CANON_VOICE + "\n" + `You are transcribing ONE already-written workout session into structured JSON for an app tracker. The text below is the authoritative, curated SFY session. Reformat it faithfully.

STRICT RULES:
- Use ONLY the exercises, set/rep schemes, rest, and cues found in the SOURCE. Do NOT add, remove, reorder, or substitute exercises. Do NOT invent numbers.
- Preserve the session order exactly (warmup → core → power primer → heavy power → strength primary → accessories → finisher superset → cooldown, as written).
- "role" must be one of: warmup, core, power-primer, power-primary, strength-primary, secondary, accessory, superset, cooldown — pick the closest from how the exercise is labeled in the source.
- "sets" = number of sets (integer). "targetReps" = a single representative number (if the source says a range like 10–15, use the middle; if it's a hold/time or distance, use 1 and put the detail in "cue").
- "rest" = the rest as written (e.g. "90s", "150s", "-").
- "cue" = a SHORT coaching cue distilled from the source's notes for that exercise (load %, RPE, tempo, PR notes, technique). Keep the real detail.
- "prTracked" = true if the source marks the lift as PR-tracked / a baseline/test.
${regressionsOn ? "- REGRESSIONS ON: if the source lists a Foundation/regressed option for an exercise, make THAT the primary name and note the standard version in the cue." : ""}
- ${weekPhaseHint}

SOURCE SESSION:
"""
${dayText}
"""

Respond with ONLY JSON of this shape:
{"title": string, "subtitle": string, "exercises": [{"name": string, "role": string, "sets": number, "targetReps": number, "rest": string, "cue": string, "prTracked": boolean}]}`;
}
