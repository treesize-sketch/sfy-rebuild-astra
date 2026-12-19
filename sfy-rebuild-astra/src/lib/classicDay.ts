import { exercisesToSegments, type ClassicExercise, type ClassicSet } from "./classicSegments";
import type { ParsedDay } from "./parseSession";

function blankSet(reps: number, label = ""): ClassicSet {
  return { targetReps: Math.max(1, reps), repsText: label, weight: "", actualReps: "", completed: false };
}

function targets(e: ParsedDay["exercises"][number]): ClassicSet[] {
  if (e.setReps?.length) return e.setReps.slice(0, 8).map(set => blankSet(set.reps, set.label));
  // A paired bonus ladder can be inside a parenthetical PR note. Keep the
  // heavier last set separate instead of applying the RM to all rounds.
  const stages = e.role === "superset" && /\b(\d+)[×x](\d+) then (\d+)[×x](\d+) heavier\b/i.exec(e.cue);
  if (stages && +stages[1] + +stages[3] === e.sets) {
    return Array.from({ length: e.sets }, (_, i) => {
      const reps = i < +stages[1] ? stages[2] : stages[4];
      return blankSet(+reps, reps);
    });
  }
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
