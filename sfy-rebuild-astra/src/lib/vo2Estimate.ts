// vo2Estimate.ts — turning what a member can actually measure into a VO2 max.
//
// Two sources, deliberately unequal:
//
//   1. COOPER 12-MINUTE RUN — a real performance test. Scoreable against the
//      charts, and celebration-eligible.
//   2. RESTING HEART RATE — a proxy, for members who can't or won't run.
//      Displayed, never celebrated. Reasons below, and they are not fussiness.
//
// FORMULAS SUPPLIED / APPROVED BY DEREK (curated data, CLAUDE.md invariant 1 —
// do not substitute a "better" equation without asking him):
//
//   Cooper (2026-08-04, Derek):
//       VO2max = (distance in metres − 504.9) / 44.73
//
//   RHR fallback — Uth, Sørensen, Overgaard & Pedersen (2004):
//       VO2max = 15.3 × HRmax / HRrest
//   with HRmax estimated by Tanaka et al. (2001):
//       HRmax = 208 − 0.7 × age
//   Tanaka rather than the familiar 220 − age: the latter has a known downward
//   bias in adults over 40, which is most of this audience, and would drag every
//   older member's estimate down with it.
//
// ---------------------------------------------------------------------------
// WHY THE RHR PATH NEVER CELEBRATES (decided 2026-08-04, reversible in one line)
// ---------------------------------------------------------------------------
// 1. IT RUNS HIGH. A 60-year-old man with a resting pulse of 60 scores 42.3.
//    His age band's median is 31.0 and its 75th percentile is 36.7 — so a
//    perfectly ordinary man would be told he has the engine of a 30-year-old on
//    the strength of a pulse reading. Uth was validated on healthy TRAINED men;
//    it overestimates in the untrained, which is who this fallback is for.
// 2. ITS NOISE EXCEEDS THE MDC. Five beats of ordinary drift — sleep, caffeine,
//    a cold, stress, dehydration, wrist sensor vs fingers — moves the estimate
//    about 3.2 ml/kg/min at age 60. The standards file's minimum detectable
//    change for VO2 max is 2.5. Celebration-eligible, this would congratulate
//    people for a good night's sleep, which is precisely the failure the MDC
//    rule exists to prevent.
// 3. BETA BLOCKERS. They lower resting AND maximum heart rate together, so the
//    ratio the equation depends on collapses and the output is meaningless.
//    Rate-control medication is common in a 40+/65+ longevity audience, we do
//    not ask about medication, and we should not start in order to prop up a
//    proxy measurement.
//
// So the fallback gives a member who can't run the part that actually matters —
// seeing where they stand for their age — without ever inventing a milestone.
//
// SOURCES ARE NOT INTERCHANGEABLE. A Cooper result and an RHR estimate sit on
// different scales; switching between them mid-cycle would manufacture a jump.
// Comparisons across sources are blocked, exactly as the standards file blocks
// comparing results from two different dynamometers.
//
// Dependency-free (no Firebase, no React) so pure tests can import it.

/** Modalities the maintenance protocol offers for the benchmark. */
export type BenchmarkModality =
  | "run"
  | "treadmill"
  | "bike"
  | "rower"
  | "elliptical"
  | "ski_erg"
  | "swim";

/** Only these cover ground on foot, which is what Cooper was calibrated on. */
const FOOT_MODALITIES: readonly BenchmarkModality[] = ["run", "treadmill"];

/** Where a VO2 number came from. Never compare across two different values. */
export type VO2Source = "cooper_run" | "rhr_estimate";

export type DistanceUnit = "m" | "km" | "mi";

const METRES_PER: Record<DistanceUnit, number> = { m: 1, km: 1000, mi: 1609.344 };

export function toMetres(distance: number, unit: DistanceUnit): number {
  return distance * (METRES_PER[unit] ?? 1);
}

export type VO2Refusal =
  | "not_twelve_minutes"
  | "modality_not_on_foot"
  | "distance_implausible"
  | "rhr_implausible"
  | "age_implausible";

export interface VO2Estimate {
  /** ml/kg/min, or null when we refused to estimate. */
  vo2max: number | null;
  source: VO2Source | null;
  /** False for anything that must not drive a milestone. */
  celebrationEligible: boolean;
  refusal: VO2Refusal | null;
}

// ---------------------------------------------------------------------------
// 1. Cooper 12-minute run
// ---------------------------------------------------------------------------
//
// THE GUARD IS THE IMPORTANT PART. The formula assumes twelve minutes of
// running over ground, and two things in our own protocol will hand it
// something else:
//
//   • `vo2_maintenance_integration.md` lets the member pick their benchmark
//     modality — bike, rower, treadmill, elliptical, ski erg, swimming. A bike
//     covers roughly three times the distance of a run in the same twelve
//     minutes; fed through this equation that is a VO2 in the 90s. Not a small
//     error — a fabricated elite score handed to a beginner.
//   • The benchmark also offers a 20-minute time trial, which has no
//     distance-to-VO2 relationship of this shape at all.
//
// Bike and rower equations were considered on 2026-08-04 and REJECTED: the
// rower one produced ~1200 ml/kg/min on a real 2800 m row (human ceiling is
// about 90 — it was the ACSM running equation with distance substituted for
// speed), and the bike one was the ACSM cycling equation missing its constant,
// under-reading by 27-45% at the low power outputs most members ride at.

// Plausibility window for metres covered in 12 minutes on foot. ~800 m is a slow
// walk; below it the equation returns a VO2 under 7, which is not survivable and
// means the input is wrong. 5000 m in 12 minutes is faster than the world record,
// so above it we are certainly looking at a bike or a unit mix-up.
const MIN_METRES = 800;
const MAX_METRES = 5000;

export function cooperVO2(input: {
  distance: number;
  unit: DistanceUnit;
  modality: BenchmarkModality;
  /** Test duration in minutes. Cooper is 12; a 20-minute time trial is not it. */
  durationMinutes: number;
}): VO2Estimate {
  const no = (refusal: VO2Refusal): VO2Estimate => ({
    vo2max: null,
    source: null,
    celebrationEligible: false,
    refusal,
  });

  if (input.durationMinutes !== 12) return no("not_twelve_minutes");
  if (!FOOT_MODALITIES.includes(input.modality)) return no("modality_not_on_foot");

  if (!Object.hasOwn(METRES_PER, input.unit)) return no("distance_implausible");
  const metres = toMetres(input.distance, input.unit);
  if (!isFinite(metres) || metres < MIN_METRES || metres > MAX_METRES) return no("distance_implausible");

  const vo2 = (metres - 504.9) / 44.73; // Derek's formula.
  return { vo2max: round1(vo2), source: "cooper_run", celebrationEligible: true, refusal: null };
}

// ---------------------------------------------------------------------------
// 2. Resting-heart-rate fallback
// ---------------------------------------------------------------------------

/** Tanaka et al. 2001. Better than 220 − age for adults over 40. */
export function estimatedHRMax(age: number): number {
  return 208 - 0.7 * age;
}

// A resting pulse below 30 is either an elite endurance athlete or a
// mis-measurement, and above 120 is tachycardia, not a training marker. Refusing
// both is safer than scoring them.
const MIN_RHR = 30;
const MAX_RHR = 120;

export function rhrVO2(input: { restingHR: number; age: number }): VO2Estimate {
  const no = (refusal: VO2Refusal): VO2Estimate => ({
    vo2max: null,
    source: null,
    celebrationEligible: false,
    refusal,
  });

  if (!isFinite(input.age) || input.age < 18 || input.age > 100) return no("age_implausible");
  if (!isFinite(input.restingHR) || input.restingHR < MIN_RHR || input.restingHR > MAX_RHR) {
    return no("rhr_implausible");
  }

  const vo2 = 15.3 * (estimatedHRMax(input.age) / input.restingHR); // Uth 2004.
  return {
    vo2max: round1(vo2),
    source: "rhr_estimate",
    // Never. See the header — overestimates in the untrained, noisier than the
    // MDC, and invalid on beta blockers.
    celebrationEligible: false,
    refusal: null,
  };
}

/** True when two VO2 readings may legitimately be compared to each other. */
export function comparableSources(a: VO2Source | null, b: VO2Source | null): boolean {
  return a != null && b != null && a === b;
}

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

/** What to tell a member when we won't convert. Three of these four are OUR
 * constraint, not their mistake, and the wording never suggests otherwise. */
export function refusalMessage(refusal: VO2Refusal): string {
  switch (refusal) {
    case "modality_not_on_foot":
      return "We'll track this as your own benchmark rather than putting it on the age charts — those only hold for a 12-minute run or treadmill test. Your number against your last number is the one that matters here anyway.";
    case "not_twelve_minutes":
      return "Tracked as your own benchmark. The age charts are built on the 12-minute test specifically, so a time trial gets compared to your own history instead.";
    case "distance_implausible":
      return "That distance looks off for twelve minutes — worth a second look at the units. Saved either way.";
    case "rhr_implausible":
      return "That resting pulse reads outside the range we can work with. Take it again first thing tomorrow, before you're up and moving.";
    case "age_implausible":
      return "We need your age to put anything on the charts — it's in Settings whenever you want to add it.";
  }
}

/** The label that MUST accompany an RHR-derived figure wherever it appears.
 * It is an estimate from a pulse, not a test result, and the difference is the
 * whole reason it never celebrates. */
export const RHR_ESTIMATE_LABEL =
  "Estimated from your resting heart rate — a ballpark, not a test. Run the 12-minute benchmark when you're able and we'll use the real thing.";

/** One line, shown ONCE when a member picks their benchmark machine. Never
 * pushes the run: the protocol's own rule is pick what you'll stick with, and
 * consistency beats comparability. */
export const MODALITY_NOTE =
  "Any of these work — pick the one you'll actually come back to and stay with it. Worth knowing: the run and treadmill version is the one we can compare against age charts. The rest we track against your own history.";

/** True when this benchmark can produce a chart-comparable aerobic score. */
export function isScoreableBenchmark(modality: BenchmarkModality, durationMinutes: number): boolean {
  return FOOT_MODALITIES.includes(modality) && durationMinutes === 12;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
