// weightUnits.ts — pounds or kilograms, chosen by the member.
//
// A new member canceled in October 2026 partly because she "couldn't record
// anything in kilograms": every weight box said "lbs", the PR sheet said "lb",
// and the voice parser assumed pounds. This module is the one place that knows
// how the two units relate. Pure and Firebase-free, like prRules.ts.
//
// Three rules hold the data honest:
//  1. A logged set is stored EXACTLY as typed. The session document carries the
//     unit it was logged in (`weightUnit`), and a document without one is
//     pounds, because every document written before this existed was. No stored
//     number is ever rewritten, so a later change of preference cannot quietly
//     reinterpret an old session.
//  2. PR records stay in POUNDS. e1rm, bracket celebrations and the bodyweight
//     ratio (invariant 13) all compare against pound-denominated history, so a
//     kilogram set is converted once, on the way in. The number she typed rides
//     along as `entered` so the sheet can show "20 kg", not "19.96 kg".
//  3. Conversion only ever happens for DISPLAY or COMPARISON, never on a value
//     a member will save.

export type WeightUnit = "lb" | "kg";

export const LB_PER_KG = 2.20462;

/** Anything that isn't exactly "kg" is pounds — the app's unit before this. */
export function normalizeUnit(u: unknown): WeightUnit {
  return u === "kg" ? "kg" : "lb";
}

export function toLb(value: number, unit: WeightUnit): number {
  return unit === "kg" ? value * LB_PER_KG : value;
}

export function fromLb(lb: number, unit: WeightUnit): number {
  return unit === "kg" ? lb / LB_PER_KG : lb;
}

/** Plates come in 2.5 lb and 1.25 kg steps, but nobody reads a reference to
 *  that precision: whole pounds, half kilograms. */
export function roundForUnit(value: number, unit: WeightUnit): number {
  return unit === "kg" ? Math.round(value * 2) / 2 : Math.round(value);
}

/** Shown in an empty weight box and after a number: "lbs" / "kg". */
export function unitLabel(unit: WeightUnit): string {
  return unit === "kg" ? "kg" : "lbs";
}

/** Short form after a number: "lb" / "kg". */
export function unitShort(unit: WeightUnit): string {
  return unit === "kg" ? "kg" : "lb";
}

/**
 * Bodyweight is stored in pounds. The box shows it in the member's unit:
 * pounds exactly as stored, kilograms to one decimal. Blank for a missing
 * or zero value, same as the Settings field.
 */
export function formatBodyweightInput(lb: number | null | undefined, unit: WeightUnit): string {
  if (typeof lb !== "number" || !Number.isFinite(lb) || lb === 0) return "";
  if (unit === "kg") return String(Math.round(fromLb(lb, "kg") * 10) / 10);
  return String(lb);
}

/**
 * Pounds to store from a bodyweight box. `undefined` clears it. `null` means
 * the text isn't a number, so the caller must not write.
 */
export function bodyweightLbFromInput(text: string, unit: WeightUnit): number | undefined | null {
  const t = text.trim();
  if (t === "") return undefined;
  const n = Number(t);
  if (!Number.isFinite(n)) return null;
  if (unit === "kg") return Math.round(toLb(n, "kg") * 10) / 10;
  return n;
}

/** A pound value shown in the member's unit, rounded for reading: "44 lb", "20 kg". */
export function displayLoad(lb: number, unit: WeightUnit): string {
  return `${roundForUnit(fromLb(lb, unit), unit)} ${unitShort(unit)}`;
}

/** Number part of a typed weight. "BW" and "" are 0. */
export function parseLoad(typed: string | number | undefined): number {
  if (typeof typed === "number") return isFinite(typed) ? typed : 0;
  const m = String(typed ?? "").match(/[\d.]+/);
  return m ? parseFloat(m[0]) || 0 : 0;
}

/**
 * A logged weight, re-expressed in another unit for a reference (the "last
 * time" placeholder). Same unit, or nothing numeric to convert ("BW", ""):
 * returned untouched, character for character.
 */
export function convertTyped(typed: string, from: WeightUnit, to: WeightUnit): string {
  if (from === to) return typed;
  const n = parseLoad(typed);
  if (!n) return typed;
  return String(roundForUnit(fromLb(toLb(n, from), to), to));
}

const typedWeight = (w: unknown) => typeof w === "string" && w.trim() !== "";

/** True when any set in a stored session has a weight typed into it, in the
 *  current segments shape or the legacy top-level `exercises` one. Legacy logs
 *  are ClassicExercise[] (weights on `sets[].weight`, which is what
 *  mergeSavedExercises reads); some very early ones carry a flat `weight`. */
export function hasLoggedWeight(data: unknown): boolean {
  const legacy = (data as { exercises?: unknown })?.exercises;
  if (Array.isArray(legacy)) {
    for (const e of legacy as { weight?: unknown; sets?: unknown }[]) {
      if (typedWeight(e?.weight)) return true;
      if (Array.isArray(e?.sets) && (e.sets as { weight?: unknown }[]).some((s) => typedWeight(s?.weight))) return true;
    }
  }
  const segs = (data as { segments?: unknown })?.segments;
  if (!Array.isArray(segs)) return false;
  for (const seg of segs as Record<string, unknown>[]) {
    if (!seg) continue;
    const lifts: unknown[] = [];
    if (Array.isArray(seg.exercises)) lifts.push(...(seg.exercises as unknown[]));
    if (seg.a) lifts.push(seg.a);
    if (seg.b) lifts.push(seg.b);
    for (const lift of lifts as { sets?: { weight?: unknown }[] }[]) {
      if (!Array.isArray(lift?.sets)) continue;
      if (lift.sets.some((s) => typeof s?.weight === "string" && s.weight.trim() !== "")) return true;
    }
  }
  return false;
}

/**
 * The unit a stored session's numbers are in, and therefore the unit any new
 * set on that day must be saved in.
 *  - Stamped → the stamp.
 *  - Not stamped but already holds a weight → pounds (written before units existed).
 *  - Nothing logged yet (or no document) → the member's current preference.
 */
export function sessionUnit(saved: unknown, preferred: WeightUnit): WeightUnit {
  const stamp = (saved as { weightUnit?: unknown } | null | undefined)?.weightUnit;
  if (stamp === "kg" || stamp === "lb") return stamp;
  if (saved && hasLoggedWeight(saved)) return "lb";
  return preferred;
}

/**
 * Starting unit for an account that has never chosen one. The United States is
 * the only large market that lifts in pounds, so a US English browser starts
 * there and everyone else starts in kilograms. Always changeable in Settings.
 */
export function defaultUnitForLocale(locale: string | undefined): WeightUnit {
  const l = (locale || "").toLowerCase();
  if (!l || l === "en" || l === "en-us" || l.startsWith("en-us") || l === "es-us") return "lb";
  return "kg";
}
