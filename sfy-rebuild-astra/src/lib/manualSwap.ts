import type { Segment, SegExercise } from "./engineSession";
import type { EquipmentTier } from "./equipmentTier";
import { swapOptionsFor } from "./substituteOptions";

export type SwapTarget = { segmentId: string; index: number; name: string };
export type SwapDay = {
  segments: Segment[];
  originalSegments?: Segment[] | null;
  declinedMovements?: string[];
};

export function refusalsForDay(saved?: { declinedMovements?: unknown } | null): string[] {
  return Array.isArray(saved?.declinedMovements)
    ? saved.declinedMovements.filter((v): v is string => typeof v === "string") : [];
}

function locate(segments: Segment[], target: SwapTarget) {
  const matches = segments.filter(s => s.id === target.segmentId);
  if (matches.length !== 1) return null;
  const segment = matches[0];
  const rows = segment.kind === "exercises" ? segment.exercises :
    segment.kind === "superset" ? [segment.a, segment.b] : [];
  const row = rows[target.index];
  return row && row.name === target.name ? { row, role: row.intensity ?? segment.title } : null;
}

function started(row: SegExercise) {
  return row.sets.some(set => set.completed || set.weight?.trim() || set.actualReps?.trim());
}

export function browseSwap(day: SwapDay, target: SwapTarget, tier?: EquipmentTier) {
  const slot = locate(day.segments, target);
  if (!slot) return null;
  const { row, role } = slot;
  const options = swapOptionsFor(row.name, row.original?.name, role.toLowerCase(), {
    declined: refusalsForDay(day), tier,
  });
  return { locked: started(row), options };
}

// Revalidate against the latest state, even when the menu was opened before logging.
export function chooseSwap(day: SwapDay, target: SwapTarget, name: string, tier?: EquipmentTier): SwapDay {
  const menu = browseSwap(day, target, tier);
  if (!menu) throw Error("The workout has changed. Reopen the exercise.");
  if (menu.locked) throw Error("This exercise already has logged work.");
  const choice = menu.options.find(option => option.name === name);
  if (!choice) throw Error("Choose a movement from this exercise's list.");
  const segments = structuredClone(day.segments);
  const { row } = locate(segments, target)!;
  const original = row.original ?? { name: row.name, cues: row.cues, prTracked: !!row.prTracked };
  delete row.videoUrl;
  if (name === original.name) {
    Object.assign(row, original);
    delete row.original;
  } else {
    row.original = original;
    row.name = name;
    row.cues = choice.cue ? [choice.cue] : [];
    row.prTracked = false;
  }
  const segment = segments.find(s => s.id === target.segmentId)!;
  if (segment.kind === "exercises" && segment.title === target.name) segment.title = row.name;
  if (segment.kind === "superset") segment.subtitle = segment.a.name + " + " + segment.b.name;
  return { segments, originalSegments: day.originalSegments ?? structuredClone(day.segments),
    declinedMovements: refusalsForDay(day) };
}
