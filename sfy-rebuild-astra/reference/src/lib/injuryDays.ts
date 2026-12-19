// injuryDays.ts — which days load a saved injury (injuries.ts).
//
// Kept apart from injuries.ts because it runs Derek's pain rules
// (adjustFallback.ts), and the labels and prompt text must stay importable
// from the chat client and the prompt builders without that engine.

import { fallbackPainAdjust } from "./adjustFallback";
import { flattenSegments } from "./adjustSegments";
import type { Segment } from "./engineSession";
import { injuryLabel, type SavedInjury } from "./injuries";

/**
 * The saved injuries this day actually loads. A region counts when Derek's pain
 * rules would change something in the day. "Somewhere else" can't be checked
 * against his table, so it never counts here: counting it on every day put the
 * card (or, on automatic, a pain adjustment) on every single session. It still
 * reaches Spotter, the Today brief and every adjustment as a standing injury.
 */
export function injuriesTouchingDay(segments: Segment[] | null | undefined, list: SavedInjury[]): SavedInjury[] {
  if (!segments?.length || !list.length) return [];
  const { flat } = flattenSegments(segments);
  const work = flat.filter((e) => e.role !== "warmup" && e.role !== "cooldown");
  if (!work.length) return [];
  return list.filter((i) => {
    if (i.region === "other") return false;
    const res = fallbackPainAdjust(flat, injuryLabel(i));
    return !!res && res.changes.length > 0;
  });
}
