// cooperResults.ts — the 12-minute run/walk, entered on its card and compared.
//
// Derek, 2026-10-11: the Week 22 test "needs to be entered and used to
// calculate rough vo2 max and compare to initial test at week 0!" Until now the
// Cooper card was a tick box: the member wrote the distance down somewhere and
// the app never saw it.
//
// The conversion is `cooperVO2` (invariant 14): Derek's formula, on foot only,
// with the distance guard. The comparison uses the standards file's minimum
// detectable change through `meetsMDC` (invariant 13), so a 1-point wobble is
// "about the same", never a win or a loss.
//
// Readings live on the profile (`UserProfile.cooperResults`), one per test,
// tagged with the program week it belongs to. Nothing is overwritten except a
// same-week correction made within a few days. A second cycle's Week 22 is a
// new reading, not an edit of the first.
//
// Dependency-free (no Firebase, no React) so pure tests can import it.

import { cooperVO2, toMetres, type DistanceUnit, type VO2Refusal } from "./vo2Estimate";
import { getMetric } from "./performanceStandards";
import { meetsMDC } from "./performanceScoring";

export interface CooperResult {
  /** Program week the test belongs to: 0 (starting line) or 22 (retest). */
  week: number;
  /** As entered, in `unit`. */
  distance: number;
  unit: DistanceUnit;
  /** ml/kg/min from `cooperVO2`, one decimal. */
  vo2max: number;
  /** ISO timestamp of the entry. */
  recordedAt: string;
}

/** A correction to the same week's reading inside this window replaces it. */
const EDIT_WINDOW_DAYS = 5;

export type CooperEntryOutcome =
  | { ok: true; result: CooperResult }
  | { ok: false; refusal: VO2Refusal | "not_a_number" };

/** Turn what the member typed into a reading, or say why not. */
export function cooperEntry(input: {
  week: number;
  distance: string | number;
  unit: DistanceUnit;
  nowIso: string;
}): CooperEntryOutcome {
  const distance = typeof input.distance === "number" ? input.distance : Number(String(input.distance).trim().replace(",", "."));
  if (!isFinite(distance) || distance <= 0) return { ok: false, refusal: "not_a_number" };
  // The card is the run/walk on foot. Walking is on foot too: Cooper is about
  // ground covered in 12 minutes, which is what the guard checks.
  const est = cooperVO2({ distance, unit: input.unit, modality: "run", durationMinutes: 12 });
  if (est.vo2max == null) return { ok: false, refusal: est.refusal ?? "distance_implausible" };
  return {
    ok: true,
    result: { week: input.week, distance, unit: input.unit, vo2max: est.vo2max, recordedAt: input.nowIso },
  };
}

/**
 * The Week 0 reading to sit beside `current`. One recorded before it wins
 * (that is the test order). If the only Week 0 was typed in afterwards —
 * the distance they wrote down, added from this card — that one still counts.
 * A later correction never replaces an earlier Week 0: `latestCooper`'s
 * `before` bound already keeps the earlier one.
 */
export function baselineCooper(
  results: readonly CooperResult[] | undefined,
  current: CooperResult | null
): CooperResult | null {
  return (
    latestCooper(results, 0, current ? { before: current.recordedAt } : undefined) ??
    latestCooper(results, 0)
  );
}

/**
 * The member's most recent reading for one program week, or null.
 * `since` / `before` (ISO) bound it to one cycle: a second cycle's Week 22
 * card must not show the first cycle's reading as today's, and the Week 0 it
 * compares against must come before it.
 */
export function latestCooper(
  results: readonly CooperResult[] | undefined,
  week: number,
  bounds?: { since?: string; before?: string }
): CooperResult | null {
  let best: CooperResult | null = null;
  for (const r of results ?? []) {
    if (r?.week !== week || typeof r.vo2max !== "number") continue;
    if (bounds?.since && r.recordedAt < bounds.since) continue;
    if (bounds?.before && r.recordedAt >= bounds.before) continue;
    if (!best || r.recordedAt > best.recordedAt) best = r;
  }
  return best;
}

/** Add a reading. A same-week entry from the last few days is a correction and replaces it. */
export function saveCooper(results: readonly CooperResult[] | undefined, next: CooperResult): CooperResult[] {
  const list = [...(results ?? [])];
  const prev = latestCooper(list, next.week);
  if (prev) {
    const days = (Date.parse(next.recordedAt) - Date.parse(prev.recordedAt)) / 86400000;
    if (isFinite(days) && days >= 0 && days <= EDIT_WINDOW_DAYS) {
      return list.map((r) => (r === prev ? next : r));
    }
  }
  list.push(next);
  return list;
}

export interface CooperComparison {
  baseline: CooperResult;
  current: CooperResult;
  /** current − baseline, ml/kg/min, one decimal. */
  delta: number;
  /** "up"/"down" only past the minimum detectable change. */
  verdict: "up" | "same" | "down";
}

export function compareCooper(baseline: CooperResult | null, current: CooperResult | null): CooperComparison | null {
  if (!baseline || !current) return null;
  const metric = getMetric("vo2max");
  const delta = Math.round((current.vo2max - baseline.vo2max) * 10) / 10;
  let verdict: CooperComparison["verdict"] = "same";
  if (metric) {
    if (meetsMDC(metric, baseline.vo2max, current.vo2max)) verdict = "up";
    else if (meetsMDC(metric, current.vo2max, baseline.vo2max)) verdict = "down";
  }
  return { baseline, current, delta, verdict };
}

/** "1.4 mi", "2.25 km", "2400 m". */
export function formatDistance(r: Pick<CooperResult, "distance" | "unit">): string {
  const n = r.unit === "m" ? Math.round(r.distance) : Math.round(r.distance * 100) / 100;
  return `${n} ${r.unit}`;
}

/** The standards file's VO2 minimum detectable change (2.5 today). */
export function vo2Mdc(): number {
  return getMetric("vo2max")?.minimum_detectable_change.value ?? 2.5;
}

/** One line under the reading. Plain, no hype, honest about noise. */
export function comparisonLine(c: CooperComparison): string {
  const was = `Week 0: ${formatDistance(c.baseline)}, VO2 max about ${c.baseline.vo2max}.`;
  if (c.verdict === "up") return `${was} You're up ${c.delta}. That's a real change, not a good day.`;
  if (c.verdict === "down") return `${was} Lower today. One test is one day: sleep, heat and the course all move it.`;
  return `${was} About the same. A change under ${vo2Mdc()} is normal day-to-day variation.`;
}

/** What to say when the number can't be used. */
export function refusalLine(refusal: VO2Refusal | "not_a_number"): string {
  if (refusal === "not_a_number") return "Enter the distance as a number, like 1.2.";
  return "That doesn't look like 12 minutes on foot. Check the number and the unit.";
}

/** Metres, for anything that needs one scale. */
export function cooperMetres(r: Pick<CooperResult, "distance" | "unit">): number {
  return toMetres(r.distance, r.unit);
}

/** Segment id of the 12-minute run/walk card (classicSegments `task-<slug>`). */
export const COOPER_TASK_ID = "task-cooper-12-minute-run-or-walk";
