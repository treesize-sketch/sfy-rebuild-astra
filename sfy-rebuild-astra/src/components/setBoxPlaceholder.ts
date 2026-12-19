// setBoxPlaceholder.ts — what the weight/reps inputs show when empty.
//
// Issue #59 (Marcella, 390px, Balance Efficient W2 Mon SA DB Snatch): prefixing
// the prior number with "last " truncated to "las" inside the 64px boxes and
// hid the digits she actually needed. Contract: prior numeric values only
// (or the unit hint). Never the word "last". Never prefill the input value
// (invariant 22 — a number that looks logged but wasn't gets recorded on Done).

import { unitLabel, type WeightUnit } from "@/lib/weightUnits";

export type SetBoxKind = "weight" | "reps";

export function setBoxPlaceholder(
  kind: SetBoxKind,
  last?: { weight?: string; reps?: string } | null,
  /** The session's unit: an empty weight box says "kg" for a kilogram member.
   *  `last.weight` must already be in this unit (EngineSession converts it). */
  unit: WeightUnit = "lb",
): string {
  if (kind === "weight") {
    const n = last?.weight?.trim();
    return n || unitLabel(unit);
  }
  const n = last?.reps?.trim();
  return n || "reps";
}
