// performanceStandards.ts — typed access to Derek's `performance_standards_v2.json`.
//
// The JSON is the curated source of truth (CLAUDE.md invariant 1: reference data
// comes from Derek's files, never from a model). It lives at
// `src/data/performanceStandards.json` and is a VERBATIM copy of the repo-root
// `performance_standards_v2.json` — to update it, replace the root file and
// re-copy. Do not hand-edit the copy.
//
// This module only types and reads. Every scoring RULE lives in
// performanceScoring.ts, so the contract is implemented in exactly one place.
//
// Dependency-free (no Firebase, no React) so pure tests can import it.

import RAW from "@/data/performanceStandards.json";

export type Sex = "male" | "female";

export interface Eligibility {
  age_min: number | null;
  age_max: number | null;
  bodyweight_required?: boolean;
  protocol_varies_by_sex?: boolean;
  celebration_eligible: boolean;
  celebration_block_reason?: string;
  requires_same_device?: boolean;
  sex_protocol?: Record<string, string>;
  protocol_enforcement?: string;
}

export interface MinimumDetectableChange {
  value: number;
  /** "pct_of_value" means the MDC is a fraction of the value, not an absolute. */
  unit: string;
  basis?: string;
  note?: string;
}

export interface Metric {
  label: string;
  unit: string;
  direction: string;
  tier: number;
  source: string;
  protocol: string;
  notes?: string;
  available_percentiles: number[];
  eligibility: Eligibility;
  minimum_detectable_change: MinimumDetectableChange;
  age_bands: string[];
  /** data[sex][ageBandLabel][percentileAsString] = raw value */
  data: Record<string, Record<string, Record<string, number>>>;
}

export interface SourceRef {
  label: string;
  citation: string;
  doi?: string;
  n?: number;
  population: string;
  tier?: number;
  peer_reviewed?: boolean;
}

interface Standards {
  schema_version: string;
  generated: string;
  sources: Record<string, SourceRef>;
  classification_bands: {
    acsm_six_band: { description: string; bands: { label: string; percentile_min: number; percentile_max: number }[] };
  };
  scoring_contract: Record<string, unknown>;
  metrics: Record<string, Metric>;
  derived_lift_ratios: { tier: number; celebration_eligible: boolean; warning: string };
  known_gaps: { no_norms_exist: string[]; recommended_response: string };
}

export const STANDARDS = RAW as unknown as Standards;

export type MetricId = string;

export function getMetric(id: MetricId): Metric | null {
  return STANDARDS.metrics[id] ?? null;
}

export function allMetricIds(): MetricId[] {
  return Object.keys(STANDARDS.metrics);
}

export const ACSM_BANDS = STANDARDS.classification_bands.acsm_six_band.bands;

/** The published source behind a metric, for the caveat line on tier-2 numbers. */
export function sourceFor(metric: Metric): SourceRef | null {
  return STANDARDS.sources[metric.source] ?? null;
}

// ---------------------------------------------------------------------------
// Age-band labels
// ---------------------------------------------------------------------------
// Labels come in three shapes: "20-29", "80+", and (grip) "95-99" alongside
// "100+". NOTE: `age_bands` is NOT sorted in the source data — grip_strength
// lists "100+" FIRST. Anything that walks bands in order (age-equivalence
// especially) must sort by parsed minimum age, never trust array order.

export interface ParsedBand {
  label: string;
  min: number;
  /** Infinity for open-ended bands like "80+". */
  max: number;
}

export function parseBand(label: string): ParsedBand | null {
  const plus = /^(\d+)\+$/.exec(label);
  if (plus) return { label, min: Number(plus[1]), max: Infinity };
  const range = /^(\d+)\s*-\s*(\d+)$/.exec(label);
  if (range) return { label, min: Number(range[1]), max: Number(range[2]) };
  return null;
}

/** A metric's bands, parsed and sorted youngest-first. Invalid labels dropped. */
export function sortedBands(metric: Metric): ParsedBand[] {
  return metric.age_bands
    .map(parseBand)
    .filter((b): b is ParsedBand => b !== null)
    .sort((a, b) => a.min - b.min);
}

/** Breakpoints for one sex/band, sorted by percentile. Null if absent. */
export function breakpointsFor(
  metric: Metric,
  sex: Sex,
  bandLabel: string
): { percentile: number; value: number }[] | null {
  const table = metric.data?.[sex]?.[bandLabel];
  if (!table) return null;
  const points = Object.entries(table)
    .map(([p, v]) => ({ percentile: Number(p), value: Number(v) }))
    .filter((p) => isFinite(p.percentile) && isFinite(p.value))
    .sort((a, b) => a.percentile - b.percentile);
  return points.length ? points : null;
}
