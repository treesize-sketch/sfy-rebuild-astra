// prRules.ts — PR-eligibility rules, DEPENDENCY-FREE (no Firebase, no React)
// so pure modules (equipmentTier, tests) can import them without dragging in
// the client SDK. prs.ts re-exports everything here for existing callers.
//
// Two kinds of PR:
//  - Weight PRs (Epley e1rm) — the classic path in prs.ts.
//  - Rep PRs — most reps in a single set at bodyweight (weight left blank).
//    This is the HIGH_REP_PR_SPEC idea applied to the equipment tiers: a
//    home/bodyweight member's subbed lifts are THEIR OWN lifts with their own
//    PR history ("Push-Up (reps): 23"), never mapped onto the barbell lift.
//    Stored under a suffixed key so weighted history is never contaminated.

/** Movements that are NEVER PR-tracked — mirror of HIGH_REP_PR_SPEC "never
 * eligible" + Derek's standing rules. Banded work (tension is inconsistent),
 * horizontal pulls / rows (form gives out before the muscle), and pure
 * accessory holds / raises / carries. NOTE: isolation ARM work (curls, tricep
 * extensions, pushdowns) IS PR-eligible per the spec, so it is deliberately NOT
 * excluded here. */
export const NEVER_PR: RegExp[] = [
  /\bband(ed)?\b/i,
  /\brow\b/i,
  /\blateral raise\b/i,
  /\bplate raise\b/i,
  /\btriple raise\b/i,
  /\bcalf raise\b/i,
  /\bwoodchop\b/i,
  /\bcarry\b/i,
  /\bplank\b/i,
  /\bcrunch\b/i,
  /\bhollow hold\b/i,
  /\bpallof\b/i,
  /\bface pull\b/i,
];

/** True when an exercise name is allowed to hold a PR (not a spec "never" case). */
export function isTrackedPRName(name: string): boolean {
  return !NEVER_PR.some((re) => re.test(name || ""));
}

/** Suffix that namespaces rep-PR records ("Push-Up (reps)") away from weight PRs. */
export const REP_PR_SUFFIX = " (reps)";

// Bodyweight movements where "most reps in a set" is a meaningful PR. Kept
// deliberately narrow so a gym member who forgets to type a weight doesn't
// mint junk records ("Bench Press (reps)"). Matches every rung name of the
// equipmentTier ladders (incline/knee/feet-elevated variants included).
const REP_PR_NAMES: RegExp[] = [
  /push-?up/i,        // Push-Up, Incline/Knee/Feet-Elevated/Archer, Pike Push-Up
  /pull-?up/i,
  /chin-?up/i,
  /\bsplit squat\b/i, // Split Squat, Bulgarian Split Squat (bodyweight)
  /\bchair squat\b/i,
  /\bhip thrust\b/i,  // Single-Leg Hip Thrust etc. (bodyweight)
  /\bglute bridge\b/i,
  /\bpistol\b/i,
];

/** True when a 0-weight set on this exercise should count as a rep-PR attempt. */
export function isRepPRName(name: string): boolean {
  return isTrackedPRName(name) && REP_PR_NAMES.some((re) => re.test(name || ""));
}

/** Storage key for an exercise's rep-PR record. */
export function repPRKey(name: string): string {
  return `${name}${REP_PR_SUFFIX}`;
}

/** True when a stored PR key is a rep-PR record. */
export function isRepPRKey(key: string): boolean {
  return (key || "").endsWith(REP_PR_SUFFIX);
}

/** Human display name for any stored PR key (strips the rep-PR suffix). */
export function displayPRName(key: string): string {
  return isRepPRKey(key) ? key.slice(0, key.length - REP_PR_SUFFIX.length) : key;
}

/** Estimated 1-rep max (Epley). Dependency-free; prs.ts `e1rm` is this. */
export function e1rmOf(weight: number, reps: number): number {
  if (!weight || !reps) return 0;
  return Math.round(weight * (1 + reps / 30));
}
