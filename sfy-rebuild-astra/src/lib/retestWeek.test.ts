import { describe, it, expect } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { sliceWeek, listDays, sliceDay } from "./sessionPlan";
import { parseDay, servesParsed } from "./parseSession";
import { exercisesToSegments, type ClassicExercise } from "./classicSegments";

// Week 22 is what a member sees after 21 weeks of training, and it was being
// invented: the embedded file was prose the parser couldn't read, so every day
// fell to the model (Marcella, 2026-10-11). The v3 rewrite then never reached
// members, partly because it was embedded-ready only with Windows line endings,
// which the parser reads as nothing but a warm-up.

describe("BLOCK_SOURCES line endings", () => {
  it("no block carries a carriage return", () => {
    for (const [key, text] of Object.entries(BLOCK_SOURCES)) {
      expect(text.includes("\r"), `${key} has \\r`).toBe(false);
    }
  });
});

describe("Week 22 (retest) is served exactly as Derek wrote it", () => {
  const week = sliceWeek(BLOCK_SOURCES.retest, 22);
  const days = listDays(week);
  const parsed = days.map((d) => parseDay(sliceDay(week, d.id)));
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

  it("is four days: Mon lift, Wed run/walk, Thu lift, Sat fun movement", () => {
    expect(days.map((d) => d.label.split(" ")[0])).toEqual(["Monday", "Wednesday", "Thursday", "Saturday"]);
  });

  it("every day is served from the parse, never handed to the model", () => {
    for (const p of parsed) expect(servesParsed(p, "retest")).toBe(true);
  });

  it("Monday Back Squat keeps the full compare-to-Week-4 cue", () => {
    // The 150-character cue slice used to end this line at "compare to W".
    const squat = parsed[0].exercises.find((e) => e.name === "Back Squat");
    expect(squat, "Back Squat must parse").toBeDefined();
    expect(squat!.cue).toBe(
      "3 sets: 12 easy → 8 moderate → 5RM PR attempt @ RPE 8–9 · pause held · rest 2 min · stop when the bar slows, not at failure — 🏆 PR: 5RM, compare to Week 4 · Beginner: Goblet Squat",
    );
  });

  it("each lift day is the 3 lifts Derek named, each on 12 easy → 8 moderate → 5RM, plus a max pull-up set", () => {
    const ladder = (p: (typeof parsed)[number]) =>
      p.exercises.filter((e) => e.setReps).map((e) => [e.name, e.setReps!.map((s) => s.label).join(" / ")]);
    const L = "12 easy / 8 moderate / 5RM";
    expect(ladder(parsed[0])).toEqual([["Back Squat", L], ["Barbell Overhead Press", L]]);
    expect(ladder(parsed[2])).toEqual([["Conventional/Seedman Hybrid Deadlift", L], ["Bench Press", L], ["Barbell Hip Thrust", L]]);
    const pull = parsed[0].exercises.find((e) => e.name === "Pull-Ups")!;
    expect([pull.sets, pull.repsText, pull.prTracked]).toEqual([1, "max reps", true]);
    for (const p of [parsed[0], parsed[2]]) {
      for (const e of p.exercises.filter((x) => x.setReps)) expect(e.prTracked).toBe(true);
    }
  });

  it("no primary power and exactly one core move on each lift day", () => {
    for (const p of [parsed[0], parsed[2]]) {
      expect(p.exercises.filter((e) => e.role === "power-primary")).toEqual([]);
      expect(p.exercises.filter((e) => e.role === "power-primer")).toHaveLength(1);
      const segs = exercisesToSegments(p.exercises.map(toClassic));
      const core = segs.find((s) => s.id === "core");
      expect(core && core.kind === "exercises" ? core.exercises.length : 0).toBe(1);
    }
  });

  it("Wednesday is warm-up and mobility, the Cooper test, then hang, squat and box breathing", () => {
    // Derek, 2026-10-11: "normal warm up and mobility, then 12 minute test ...
    // then cool down of hang, squat, box breathing."
    const segs = exercisesToSegments(parsed[1].exercises.map(toClassic));
    expect(segs.map((s) => s.id)).toEqual(["warmup", "task-cooper-12-minute-run-or-walk", "cooldown"]);
    const warm = segs[0];
    expect(warm.kind === "checklist" && warm.items.some((i) => /mobility/i.test(i.label))).toBe(true);
    const cool = segs[2];
    expect(cool.kind === "checklist" ? cool.items.map((i) => i.label) : []).toEqual([
      "Dead Hang — 60s",
      "Deep Squat Hold — 60s",
      "Box Breathing — 8 rounds",
    ]);
  });

  it("the cardio days are tick-off cards: no rep boxes, no timers", () => {
    for (const p of [parsed[1], parsed[3]]) {
      const segs = exercisesToSegments(p.exercises.map(toClassic));
      expect(segs.every((s) => s.kind === "checklist")).toBe(true);
    }
    // The Cooper retest and the Snapshot are both there to tick.
    const ids = parsed.flatMap((p) => exercisesToSegments(p.exercises.map(toClassic)).map((s) => s.id));
    expect(ids).toContain("task-cooper-12-minute-run-or-walk");
    expect(ids).toContain("task-youthspan-snapshot-retest");
  });
});
