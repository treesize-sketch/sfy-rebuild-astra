import type { Coordinates } from "@/stores/history";
import type { Tier } from "./sessionPlan";

// v26 adds slot metadata, open targets, corrected doses and guided warmup notes.
export function sessionCacheKey(day: Coordinates, options: {
  tier: Tier; equipmentTier: string; regressionsOn: boolean; onRamp: boolean;
}) {
  return "sfy_sess_v26_" + day.block + "_w" + day.week + "_d" + day.dayId +
    "_" + options.tier + (options.regressionsOn ? "_r" : "") + "_" + options.equipmentTier +
    (options.onRamp ? "_onramp" : "");
}
