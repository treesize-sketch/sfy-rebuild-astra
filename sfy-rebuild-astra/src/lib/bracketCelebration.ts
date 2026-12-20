// bracketCelebration.ts — the glue between a logged PR and the norm tables.
//
// Given a set the member just logged, decide whether it earns a bracket
// celebration. This is the ONLY thing the Workout tab calls; everything hard
// lives behind it:
//
//   exerciseVideos.demoSlugFor   → what movement is this, really
//   exerciseMetricMap            → which table (if any) does it score against
//   scoringProfile               → do we know enough about this member
//   performanceScoring           → the normative contract
//
// Kept dependency-free of Firebase/React so it can be unit-tested whole.

import { demoSlugFor } from "./exerciseVideos";
import { metricForSlug } from "./exerciseMetricMap";
import { resolveScoringProfile, liftRatio, type SexAnswer } from "./scoringProfile";
import { celebrationFor, type Celebration, type CelebrationHistory } from "./performanceScoring";
import { getMetric } from "./performanceStandards";

export interface LiftAttempt {
  /** Authored exercise name as it appears in the session. */
  exercise: string;
  /** Estimated 1RM for this set, in POUNDS (prs.e1rm). */
  e1rm: number;
  /** The member's previous best on this lift, if any. */
  previous?: {
    e1rm: number;
    date: string;
    /** Bodyweight in pounds AT THAT TIME. Without it we cannot compare ratios. */
    bodyweightLb?: number;
    /** Their age when they set it — needed to detect an age-band crossing. */
    age?: number;
  };
}

export interface MemberScoringFields {
  birthYear?: number;
  sex?: SexAnswer;
  weight?: number;
  trainingStatus?: "sedentary" | "light" | "moderate" | "serious";
}

/**
 * Returns a celebration, or null. Null is the overwhelmingly common answer and
 * that is correct: only three lifts in the whole program have published norms
 * (squat, bench, deadlift), and the member has to know their age, sex and
 * bodyweight for the ratio to mean anything.
 *
 * Silence is never an error here. The ordinary PR confetti still fires — this
 * is an extra layer on top, not a replacement for it.
 */
export function bracketCelebrationFor(input: {
  attempt: LiftAttempt;
  member: MemberScoringFields;
  history?: CelebrationHistory;
  now?: Date;
}): Celebration | null {
  const now = input.now ?? new Date();
  const { attempt, member } = input;

  // 1. What movement is this? Identity comes from Derek's own alias table, so
  //    "Bench Press" and "Barbell Bench Press" cannot score differently, and a
  //    movement he never programmed has no slug and so never scores at all.
  const slug = demoSlugFor(attempt.exercise);
  const metricId = metricForSlug(slug, member.trainingStatus);
  if (!metricId) return null;

  const metric = getMetric(metricId);
  if (!metric) return null;

  // 2. Do we know enough about the member?
  const profile = resolveScoringProfile(
    { birthYear: member.birthYear, sex: member.sex, weight: member.weight },
    now
  );
  if (!profile.canScoreRatioMetrics || profile.age == null || profile.sex == null || profile.bodyweightLb == null) {
    return null;
  }

  // 3. Build the ratio. All three strength tables are 1RM-to-bodyweight, and the
  //    ratio is unit-independent so pounds over pounds is exactly right.
  const currentRatio = liftRatio(attempt.e1rm, profile.bodyweightLb);
  if (currentRatio == null) return null;

  // 4. The prior must use the bodyweight recorded AT THAT TIME. The contract is
  //    explicit that recomputing an old lift against today's bodyweight
  //    "fabricates progress or erases it" — someone who lost 15 lb would appear
  //    to have got stronger without touching a barbell. If we didn't store it,
  //    we have no honest comparison, so we don't make one.
  const prev = attempt.previous;
  if (!prev || prev.bodyweightLb == null) return null;
  const priorRatio = liftRatio(prev.e1rm, prev.bodyweightLb);
  if (priorRatio == null) return null;

  return celebrationFor({
    current: { metricId, value: currentRatio, age: profile.age, sex: profile.sex },
    prior: {
      value: priorRatio,
      date: prev.date,
      // Fall back to today's age only if we never stored one; the rebaseline
      // logic then simply finds no crossing, which is the conservative outcome.
      age: prev.age ?? profile.age,
    },
    history: input.history,
    now: now.toISOString(),
  });
}

/** Why a lift produced no bracket result — for the "what's missing" nudge, and
 * for debugging. Never shown verbatim to a member. */
export type NoScoreReason =
  | "movement_has_no_norms"
  | "member_details_missing"
  | "no_prior_bodyweight"
  | "no_prior_result";

export function noScoreReason(input: {
  attempt: LiftAttempt;
  member: MemberScoringFields;
  now?: Date;
}): NoScoreReason | null {
  const now = input.now ?? new Date();
  const slug = demoSlugFor(input.attempt.exercise);
  if (!metricForSlug(slug, input.member.trainingStatus)) return "movement_has_no_norms";

  const profile = resolveScoringProfile(
    { birthYear: input.member.birthYear, sex: input.member.sex, weight: input.member.weight },
    now
  );
  if (!profile.canScoreRatioMetrics) return "member_details_missing";
  if (!input.attempt.previous) return "no_prior_result";
  if (input.attempt.previous.bodyweightLb == null) return "no_prior_bodyweight";
  return null;
}
