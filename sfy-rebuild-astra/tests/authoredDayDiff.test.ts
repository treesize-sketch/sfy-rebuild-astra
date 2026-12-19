import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { BLOCK_SOURCES } from "@/lib/blockData";
import { parseDay } from "@/lib/parseSession";
import { classicExercises, classicSegmentsFor } from "@/lib/classicDay";
import { adoptAuthored, mergeSavedExercises } from "@/lib/classicSegments";
import { listDays, sliceDay, sliceWeek } from "@/lib/sessionPlan";
import { firstWeek } from "./classicWeeks";
import baseline from "./classicDays.json";

const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

// Parser hashes are from the frozen M03 output. Segment hashes include the
// six reviewed Drive corrections. Never regenerate these during tests.
it("compares every day, ordered prescription, cue and flag with the reviewed baseline", () => {
  const seen: string[] = [];
  for (const [block, start] of Object.entries(firstWeek)) {
    for (const tier of ["efficient", "optimal"]) {
      const key = block + "_" + tier;
      for (let w = start; w < start + 4; w++) {
        const week = sliceWeek(BLOCK_SOURCES[key], w);
        for (const { id, label } of listDays(week)) {
          const tag = key + "/w" + w + "/d" + id;
          seen.push(tag);
          const day = parseDay(sliceDay(week, id));
          const parsed = JSON.stringify([label, day], (field, value) =>
            field === "pairSlot" ? undefined : value);
          const segments = classicSegmentsFor(day);
          expect({
            parsed: createHash("sha256").update(parsed).digest("hex"),
            segments: digest(segments),
          }, tag).toEqual(baseline[tag as keyof typeof baseline]);
          expect(new Set(segments.map(s => s.id)).size, tag).toBe(segments.length);
        }
      }
    }
  }
  expect(seen).toHaveLength(112);
  expect(seen.sort()).toEqual(Object.keys(baseline).sort());
});

function drive(week: number, id: number, tier = "optimal") {
  return parseDay(sliceDay(sliceWeek(BLOCK_SOURCES["drive_" + tier], week), id));
}

it.each([[14, 2], [15, 1], [16, 3]])("week %i keeps the deadlift and carry out of adjacent pairs", (week, id) => {
  const segments = classicSegmentsFor(drive(week, id));
  const pairs = segments.filter(s => s.kind === "superset");
  expect(pairs.map(p => [p.a.name, p.b.name])).toEqual([
    ["Flat Barbell Bench", "Weighted Pull-Up"],
    ["Incline DB Press", "Decline Pullover"],
    ["KB Fly", "Rear Delt Fly"],
  ]);
  const titles = segments.filter(s => s.kind === "exercises").map(s => s.title);
  expect(titles).toContain("Conventional Deadlift");
  expect(titles).toContain("Suitcase Carry");
});

it.each([
  ["optimal", 1, "Single-Arm Preacher Curl", "Rolling Tricep Extension", [10, 10, 8]],
  ["optimal", 2, "Flat Barbell Bench", "Weighted Pull-Up", [6, 6, 6]],
  ["efficient", 2, "DB OHP on One Leg", "Conventional Deadlift", [8, 8, 8]],
] as const)("Week 17 %s day %i retains the unmatched set and its logged values", (tier, id, name, partner, reps) => {
  const day = drive(17, id, tier);
  const segments = classicSegmentsFor(day);
  const index = segments.findIndex(s => s.kind === "superset" && s.a.name === name);
  const pair = segments[index];
  const tail = segments[index + 1];
  if (pair?.kind !== "superset" || tail?.kind !== "exercises") throw Error("Missing split");
  expect(pair.b.name).toBe(partner);
  expect(pair.b.sets).toHaveLength(2);
  expect(pair.rounds).toBe(2);
  expect(tail.exercises.map(e => e.name)).toEqual([name]);
  expect([...pair.a.sets, ...tail.exercises[0].sets].map(s => s.targetReps)).toEqual(reps);

  const flat = classicExercises(day);
  const logged = flat.find(e => e.name === name)!;
  logged.sets.forEach((s, i) => Object.assign(s, { weight: String(40 + i), actualReps: String(i + 5), completed: i !== 1 }));
  const restored = mergeSavedExercises(segments, flat);
  const previous = structuredClone(segments);
  const oldPair = previous[index];
  if (oldPair.kind !== "superset") throw Error("Missing pair");
  oldPair.a.sets = logged.sets.map(s => ({ ...s, repsLabel: String(s.targetReps) }));
  previous.splice(index + 1, 1);
  for (const result of [restored, adoptAuthored(segments, restored), adoptAuthored(segments, previous)]) {
    const rows = result.flatMap(s => s.kind === "exercises" ? s.exercises : s.kind === "superset" ? [s.a, s.b] : []);
    const sets = rows.filter(e => e.name === name).flatMap(e => e.sets);
    expect(sets.map(s => [s.weight, s.actualReps, s.completed])).toEqual([
      ["40", "5", true], ["41", "6", false], ["42", "7", true],
    ]);
  }
});
