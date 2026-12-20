// nutritionTargets.ts — the numbers Spotter thinks in, and the member never sees.
//
// WHY THIS EXISTS (Derek, 2026-08-03): "Spotter quietly tracks food numbers behind
// the scenes and uses the targets set up in the KB to make more specific
// recommendations without ever exposing the user to the numbers."
//
// The tension this resolves: the Nutrition tab's whole promise is "No counting
// here. No macros, no weighing" (and that promise is a differentiator — see
// NUTRITION_BUILD_2026-08-02.md). But the KB *does* define real targets (§4.1
// protein g/kg by goal, §4.4 the 65+ bump, §4.5 the ~0.3 g/kg per-meal anchor,
// §5 window and front-loading). Throwing those away makes the coaching vaguer
// than Derek's coaching. Showing them breaks the promise.
//
// So: the targets live HERE, are computed HERE, and leave this module only as
// PROMPT text addressed to the model, wrapped in an explicit never-say-a-number
// instruction. Nothing in this file is rendered. There is no export that returns
// a string a component should put on screen — that is deliberate, and pinned by
// a test.
//
// ---------------------------------------------------------------------------
// THE DATA CONSTRAINT — READ BEFORE EXTENDING THIS (2026-08-03 finding)
// ---------------------------------------------------------------------------
// `UserProfile.weight` and `.bodyFatPct` exist on the type but are **written by
// nothing and read by nothing** in the entire app. Onboarding never asks. So:
//   • g/kg protein targets cannot be computed for a real member today.
//   • Katch-McArdle calories (KB §4.3) are doubly impossible — they need
//     body-fat % as well — and are Level 3 anyway, which the tab never surfaces.
// The gram layer below is therefore written but DORMANT: it engages only if a
// body weight ever lands on the profile. That is the same decision as Derek's
// "should we add body tracking?" question — the two are one question, and this
// module is the thing that would consume the answer.
//
// What works TODAY, with zero new data, is the plate-signal layer: the app
// already stores a `MealAnalysis` per logged meal (proteinFeel light/solid/
// hearty, observations, plantStrength). Read across the last several meals that
// is a real, silent running tally — enough for Spotter to say "third plate in a
// row with no protein anchor, put tofu in tonight's bowl" instead of "eat well".
//
// Dependency-free on purpose (no Firebase, no React) so pure tests can import it.

/** The subset of UserProfile this module needs. Kept structural so tests and
 * server routes don't have to build a whole profile. */
export interface TargetProfile {
  primaryGoal?: "longevity" | "physique" | "performance" | "fat_loss" | "balanced";
  ageBand?: "under30" | "30-44" | "45-64" | "65+";
  dietaryPreference?: "vegan" | "mostly_plant" | "omnivore";
  mealPreference?: "fewer_larger" | "moderate" | "frequent";
  schedule?: "early" | "standard" | "late";
  interventionLevel?: 0 | 1 | 2 | 3;
  /** Body weight in POUNDS (the app's unit elsewhere). Currently never set. */
  weight?: number;
}

// ---------------------------------------------------------------------------
// Protein bands — KB §4.1, verbatim. Do not widen these; §0 rule 6 of the
// nutrition KB is "never invent numbers" and these are the invented-number trap.
// ---------------------------------------------------------------------------

export interface ProteinBand {
  /** g per kg bodyweight, lower bound. */
  min: number;
  /** g per kg bodyweight, upper bound. */
  max: number;
  /** Plain-language emphasis Spotter is allowed to act on. */
  emphasis: "light" | "moderate" | "high" | "very_high";
}

const PROTEIN_BY_GOAL: Record<string, ProteinBand> = {
  // KB §4.1: Longevity primary 1.0–1.2 · Balanced/general 1.4–1.6 ·
  // Physique 1.6–2.0 · Aggressive fat loss 1.8–2.2.
  longevity: { min: 1.0, max: 1.2, emphasis: "light" },
  balanced: { min: 1.4, max: 1.6, emphasis: "moderate" },
  // "performance" is not a KB profile name; §4 maps performance intent onto the
  // Balanced Performer sweet spot (1.4–1.6) with the §4.4 "high training volume →
  // lean to the upper end" note. Not an invented range — the same band, biased up.
  performance: { min: 1.4, max: 1.6, emphasis: "high" },
  physique: { min: 1.6, max: 2.0, emphasis: "high" },
  fat_loss: { min: 1.8, max: 2.2, emphasis: "very_high" },
};

/** KB §4.4: age 65+ adds ~0.2–0.4 g/kg regardless of profile (sarcopenia). */
const AGE_65_BUMP = { min: 0.2, max: 0.4 };

/** KB §4.5: distribute across ≥3 meals, ~0.3 g/kg per meal for MPS purposes. */
const PER_MEAL_GKG = 0.3;

const LB_PER_KG = 2.20462;

/** Body weight in kg, or null when we simply don't know (the normal case today). */
export function weightKg(profile: TargetProfile): number | null {
  const lb = profile.weight;
  if (typeof lb !== "number" || !isFinite(lb) || lb <= 0) return null;
  // Sanity clamp: a plausible adult range in POUNDS. Anything outside it is a
  // unit mix-up (someone typed kg) or junk — better to know nothing than to
  // coach off a number that's wrong by 2.2x.
  if (lb < 70 || lb > 500) return null;
  return lb / LB_PER_KG;
}

export interface DailyTargets {
  /** The g/kg band after age adjustment. Always available — it's per-kg. */
  band: ProteinBand;
  /** Absolute grams/day, or null when body weight is unknown (today: always). */
  grams: { min: number; max: number } | null;
  /** Absolute grams for ONE meal (KB §4.5), or null when weight is unknown. */
  perMealGrams: number | null;
  /** Eating window in hours — KB §5 default 10–12h; longevity may narrow. */
  windowHours: { min: number; max: number };
  /** KB §5: front-load, dinner 3–4h before bed. */
  frontLoad: boolean;
  /** How many eating occasions the KB pattern implies (KB §4 profile table). */
  mealsPerDay: { min: number; max: number };
}

export function targetsFor(profile: TargetProfile): DailyTargets {
  const goal = profile.primaryGoal ?? "balanced";
  const base = PROTEIN_BY_GOAL[goal] ?? PROTEIN_BY_GOAL.balanced;

  const band: ProteinBand =
    profile.ageBand === "65+"
      ? { min: round1(base.min + AGE_65_BUMP.min), max: round1(base.max + AGE_65_BUMP.max), emphasis: base.emphasis }
      : { ...base };

  const kg = weightKg(profile);
  const grams = kg ? { min: Math.round(band.min * kg), max: Math.round(band.max * kg) } : null;
  const perMealGrams = kg ? Math.round(PER_MEAL_GKG * kg) : null;

  // KB §5: 10–12h default. Longevity users "may narrow to 8–10h for enhanced
  // autophagy if it suits them" — offered, never imposed, so the band widens
  // downward rather than replacing the default.
  const windowHours = goal === "longevity" ? { min: 8, max: 12 } : { min: 10, max: 12 };

  // KB §4 profile table meal patterns.
  const mealsPerDay =
    goal === "longevity"
      ? { min: 2, max: 3 }
      : goal === "physique" || goal === "performance"
      ? { min: 3, max: 4 }
      : { min: 3, max: 3 };

  return { band, grams, perMealGrams, windowHours, frontLoad: true, mealsPerDay };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// ---------------------------------------------------------------------------
// Plate signals — the part that works today.
//
// Computed from the MealAnalysis records the Nutrition tab already writes. This
// is the "quietly tracks behind the scenes" that Derek asked for: no new logging
// burden on the member, no numbers anywhere, but a real memory across meals.
// ---------------------------------------------------------------------------

/** Structural subset of MealAnalysis (avoids importing an API route into a lib). */
export interface LoggedPlate {
  meal?: string;
  observations?: string[];
  plantStrength?: string;
  proteinFeel?: "light" | "solid" | "hearty";
  /** ISO timestamp. Optional — order in the array is authoritative if absent. */
  at?: string;
}

export interface PlateSignals {
  /** How many plates we actually looked at. */
  plates: number;
  /** Consecutive most-recent plates whose protein read "light". */
  lightProteinRun: number;
  /** Plates (of `plates`) that mentioned greens/salad/leafy anything. */
  greensPlates: number;
  /** Plates that mentioned beans/lentils/tofu/tempeh/chickpeas/edamame. */
  beanPlates: number;
  /** The single most useful gap to close next, or null when the run looks good. */
  gap: "protein_anchor" | "greens" | "beans" | null;
  /** True when the last few plates are genuinely strong — Spotter should say so
   * rather than manufacturing a correction. Coaching is not only fault-finding. */
  onATear: boolean;
}

const GREENS_RE = /\b(green|greens|salad|leafy|spinach|kale|arugula|rocket|chard|lettuce|broccoli|cruciferous)\b/i;
const BEANS_RE =
  /\b(bean|beans|lentil|lentils|chickpea|chickpeas|garbanzo|tofu|tempeh|seitan|edamame|black bean|pinto|cannellini|dal|daal|hummus)\b/i;

function plateText(p: LoggedPlate): string {
  return [p.meal ?? "", p.plantStrength ?? "", ...(p.observations ?? [])].join(" · ");
}

/**
 * Read the member's recent plates. `plates` should be newest-first (which is how
 * the Nutrition tab stores them). Looks at up to `window` plates — default 5,
 * roughly a day and a half of logging, short enough that a bad Tuesday doesn't
 * follow someone into Friday.
 */
export function plateSignals(plates: readonly LoggedPlate[], window = 5): PlateSignals {
  const recent = plates.slice(0, Math.max(1, window));
  const n = recent.length;

  let lightRun = 0;
  for (const p of recent) {
    if (p.proteinFeel === "light") lightRun++;
    else break;
  }

  let greensPlates = 0;
  let beanPlates = 0;
  for (const p of recent) {
    const t = plateText(p);
    if (GREENS_RE.test(t)) greensPlates++;
    if (BEANS_RE.test(t)) beanPlates++;
  }

  // Priority order mirrors the KB's own hierarchy: protein is set FIRST (§4.2),
  // then the two anchors — greens (the daily salad) before beans (most days).
  // Thresholds are deliberately forgiving: 80/20 is a stated design principle,
  // so one thin plate is never a "gap".
  let gap: PlateSignals["gap"] = null;
  if (n >= 2 && lightRun >= 2) gap = "protein_anchor";
  else if (n >= 3 && greensPlates === 0) gap = "greens";
  else if (n >= 4 && beanPlates === 0) gap = "beans";

  const onATear =
    n >= 3 && gap === null && greensPlates >= 2 && beanPlates >= 2 && recent.some((p) => p.proteinFeel !== "light");

  return { plates: n, lightProteinRun: lightRun, greensPlates, beanPlates, gap, onATear };
}

// ---------------------------------------------------------------------------
// The only public output: prompt text for the model. Never rendered.
// ---------------------------------------------------------------------------

/** The line that does the actual work of keeping numbers off the screen. */
const SILENCE_RULE = `HOW TO USE THIS SECTION (absolute): the figures below are YOUR REASONING ONLY. They calibrate how specific and how large a food recommendation should be. You must NEVER state, imply, approximate, or invite a number: no grams, no calories, no macros, no percentages, no "aim for about X", no ranges, no "roughly a third of your plate". If the member asks point-blank for numbers, do not read these out — tell them plainly that this tab doesn't do counting, and that if they genuinely want tracked numbers you can walk them through it in chat. Translate every target into FOOD: a named ingredient and a household portion ("a cup of lentils", "a block of tofu", "a second scoop of chickpeas").`;

function gapInstruction(signals: PlateSignals): string {
  switch (signals.gap) {
    case "protein_anchor":
      return `SILENT OBSERVATION — the last ${signals.lightProteinRun} plates in a row read light on protein. Make your tip a specific protein anchor for the NEXT meal, named as a food (tofu, tempeh, lentils, chickpeas, edamame, a bean shake). Say it once, warmly, as a build rather than a correction. Do not mention that you have been counting anything.`;
    case "greens":
      return `SILENT OBSERVATION — no greens have appeared across the last ${signals.plates} plates. Greens are the SFY daily anchor, so make your tip a specific, easy green added to the next meal. One mention, no lecture.`;
    case "beans":
      return `SILENT OBSERVATION — no beans/lentils/tofu across the last ${signals.plates} plates. Beans are the other daily anchor. Name one specific bean and one specific place to put it.`;
    default:
      return signals.onATear
        ? `SILENT OBSERVATION — the last ${signals.plates} plates are genuinely strong (greens and beans both showing, protein holding up). SAY SO specifically and name what they did right. Do NOT manufacture a correction; "keep doing exactly this" is a complete coaching answer.`
        : `SILENT OBSERVATION — nothing is off-track. Coach the plate in front of you; don't hunt for a fault.`;
  }
}

/**
 * The block injected into the meal / brief / chat prompts.
 * Returns "" when there is nothing useful to say, so callers can concatenate
 * unconditionally without padding the prompt.
 */
export function silentTargetsBlock(input: {
  profile: TargetProfile;
  recentPlates?: readonly LoggedPlate[];
}): string {
  const t = targetsFor(input.profile);
  const signals = plateSignals(input.recentPlates ?? []);
  const level = input.profile.interventionLevel ?? 0;

  const lines: string[] = [
    "=== SILENT TARGETS (internal — never spoken) ===",
    SILENCE_RULE,
    "",
    `Protein emphasis for this member: ${t.band.emphasis.replace("_", " ")} (KB band ${t.band.min}–${t.band.max} g/kg${
      input.profile.ageBand === "65+" ? ", includes the 65+ sarcopenia bump" : ""
    }).`,
  ];

  // How much "size" a recommendation should carry, in words, not numbers.
  lines.push(
    t.band.emphasis === "light"
      ? `→ Recommendation size: modest. A protein anchor at most meals is plenty; do not push quantity.`
      : t.band.emphasis === "moderate"
      ? `→ Recommendation size: a real protein anchor at every meal, normal portions.`
      : t.band.emphasis === "high"
      ? `→ Recommendation size: a generous protein anchor at every meal — name the bigger portion ("a full block of tofu", "a heaping cup of lentils"), spread over ${t.mealsPerDay.min}–${t.mealsPerDay.max} eating occasions.`
      : `→ Recommendation size: protein-forward at every single meal AND high-volume vegetables for fullness — this member is in a deficit-leaning goal and satiety is the job.`
  );

  if (t.grams && t.perMealGrams) {
    lines.push(
      `Absolute daily target ${t.grams.min}–${t.grams.max} g protein, about ${t.perMealGrams} g per meal across ${t.mealsPerDay.min}–${t.mealsPerDay.max} meals. USE THIS ONLY to judge whether a portion you are about to name is big enough. NEVER say it.`
    );
  } else {
    lines.push(
      `Body weight unknown, so no absolute gram figure exists — which is fine. Judge portions by the plate in front of you, not by arithmetic. NEVER ask the member their weight in order to compute something; that is not this product.`
    );
  }

  // Timing is a KB §5 "secondary dial", explicitly Level 1+. Below that it is
  // noise, so it is not even put in front of the model.
  if (level >= 1) {
    lines.push(
      `Timing dial (secondary — offer, never impose): eating window ${t.windowHours.min}–${t.windowHours.max} h, front-load the day's biggest meal before mid-afternoon, finish dinner 3–4 h before bed. Mention at most ONE of these, and only if the plate or the question opens the door.`
    );
  }

  lines.push("", gapInstruction(signals), "=== END SILENT TARGETS ===");
  return lines.join("\n");
}
