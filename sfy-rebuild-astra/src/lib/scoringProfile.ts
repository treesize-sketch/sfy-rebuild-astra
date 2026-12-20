// scoringProfile.ts — can we score this member at all, and if not, what's missing?
//
// The norm tables need three things the app didn't collect before 2026-08-04:
// exact age, sex, and bodyweight at the time of the test. This module is the one
// place that resolves them and the one place that decides "not enough to score" —
// so no surface can accidentally half-score someone.
//
// ---------------------------------------------------------------------------
// WHY BIRTH YEAR, NOT AN AGE BAND
// ---------------------------------------------------------------------------
// `UserProfile.ageBand` (under30 / 30-44 / 45-64 / 65+) cannot resolve a metric
// band. The tables use their own brackets and they don't line up: our "45-64"
// spans two VO2 bands and four grip bands. You cannot resolve an age band from
// an age band, which is why this is a new field rather than a derivation.
//
// Birth year (not full date of birth) is deliberate: it's one number, it's the
// least intrusive thing that works, and the residual error is harmless here.
// Before their birthday a member reads one year older than they are, which
// places them in an older — and therefore slightly easier — band for up to a
// year. That cannot manufacture a celebration, because `celebrationFor` rebases
// every comparison into the current band before comparing (SILENT_REBASELINE).
// The worst case is a percentile a point or two generous for part of a year.
//
// ---------------------------------------------------------------------------
// SEX, AND THE FALLBACK THE CONTRACT DEMANDS
// ---------------------------------------------------------------------------
// `scoring_contract.input_requirements.sex` says: "These tables are sex-stratified
// as published (male/female). If the app supports other values, decide the
// fallback explicitly rather than defaulting silently."
//
// The explicit decision: `prefer_not_to_say` is offered, and it means NO
// percentile and NO celebration on any sex-stratified metric — which is all of
// them. Not a silent default to male. A member who chooses it keeps every other
// part of the app, including their own progression history and PRs. Said plainly
// on screen so the trade is theirs to make, not a surprise.
//
// Dependency-free (no Firebase, no React) so pure tests can import it.

import type { Sex } from "./performanceStandards";

export type SexAnswer = "male" | "female" | "prefer_not_to_say";

export interface ScoringProfileInput {
  birthYear?: number;
  sex?: SexAnswer;
  /** Current bodyweight in POUNDS (the app's unit at the input layer). */
  weight?: number;
  /** Bodyweight in pounds recorded AT THE TIME OF THE TEST, when available. */
  bodyweightAtTest?: number;
}

export type MissingInput = "birth_year" | "sex" | "bodyweight";

export interface ScoringProfile {
  age: number | null;
  sex: Sex | null;
  /** Pounds. Prefers the at-test value over the current one, per the contract. */
  bodyweightLb: number | null;
  /** Enough to score metrics that don't need bodyweight (VO2, push-ups). */
  canScoreBodyweightFree: boolean;
  /** Enough to score the 1RM ratio metrics too. */
  canScoreRatioMetrics: boolean;
  /** What to ask for, in the order worth asking. Empty when fully resolved. */
  missing: MissingInput[];
  /** True when the member actively declined, rather than simply not answering.
   * The UI must not nag in this case. */
  declinedSex: boolean;
}

const LB_PER_KG = 2.20462;

/** Plausible adult bodyweight in POUNDS. Outside this it's a kg/lb mix-up or a
 * typo, and coaching off a number wrong by 2.2x is worse than not coaching. */
function plausibleWeightLb(lb: number | undefined): number | null {
  if (typeof lb !== "number" || !isFinite(lb) || lb < 70 || lb > 500) return null;
  return lb;
}

export function toKg(lb: number): number {
  return lb / LB_PER_KG;
}

/** Age from birth year. Coarse by design — see the header. */
export function ageFromBirthYear(birthYear: number | undefined, now: Date = new Date()): number | null {
  if (typeof birthYear !== "number" || !isFinite(birthYear)) return null;
  const age = now.getFullYear() - Math.round(birthYear);
  // Reject impossible values rather than scoring a typo. 13 is below every
  // table's floor anyway; 110 is past the oldest band in the file.
  if (age < 13 || age > 110) return null;
  return age;
}

export function resolveScoringProfile(input: ScoringProfileInput, now: Date = new Date()): ScoringProfile {
  const age = ageFromBirthYear(input.birthYear, now);
  const declinedSex = input.sex === "prefer_not_to_say";
  const sex: Sex | null = input.sex === "male" || input.sex === "female" ? input.sex : null;
  const bodyweightLb = plausibleWeightLb(input.bodyweightAtTest) ?? plausibleWeightLb(input.weight);

  const missing: MissingInput[] = [];
  if (age == null) missing.push("birth_year");
  // Someone who declined is not "missing" an answer — they gave one.
  if (sex == null && !declinedSex) missing.push("sex");
  if (bodyweightLb == null) missing.push("bodyweight");

  const canScoreBodyweightFree = age != null && sex != null;

  return {
    age,
    sex,
    bodyweightLb,
    canScoreBodyweightFree,
    canScoreRatioMetrics: canScoreBodyweightFree && bodyweightLb != null,
    missing,
    declinedSex,
  };
}

/**
 * The 1RM-to-bodyweight ratio the strength tables are built on.
 * Unit-independent: lb/lb and kg/kg give the same ratio, so no conversion is
 * needed and none is done — converting would only add a rounding error.
 */
export function liftRatio(oneRepMax: number, bodyweight: number): number | null {
  if (!isFinite(oneRepMax) || !isFinite(bodyweight) || oneRepMax <= 0 || bodyweight <= 0) return null;
  return oneRepMax / bodyweight;
}

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

/** Why we're asking. Shown once, near the fields — never as a nag, and never
 * implying the app is worth less without them. */
export const WHY_WE_ASK =
  "These three let us compare your results to published standards for people your own age and sex. Everything else in the app works exactly the same without them, and you can leave any of them blank.";

export const SEX_DECLINED_NOTE =
  "No problem. Those charts are published separately for men and women, so we'll skip them and keep tracking you against your own history.";

/** One short line naming what's still needed, or null when nothing is. */
export function missingPrompt(profile: ScoringProfile): string | null {
  if (!profile.missing.length) return null;
  const labels: Record<MissingInput, string> = {
    birth_year: "your birth year",
    sex: "whether to use the men's or women's charts",
    bodyweight: "your bodyweight",
  };
  const parts = profile.missing.map((m) => labels[m]);
  const list =
    parts.length === 1 ? parts[0] : parts.length === 2 ? `${parts[0]} and ${parts[1]}` : `${parts[0]}, ${parts[1]} and ${parts[2]}`;
  return `Add ${list} in Settings and we can put your results on the age charts.`;
}
