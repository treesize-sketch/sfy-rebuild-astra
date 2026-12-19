import { describe, it, expect } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { sliceWeek, listDays, sliceDay } from "./sessionPlan";
import { parseDay, servesParsed } from "./parseSession";
import { exercisesToSegments, type ClassicExercise } from "./classicSegments";

// Week 0 v3 (#187) merged into programs/ on Oct 8 and, like Week 22, never
// reached the app: the embedded key stayed the v1 prose, which parsed to one
// "Core" row on Monday and Wednesday and screen headings ("Dead hang
// capacity 3×10") on Friday. Week 22's VO2 compares against Week 0's Cooper
// run, so Week 0 has to serve its Cooper card too.

const toClassic = (e: ReturnType<typeof parseDay>["exercises"][number]): ClassicExercise => ({
  name: e.name,
  role: e.role,
  rest: e.rest,
  coachingCue: e.cue,
  prTracked: e.prTracked,
  sets: (e.setReps ?? Array.from({ length: Math.max(1, e.sets) }, () => ({ reps: e.reps, label: e.repsText || "" }))).map((s) => ({
    targetReps: s.reps,
    repsText: s.label,
    weight: "",
    actualReps: "",
    completed: false,
  })),
});

describe("Week 0 (assessment) is served exactly as Derek wrote it", () => {
  const week = sliceWeek(BLOCK_SOURCES.assessment, 0);
  const days = listDays(week);
  const parsed = days.map((d) => parseDay(sliceDay(week, d.id)));
  const segs = parsed.map((p) => exercisesToSegments(p.exercises.map(toClassic)));

  it("is three days: Monday, Wednesday, Friday", () => {
    expect(days.map((d) => d.label.split(" ")[0])).toEqual(["Monday", "Wednesday", "Friday"]);
  });

  it("every day is served from the parse, never handed to the model", () => {
    for (const p of parsed) expect(servesParsed(p, "assessment")).toBe(true);
  });

  it("Monday and Wednesday carry their rehearsal lifts", () => {
    const names = (i: number) => parsed[i].exercises.map((e) => e.name);
    expect(names(0)).toEqual(expect.arrayContaining(["Back Squat", "Barbell Hip Thrust"]));
    expect(names(1)).toEqual(expect.arrayContaining(["Bench Press", "Barbell Row", "Pull-Ups"]));
  });

  it("Friday is power intro, the Cooper run/walk card, then the cooldown", () => {
    expect(segs[2].map((s) => s.id)).toEqual(["warmup", "ex1", "ex2", "task-cooper-12-minute-run-or-walk", "cooldown"]);
  });
});
