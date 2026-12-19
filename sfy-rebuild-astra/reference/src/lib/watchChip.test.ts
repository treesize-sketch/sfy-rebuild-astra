import { describe, it, expect } from "vitest";
import { watchChipHidesName } from "./watchChip";
import { BLOCK_SOURCES } from "./blockData";
import { absWeekFor, listDays, sliceDay, sliceWeek } from "./sessionPlan";
import { parseDay } from "./parseSession";
import { exercisesToSegments, type ClassicExercise } from "./classicSegments";

describe("watchChipHidesName — name once on an expanded lift card (#32)", () => {
  it("hides the name when the card title is the lift (SA DB Snatch)", () => {
    expect(watchChipHidesName("SA DB Snatch", "SA DB Snatch", 1)).toBe(true);
  });

  it("keeps the name on a superset row (header is Superset N)", () => {
    expect(watchChipHidesName("SA DB Snatch", "Superset 1", 2)).toBe(false);
    expect(watchChipHidesName("Bulgarian Split Squat", "Superset 1", 2)).toBe(false);
  });

  it("keeps the name on a multi-move Core card", () => {
    expect(watchChipHidesName("Side Plank", "Core", 2)).toBe(false);
  });

  it("does not hide a swapped-in name that no longer matches the header", () => {
    expect(watchChipHidesName("KB SA Swing", "SA DB Snatch", 1)).toBe(false);
  });

  it("hides the name on the live Balance Efficient W2 Monday SA DB Snatch card", () => {
    const wk = sliceWeek(BLOCK_SOURCES.balance_efficient, absWeekFor("balance", 2));
    const monday = listDays(wk).find((d) => /monday/i.test(d.label));
    expect(monday).toBeTruthy();
    const parsed = parseDay(sliceDay(wk, monday!.id));
    const classic: ClassicExercise[] = parsed.exercises.map((e) => ({
      name: e.name,
      role: e.role,
      rest: e.rest,
      coachingCue: e.cue,
      prTracked: e.prTracked,
      sets: [{ targetReps: e.reps, weight: "", actualReps: "", completed: false }],
    }));
    const card = exercisesToSegments(classic).find(
      (s) => s.kind === "exercises" && s.exercises.some((e) => /snatch/i.test(e.name))
    );
    expect(card?.kind).toBe("exercises");
    if (card?.kind !== "exercises") return;
    const ex = card.exercises.find((e) => /snatch/i.test(e.name))!;
    expect(watchChipHidesName(ex.name, card.title, card.exercises.length)).toBe(true);
  });
});
