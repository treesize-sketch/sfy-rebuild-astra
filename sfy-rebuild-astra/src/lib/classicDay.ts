import { exercisesToSegments, type ClassicExercise, type ClassicSet } from "./classicSegments";
import type { ParsedDay } from "./parseSession";

function blankSet(reps: number, label = ""): ClassicSet {
  return { targetReps: reps, repsText: label, weight: "", actualReps: "", completed: false };
}

function targets(e: ParsedDay["exercises"][number]): ClassicSet[] {
  if (e.setReps?.length) return e.setReps.slice(0, 8).map(set => blankSet(set.reps, set.label));
  return Array.from({ length: Math.max(1, Math.min(8, e.sets)) }, () => blankSet(e.reps, e.repsText));
}

// Keep the reference session route's target labels, ladder order and eight-set limit.
export function classicExercises(day: ParsedDay): ClassicExercise[] {
  return day.exercises.map(e => ({
    name: e.name,
    role: e.role,
    ...(e.pairSlot == null ? {} : { pairSlot: e.pairSlot }),
    rest: e.rest,
    coachingCue: e.cue,
    prTracked: e.prTracked,
    sets: targets(e),
  }));
}

export function classicSegmentsFor(day: ParsedDay) {
  return exercisesToSegments(classicExercises(day));
}
