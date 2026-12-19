// watchChip.ts — whether the Watch-video chip may repeat the movement name.
//
// CLAUDE.md UI rule 2 / Critiquito #32 blocker 2: in one expanded exercise
// card the lift name appears once (the card header). The chip under it is
// "▶ Watch video", not "SA DB Snatch ▶ Watch video".
//
// A superset or multi-move Core card does NOT have that name on the header,
// so those chips still lead with the movement.

/** True when the card header already prints this movement. */
export function watchChipHidesName(
  exName: string,
  cardTitle: string,
  exerciseCount: number
): boolean {
  if (exerciseCount !== 1) return false;
  const a = (exName || "").trim().toLowerCase();
  const b = (cardTitle || "").trim().toLowerCase();
  return !!a && a === b;
}
