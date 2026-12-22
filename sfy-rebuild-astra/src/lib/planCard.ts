// Checkout B1: the plan card during the six questions, the build pause, and
// the reveal chips. Same four lines in both places, read off the live quiz
// keys. Name stays in the reveal headline. Goal and age are not chips.
//
// The spec names a binary for each line. The quiz stores finer keys, so the
// map below is the whole translation:
//
//   dietaryPreference
//     vegan, mostly_plant → "Plant-based meal coaching"
//     omnivore            → "Meal coaching, no macros"
//   trainingStatus
//     sedentary, light    → "Starter progressions"
//     moderate, serious   → "Full loading from Week 1"
//   timeTier
//     efficient           → "Efficient: 3 sessions"
//     optimal             → "Optimal: 4 sessions"
//   equipmentTier
//     home_basic, bodyweight → "Home version"
//     full_gym               → "Gym version"
//
// mostly_plant is the live vegetarian / plant-forward answer. The
// trainingStatus chip: a new member answering sedentary or light ("Just
// getting started", "1 to 2 sessions a week") is on the beginner on-ramp
// (onRamp.ts, audit item 23), and the chips say so: "Beginner on-ramp" and
// "2 sessions to start". Authored on-ramp days run 23–30 min and the file cap
// is 30, so the chip does not state a minute count. The reveal shape line
// owns that. Other answers show "Starter progressions"
// or "Full loading from Week 1". bodyweight has no gym, so it shares "Home
// version" with home_basic. The session subtitle still says "Bodyweight
// version" via tierBadge. The location chip is location only.

/** A little longer than the old 1.75s hold, so the bar has time to read as progress. */
import { isOnRamp } from "./onRamp";

export const PLAN_BUILD_PAUSE_MS = 2500;

export const PLAN_CARD_TITLE = "Your plan";

export const BUILDING_HEADLINE = "Building your plan";

export const PLAN_CHIP = {
  dietPlant: "Plant-based meal coaching",
  dietOpen: "Meal coaching, no macros",
  starter: "Starter progressions",
  full: "Full loading from Week 1",
  efficient: "Efficient: 3 sessions",
  onRampStarter: "Beginner on-ramp",
  onRampDays: "2 sessions to start",
  optimal: "Optimal: 4 sessions",
  home: "Home version",
  gym: "Gym version",
} as const;

export type PlanChipKey = "experience" | "diet" | "days" | "location";

export type PlanChipInput = {
  dietaryPreference?: string | null;
  trainingStatus?: string | null;
  timeTier?: string | null;
  equipmentTier?: string | null;
  programStartDate?: string | null;
  onRamp?: boolean | null;
};

export type PlanChip = { key: PlanChipKey; text: string };

/** Quiz order, so a new answer appends and earlier lines do not jump. */
const CHIP_ORDER: PlanChipKey[] = ["experience", "diet", "days", "location"];

function dietLine(value: string | null | undefined): string | null {
  if (value === "vegan" || value === "mostly_plant") return PLAN_CHIP.dietPlant;
  if (value === "omnivore") return PLAN_CHIP.dietOpen;
  return null;
}

function experienceLine(value: string | null | undefined): string | null {
  if (value === "sedentary" || value === "light") return PLAN_CHIP.starter;
  if (value === "moderate" || value === "serious") return PLAN_CHIP.full;
  return null;
}

function daysLine(value: string | null | undefined): string | null {
  if (value === "efficient") return PLAN_CHIP.efficient;
  if (value === "optimal") return PLAN_CHIP.optimal;
  return null;
}

function locationLine(value: string | null | undefined): string | null {
  if (value === "home_basic" || value === "bodyweight") return PLAN_CHIP.home;
  if (value === "full_gym") return PLAN_CHIP.gym;
  return null;
}

const LINE_FOR: Record<PlanChipKey, (value: string | null | undefined) => string | null> = {
  experience: experienceLine,
  diet: dietLine,
  days: daysLine,
  location: locationLine,
};

function valueFor(known: PlanChipInput, key: PlanChipKey): string | null | undefined {
  if (key === "experience") return known.trainingStatus;
  if (key === "diet") return known.dietaryPreference;
  if (key === "days") return known.timeTier;
  return known.equipmentTier;
}

/** Lines already earned. Missing and unknown keys are omitted, never guessed. */
export function planAnswerChips(known: PlanChipInput): PlanChip[] {
  const chips: PlanChip[] = [];
  for (const key of CHIP_ORDER) {
    // Beginner on-ramp (audit item 23): the chips say what Week 1 really is.
    const onRampText = isOnRamp(known)
      ? key === "experience"
        ? PLAN_CHIP.onRampStarter
        : key === "days" && LINE_FOR.days(known.timeTier)
          ? PLAN_CHIP.onRampDays
          : null
      : null;
    const text = onRampText ?? LINE_FOR[key](valueFor(known, key));
    if (text) chips.push({ key, text });
  }
  return chips;
}
