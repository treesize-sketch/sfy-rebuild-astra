// setTarget.ts — the prescription, said once.
//
// CLAUDE.md "UI layout & density" rule 3: if the target is `4/side`, show it
// once near the header, not again as `×4/side` on every set row. Screenshots
// S11, S12, S16 and S20 (Sep 25 – Oct 1, 2026) all printed it three times under
// a header that already said it. Dependency-free so pure tests can import it.

/** "4/side" → "4 per side"; "4RM/side" → "heaviest 4 per side"; "0" → "". */
export function plainReps(label: string | undefined): string {
  const l = (label || "").trim();
  if (!l || l === "0") return "";
  return l
    .replace(/^(\d+)\s*RM\b/i, "heaviest $1")
    .replace(/\s*\/\s*(side|arm|leg)\b/i, " per $1");
}

/**
 * The card's target line plus whether each row still needs its own label.
 * Rows only keep a label when the sets differ (a 12 → 8 → 5 ladder), because
 * then the row label is information, not a restamp.
 */
export function targetLine(sets: { repsLabel?: string }[]): { line: string; perRow: boolean } {
  const n = sets.length;
  if (!n) return { line: "", perRow: false };
  const labels = sets.map((s) => (s.repsLabel || "").trim());
  const uniform = labels.every((l) => l === labels[0]);
  const count = `${n} ${n === 1 ? "set" : "sets"}`;
  if (!uniform) return { line: count, perRow: true };
  const reps = plainReps(labels[0]);
  return { line: reps ? `${count} × ${reps}` : count, perRow: false };
}

/** A stored "0" is an empty box, not a load. Printing it as "0 × 8" invents a
 *  reference the member never lifted. "BW" and any other non-numeric mark stay. */
function isStoredZero(weight: string | undefined): boolean {
  return /^0+(?:\.0+)?$/.test((weight ?? "").trim());
}

/** "Last time 50 × 6" — read-only reference, never a prefilled value (invariant 22).
 *  A same-day pass from the previous cycle says so: "Last time on this day".
 *  A stored 0 returns "" so the line never reads "0 × 8". */
export function lastTimeLine(last: { weight?: string; reps?: string; samePosition?: boolean } | null | undefined): string {
  if (!last || isStoredZero(last.weight)) return "";
  const w = last.weight?.trim();
  const r = last.reps?.trim();
  if (!w && !r) return "";
  const label = last.samePosition ? "Last time on this day" : "Last time";
  return `${label} ${w || "—"}${r ? ` × ${r}` : ""}`;
}
