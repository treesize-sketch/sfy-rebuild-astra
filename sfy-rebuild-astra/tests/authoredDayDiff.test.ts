import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { BLOCK_SOURCES } from "@/lib/blockData";
import { parseDay } from "@/lib/parseSession";
import { classicExercises, classicSegmentsFor } from "@/lib/classicDay";
import { adoptAuthored, exercisesToSegments, mergeSavedExercises, restoreClassicSegments } from "@/lib/classicSegments";
import { listDays, sliceDay, sliceWeek } from "@/lib/sessionPlan";
import { firstWeek } from "./classicWeeks";
import baseline from "./classicDays.json";

const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

// M03 plus the per-day corrections documented in M04-audit.md.
// Never regenerate these during tests.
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
          const flat = classicExercises(day);
          for (const e of flat) delete e.pairSlot;
          expect(exercisesToSegments(flat), tag + " legacy flat layout").toEqual(segments);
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
  const day = drive(week, id);
  const segments = classicSegmentsFor(day);
  const legacy = classicExercises(day);
  for (const e of legacy) {
    delete e.pairSlot;
    if (e.name === "Conventional Deadlift") {
      expect(e.role).toBe("strength-primary");
      expect(e.prTracked).toBe(false);
      e.role = "superset";
    }
  }
  expect(exercisesToSegments(legacy)).toEqual(segments);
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
  const partial = adoptAuthored(segments, [restored[index + 1]]);
  const partialPair = partial[index];
  const partialTail = partial[index + 1];
  if (partialPair.kind !== "superset" || partialTail.kind !== "exercises") throw Error("Missing partial");
  expect(partialPair.a.sets.map(s => s.weight)).toEqual(["", ""]);
  expect(partialTail.exercises[0].sets[0].weight).toBe("42");
  const previous = structuredClone(segments);
  const oldPair = previous[index];
  if (oldPair.kind !== "superset") throw Error("Missing pair");
  oldPair.a.sets = logged.sets.map(s => ({ ...s, repsLabel: String(s.targetReps) }));
  previous.splice(index + 1, 1);
  for (const result of [restored, adoptAuthored(segments, restored), adoptAuthored(segments, [...restored].reverse()), adoptAuthored(segments, previous)]) {
    const rows = result.flatMap(s => s.kind === "exercises" ? s.exercises : s.kind === "superset" ? [s.a, s.b] : []);
    const sets = rows.filter(e => e.name === name).flatMap(e => e.sets);
    expect(sets.map(s => [s.weight, s.actualReps, s.completed])).toEqual([
      ["40", "5", true], ["41", "6", false], ["42", "7", true],
    ]);
  }
});

function rendered(key: string, week: number, day: number) {
  return classicSegmentsFor(parseDay(sliceDay(sliceWeek(BLOCK_SOURCES[key], week), day)))
    .flatMap(s => s.kind === "superset" ? [s.a, s.b] : s.kind === "exercises" ? s.exercises : []);
}

it.each([
  ["drive_optimal", 17, 0, "Front Squat", [8, 8, 6], "", 120],
  ["drive_optimal", 17, 1, "Single-Arm Preacher Curl", [10, 10, 8], "", 75],
  ["balance_optimal", 21, 0, "SL Hip Thrust", [10, 10, 8], "", 90],
  ["balance_optimal", 21, 1, "SA DB Snatch", [8, 8, 8], "/arm", 120],
  ["balance_optimal", 21, 1, "Bulgarian Split Squat", [8, 8, 8], "/leg", 120],
  ["balance_optimal", 21, 1, "SL Hyperextension", [12, 12, 10], "", 75],
  ["balance_optimal", 21, 2, "Contralateral SL Arnold Press", [8, 8, 8], "/arm", 90],
  ["balance_optimal", 21, 2, "SL Calf Raise", [12, 12, 10], "", 45],
] as const)("%s week %i day %i renders every working stage of %s", (key, w, d, name, reps, unit, rest) => {
  const rows = rendered(key, w, d).filter(r => r.name === name);
  const sets = rows.flatMap(r => r.sets);
  expect(sets.map(s => s.targetReps)).toEqual(reps);
  expect(sets.map(s => s.repsLabel)).toEqual(reps.map(n => n + unit));
  expect(rows.at(-1)?.restSec).toBe(rest);
  expect(rows.every(r => r.prTracked)).toBe(true);
});

it.each([[15, 3, 10, 12], [16, 2, 8, 10]])("week %i assigns slash doses in movement order", (w, d, a, b) => {
  const pair = classicSegmentsFor(drive(w, d)).find(s => s.kind === "superset" && s.a.name === "Single-Arm Preacher Curl");
  if (pair?.kind !== "superset") throw Error("Missing pair");
  expect(pair.b.name).toBe("Rolling Tricep Extension");
  expect(pair.restAfterPairSec).toBe(75);
  expect([pair.a, pair.b].map(r => r.sets.map(s => s.targetReps))).toEqual([[a, a], [b, b]]);
});

it.each([
  [0, "Hollow Hold", 2, "30–40s"], [1, "Plank", 2, "30–45s"],
  [2, "Side Hip Lift", 3, "8/side"], [2, "Suitcase Carry", 2, "40yds/side"],
] as const)("Push Efficient day %i keeps the full %s dose", (d, name, n, label) => {
  const row = rendered("push_efficient", 1, d).find(r => r.name === name);
  expect(row?.sets.map(s => s.repsLabel)).toEqual(Array(n).fill(label));
  if (d === 0) expect(row?.cues).toContain("@ RPE 6");
});

it.each([
  ["push_optimal", 4, 0, "Weighted Pull-Up", 3, "AMRAP"],
  ["push_efficient", 4, 2, "Pull-Ups", 2, "max reps"],
  ["pull_optimal", 8, 0, "Pull-Ups", 1, "max reps"],
  ["pull_optimal", 8, 2, "Chin-Ups", 1, "max reps"],
  ["pull_efficient", 8, 1, "Pull-Ups", 1, "max reps"],
  ["pull_efficient", 8, 2, "Clap / Plyo Push-Up", 2, "max reps"],
] as const)("%s week %i day %i keeps %s open", (key, w, d, name, count, label) => {
  const row = rendered(key, w, d).find(r => r.name === name);
  expect(row?.sets.map(s => [s.targetReps, s.repsLabel])).toEqual(Array(count).fill([0, label]));
});

it("preserves adjusted layouts when old segment IDs disappear", () => {
  const fresh = classicSegmentsFor(drive(14, 2));
  const saved = structuredClone(fresh);
  const pair = saved.find(s => s.kind === "superset");
  if (!pair) throw Error("Missing pair");
  pair.id = "ss4";
  pair.a.sets[0].weight = "55";
  pair.a.sets[0].completed = true;
  expect(restoreClassicSegments(fresh, saved, fresh)).toEqual(saved);
  expect(restoreClassicSegments(fresh, saved).some(s => s.id === "ss4")).toBe(false);
});

it("keeps the full name across a parenthetical dash and ignores example stages", () => {
  const day = parseDay("### Monday\n1. **Press (pause — slow) Variation** — 3×8 (example 2×6 then 1×4 heavier)");
  expect(day.exercises[0]).toMatchObject({ name: "Press Variation", sets: 3, reps: 8 });
  expect(day.exercises[0].setReps).toBeUndefined();
});

it.each([
  [16, 1, "Standing Plate Hip Abduction", "10/side", "Leg Extension", "10"],
  [17, 0, "Single-Leg Hyperextension", "10/leg", "Leg Extension", "12"],
  [17, 0, "Standing Plate Hip Abduction", "10/side", "Calf Raise", "15"],
  [17, 3, "Step-Down", "8/leg", "Leg Curl", "12"],
  [17, 3, "Standing Plate Hip Abduction", "8/side", "Single-Leg Calf Raise", "10/leg"],
] as const)("week %i day %i keeps %s and %s targets distinct", (w, d, left, a, right, b) => {
  const pair = classicSegmentsFor(drive(w, d)).find(s => s.kind === "superset" && s.a.name === left);
  if (pair?.kind !== "superset") throw Error("Missing pair");
  expect(pair.b.name).toBe(right);
  expect([pair.a, pair.b].map(r => r.sets.map(s => s.repsLabel))).toEqual([[a, a], [b, b]]);
});

it.each(["- **D. Superset:**", "1. **SS1:**"])("reads ordered doses after %s", prefix => {
  const parsed = parseDay("### Monday\n" + prefix + " Hammer Curl + Cable Pushdown — 2×10 / 2×12, rest 75s");
  expect(parsed.exercises.map(e => [e.name, e.reps, e.rest])).toEqual([
    ["Hammer Curl", 10, "75s"], ["Cable Pushdown", 12, "75s"],
  ]);
});
