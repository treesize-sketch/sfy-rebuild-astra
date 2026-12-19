import type { BlockKey } from "./program";
type SavedInjury = { region: "knee" | "low back" | "shoulder" | "elbow/wrist" | "hip" | "ankle" | "other";
  side?: "left" | "right" | "both"; note?: string; since: string };
type CooperResult = { week: number; distance: number; unit: "m" | "km" | "mi"; vo2max: number; recordedAt: string };

export interface UserProfile {
  name: string;
  primaryGoal: "longevity" | "physique" | "performance" | "fat_loss" | "balanced";
  trainingStatus: "sedentary" | "light" | "moderate" | "serious";
  ageBand: "under30" | "30-44" | "45-64" | "65+";
  dietaryPreference: "vegan" | "mostly_plant" | "omnivore";
  mealPreference: "fewer_larger" | "moderate" | "frequent";
  schedule: "early" | "standard" | "late";
  timeTier: "efficient" | "optimal";
  skillTier: "foundation" | "intermediate" | "advanced";
  // What gear the member trains with — drives deterministic per-session exercise
  // swaps (equipmentTier.ts). Defaults to full_gym when unset (legacy accounts).
  equipmentTier?: "full_gym" | "home_basic" | "bodyweight";
  // ---- saved injuries (injuries.ts, 2026-10-12) ----
  /** What she told us to train around, until she clears it. Read through
   * normalizeInjuries(); every surface (Workout card, Spotter, adjust, brief)
   * uses the same list. */
  injuries?: SavedInjury[];
  /** "Don't ask me again": a day that loads a saved injury is fitted around it
   * on open, instead of offering the one-tap card. */
  injuryAutoAdjust?: boolean;
  /** The one-time Home prompt for members who joined before injuries existed. */
  injuryPromptSeen?: boolean;
  /** Unit the member logs loads in (weightUnits.ts). Absent = "lb", which is
   * what every account was before 2026-10-12. Bodyweight (`weight`) and PR
   * records stay in pounds whatever this says; it changes entry and display. */
  weightUnit?: "lb" | "kg";
  interventionLevel: 0 | 1 | 2 | 3;
  // ---- performance scoring inputs (added 2026-08-04) ----
  // The norm tables in src/data/performanceStandards.json are stratified by
  // exact age and sex, and the strength tables are ratios of 1RM to bodyweight.
  // `ageBand` cannot serve: our bands (under30/30-44/45-64/65+) don't line up
  // with any table's brackets. All three are OPTIONAL — a member who leaves them
  // blank keeps the whole app and simply gets progression tracking instead of
  // percentiles (see scoringProfile.ts). Never gate anything else on them.
  /** Four-digit year. Not a full date of birth — see scoringProfile.ts. */
  birthYear?: number;
  /** "prefer_not_to_say" is a real answer and means: no percentile scoring. */
  sex?: "male" | "female" | "prefer_not_to_say";
  /** Current bodyweight in POUNDS. Per-test weights live on the PR record. */
  weight?: number;
  height?: number;
  /** 12-minute run/walk readings, entered on the Cooper card (cooperResults.ts). */
  cooperResults?: CooperResult[];
  bodyFatPct?: number;
  // Subscription / billing
  subscriptionStatus?: "trialing" | "active" | "past_due" | "canceled" | "none";
  subscriptionPlan?: "monthly" | "annual" | "pass";
  stripeCustomerId?: string;
  trialEndsAt?: string; // ISO date
  currentPeriodEnd?: string; // ISO date
  // Program position (22-week cycle)
  programStartDate?: string; // ISO date the user activated the program
  // C-progress (REVIEW.md): the absolute week the member is on. Moves only on
  // finished work, Change, or the cycle restart; never on the calendar.
  programCursorWeek?: number;
  // Blocks the user has explicitly finished — completion-based progression
  // unlocks the NEXT block early (date remains the initial placement).
  completedBlocks?: BlockKey[];
  // Assessment + tiering
  assessmentCompleted?: boolean;
  tierSource?: "auto" | "manual"; // how skillTier was set
  regressionsOn?: boolean; // coach defaults to regressed variations for safety
  /** Beginner on-ramp override (onRamp.ts). Unset = derived from trainingStatus
   * and start date; true/false always wins. */
  onRamp?: boolean;
}
