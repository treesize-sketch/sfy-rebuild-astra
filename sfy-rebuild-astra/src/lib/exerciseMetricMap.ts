// exerciseMetricMap.ts — which of Derek's lifts score against which norm table.
//
// This is `exercise_id_map` from `performance_standards_v2.json`, which ships
// empty with `status` blocked. SPOTTER_SCORING_HANDOFF.md lists it as blocked on
// Derek; it isn't, quite — the app's canonical movement vocabulary is already in
// the repo, so this is a draft he approves rather than a list he writes.
//
// ⚠️ AWAITING DEREK'S APPROVAL. Every judgement call is marked ❓ below. The
// safe direction is always `progression_only` (track the number, no percentile,
// no celebration), which is what unmapped movements get by default per the
// JSON's own `default_for_unmapped`.
//
// ---------------------------------------------------------------------------
// WHY THE KEY IS A DEMO SLUG
// ---------------------------------------------------------------------------
// Movement identity in this app already has exactly one curated source: the
// alias table in `exerciseVideos.ts`, resolved by `demoSlugFor()`. That was the
// fix for the clap-push-up bug on 2026-08-02 — the declined-movement guard now
// uses it precisely because it is Derek's own "these are the same exercise"
// judgement rather than an invented synonym list. Keying the metric map the same
// way means "Bench Press", "Barbell Bench Press" and "BB Bench Press" cannot
// score differently, and a movement Derek never programmed has no slug and so
// can never accidentally acquire a percentile.
//
// Dependency-free (no Firebase, no React) so pure tests can import it.

import type { MetricId } from "./performanceStandards";

/** How a movement relates to a scored metric. */
export type ScoringMode =
  | "direct" // the lift IS the tabulated lift
  | "progression_only"; // track raw progress; no percentile, no celebration

export interface MetricMapping {
  mode: ScoringMode;
  /** Only meaningful when mode is "direct". */
  metric?: MetricId;
  /** For lifts where the right table depends on how trained the member is. */
  metricIfTrained?: MetricId;
  /** Short reason, kept so a future reader can audit the call without the JSON. */
  note: string;
  /** True where this is my reading rather than something Derek stated. */
  needsDerek?: boolean;
}

// ---------------------------------------------------------------------------
// The map
// ---------------------------------------------------------------------------
// Only THREE lifts are scoreable, and that is not a gap in this file — it is
// what the evidence base contains. `known_gaps.no_norms_exist` in the standards
// JSON explicitly covers overhead press, pull-up/chin-up, rows, lunges/split
// squats/step-ups, leg press, curls and carries. Derived ratios exist for some
// of them but carry `celebration_eligible: false`, so they stay out.

export const EXERCISE_METRIC_MAP: Record<string, MetricMapping> = {
  // ---- scoreable ---------------------------------------------------------
  "back-squat": {
    mode: "direct",
    metric: "back_squat_1rm",
    note: "Tier 2 (powerlifting population) — percentile must carry the population caveat. The standards file's own default map recommends 'back_squat_1rm with heavy caveat, or personal-progression only' for under-60s, and chair_stand_30s for 60+.",
  },
  "full-squat": {
    mode: "direct",
    metric: "back_squat_1rm",
    note: "❓ Full-depth back squat scored against the back squat table. Same lift, greater depth — so if anything this UNDER-scores the member, which is the safe direction to be wrong in.",
    needsDerek: true,
  },
  "bench-press": {
    mode: "direct",
    metric: "bench_press_ratio_general",
    metricIfTrained: "bench_press_1rm_powerlifting",
    note: "❓ Two tables exist. The file's default map says general users → bench_press_ratio_general (tier 1, Cooper), trained users → the powerlifting table (tier 2). I route on UserProfile.trainingStatus === 'serious'. That threshold is my call.",
    needsDerek: true,
  },
  "full-depth-bench-press": {
    mode: "direct",
    metric: "bench_press_ratio_general",
    metricIfTrained: "bench_press_1rm_powerlifting",
    note: "❓ Same reasoning as bench-press.",
    needsDerek: true,
  },
  deadlift: {
    mode: "direct",
    metric: "deadlift_1rm",
    note: "Tier 2 (powerlifting population) — percentile must carry the population caveat.",
  },

  // ---- deliberately NOT scored ------------------------------------------
  "pin-squat": {
    mode: "progression_only",
    note: "Partial range of motion. A pin squat 1RM is not comparable to a full squat 1RM and would inflate the percentile.",
  },
  "pin-bench": {
    mode: "progression_only",
    note: "Partial range of motion — same reasoning as pin-squat.",
  },
  "close-grip-bench": {
    mode: "progression_only",
    note: "❓ A bench variation with no published norms. The file's derived ratios cover incline but not close-grip, so there is nothing to derive from either.",
    needsDerek: true,
  },
  "seedman-deadlift": {
    mode: "progression_only",
    note: "❓ Paused/hybrid deadlift. Different execution from the competition deadlift the van den Hoek tables are built on, so I would not score it against them.",
    needsDerek: true,
  },
  "romanian-deadlift": {
    mode: "progression_only",
    note: "Tier 3 derived ratio only (0.6-0.7 of deadlift, 'low' confidence). Tier 3 is never celebratable per the contract.",
  },
  "front-squat": {
    mode: "progression_only",
    note: "Tier 3 derived ratio only (0.8-0.85 of back squat).",
  },
  "overhead-press": {
    mode: "progression_only",
    note: "In known_gaps.no_norms_exist. Tier 3 ratio from bench (0.6-0.66) exists but cannot celebrate. NOTE: this is the DRIVE block's emphasis lift, so Drive produces no bracket celebrations.",
  },
  "overhead-press-full": {
    mode: "progression_only",
    note: "Same as overhead-press.",
  },
  "barbell-hip-thrust": {
    mode: "progression_only",
    note: "In known_gaps. Tier 3 ratio from deadlift is 'very_low' confidence. Drive block's other emphasis lift.",
  },
  "pull-up": {
    mode: "progression_only",
    note: "In known_gaps.no_norms_exist — military and FitnessGram cutoffs are pass/fail, not percentiles. NOTE: this is the PULL block's emphasis lift.",
  },
  "bulgarian-split-squat": {
    mode: "progression_only",
    note: "In known_gaps (lunge/split squat/step-up). Balance block's territory.",
  },
  "box-step-up": { mode: "progression_only", note: "In known_gaps." },
  "push-press": { mode: "progression_only", note: "No norms; an explosive variant of a lift that has none either." },
  "leg-extension": { mode: "progression_only", note: "In known_gaps." },
  "leg-curl": { mode: "progression_only", note: "In known_gaps." },
  "nordic-leg-curls": { mode: "progression_only", note: "No norms." },
  "incline-db-press": { mode: "progression_only", note: "Tier 3 derived ratio only (0.8-0.85 of bench)." },
  "db-bench-press": {
    mode: "progression_only",
    note: "❓ Dumbbell pressing is not the barbell lift the tables measure, and the two are not reliably convertible. Home members therefore get progression tracking, not percentiles — worth Derek knowing, since it means the equipment tier changes what's scoreable.",
    needsDerek: true,
  },
  "goblet-squat": {
    mode: "progression_only",
    note: "❓ Same reasoning as db-bench-press — the home-tier squat substitute has no norms.",
    needsDerek: true,
  },

  // ---- push-ups: scoreable in principle, blocked on variant capture ------
  "push-up": {
    mode: "progression_only",
    note: "❓ push_ups IS a tier-1 metric (CSEP, ages 20-69), and the rep-PR path already records push-up reps. But the contract enforces protocol HARD: female results must be modified-knee or they must not be scored, and the app records no variant. Rather than score men and silently misreport women, this stays progression_only until a variant is captured. Flip to 'direct' the moment it is.",
    needsDerek: true,
  },
};

/** Metrics we cannot feed yet, and exactly what is missing. Kept in code so the
 * gap is visible to the next person rather than buried in a handoff doc. */
export const UNFED_METRICS: Record<string, string> = {
  vo2max:
    "UNBLOCKED 2026-08-04 — Derek supplied the Cooper conversion, implemented in cooperVO2.ts. PARTIAL by design: it only applies to a 12-minute test run on foot or a treadmill. The maintenance protocol lets members pick bike/rower/elliptical/ski-erg/swim and also offers a 20-minute time trial, and none of those convert — a bike covers ~3x the distance, which would hand a beginner a fabricated elite score. Those benchmarks stay personal-progression, which is what the protocol already treats them as.",
  grip_strength:
    "Needs kilograms on a dynamometer, and the same device every time. The app measures dead-hang SECONDS, which is grip endurance, not maximal force. Not convertible.",
  chair_stand_30s:
    "The table is 30 seconds counting reps, ages 60-94. The app's test is 5 reps counting seconds, all ages. Different test. Derek decided 2026-08-04 to leave the longevity battery alone, so this stays unfed.",
  push_ups: "See the push-up entry above — blocked on variant capture, not on data.",
};

/** Lookup by demo slug. Unmapped → progression_only, per the JSON's default. */
export function mappingForSlug(slug: string | null | undefined): MetricMapping {
  if (!slug) return { mode: "progression_only", note: "Unmapped movement — default per exercise_id_map.default_for_unmapped." };
  return (
    EXERCISE_METRIC_MAP[slug] ?? {
      mode: "progression_only",
      note: "Unmapped movement — default per exercise_id_map.default_for_unmapped.",
    }
  );
}

/**
 * The metric a lift should score against for THIS member, or null.
 * `trainingStatus` picks between the general and powerlifting bench tables.
 */
export function metricForSlug(
  slug: string | null | undefined,
  trainingStatus?: "sedentary" | "light" | "moderate" | "serious"
): MetricId | null {
  const m = mappingForSlug(slug);
  if (m.mode !== "direct") return null;
  if (m.metricIfTrained && trainingStatus === "serious") return m.metricIfTrained;
  return m.metric ?? null;
}

/** Every call in this file that is my reading rather than Derek's instruction. */
export function openQuestionsForDerek(): { slug: string; note: string }[] {
  return Object.entries(EXERCISE_METRIC_MAP)
    .filter(([, m]) => m.needsDerek)
    .map(([slug, m]) => ({ slug, note: m.note }));
}
