import type { Segment, SegExercise } from "./engineSession";
import type { SwapDay, SwapTarget } from "./manualSwap";
import { chooseSwap } from "./manualSwap";
import { injuriesTouchingDay } from "./injuryDays";
import type { SavedInjury } from "./injuries";

function rows(s: Segment): SegExercise[] {
  return s.kind === "superset" ? [s.a, s.b] : s.kind === "exercises" ? s.exercises : [];
}

function unique<T>(list: T[], matches: (value: T) => boolean) {
  const found = list.filter(matches);
  return found.length === 1 ? found[0] : undefined;
}

// Transfer only the member's entries. Never move a set to a different position,
// another segment, another movement or a different prescription.
function carry(from: Segment[], into: Segment[], restoring: boolean) {
  for (const s of from) {
    const dest = unique(into, t => t.id === s.id);
    const source = unique(from, t => t.id === s.id);
    if (s.kind === "interval" && s.completed) {
      if (!source || dest?.kind !== "interval" || s.title !== dest.title ||
          JSON.stringify(s.phases) !== JSON.stringify(dest.phases) || (!restoring && !dest.completed)) return false;
      dest.completed = true;
    }
    if (s.kind === "checklist") {
      for (const [i,item] of s.items.entries()) {
        if (!item.done) continue;
        if (!source || dest?.kind !== "checklist" || dest.items[i]?.label !== item.label ||
            (!restoring && !dest.items[i].done)) return false;
        dest.items[i].done = true;
      }
    }
    for (const row of rows(s)) {
      for (const [i,set] of row.sets.entries()) {
        if (!set.completed && !set.weight?.trim() && !set.actualReps?.trim()) continue;
        const matches = (e: SegExercise) => e.name === row.name;
        const target = dest && unique(rows(dest), matches);
        const slot = target?.sets[i];
        if (!source || !unique(rows(s), matches) || !slot || target?.logType !== row.logType ||
            slot.targetReps !== set.targetReps || slot.repsLabel !== set.repsLabel) return false;
        if (!restoring && (slot.weight !== set.weight || slot.actualReps !== set.actualReps ||
            slot.completed !== set.completed)) return false;
        Object.assign(slot, { weight: set.weight, actualReps: set.actualReps, completed: set.completed });
      }
    }
  }
  return true;
}

export function resetAdjustment(day: SwapDay, now = new Date()): (SwapDay & { injuryCheckedAt: string }) | null {
  if (!day.originalSegments?.length) return null;
  const segments = structuredClone(day.originalSegments);
  if (!carry(day.segments, segments, true)) return null;
  return { segments, originalSegments: null, declinedMovements: [], injuryCheckedAt: now.toISOString() };
}

export function acceptAdjustment(day: SwapDay, requested: Segment[], adjusted: Segment[], declined: string[]): SwapDay | null {
  if (!adjusted.length || JSON.stringify(requested) !== JSON.stringify(day.segments)) return null;
  const segments = structuredClone(adjusted);
  if (!carry(day.segments, segments, false)) return null;
  return { segments, originalSegments: structuredClone(day.originalSegments ?? day.segments),
    declinedMovements: Array.from(new Set([...(day.declinedMovements ?? []), ...declined])) };
}

// A deliberate return is distinct from automatically proposing a refused lift.
// Only the saved original for this exact slot may bypass the equipment history.
export function returnToAuthored(day: SwapDay, target: SwapTarget, injuries: SavedInjury[]) {
  const s = unique(day.segments, seg => seg.id === target.segmentId);
  const row = s && rows(s)[target.index];
  if (!s || !row?.original || row.name !== target.name) return null;
  const probe: Segment = { kind: "exercises", id: s.id, title: s.title, subtitle: "", durationMin: 0,
    exercises: [{ ...row, ...row.original }] };
  if (injuriesTouchingDay([probe], injuries).length) return null;
  try { return chooseSwap(day, target, row.original.name); } catch { return null; }
}
