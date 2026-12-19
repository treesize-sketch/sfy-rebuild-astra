// onRamp.ts — the beginner on-ramp (audit item 23, Derek 2026-10-14 / 2026-10-20).
//
// Foundation starters train an 8-week on-ramp before the standard program:
// Push weeks 1–4 at 2 sessions × 30 min, Pull weeks 5–8 at 3 sessions × 30 min,
// full body, both primaries every session. The sessions are Derek's authored
// files (programs/v2-timed/{push,pull}_onramp_{gym,home}.md), embedded like
// every other block — nothing here invents a workout.
//
// Pure and dependency-free so the API route, the Workout tab, Home and tests
// all make the same call.

export type OnRampProfile = {
  trainingStatus?: string | null;
  programStartDate?: string | null;
  /** Explicit override. true/false always wins over the derived rule, so a
   * member can be put on or taken off the on-ramp without a code change. */
  onRamp?: boolean | null;
  equipmentTier?: string | null;
  timeTier?: string | null;
  regressionsOn?: boolean | null;
};

/** "How active are you right now?" answers that start at Foundation
 * (Marcella's Oct 13 call: existing labels, no new question). */
const BEGINNER_STATUSES = new Set(["sedentary", "light"]);

/** New members only (Marcella, Oct 13). A member whose program started on or
 * after this date is new to the on-ramp era. The date is one week before the
 * launch because finishing the Snapshot moves programStartDate back 7 days. */
export const ONRAMP_PROGRAM_START_CUTOFF = "2026-10-12T00:00:00.000Z";

export function isOnRamp(p: OnRampProfile | null | undefined): boolean {
  if (!p) return false;
  if (p.onRamp === true) return true;
  if (p.onRamp === false) return false;
  if (!p.trainingStatus || !BEGINNER_STATUSES.has(p.trainingStatus)) return false;
  // No start date yet = brand-new member mid-onboarding.
  if (!p.programStartDate) return true;
  const start = Date.parse(p.programStartDate);
  return Number.isFinite(start) && start >= Date.parse(ONRAMP_PROGRAM_START_CUTOFF);
}

/**
 * Derek has not decided whether the Week 22 retest moves with the on-ramp.
 * true: the retest arrives one week early, on the same shift as every other
 * week. false: the retest stays on calendar week 22, and the week before it
 * stays on Balance.
 */
export const ONRAMP_RETEST_FOLLOWS_SHIFT = true;

/**
 * Program week for an on-ramp member. Calendar week 0 is Push Week 1,
 * calendar week 1 is Push Week 2, and every later block boundary moves up
 * the same one week. Capped at 22.
 */
export function onRampProgramWeek(
  calendarWeek: number,
  retestFollowsShift: boolean = ONRAMP_RETEST_FOLLOWS_SHIFT,
): number {
  const cal = Math.max(0, Math.floor(calendarWeek));
  const shifted = cal + 1;
  if (!retestFollowsShift && shifted >= 22 && cal < 22) return 21;
  return Math.min(22, shifted);
}

/** The two blocks the on-ramp replaces. */
export function isOnRampBlock(blockKey: string): blockKey is "push" | "pull" {
  return blockKey === "push" || blockKey === "pull";
}

/** Embedded source key for an on-ramp block. Gym members get the gym file;
 * home and bodyweight members get the dumbbell file (bodyweight then runs
 * through applyEquipmentTier like every other block). */
export function onRampSourceKey(blockKey: "push" | "pull", equipmentTier?: string | null): string {
  const kit = !equipmentTier || equipmentTier === "full_gym" ? "gym" : "home";
  return `${blockKey}_onramp_${kit}`;
}

/** Sessions per week on the on-ramp (Push 2, Pull 3). */
export function onRampSessionsPerWeek(blockKey: "push" | "pull"): number {
  return blockKey === "push" ? 2 : 3;
}

/**
 * Training-tab schedule line, shown only in the slider's place on /workout.
 * Null means keep the 3/4-day slider. Home already says "Your plan · N
 * sessions a week", so this line must not be repeated there.
 * On-ramp Push (and a Week 0 lookup) is 2 sessions. Pull and Engine are 3,
 * because Optimal does nothing while the member is held on Efficient.
 * Drive and Balance keep the slider — the saved choice applies there.
 * "sessions" matches the Home plan pill.
 */
export function trainingDaysLabel(onRamp: boolean, blockKey: string): string | null {
  if (!onRamp) return null;
  if (blockKey === "pull") return "On-ramp: 3 sessions a week";
  if (blockKey === "engine") return "3 sessions a week";
  if (blockKey === "push" || blockKey === "assessment") return "On-ramp: 2 sessions a week to start";
  return null;
}

/** Member-facing "why" while the on-ramp replaces the barbell phase intro. */
export function onRampIntroWhy(blockKey: string): string | null {
  if (blockKey === "push") {
    return "Two short full-body days a week. Goblet squat and a dumbbell press, both every session, while you learn them.";
  }
  if (blockKey === "pull") {
    return "Three short full-body days a week. A hinge and a pull, both every session.";
  }
  return null;
}

/** Week 1 note on the phase intro. The main program's "heavy work lands in weeks 3 and 4" does not describe these files. */
export function onRampWeek1Note(): string {
  return "Week 1 is for learning the movements. The same ones come back each week, a little more effort each time.";
}

/** Time tier an on-ramp member is served. Derek: default Efficient after the
 * on-ramp, with Optimal offered after Engine. Until that offer exists the
 * on-ramp member stays Efficient through Engine (weeks ≤ 13), then their saved
 * choice applies. */
export function effectiveTimeTier(p: OnRampProfile | null | undefined, absWeek: number): "efficient" | "optimal" {
  const saved = p?.timeTier === "optimal" ? "optimal" : "efficient";
  if (isOnRamp(p) && absWeek <= 13) return "efficient";
  return saved;
}

/** Screening-level regressions inside the on-ramp (Derek, 2026-10-20): a member
 * whose Snapshot put regressions on is served Snap-Down instead of Pogo Hop,
 * same sets and reps. Snap-Down's clip exists. */
export const ONRAMP_REGRESSIONS: Record<string, string> = {
  "pogo hop": "Snap-Down",
};

export function onRampRegressionFor(name: string, regressionsOn: boolean | null | undefined): string | null {
  if (!regressionsOn) return null;
  return ONRAMP_REGRESSIONS[name.trim().toLowerCase()] ?? null;
}

/** Fields every /api/session request carries so the server can pick the file. */
export function onRampRequestFields(p: OnRampProfile | null | undefined): {
  onRamp: boolean;
  equipmentTier: string;
  regressionsOn: boolean;
} {
  return {
    onRamp: isOnRamp(p),
    equipmentTier: p?.equipmentTier || "full_gym",
    regressionsOn: !!p?.regressionsOn,
  };
}

/** What Spotter and the Today brief are told about the week's schedule, or
 * null when the member's saved time tier already says it. Week-aware, so an
 * on-ramp member in Drive is not still described as a 2-day beginner. */
export function onRampScheduleLine(p: OnRampProfile | null | undefined, absWeek: number): string | null {
  if (!isOnRamp(p)) return null;
  if (absWeek <= 4)
    return "BEGINNER ON-RAMP, Push: 2 sessions a week, about 30 minutes, full body, simple movements. Never describe their week as 3 or 4 sessions or as long; the start is built to be approachable.";
  if (absWeek <= 8)
    return "BEGINNER ON-RAMP, Pull: 3 sessions a week, about 30 minutes, full body, simple movements.";
  if (absWeek <= 13) return "Finished the beginner on-ramp. Efficient: 3 sessions a week.";
  return null;
}
