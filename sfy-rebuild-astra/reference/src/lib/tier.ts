// tier.ts — hybrid tiering. The coach (rules grounded in the SFY assessment logic)
// recommends a skill tier and whether to turn on regressions, from the longevity
// test scores. No override exists yet: nothing writes tierSource "manual", and the
// served session does not read skillTier (see CLAUDE.md invariant 5, REVIEW.md C-tier).
//
// Canonical logic: someone who can't balance on one leg or get off the floor has
// no business doing advanced exercise variations — start Foundation, regressions on.

export type SkillTier = "foundation" | "intermediate" | "advanced";

export interface TierRecommendation {
  skillTier: SkillTier;
  regressionsOn: boolean;
  rationale: string;
}

type V = Record<string, number | undefined>;

// Per-marker capability points: 2 = strong, 1 = ok, 0 = needs work.
function pts(v: number | undefined, strong: number, ok: number, lowerIsBetter = false): number | null {
  if (v == null || Number.isNaN(v)) return null;
  if (lowerIsBetter) return v <= strong ? 2 : v <= ok ? 1 : 0;
  return v >= strong ? 2 : v >= ok ? 1 : 0;
}

export function recommendTier(values: V): TierRecommendation {
  const scored = [
    pts(values.balanceSeconds, 45, 20),
    pts(values.floorSitRise, 8, 6),
    pts(values.deadHangSeconds, 60, 20),
    pts(values.pushups, 15, 5),
    pts(values.chairStandSeconds, 6, 9, true),
  ].filter((x): x is number => x !== null);

  // Red flags = clear safety reasons to regress, regardless of average.
  const cantBalance = values.balanceSeconds != null && values.balanceSeconds < 10;
  const cantFloorRise = values.floorSitRise != null && values.floorSitRise < 6;
  const cantPushup = values.pushups != null && values.pushups < 1;
  const redFlag = cantBalance || cantFloorRise || cantPushup;

  const avg = scored.length ? scored.reduce((a, b) => a + b, 0) / scored.length : 0;

  let skillTier: SkillTier;
  if (redFlag || avg < 0.9) skillTier = "foundation";
  else if (avg < 1.6) skillTier = "intermediate";
  else skillTier = "advanced";

  const regressionsOn = skillTier === "foundation" || redFlag;

  let rationale: string;
  if (!scored.length) {
    rationale = "Starting you at Foundation until we have your test numbers — easy to bump up once you log them.";
    skillTier = "foundation";
  } else if (redFlag) {
    const which = cantBalance ? "balance" : cantFloorRise ? "getting off the floor" : "push-ups";
    rationale = `Starting at Foundation with regressions on — your ${which} says let's build a base safely first. We'll progress fast.`;
  } else if (skillTier === "advanced") {
    rationale = "Strong baseline across the board — you're cleared for Advanced variations.";
  } else if (skillTier === "intermediate") {
    rationale = "Solid baseline — Intermediate variations fit you well, with room to earn Advanced.";
  } else {
    rationale = "Foundation is the right starting point — we'll groove the patterns, then level up.";
  }

  return { skillTier, regressionsOn, rationale };
}
