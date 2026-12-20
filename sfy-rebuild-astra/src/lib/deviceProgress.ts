import { deviceKeys } from "./deviceKeys";
import type { SegExercise, Segment } from "./engineSession";

type Ladder = { id: string; index: number; steps: string[] };
type Rungs = Record<string, number>;

export function readLadderRungs(uid: string): Rungs {
  if (!uid || typeof window === "undefined") return {};
  try {
    const stored = JSON.parse(window.localStorage.getItem(deviceKeys.ladders(uid)) ?? "{}");
    if (!stored || typeof stored !== "object" || Array.isArray(stored)) return {};
    return Object.fromEntries(Object.entries(stored as Rungs).filter(([, n]) => Number.isInteger(n) && n >= 0));
  } catch { return {}; }
}

export function writeLadderRungs(uid: string, rungs: Rungs) {
  if (!uid || typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(deviceKeys.ladders(uid), JSON.stringify(rungs));
    return true;
  } catch { return false; }
}

// Resolve against the equipment playbook. The current session stays untouched.
export function advanceLadders(uid: string, tier: string, segments: Segment[],
  ladderForName: (name: string, cues: string[]) => Ladder | null) {
  if (!uid || tier !== "bodyweight") return [];
  const rungs = readLadderRungs(uid);
  const changes: { from: string; to: string }[] = [];
  function check(ex: SegExercise) {
    const ladder = ladderForName(ex.name, ex.cues);
    if (!ladder || !ex.sets.length) return;
    const { id, index, steps } = ladder;
    if ((rungs[id] ?? index) > index || index >= steps.length - 1) return;
    if (!ex.sets.every(s => s.completed && (s.targetReps <= 0 || parseInt(s.actualReps, 10) >= s.targetReps))) return;
    rungs[id] = index + 1;
    changes.push({ from: ex.name, to: steps[index + 1] });
  }
  for (const segment of segments) {
    if (segment.kind === "exercises") segment.exercises.forEach(check);
    if (segment.kind === "superset") { check(segment.a); check(segment.b); }
  }
  return changes.length && writeLadderRungs(uid, rungs) ? changes : [];
}
