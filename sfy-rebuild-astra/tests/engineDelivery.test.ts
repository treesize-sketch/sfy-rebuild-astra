import { expect, it } from "vitest";
import { VO2_MAX_BUILDING_BLOCK } from "@/data/engineBlock";
import { buildEngineSession } from "@/lib/engineSession";
import { restAfterCompletion } from "@/lib/restTimer";
import { MOBILITY_SECTIONS } from "@/lib/mobilityRoutine";

it("schedules neither countdown nor bell for zero, an untick or a pending partner", () => {
  for (const value of [0, -1, NaN, Infinity]) expect(restAfterCompletion(value, true)).toBeNull();
  expect(restAfterCompletion(45, false)).toBeNull();
  expect(restAfterCompletion(75, true, true)).toBeNull();
  expect(restAfterCompletion(45, true)).toBe(45);
});

it("keeps all Engine pairs, rest durations, warmup keys and cooldown instructions", () => {
  const days = { monday: 0, wednesday: 1, friday: 2 };
  expect(VO2_MAX_BUILDING_BLOCK.workouts).toHaveLength(12);
  for (const workout of VO2_MAX_BUILDING_BLOCK.workouts) {
    const session = buildEngineSession(workout.week, days[workout.day as keyof typeof days])!;
    const [warm, core, first, second, interval, cool] = session.segments;
    if (warm.kind !== "checklist" || core.kind !== "exercises" || interval.kind !== "interval" ||
        cool.kind !== "checklist") throw Error("Unexpected Engine layout");
    expect(warm.items.slice(1).map(i => i.label)).toEqual(MOBILITY_SECTIONS.map(s => s.label));
    expect(core.exercises.map(e => e.restSec)).toEqual(workout.core.exercises.map(e => e.rest_sec));
    for (const [pair, authored] of [
      [first, workout.resistance.superset_1], [second, workout.resistance.superset_2],
    ] as const) {
      if (pair.kind !== "superset") throw Error("Missing pair");
      expect(pair.a.name).toBe(authored.upper_exercise.name);
      expect(pair.b.name).toBe(authored.lower_exercise.name);
      expect(pair.a.sets).toHaveLength(pair.rounds);
      expect(pair.b.sets).toHaveLength(pair.rounds);
      expect(restAfterCompletion(pair.a.restSec, true, true)).toBeNull();
      expect(restAfterCompletion(pair.restAfterPairSec, true)).toBe(authored.rest_after_superset_sec);
    }
    expect(interval.phases.length).toBeGreaterThan(0);
    for (const phase of interval.phases) expect(phase.durationSec).toBeGreaterThan(0);
    expect(cool.items).toHaveLength(workout.cool_down.components.length);
    workout.cool_down.components.forEach((component, i) => {
      expect(component.instructions[0]).toBeTruthy();
      expect(cool.items[i].label).toContain(component.duration_min + " min");
      expect(cool.items[i].label).toContain(component.instructions[0]);
    });
  }
});
