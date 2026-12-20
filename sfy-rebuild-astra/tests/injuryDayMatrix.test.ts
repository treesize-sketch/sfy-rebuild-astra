import { it, expect } from "vitest";
import { injuriesTouchingDay } from "@/lib/injuryDays";
import { INJURY_REGIONS, MAX_NOTE } from "@/lib/injuries";
import { parseSpotterAction } from "@/lib/spotterActions";
import type { SegExercise, Segment } from "@/lib/engineSession";

const injuries = INJURY_REGIONS.map(({ key }) => ({ region: key, since: "2026-10-01" }));
function lift(name: string): SegExercise {
  return { name, restSec: 60, cues: [], logType: "weights",
    sets: [{ targetReps: 8, weight: "", actualReps: "", repsLabel: "8", completed: false }] };
}

it.each([
  ["Back Squat", ["knee", "low back", "hip", "ankle"]],
  ["Box Jump", ["knee", "ankle"]],
  ["Bench Press", ["shoulder", "elbow/wrist"]],
  ["Deadlift", ["low back", "hip"]],
] as const)("checks both halves for %s without changing a saved day", (name, expected) => {
  for (const left of [true, false]) {
    const segments: Segment[] = [{ kind: "superset", id: "pair", title: "Pair", subtitle: "",
      note: "", rounds: 1, restAfterPairSec: 60,
      a: lift(left ? name : "Plank"), b: lift(left ? "Plank" : name) }];
    const before = structuredClone(segments);
    expect(injuriesTouchingDay(segments, injuries).map(i => i.region)).toEqual(expected);
    expect(segments).toEqual(before);
  }
});

it("checks the full Spotter note before capping its stored length", () => {
  const note = "a".repeat(MAX_NOTE) + " chest pain";
  expect(parseSpotterAction("save_injury", { region: "knee", note })).toBeNull();
});
