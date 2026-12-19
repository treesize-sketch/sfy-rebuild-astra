import { sessionUnit, type WeightUnit } from "@/lib/weightUnits";
import { doc, getDoc, type Firestore } from "firebase/firestore";
import { mergeSavedExercises, restoreClassicSegments, type ClassicExercise } from "@/lib/classicSegments";
import type { Segment } from "@/lib/engineSession";
import type { BlockKey } from "@/lib/program";

export type Coordinates = { week: number; block: BlockKey; dayId: number };
type Summary = { name: string; sets: number; reps: number; completed?: boolean;
  weight?: string; actualReps?: string; cue?: string; rest?: string; prTracked?: boolean };
export type SavedSession = Partial<Coordinates> & {
  updatedAt?: string;
  segments?: Segment[];
  exercises?: (ClassicExercise | Summary)[];
  originalSegments?: Segment[] | null;
  weightUnit?: "lb" | "kg";
  declinedMovements?: string[];
  finishedAt?: string | null;
  injuryCheckedAt?: string;
};

export function sessionId({ week, block, dayId }: Coordinates) {
  if (!Number.isInteger(week) || week < 0 || week > 22 || !Number.isInteger(dayId) || dayId < 0 || block.includes("/"))
    throw new Error("Invalid session coordinates");
  return "week" + week + "_" + block + "_d" + dayId;
}

export function sessionRef(db: Firestore, uid: string, day: Coordinates) {
  if (!uid || uid.includes("/")) throw new Error("Invalid member ID");
  return doc(db, "workouts", uid, "sessions", sessionId(day));
}

function flatRow(e: ClassicExercise | Summary): ClassicExercise {
  if ("role" in e && Array.isArray(e.sets)) return e;
  const old = e as Summary;
  // A flat summary contains one observation. Never duplicate it across sets.
  return { name: old.name, role: "accessory", rest: old.rest ?? "-", coachingCue: old.cue ?? "",
    prTracked: !!old.prTracked, sets: [{ weight: old.weight ?? "", actualReps: old.actualReps ?? "",
      targetReps: old.reps, completed: !!old.completed }] };
}

export function reopenDay(authored: Segment[], saved: SavedSession | null) {
  const current = structuredClone(authored);
  if (saved?.segments?.length) {
    return restoreClassicSegments(current, structuredClone(saved.segments),
      saved.originalSegments?.length ? saved.originalSegments : null);
  }
  if (saved?.exercises?.length) return mergeSavedExercises(current, saved.exercises.map(flatRow));
  return current;
}

export async function loadDay(db: Firestore, uid: string, day: Coordinates, authored: Segment[], preferred: WeightUnit = "lb") {
  const snapshot = await getDoc(sessionRef(db, uid, day));
  const saved = snapshot.exists() ? snapshot.data() as SavedSession : null;
  return { saved, unit: sessionUnit(saved, preferred), segments: reopenDay(authored, saved) };
}
