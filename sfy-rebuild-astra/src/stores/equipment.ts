import { applyEquipmentTier, prescribeEquipment, hipThrustSteps, ladderForName, type EquipmentTier } from "@/lib/equipmentTier";
import { advanceLadders, readLadderRungs } from "@/lib/deviceProgress";
import { exercisesToSegments, type ClassicExercise } from "@/lib/classicSegments";
import type { Segment } from "@/lib/engineSession";
import { reopenDay, type SavedSession } from "./history";

type Session = { exercises: ClassicExercise[] };
export async function cachedClassic(cacheKey: string, load: () => Promise<Session>, localStorage?: Pick<Storage, "getItem" | "setItem">) {
  try {
    const value = localStorage?.getItem(cacheKey);
    const cached = value && JSON.parse(value);
    if (Array.isArray(cached?.exercises) && cached.exercises.length) return cached as Session;
  } catch { /* Invalid or blocked storage. */ }
  const sess = await load();
  try { localStorage?.setItem(cacheKey, JSON.stringify(sess)); } catch { /* Storage is optional. */ }
  return sess;
}

// A bridge and the top hip thrust can also be hinge variations. The persisted
// ladder note disambiguates them without adding fields to old Firestore rows.
export function prescribedLadder(name: string, cues: string[]) {
  const index = hipThrustSteps.indexOf(name);
  if (index === 1 || (index === 0 && cues.some(c => c.includes("moves up to BW Hip Thrust."))) ||
      (index === 2 && cues.some(c => c.startsWith("Rung 3 of 3,")))) {
    return { id: "hipThrust", index, steps: hipThrustSteps };
  }
  return ladderForName(name);
}

export function advanceAfterSave(uid: string, tier: EquipmentTier, segments: Segment[]) {
  return advanceLadders(uid, tier, segments, prescribedLadder);
}

export function equipClassic(uid: string, tier: EquipmentTier, exercises: ClassicExercise[], saved: SavedSession | null) {
  const rungs = readLadderRungs(uid);
  // A rung earned on a different day only applies to new sessions. Recover
  // the actual prescriptions on a reopened day before carrying its entries.
  let current = !saved?.segments?.length && !saved?.exercises?.length;
  const retain = (name: string, cues: string[]) => {
    const ladder = prescribedLadder(name, cues);
    if (ladder) rungs[ladder.id] = ladder.index;
    if (ladder?.id === "hipThrust" || name === "DB Hip Thrust") current = true;
  };
  for (const segment of saved?.segments ?? []) {
    const rows = segment.kind === "exercises" ? segment.exercises :
      segment.kind === "superset" ? [segment.a, segment.b] : [];
    for (const row of rows) retain(row.name, row.cues ?? []);
  }
  for (const row of saved?.exercises ?? []) {
    if (!saved?.segments?.length) retain(row.name, "role" in row ? row.cueLines ?? [] : []);
  }
  const result = current ? prescribeEquipment(exercises, tier, rungs, true) : applyEquipmentTier(exercises, tier, rungs);
  const authored = exercisesToSegments(result.exercises);
  // A tier prescription may carry a way back. It is still an unadjusted day.
  // Ignore that marker for layout selection only when the current table agrees.
  const previous = structuredClone(saved);
  if (previous?.segments && !previous.originalSegments) {
    const rows = (s: Segment) => s.kind === "exercises" ? s.exercises : s.kind === "superset" ? [s.a, s.b] : [];
    const automatic = authored.flatMap(rows);
    for (const e of previous.segments.flatMap(rows)) {
      if (e.original && automatic.some(a => a.name === e.name && a.original?.name === e.original?.name))
        delete e.original;
    }
  }
  return { segments: reopenDay(authored, previous), changes: result.changes };
}
