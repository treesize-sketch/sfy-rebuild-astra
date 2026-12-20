// performanceScoring.ts — implementation of `scoring_contract` from Derek's
// `performance_standards_v2.json`.
//
// WHY THIS EXISTS (Derek, idea 8 of the Aug 3 brain dump): "if Spotter knows
// strength charts for the different lifts as well as VO2 norms, we could add a
// big celebration when a user moves up a bracket in anything."
//
// THE CONTRACT IS NORMATIVE. `scoring_contract.status` in the JSON says so, and
// where it conflicts with any prose note elsewhere in that file, the contract
// wins. This module is the ONLY place those rules are implemented — nothing
// downstream may re-derive a percentile or invent a trigger.
//
// The three rules that matter most, because all three are counter-intuitive and
// a naive implementation gets each of them wrong:
//
//   1. PERCENTILE IS NEVER THE TRIGGER. It is the backing number. Triggers, in
//      priority order: age-equivalence gain → category crossing → absolute
//      improvement above MDC. Highest-priority eligible trigger only, one per
//      metric per session.
//   2. SILENT_REBASELINE. Norms fall with age, so crossing into an older band
//      raises your percentile with no change in performance. Deltas are ALWAYS
//      computed inside one band; on a boundary crossing we recompute the stored
//      baseline against the NEW band using the OLD raw value and compare forward
//      from there. The displayed percentile may jump on a birthday. It must
//      never celebrate one.
//   3. MDC IS A FLOOR, NOT A ROUNDING RULE. Below it, a change is measurement
//      noise. No trigger of any tier may fire under it.
//
// Dependency-free (no Firebase, no React) so pure tests can import it.

import {
  getMetric,
  sortedBands,
  breakpointsFor,
  ACSM_BANDS,
  sourceFor,
  type Metric,
  type Sex,
  type MetricId,
} from "./performanceStandards";

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

export interface ScoreInput {
  metricId: MetricId;
  /** Raw result, already in the metric's own unit (metric units; ratios unitless). */
  value: number;
  /** Exact age in years at the time of the test. Not an age band. */
  age: number;
  sex: Sex;
  /** Protocol variant actually performed, when the metric cares (e.g. push-ups). */
  variant?: string;
  /** Dynamometer/device id, for metrics with requires_same_device. */
  deviceId?: string;
  /** True when the value came from a tier-3 derived ratio rather than a real test. */
  derived?: boolean;
}

/** Why a result could not be scored. Surfaced for debugging, never to a member. */
export type IneligibleReason =
  | "unknown_metric"
  | "age_out_of_range"
  | "no_table_for_sex"
  | "no_band"
  | "bad_value"
  | "protocol_mismatch";

export interface ScoreResult {
  metricId: MetricId;
  /** null when the result is untabulated — track raw progression only. */
  percentile: number | null;
  /** true when the value fell outside p5/p95 and was clamped. */
  clamped: "below" | "above" | null;
  /** ACSM six-band label, or null when there is no percentile. */
  category: string | null;
  /** The age band the result was scored against. */
  bandLabel: string | null;
  /** Youngest age whose median this result meets or beats, if any. */
  ageEquivalence: number | null;
  tier: number;
  /** Population caveat that MUST accompany a displayed tier-2 percentile. */
  populationCaveat: string | null;
  eligibleForCelebration: boolean;
  ineligibleReason: IneligibleReason | null;
}

// ---------------------------------------------------------------------------
// Band + percentile resolution
// ---------------------------------------------------------------------------

/** The band label for an age, or null when the age is outside the metric's range.
 * Contract: never extrapolate, never clamp to the nearest band. */
export function resolveAgeBand(metric: Metric, age: number): string | null {
  if (!isFinite(age)) return null;
  const { age_min, age_max } = metric.eligibility;
  if (age_min != null && age < age_min) return null;
  if (age_max != null && age > age_max) return null;
  for (const b of sortedBands(metric)) {
    if (age >= b.min && age <= b.max) return b.label;
  }
  return null;
}

export interface Percentile {
  percentile: number;
  clamped: "below" | "above" | null;
}

/** Linear interpolation between published breakpoints; clamp outside p5/p95.
 * All metrics in this file are higher_is_better; the direction field is honoured
 * anyway so a future lower-is-better table can't silently score backwards. */
export function percentileIn(metric: Metric, sex: Sex, bandLabel: string, value: number): Percentile | null {
  const points = breakpointsFor(metric, sex, bandLabel);
  if (!points || !isFinite(value)) return null;

  const lowerIsBetter = metric.direction === "lower_is_better";
  // Work in a space where bigger always means better, so one code path serves both.
  const pts = points.map((p) => ({ percentile: p.percentile, value: lowerIsBetter ? -p.value : p.value }));
  const v = lowerIsBetter ? -value : value;

  const first = pts[0];
  const last = pts[pts.length - 1];
  if (v <= first.value) return { percentile: first.percentile, clamped: "below" };
  if (v >= last.value) return { percentile: last.percentile, clamped: "above" };

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (v >= a.value && v <= b.value) {
      const span = b.value - a.value;
      const frac = span === 0 ? 0 : (v - a.value) / span;
      return { percentile: a.percentile + frac * (b.percentile - a.percentile), clamped: null };
    }
  }
  return null;
}

/** ACSM six-band label for a percentile, applied within one age/sex bracket. */
export function categoryForPercentile(percentile: number): string | null {
  const p = Math.max(0, Math.min(100, percentile));
  for (const b of ACSM_BANDS) {
    if (p >= b.percentile_min && p <= b.percentile_max) return b.label;
  }
  return null;
}

/**
 * The youngest age whose median (p50) this result meets or beats, for the
 * member's own sex — the number behind "your VO2 max now matches the median
 * 42-year-old". Returns null when the metric has fewer than three bands
 * (contract requirement) or the result doesn't reach any band's p50.
 *
 * Returns the MIDPOINT of the youngest qualifying band, not its floor: claiming
 * the floor ("matches a 20-year-old") overstates a result that only just clears
 * the 20-29 median. Open-ended bands ("80+") report their minimum.
 */
export function ageEquivalence(metric: Metric, sex: Sex, value: number): number | null {
  const bands = sortedBands(metric);
  if (bands.length < 3 || !isFinite(value)) return null;
  const lowerIsBetter = metric.direction === "lower_is_better";

  for (const b of bands) {
    const points = breakpointsFor(metric, sex, b.label);
    if (!points) continue;
    const median = points.find((p) => p.percentile === 50);
    if (!median) continue;
    const beats = lowerIsBetter ? value <= median.value : value >= median.value;
    if (beats) {
      return isFinite(b.max) ? Math.round((b.min + b.max) / 2) : b.min;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

/** Contract: female push-up results MUST be modified-knee. A standard-variant
 * female result is not scored against the female table and never celebrates. */
function protocolOk(metric: Metric, input: ScoreInput): boolean {
  const required = metric.eligibility.sex_protocol?.[input.sex];
  if (!required) return true;
  // No variant recorded → we cannot prove the protocol matched. Refuse to score
  // rather than assume. This is symmetric across sexes on purpose: guessing for
  // one sex and not the other would build a feature that works for half the
  // members and quietly misreports the other half.
  if (!input.variant) return false;
  return input.variant === required;
}

export function score(input: ScoreInput): ScoreResult {
  const metric = getMetric(input.metricId);
  const base: ScoreResult = {
    metricId: input.metricId,
    percentile: null,
    clamped: null,
    category: null,
    bandLabel: null,
    ageEquivalence: null,
    tier: metric?.tier ?? 0,
    populationCaveat: null,
    eligibleForCelebration: false,
    ineligibleReason: null,
  };

  if (!metric) return { ...base, ineligibleReason: "unknown_metric" };
  if (!isFinite(input.value) || input.value <= 0) return { ...base, ineligibleReason: "bad_value" };
  if (!metric.data?.[input.sex]) return { ...base, ineligibleReason: "no_table_for_sex" };
  if (!protocolOk(metric, input)) return { ...base, ineligibleReason: "protocol_mismatch" };

  const bandLabel = resolveAgeBand(metric, input.age);
  if (!bandLabel) return { ...base, ineligibleReason: "age_out_of_range" };

  const pct = percentileIn(metric, input.sex, bandLabel, input.value);
  if (!pct) return { ...base, bandLabel, ineligibleReason: "no_band" };

  const src = sourceFor(metric);
  // Tier 2 = published norms on a NON-general population. The caveat is not
  // optional decoration; the contract requires it wherever the percentile shows.
  const populationCaveat = metric.tier === 2 && src ? `Compared against ${src.population}.` : null;

  return {
    metricId: input.metricId,
    percentile: pct.percentile,
    clamped: pct.clamped,
    category: categoryForPercentile(pct.percentile),
    bandLabel,
    ageEquivalence: ageEquivalence(metric, input.sex, input.value),
    tier: metric.tier,
    populationCaveat,
    // Tier 3 derived values are estimation scaffolding and can never celebrate.
    eligibleForCelebration: metric.eligibility.celebration_eligible && !input.derived,
    ineligibleReason: null,
  };
}

// ---------------------------------------------------------------------------
// Celebration
// ---------------------------------------------------------------------------

export type TriggerId = "age_equivalence_gain" | "category_crossing" | "absolute_improvement";

const COOLDOWN_DAYS: Record<TriggerId, number> = {
  age_equivalence_gain: 90,
  category_crossing: 30,
  absolute_improvement: 0,
};

/** A previous result for the same metric, as stored. */
export interface PriorResult {
  value: number;
  /** ISO date of that test. */
  date: string;
  /** Age at the time of THAT test — needed to detect a band crossing. */
  age: number;
  /** Device used, for requires_same_device metrics. */
  deviceId?: string;
}

export interface CelebrationHistory {
  /** ISO date this trigger last fired for this metric, if ever. */
  lastFired?: Partial<Record<TriggerId, string>>;
  /** Category labels already celebrated, so each fires once per direction. */
  categoriesSeen?: string[];
}

export interface Celebration {
  trigger: TriggerId;
  metricId: MetricId;
  /** Short, member-facing. Never contains "AI" or any banned word (invariant 7). */
  headline: string;
  detail: string;
  /** The backing percentile, for the small print. Never the reason it fired. */
  percentile: number | null;
  populationCaveat: string | null;
}

function daysBetween(aIso: string, bIso: string): number {
  const a = new Date(aIso).getTime();
  const b = new Date(bIso).getTime();
  if (!isFinite(a) || !isFinite(b)) return Infinity;
  return Math.round((b - a) / 86400000);
}

/** Contract: MDC unit "pct_of_value" means a fraction of the prior value. */
export function meetsMDC(metric: Metric, prior: number, current: number): boolean {
  const mdc = metric.minimum_detectable_change;
  if (!Number.isFinite(prior) || !Number.isFinite(current)) return false;
  // Compare the decimal results at a common scale. Subtracting binary floats
  // can incorrectly reject exactly 5% (e.g. 1.5 to 1.575). No grace below MDC.
  const parts = [prior, current, mdc.value].map(value => {
    const [digits, exponent] = value.toExponential().split("e");
    return { coefficient: BigInt(digits.replace(".", "")),
      power: Number(exponent) - (digits.split(".")[1]?.length ?? 0) };
  });
  const places = Math.max(0, ...parts.map(p => -p.power));
  const scale = BigInt(10) ** BigInt(places);
  const [old, next, floor] = parts.map(p => p.coefficient * BigInt(10) ** BigInt(p.power + places));
  const change = metric.direction === "lower_is_better" ? old - next : next - old;
  return mdc.unit === "pct_of_value"
    ? change * scale >= (old < 0 ? -old : old) * floor
    : change >= floor;
}

/**
 * Decide whether a new result earns a celebration.
 *
 * SILENT_REBASELINE lives here: when the member has crossed an age band since
 * the prior test, the prior result is re-scored against the CURRENT band before
 * any comparison. So a birthday can move the displayed percentile but can never
 * manufacture a category crossing or an age-equivalence gain.
 */
export function celebrationFor(input: {
  current: ScoreInput;
  prior?: PriorResult;
  history?: CelebrationHistory;
  /** ISO date of the current test; defaults to now. */
  now?: string;
}): Celebration | null {
  const metric = getMetric(input.current.metricId);
  if (!metric) return null;

  const result = score(input.current);
  if (!result.eligibleForCelebration || result.percentile == null || !result.bandLabel) return null;

  const now = input.now ?? new Date().toISOString();
  const history = input.history ?? {};
  const prior = input.prior;
  if (!prior) return null; // Nothing to improve on. A first result is a baseline.

  // requires_same_device: two common dynamometers disagree by 3.5-4 kg, which is
  // most of the MDC. A device change makes the comparison meaningless.
  if (metric.eligibility.requires_same_device && prior.deviceId !== input.current.deviceId) return null;

  // --- SILENT_REBASELINE -------------------------------------------------
  // Whether or not the member crossed a band since the prior test, the prior RAW
  // value is re-scored in the CURRENT band, and that is the only baseline any
  // comparison below may use. Doing it unconditionally is the point: there is no
  // branch where a birthday takes a different code path and slips through.
  const rebased = percentileIn(metric, input.current.sex, result.bandLabel, prior.value);
  if (!rebased) return null;
  const priorPercentile = rebased.percentile;
  const priorCategory = categoryForPercentile(priorPercentile);
  const priorAgeEquiv = ageEquivalence(metric, input.current.sex, prior.value);

  // --- HARD BLOCK: below MDC is noise, whatever the percentile says --------
  if (!meetsMDC(metric, prior.value, input.current.value)) return null;

  const fired = (t: TriggerId): boolean => {
    const last = history.lastFired?.[t];
    if (!last) return false;
    return daysBetween(last, now) < COOLDOWN_DAYS[t];
  };

  const label = metric.label;

  // --- Priority 1: age-equivalence gain -----------------------------------
  if (
    result.ageEquivalence != null &&
    (priorAgeEquiv == null || result.ageEquivalence < priorAgeEquiv) &&
    !fired("age_equivalence_gain")
  ) {
    return {
      trigger: "age_equivalence_gain",
      metricId: input.current.metricId,
      headline: `Your ${label.toLowerCase()} now matches the median ${result.ageEquivalence}-year-old.`,
      detail: `That's a real shift — same test, same standards, and you've moved yourself into a younger bracket than last time.`,
      percentile: result.percentile,
      populationCaveat: result.populationCaveat,
    };
  }

  // --- Priority 2: category crossing --------------------------------------
  // Crossing is measured against the REBASED prior, so a birthday cannot cause
  // it. Fires once per category per direction.
  if (
    result.category &&
    priorCategory &&
    result.category !== priorCategory &&
    result.percentile > priorPercentile &&
    !(history.categoriesSeen ?? []).includes(result.category) &&
    !fired("category_crossing")
  ) {
    return {
      trigger: "category_crossing",
      metricId: input.current.metricId,
      headline: `You moved from ${priorCategory} into ${result.category} for your age group.`,
      detail: `${label} — measured against people your own age and sex.`,
      percentile: result.percentile,
      populationCaveat: result.populationCaveat,
    };
  }

  // --- Priority 3: absolute improvement (the floor) ------------------------
  // No cooldown. This is where beginners and older members will live, and it is
  // the trigger that always works even when percentile barely moves.
  const delta = Math.abs(input.current.value - prior.value);
  const unit = metric.unit === "reps" ? "reps" : metric.unit === "kg" ? "kg" : "";
  return {
    trigger: "absolute_improvement",
    metricId: input.current.metricId,
    headline: unit
      ? `${label} up ${round1(delta)} ${unit} since last time.`
      : `${label} up since last time.`,
    detail: `Same test, same conditions — that's progress you earned.`,
    percentile: result.percentile,
    populationCaveat: result.populationCaveat,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Contract rate limit: at most 2 celebrations across all metrics per session,
 * at most 1 per metric. Apply to the batch before anything renders. */
export function applyRateLimit(candidates: Celebration[]): Celebration[] {
  const PRIORITY: Record<TriggerId, number> = {
    age_equivalence_gain: 1,
    category_crossing: 2,
    absolute_improvement: 3,
  };
  const bestPerMetric = new Map<MetricId, Celebration>();
  for (const c of candidates) {
    const existing = bestPerMetric.get(c.metricId);
    if (!existing || PRIORITY[c.trigger] < PRIORITY[existing.trigger]) bestPerMetric.set(c.metricId, c);
  }
  return [...bestPerMetric.values()].sort((a, b) => PRIORITY[a.trigger] - PRIORITY[b.trigger]).slice(0, 2);
}
