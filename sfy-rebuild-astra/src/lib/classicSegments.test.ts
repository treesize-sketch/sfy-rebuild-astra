import { describe, it, expect } from "vitest";
import { adoptAuthored, coreMovements, exercisesToSegments, isMemberAdjusted, mergeSavedExercises, reconcileChecklists, restToSec, type ClassicExercise } from "./classicSegments";
import type { Segment } from "./engineSession";
import { MOBILITY_SECTIONS } from "./mobilityRoutine";
import { BLOCK_SOURCES } from "./blockData";
import { listDays, sliceDay, sliceWeek } from "./sessionPlan";
import { absWeekFor } from "../../tests/classicWeeks";
import { parseDay } from "./parseSession";

const set = (over: Partial<ClassicExercise["sets"][number]> = {}) => ({
  targetReps: 8, weight: "", actualReps: "", completed: false, ...over,
});

const ex = (name: string, role: string, sets = 3, over: Partial<ClassicExercise> = {}): ClassicExercise => ({
  name, role, rest: "90s", coachingCue: `${name} cue`, prTracked: false,
  sets: Array.from({ length: sets }, () => set()),
  ...over,
});

it("pairs only the shared rounds even when the second partner has multiple extra sets", () => {
  const first = ex("First", "superset", 2, { pairSlot: 1 });
  const second = ex("Second", "superset", 4, { pairSlot: 1 });
  second.sets[3].weight = "65";
  const next = ex("Third", "superset", 2, { pairSlot: 2 });
  const cards = exercisesToSegments([first, second, next]);
  expect(cards.map(s => s.kind)).toEqual(["checklist", "superset", "exercises", "exercises"]);
  const [warmup, pair, tail, nextCard] = cards;
  expect(warmup.id).toBe("warmup");
  expect(nextCard.title).toBe("Third");
  if (pair.kind !== "superset" || tail.kind !== "exercises") throw Error("Missing remaining sets");
  expect(pair.rounds).toBe(2);
  expect(pair.b.sets).toHaveLength(2);
  expect(tail.exercises[0].name).toBe("Second");
  expect(tail.exercises[0].sets.map(s => s.weight)).toEqual(["", "65"]);
  expect(second.sets).toHaveLength(4);
});

const PUSH_DAY: ClassicExercise[] = [
  ex("Dynamic Warmup", "warmup", 1, { rest: "-", coachingCue: "10 min: bike/row, band pull-aparts, scap push-ups." }),
  ex("Core: Side Plank", "core", 3, { rest: "30s" }),
  ex("Med Ball Throw", "power-primary", 3),
  ex("Bench Press", "strength-primary", 3, { rest: "150s", prTracked: true }),
  ex("Incline DB Press", "superset", 3),
  ex("Step-Down", "superset", 3, { rest: "120s" }),
  ex("Cooldown", "cooldown", 1, { rest: "-", coachingCue: "Easy spin + breathe." }),
];

// The DRIVE block authors core as a middot list with a colon after each name,
// not the "A + B" form the push/pull files use. Only "+" was handled, so every
// Drive core rendered as ONE row with both movements crushed together —
// reported 2026-08-05 as "the core is garbled together".
describe("coreMovements — the Drive middot format", () => {
  it("splits a '·' list and drops the colon from the name", () => {
    const m = coreMovements(
      "· Kazakhstan Crunch: 2×10/side — oblique-driven, controlled (transverse) · Hollow Hold: 2×40s"
    );
    expect(m.map((x) => x.name)).toEqual(["Kazakhstan Crunch", "Hollow Hold"]);
    expect(m[0].sets).toHaveLength(2);
    expect(m[0].sets[0].repsLabel).toBe("10/side");
    expect(m[1].sets[0].repsLabel).toBe("40s");
  });

  it("keeps the em-dash tail as coaching, not part of the name", () => {
    const m = coreMovements("· Kazakhstan Crunch: 2×10/side — oblique-driven, controlled (transverse)");
    expect(m[0].name).toBe("Kazakhstan Crunch");
    expect(m[0].cues).toContain("oblique-driven, controlled");
    expect(m[0].cues).toContain("transverse");
  });

  it("does NOT split on a middot inside a parenthetical", () => {
    // "(frontal · coil)" was tearing the movement in two, giving rows titled
    // "…(frontal" and "coil)".
    const m = coreMovements("· Side Plank with Rotation (reach-through) 3×8/side (frontal · coil)");
    expect(m).toHaveLength(1);
    expect(m[0].name).toBe("Side Plank with Rotation (reach-through)");
    expect(m[0].cues).toContain("frontal · coil");
  });

  it("still handles the original '+' form unchanged", () => {
    const m = coreMovements("Side Plank 3×30s/side (frontal) + Hollow Hold 3×20–30s (anti-extension)");
    expect(m.map((x) => x.name)).toEqual(["Side Plank", "Hollow Hold"]);
  });
});

describe("coreMovements", () => {
  it("splits a full core cue into per-movement rows with targets", () => {
    const m = coreMovements("Side Plank 3×30s/side (frontal) + Hollow Hold 3×20–30s (anti-extension)");
    expect(m.map((x) => x.name)).toEqual(["Side Plank", "Hollow Hold"]);
    expect(m[0].sets).toHaveLength(3);
    expect(m[0].sets[0].repsLabel).toBe("30s/side");
    expect(m[0].logType).toBe("check");
    expect(m[0].cues).toEqual(["frontal"]);
    expect(m[1].sets[0].repsLabel).toBe("20–30s");
  });

  it("parses rep ranges and per-side reps", () => {
    const m = coreMovements("Bicycle Crunch 3×12–15/side + Reverse Crunch 3×12–15");
    expect(m[0].sets[0].repsLabel).toBe("12–15/side");
    expect(m[1].sets[0].repsLabel).toBe("12–15");
  });

  it("handles the compact bullet form (no authored sets/reps → 3×, no target)", () => {
    const m = coreMovements("Side Plank w/ leg abduction + Ab Wheel Rollout");
    expect(m.map((x) => x.name)).toEqual(["Side Plank w/ leg abduction", "Ab Wheel Rollout"]);
    expect(m[0].sets).toHaveLength(3);
    expect(m[0].sets[0].repsLabel).toBe("");
  });

  it("returns [] for empty input", () => {
    expect(coreMovements("")).toEqual([]);
  });
});

describe("core segment (per-movement, migration)", () => {
  const day: ClassicExercise[] = [
    { name: "Core", role: "core", rest: "30s", prTracked: false,
      coachingCue: "Hanging Leg Raise 3×8–12 (sagittal) + Side Plank 3×25–30s/side (frontal)",
      sets: [{ targetReps: 1, weight: "", actualReps: "", completed: false }] },
  ];
  it("core segment renders one row per movement", () => {
    const segs = exercisesToSegments(day);
    const core = segs.find((s) => s.id === "core");
    if (!core || core.kind !== "exercises") throw new Error("no core");
    expect(core.exercises.map((e) => e.name)).toEqual(["Hanging Leg Raise", "Side Plank"]);
  });
  it("migrates a legacy single-'Core' saved segment to the authored layout", () => {
    const authored = exercisesToSegments(day);
    const legacy: Segment[] = [{ kind: "exercises", id: "core", title: "Core", subtitle: "", durationMin: 0,
      exercises: [{ name: "Core", cues: [], logType: "check", restSec: 0, prTracked: false,
        sets: [{ targetReps: 0, repsLabel: "", weight: "", actualReps: "", completed: true }] }] }];
    const out = reconcileChecklists(authored, legacy);
    if (out[0].kind !== "exercises") throw new Error("not exercises");
    expect(out[0].exercises.map((e) => e.name)).toEqual(["Hanging Leg Raise", "Side Plank"]);
  });
});

describe("restToSec", () => {
  it("parses seconds, minutes, ranges, and dashes", () => {
    expect(restToSec("90s")).toBe(90);
    expect(restToSec("2min")).toBe(120);
    expect(restToSec("2.5min")).toBe(150);
    expect(restToSec("2-3min")).toBe(180);
    expect(restToSec("-")).toBe(0);
    expect(restToSec("")).toBe(0);
  });
});

describe("exercisesToSegments", () => {
  const segs = exercisesToSegments(PUSH_DAY);

  it("produces the engine card flow: warmup, core, lifts, superset, cooldown", () => {
    expect(segs.map((s) => s.kind)).toEqual([
      "checklist", "exercises", "exercises", "exercises", "superset", "checklist",
    ]);
    expect(segs.map((s) => s.id)).toEqual(["warmup", "core", "ex2", "ex3", "ss1", "cooldown"]);
  });

  it("warmup keeps the day's cardio and swaps in the STANDARD mobility routine", () => {
    const w = segs[0];
    if (w.kind !== "checklist") throw new Error("not checklist");
    expect(w.items[0].label).toMatch(/^Easy cardio — 10 min/);
    expect(w.items.slice(1).map((i) => i.label)).toEqual(MOBILITY_SECTIONS.map((s) => s.label));
    expect(w.items[1].videoUrl).toBe("/demos/mobility/neck.mp4");
  });

  it("lifts become their own weighted cards with parsed rest + PR flag", () => {
    const bench = segs[3];
    if (bench.kind !== "exercises") throw new Error("not exercises");
    expect(bench.title).toBe("Bench Press");
    expect(bench.exercises[0].logType).toBe("weights");
    expect(bench.exercises[0].restSec).toBe(150);
    expect(bench.exercises[0].prTracked).toBe(true);
  });

  it("consecutive superset roles pair up with shared rest", () => {
    const ss = segs[4];
    if (ss.kind !== "superset") throw new Error("not superset");
    expect(ss.a.name).toBe("Incline DB Press");
    expect(ss.b.name).toBe("Step-Down");
    expect(ss.rounds).toBe(3);
    expect(ss.restAfterPairSec).toBe(120);
  });

  it("core logs by check, not weights", () => {
    const core = segs[1];
    if (core.kind !== "exercises") throw new Error("not exercises");
    expect(core.exercises[0].logType).toBe("check");
  });

  it("segment ids are deterministic (adjustments must survive reload)", () => {
    expect(exercisesToSegments(PUSH_DAY).map((s) => s.id)).toEqual(segs.map((s) => s.id));
  });
});

describe("mergeSavedExercises (legacy log carry-over)", () => {
  it("restores weights, reps, and completion by name + set index", () => {
    const saved: ClassicExercise[] = [
      ex("Bench Press", "strength-primary", 3, {
        sets: [set({ weight: "185", actualReps: "8", completed: true }), set(), set()],
      }),
    ];
    const merged = mergeSavedExercises(exercisesToSegments(PUSH_DAY), saved);
    const bench = merged.find((s) => s.kind === "exercises" && s.title === "Bench Press");
    if (!bench || bench.kind !== "exercises") throw new Error("missing");
    expect(bench.exercises[0].sets[0]).toMatchObject({ weight: "185", actualReps: "8", completed: true });
    expect(bench.exercises[0].sets[1].completed).toBe(false);
  });

  it("marks warmup checklist done when the legacy warmup was completed", () => {
    const saved: ClassicExercise[] = [
      ex("Warm-up", "warmup", 1, { sets: [set({ completed: true })] }),
    ];
    const merged = mergeSavedExercises(exercisesToSegments(PUSH_DAY), saved);
    const w = merged[0];
    if (w.kind !== "checklist") throw new Error("not checklist");
    expect(w.items.every((i) => i.done)).toBe(true);
  });

  it("does not mutate its input", () => {
    const segs = exercisesToSegments(PUSH_DAY);
    const before = JSON.stringify(segs);
    mergeSavedExercises(segs, [ex("Bench Press", "strength-primary", 3, { sets: [set({ completed: true }), set(), set()] })]);
    expect(JSON.stringify(segs)).toBe(before);
  });
});

describe("reconcileChecklists (routine updates beat saved/cached logs)", () => {
  const checklist = (id: string, labels: string[], done = false): Segment => ({
    kind: "checklist", id, title: id, subtitle: "", durationMin: 0,
    items: labels.map((label) => ({ label, done })),
  });

  it("saved OLD warmup content is replaced by authored items (Derek's engine-mobility case)", () => {
    const authored = [checklist("warmup", ["Easy cardio", "Neck mobility", "Ankle mobility"])];
    const saved = [checklist("warmup", ["Bike 5 min", "band pull-aparts", "arm circles"])];
    const out = reconcileChecklists(authored, saved);
    expect(out[0].kind).toBe("checklist");
    if (out[0].kind !== "checklist") throw new Error();
    expect(out[0].items.map((i) => i.label)).toEqual(["Easy cardio", "Neck mobility", "Ankle mobility"]);
    expect(out[0].items.every((i) => !i.done)).toBe(true);
  });

  it("a fully-done saved checklist stays fully done under new content", () => {
    const authored = [checklist("warmup", ["Easy cardio", "Neck mobility"])];
    const saved = [checklist("warmup", ["Old item"], true)];
    const out = reconcileChecklists(authored, saved);
    if (out[0].kind !== "checklist") throw new Error();
    expect(out[0].items.every((i) => i.done)).toBe(true);
  });

  it("matching labels carry their individual ✓ state", () => {
    const authored = [checklist("warmup", ["Easy cardio", "Neck mobility"])];
    const saved: Segment[] = [{
      kind: "checklist", id: "warmup", title: "Warmup", subtitle: "", durationMin: 0,
      items: [{ label: "Easy cardio", done: true }, { label: "Neck mobility", done: false }],
    }];
    const out = reconcileChecklists(authored, saved);
    if (out[0].kind !== "checklist") throw new Error();
    expect(out[0].items.map((i) => i.done)).toEqual([true, false]);
  });

  it("non-checklist segments pass through untouched (adjustments survive)", () => {
    const authored = exercisesToSegments(PUSH_DAY);
    const savedBench = authored.find((s) => s.id === "ex3")!;
    const out = reconcileChecklists(authored, [structuredClone(savedBench)]);
    expect(out).toHaveLength(1);
    expect(JSON.stringify(out[0])).toBe(JSON.stringify(savedBench));
  });
});

describe("core rows the member actually reads", () => {
  it("drops the item label, the section rest, and dose continuations", () => {
    // Balance/efficient authors core as one line:
    //   "B1: Side Plank + Leg Abduction 2×30s + 8 abductions/side · B2: Ab Wheel
    //    Rollout 2×8 · rest 45s"
    // which gave the member five rows, two of them titled "B1: Side Plank" and
    // "rest 45s" (found 2026-08-07 by the missing-lift audit).
    const moves = coreMovements(
      "B1: Side Plank + Leg Abduction 2×30s + 8 abductions/side · B2: Ab Wheel Rollout 2×8 · rest 45s"
    );
    expect(moves.map((m) => m.name)).toEqual(["Side Plank", "Leg Abduction", "Ab Wheel Rollout"]);
    // The continuation is kept as coaching on the movement it belongs to.
    expect(moves[1].cues.join(" ")).toContain("8 abductions/side");
  });
});

describe("a content fix reaches a session the member already opened", () => {
  // Opening a workout persists a snapshot of it. Taking that snapshot wholesale
  // on the next load meant a corrected day could never reach the member again:
  // push W1 Thursday still showed the collapsed superset a day after the parser
  // fix shipped, purely because it was Derek's "next up" session (2026-08-07).
  const authored = exercisesToSegments(PUSH_DAY);

  /** The same session as it was saved BEFORE a fix: one card where the authored
   * session now has a pair, with a set already logged on it. */
  function staleSave(): Segment[] {
    return authored.map((s) => {
      if (s.kind !== "superset") return s;
      return {
        kind: "exercises",
        id: s.id,
        title: s.a.name,
        subtitle: "",
        durationMin: 0,
        exercises: [{ ...s.a, sets: s.a.sets.map((set, i) => (i === 0 ? { ...set, weight: "25", actualReps: "12", completed: true } : set)) }],
      } as Segment;
    });
  }

  it("adopts the authored structure and carries the logged sets across", () => {
    const merged = adoptAuthored(authored, staleSave());
    const pair = merged.find((s) => s.kind === "superset");
    expect(pair, "the recovered pair is back").toBeTruthy();
    if (pair?.kind !== "superset") throw new Error("not superset");
    // The half that WAS logged keeps its numbers…
    expect(pair.a.sets[0].weight).toBe("25");
    expect(pair.a.sets[0].actualReps).toBe("12");
    expect(pair.a.sets[0].completed).toBe(true);
    // …and the half that had nowhere to be logged is now there, empty.
    expect(pair.b.sets[0].completed).toBe(false);
  });

  it("carries checklist ticks, including a whole checklist ticked at once", () => {
    const saved = authored.map((s) =>
      s.kind === "checklist" ? { ...s, items: s.items.map((i) => ({ ...i, done: true })) } : s
    );
    const merged = adoptAuthored(authored, saved);
    for (const s of merged) {
      if (s.kind === "checklist") expect(s.items.every((i) => i.done), s.id).toBe(true);
    }
  });

  it("leaves a member's own swap alone", () => {
    // A tap-swap is a deliberate choice and must survive — isMemberAdjusted is
    // what stops the authored structure from stomping on it.
    const swapped = authored.map((s) => {
      if (s.kind !== "superset") return s;
      return { ...s, a: { ...s.a, name: "Push-Up", original: { name: s.a.name, cues: s.a.cues, prTracked: !!s.a.prTracked } } };
    });
    expect(isMemberAdjusted(swapped)).toBe(true);
    expect(isMemberAdjusted(authored)).toBe(false);
    expect(isMemberAdjusted(staleSave())).toBe(false);
  });

  it("does not resurrect logged sets onto a movement that was renamed", () => {
    // A different movement is a different movement — its numbers are not yours.
    const saved = authored.map((s) =>
      s.kind === "exercises" && s.id === "ex2"
        ? { ...s, exercises: s.exercises.map((e) => ({ ...e, name: "Something Else", sets: e.sets.map((x) => ({ ...x, weight: "999" })) })) }
        : s
    );
    const merged = adoptAuthored(authored, saved);
    const ex2 = merged.find((s) => s.id === "ex2");
    if (ex2?.kind !== "exercises") throw new Error("not exercises");
    expect(ex2.exercises[0].sets[0].weight).toBe("");
  });
});

// Week 22 v4 (2026-10-11): a tick-off task renders as a checklist card, and a
// day made only of tasks (the fun-movement Saturday) is not given a warm-up.
describe("tick-off tasks (role: checklist)", () => {
  const task = (name: string, cue: string) => ex(name, "checklist", 1, { rest: "-", coachingCue: cue });

  it("titles the card with the slot, ticks the first chunk, and keeps the rest as the how", () => {
    const segs = exercisesToSegments([
      task("Fun Movement", "30 to 60 minutes of something you enjoy · Hike, dance, swim · Conversation pace, no tracking."),
    ]);
    expect(segs).toHaveLength(1); // no warm-up on a tasks-only day
    const s = segs[0] as Extract<Segment, { kind: "checklist" }>;
    expect(s.kind).toBe("checklist");
    expect(s.id).toBe("task-fun-movement");
    expect(s.title).toBe("Fun Movement");
    expect(s.items).toEqual([
      { label: "30 to 60 minutes of something you enjoy", note: "Hike, dance, swim. Conversation pace, no tracking.", done: false },
    ]);
  });

  it("a lift day with a task still gets the standard warm-up first", () => {
    const segs = exercisesToSegments([
      task("Youthspan Snapshot Retest", "Do this first, in the Youthspan tab"),
      ex("Back Squat", "strength-primary", 3),
    ]);
    expect(segs.map((s) => s.id)).toEqual(["warmup", "task-youthspan-snapshot-retest", expect.any(String)]);
  });

  it("a ladder keeps one target per set on the rendered rows", () => {
    const ladder = ex("Back Squat", "strength-primary", 3, {
      sets: [
        set({ targetReps: 12, repsText: "12 easy" }),
        set({ targetReps: 8, repsText: "8 moderate" }),
        set({ targetReps: 5, repsText: "5RM" }),
      ],
    });
    const lift = exercisesToSegments([ladder]).find((s) => s.kind === "exercises") as Extract<Segment, { kind: "exercises" }>;
    expect(lift.exercises[0].sets.map((x) => [x.targetReps, x.repsLabel])).toEqual([[12, "12 easy"], [8, "8 moderate"], [5, "5RM"]]);
  });
});

// Wording sweep PR 3 (Oct 2026): two authored days put the same card title
// on screen twice. Pinned against the real embedded program, not a fixture.
describe("authored days: no repeated card titles, no design-notes leak", () => {
  const segsFor = (key: string, block: Parameters<typeof absWeekFor>[0], week: number, label: RegExp) => {
    const wk = sliceWeek(BLOCK_SOURCES[key], absWeekFor(block, week));
    const day = listDays(wk).find((d) => label.test(d.label))!;
    expect(day, `${key} W${week} ${label}`).toBeTruthy();
    const parsed = parseDay(sliceDay(wk, day.id));
    return {
      parsed,
      segs: exercisesToSegments(parsed.exercises.map((e) => ({
        name: e.name, role: e.role, rest: e.rest, coachingCue: e.cue, prTracked: e.prTracked,
        sets: Array.from({ length: Math.max(1, Math.min(e.sets, 10)) }, () => set({ targetReps: e.reps })),
      }))),
    };
  };

  it("the last day of a week stops at the next heading at its own level (Balance Efficient W4 Fri)", () => {
    const { parsed } = segsFor("balance_efficient", "balance", 4, /friday/i);
    expect(parsed.exercises.map((e) => e.name)).not.toContain("lower-unilateral");
    expect(parsed.exercises.some((e) => /design|superset logic|item 8/i.test(e.cue))).toBe(false);
  });

  it("Week 0 Friday no longer reads the assessment summary's test list", () => {
    const { segs } = segsFor("assessment", "assessment", 1, /friday/i);
    expect(segs.map((s) => s.title)).not.toContain("Single-leg balance");
  });

  it("Push Efficient W1 Fri: one movement card + one Core card, unique ids", () => {
    const { segs } = segsFor("push_efficient", "push", 1, /friday/i);
    const core = segs.filter((s) => /^core/.test(s.id)) as Extract<Segment, { kind: "exercises" }>[];
    expect(core.map((s) => [s.id, s.title, s.subtitle])).toEqual([
      ["core", "Side Hip Lift", "Core"],
      ["core2", "Core", ""],
    ]);
    expect(core[1].exercises.map((e) => e.name)).toEqual(["Suitcase Carry", "Core from rotation"]);
    expect(new Set(segs.map((s) => s.id)).size).toBe(segs.length);
  });

  it("a day with one core slot keeps the plain 'core' id and title (saved logs use it)", () => {
    const segs = exercisesToSegments(PUSH_DAY);
    const core = segs.filter((s) => /^core/.test(s.id));
    expect(core.map((s) => [s.id, s.title])).toEqual([["core", "Core"]]);
  });
});
