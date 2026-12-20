import { expect, it } from "vitest";
import { browseSwap, chooseSwap, refusalsForDay, type SwapDay } from "@/lib/manualSwap";
import type { SegExercise } from "@/lib/engineSession";
import { findDemoUrl } from "@/lib/exerciseVideos";

function setup() {
  const row: SegExercise = { name: "Med Ball Rotational Throw", logType: "weights", restSec: 60,
    cues: ["Rotate"], prTracked: true,
    sets: [{ targetReps: 8, repsLabel: "8", completed: false, actualReps: "", weight: "" }] };
  const day: SwapDay = { declinedMovements: ["Skater Hop"], segments: [
    { id: "one", kind: "exercises", title: "Power", subtitle: "", durationMin: 0, exercises: [row, structuredClone(row)] },
  ] };
  const target = { segmentId: "one", index: 0, name: row.name };
  return { day, target, row };
}

it("browses without refusing, scopes the change and restores the authored exercise first", () => {
  const { day, target } = setup();
  const before = structuredClone(day);
  const menu = browseSwap(day, target)!;
  expect(menu.options.length).toBeGreaterThan(1);
  expect(menu.options.every(o => findDemoUrl(o.name) && o.name !== "Skater Hop")).toBe(true);
  expect(day).toEqual(before);
  const chosen = menu.options[0].name;
  const changed = chooseSwap(day, target, chosen);
  const second = { ...target, name: chosen };
  expect(changed.declinedMovements).toEqual(day.declinedMovements);
  expect(changed.originalSegments).toEqual(before.segments);
  expect(browseSwap(changed, second)?.options[0].name).toBe(target.name);
  expect(browseSwap(changed, { ...target, index: 1 })).toEqual(menu);
  const again = chooseSwap(changed, second, menu.options[1].name);
  expect(again.originalSegments).toEqual(before.segments);
  expect(chooseSwap(again, { ...target, name: menu.options[1].name }, target.name).segments).toEqual(before.segments);
  expect(day).toEqual(before);
  expect(() => chooseSwap(changed, target, chosen)).toThrow(/changed/);
  expect(() => chooseSwap(day, target, "Invented move")).toThrow(/list/);
});

it.each([{ completed: true }, { weight: "0" }, { actualReps: "7" }])("protects work entered after opening a menu", patch => {
  const { day, target, row } = setup();
  const name = browseSwap(day, target)!.options[0].name;
  Object.assign(row.sets[0], patch);
  const before = structuredClone(day);
  expect(browseSwap(day, target)?.locked).toBe(true);
  expect(() => chooseSwap(day, target, name)).toThrow(/logged/);
  expect(day).toEqual(before);
});

it("starts every new day with its own refusal list", () => {
  const today = refusalsForDay({ declinedMovements: ["Jump", null, 4] });
  expect(today).toEqual(["Jump"]);
  expect(refusalsForDay(null)).toEqual([]);
  expect(refusalsForDay({})).toEqual([]);
});
