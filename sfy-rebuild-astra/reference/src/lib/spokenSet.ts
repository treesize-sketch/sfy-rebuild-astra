// spokenSet.ts — the unit side of voice logging ("60 kilos for 5").
//
// /api/parse-set used to assume every spoken load was pounds. A member logging
// in kilograms who said "sixty for five" got 60 recorded in a pounds session,
// or, saying "sixty kilos", got 60 recorded as pounds anyway. The rule now: a
// load is in the session's unit unless the member names the other one, in which
// case it is converted into the session's unit before it reaches the box.

import { roundForUnit, fromLb, toLb, type WeightUnit } from "./weightUnits";

export interface SpokenSet {
  /** In the SESSION's unit, ready to drop into the weight box. */
  weight?: number;
  reps?: number;
  rpe?: number;
  bodyweight?: boolean;
  note?: string;
}

const KG = /\b(kg|kgs|kilo|kilos|kilogram|kilograms)\b/;
const LB = /\b(lb|lbs|pound|pounds)\b/;

/** The unit a member named out loud, or null when she didn't. */
export function spokenUnit(transcript: string): WeightUnit | null {
  const t = (transcript || "").toLowerCase();
  if (KG.test(t)) return "kg";
  if (LB.test(t)) return "lb";
  return null;
}

/** A load as said, expressed in the session's unit. */
export function inSessionUnit(value: number, said: WeightUnit | null, session: WeightUnit): number {
  if (!said || said === session) return value;
  return roundForUnit(fromLb(toLb(value, said), session), session);
}

/**
 * The regex fallback for when the model is down. Wrong is better than nothing
 * mid-set; the member can edit either field. A load must be at least 20 lb, or
 * 2 kg (a light dumbbell), so "for 8" is not read as an 8 lb load.
 */
export function fallbackSpokenSet(transcript: string, session: WeightUnit): SpokenSet {
  const out: SpokenSet = {};
  const t = (transcript || "").toLowerCase();
  const said = spokenUnit(t);
  const loadUnit = said ?? session;
  const withUnit = t.match(/\b(\d{1,4}(?:\.\d+)?)\s*(?:kg|kgs|kilos?|kilograms?|lb|lbs|pounds?)\b/);
  // Without a unit, the load is the first number that isn't a rep count
  // ("for 8", "x 8", "8 reps").
  const bare = [...t.matchAll(/\b(\d{1,4}(?:\.\d+)?)\b/g)].find((x) => {
    const before = t.slice(0, x.index).trimEnd();
    const after = t.slice((x.index ?? 0) + x[0].length);
    return !/(?:for|x|×)$/.test(before) && !/^\s*reps?\b/.test(after);
  });
  const m = withUnit ?? bare;
  if (m) {
    const w = Number(m[1]);
    const floor = loadUnit === "kg" ? 2 : 20;
    const ceil = loadUnit === "kg" ? 700 : 1500;
    if (w >= floor && w <= ceil) out.weight = inSessionUnit(w, said, session);
  }
  const rMatch = t.match(/(?:for|x|×)\s*(\d{1,3})\b/) || t.match(/\b(\d{1,2})\s*reps?\b/);
  if (rMatch) {
    const r = Number(rMatch[1]);
    if (r >= 1 && r <= 100) out.reps = r;
  }
  if (/\b(bw|bodyweight|body ?weight)\b/.test(t)) out.bodyweight = true;
  return out;
}
