import { BLOCKS, type BlockDef, type BlockKey } from "./program";

export function weeksInBlock(block: BlockDef): number {
  if (block.key === "assessment" || block.key === "retest") return 1;
  return Math.max(1, block.endWeek - block.startWeek + 1);
}

export interface NextDayPointer {
  blockKey: BlockKey;
  weekInBlock: number; // 1-based
  dayId: number;       // 0-based
}

export function nextDayInBlock(
  completedIds: ReadonlySet<string>,
  blockKey: BlockKey,
  fromWeekInBlock: number,
  daysPerWeek: number
): NextDayPointer | null {
  const block = BLOCKS.find((b) => b.key === blockKey);
  if (!block) return null;
  const lastWeek = weeksInBlock(block);
  const start = Math.min(Math.max(1, fromWeekInBlock), lastWeek);
  const dpw = Math.max(1, daysPerWeek);
  for (let w = start; w <= lastWeek; w++) {
    const absWeek = block.startWeek + w - 1;
    for (let d = 0; d < dpw; d++) {
      if (!completedIds.has(`week${absWeek}_${blockKey}_d${d}`)) {
        return { blockKey, weekInBlock: w, dayId: d };
      }
    }
  }
  return null;
}
