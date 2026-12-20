import { describe, it, expect } from "vitest";
import { applyEquipmentTier, ladderForName, LADDERS } from "./equipmentTier";
import type { ClassicExercise } from "./classicSegments";

const ex = (name: string, role: string, prTracked = false): ClassicExercise => ({
  name, role, rest: "120s", coachingCue: `${name} cue`, prTracked,
  sets: [{ targetReps: 8, weight: "", actualReps: "", completed: false }],
});

const DAY: ClassicExercise[] = [
  ex("Warm-up", "warmup"),
  ex("Core", "core"),
  ex("Back Squat", "strength-primary", true),
  ex("Barbell Bench Press", "strength-primary", true),
  ex("Conventional Deadlift", "strength-primary", true),
  ex("Barbell Overhead Press", "secondary"),
  ex("Barbell Row", "accessory"),
  ex("DB Hammer Curl", "accessory"),
  ex("Cooldown", "cooldown"),
];

describe("applyEquipmentTier", () => {
  it("full_gym is a no-op", () => {
    const { exercises, changes } = applyEquipmentTier(DAY, "full_gym");
    expect(exercises).toBe(DAY);
    expect(changes).toEqual([]);
  });

  it("home_basic swaps barbell lifts to DB variants, never touches warmup/core/cooldown or existing DB work", () => {
    const { exercises, changes } = applyEquipmentTier(DAY, "home_basic");
    const byRole = Object.fromEntries(exercises.map((e) => [e.role === "strength-primary" ? e.name : e.role, e]));
    expect(exercises.find((e) => e.role === "warmup")!.name).toBe("Warm-up");
    expect(exercises.find((e) => e.role === "core")!.name).toBe("Core");
    expect(exercises.find((e) => e.role === "cooldown")!.name).toBe("Cooldown");
    // DB Hammer Curl already doable → untouched.
    expect(exercises.find((e) => e.name === "DB Hammer Curl")).toBeTruthy();
    // Swaps happened.
    expect(exercises.map((e) => e.name)).toContain("Goblet Squat");
    expect(exercises.map((e) => e.name)).toContain("DB Bench Press");
    expect(exercises.map((e) => e.name)).toContain("DB Romanian Deadlift");
    expect(changes.length).toBeGreaterThanOrEqual(4);
    expect(byRole).toBeTruthy();
  });

  it("subs of PR slots stay PR-tracked AS THEIR OWN LIFT", () => {
    const { exercises } = applyEquipmentTier(DAY, "home_basic");
    // Back Squat (PR slot) → Goblet Squat keeps a PR slot under its own name.
    expect(exercises.find((e) => e.name === "Goblet Squat")!.prTracked).toBe(true);
    expect(exercises.find((e) => e.name === "DB Bench Press")!.prTracked).toBe(true);
  });

  it("subs of non-PR slots stay non-PR; rows/bands are never tracked regardless", () => {
    const { exercises } = applyEquipmentTier(
      [ex("Barbell Row", "accessory", true), ex("Barbell Overhead Press", "secondary")],
      "home_basic"
    );
    // Row sub: even from a (wrongly) flagged original, rows never hold PRs.
    expect(exercises.find((e) => /row/i.test(e.name))!.prTracked).toBe(false);
    // Non-PR original → non-PR sub.
    expect(exercises.find((e) => e.name === "DB Overhead Press")!.prTracked).toBe(false);
  });

  it("bodyweight tier converts to no-equipment movements at the canonical rung", () => {
    const { exercises } = applyEquipmentTier(DAY, "bodyweight");
    const names = exercises.map((e) => e.name);
    expect(names).toContain("Bulgarian Split Squat"); // squat
    expect(names).toContain("Push-Up"); // bench
    expect(names).toContain("Pike Push-Up"); // OHP
  });

  it("bodyweight PR slots become rep-PR-eligible bodyweight lifts", () => {
    const { exercises } = applyEquipmentTier(DAY, "bodyweight");
    expect(exercises.find((e) => e.name === "Push-Up")!.prTracked).toBe(true);
    expect(exercises.find((e) => e.name === "Bulgarian Split Squat")!.prTracked).toBe(true);
  });

  it("a saved rung picks the harder variation and clamps to the ladder", () => {
    const squatLadder = LADDERS["squat"];
    const top = squatLadder.length - 1;
    const { exercises } = applyEquipmentTier(DAY, "bodyweight", { squat: top, hpress: 0 });
    const names = exercises.map((e) => e.name);
    expect(names).toContain(squatLadder[top]); // advanced rung served
    expect(names).toContain("Incline Push-Up"); // regressed rung served
    // Out-of-range rung clamps instead of crashing.
    const clamped = applyEquipmentTier(DAY, "bodyweight", { squat: 99 });
    expect(clamped.exercises.map((e) => e.name)).toContain(squatLadder[top]);
  });

  it("ladder cue tells the member how to advance (or that they're at the top)", () => {
    const { exercises } = applyEquipmentTier(DAY, "bodyweight");
    const push = exercises.find((e) => e.name === "Push-Up")!;
    expect(push.coachingCue).toMatch(/Ladder 2\/4/);
    expect(push.coachingCue).toMatch(/Feet-Elevated Push-Up/);
    const atTop = applyEquipmentTier(DAY, "bodyweight", { hpress: 3 });
    expect(atTop.exercises.find((e) => e.name === "Archer Push-Up")!.coachingCue).toMatch(/top rung/i);
  });

  it("regression: Barbell/Bent-Over Row and plural Pull-Ups get substituted; cardio rowing doesn't", () => {
    // Jul 24 bugs: a bare \brow\b in ALREADY_OK exempted barbell rows entirely,
    // and the vertical-pull rule missed the plural "Pull-Ups" as authored.
    const day = [ex("Barbell Row", "accessory"), ex("Pull-Ups", "secondary"), ex("Rowing Machine Intervals", "cardio")];
    const bw = applyEquipmentTier(day, "bodyweight").exercises.map((e) => e.name);
    expect(bw).not.toContain("Barbell Row");
    expect(bw).not.toContain("Pull-Ups");
    expect(bw).toContain("Rowing Machine Intervals");
    const home = applyEquipmentTier(day, "home_basic").exercises.map((e) => e.name);
    expect(home).toContain("1-Arm DB Row");
    expect(home).toContain("Band Lat Pulldown");
  });

  it("ladderForName locates any rung name, case-insensitively", () => {
    expect(ladderForName("push-up")).toMatchObject({ id: "hpress", index: 1 });
    expect(ladderForName("Feet-Elevated Inverted Row")).toMatchObject({ id: "hpull", index: 2 });
    expect(ladderForName("Back Squat")).toBeNull();
  });
});

// Regression pins from the 2026-07-26 beta test ("Ray", home_basic: dumbbells,
// bench, bands — no kettlebell, no cable machine, no pull-up bar). The filter
// only ever covered barbells and pull-up bars, so these walked straight through
// to a member who owned none of them.
describe("implement leaks — KB and cable work (beta test 2026-07-26)", () => {
  const leaky: ClassicExercise[] = [
    ex("KB Clean", "power-primary", true),
    ex("KB Fly", "accessory"),
    ex("Cable Woodchop", "core"),
    ex("Cable Row", "accessory"),
  ];

  it("home_basic gets no kettlebell or cable work", () => {
    const names = applyEquipmentTier(leaky, "home_basic")
      .exercises.map((e) => e.name.toLowerCase())
      .join(" | ");
    expect(names).not.toMatch(/\bkb\b|kettlebell/);
    expect(names).not.toMatch(/cable/);
  });

  it("bodyweight gets no kettlebell or cable work either", () => {
    const names = applyEquipmentTier(leaky, "bodyweight")
      .exercises.map((e) => e.name.toLowerCase())
      .join(" | ");
    expect(names).not.toMatch(/\bkb\b|kettlebell|cable/);
  });

  it("a cable ROW becomes a row, not a woodchop — the movement is preserved", () => {
    const { exercises } = applyEquipmentTier([ex("Cable Row", "accessory")], "home_basic");
    expect(exercises[0].name).toBe("1-Arm DB Row");
  });

  it("core is substituted but NEVER dropped", () => {
    const { exercises } = applyEquipmentTier([ex("Cable Woodchop", "core")], "home_basic");
    expect(exercises).toHaveLength(1);
    expect(exercises[0].role).toBe("core");
    expect(exercises[0].name).toBe("Band Woodchop");
  });

  it("bodyweight members are not exempted into dumbbell or band work", () => {
    const gear: ClassicExercise[] = [ex("DB Bench Press", "strength-primary"), ex("Band Lat Pulldown", "accessory")];
    const names = applyEquipmentTier(gear, "bodyweight")
      .exercises.map((e) => e.name.toLowerCase())
      .join(" | ");
    expect(names).not.toMatch(/\bdb\b|dumbbell|band/);
  });

  // Found in beta pass 2 (2026-07-27): these survived the first round of fixes.
  it("no med ball reaches a home member — a home gym has no medicine ball", () => {
    const day: ClassicExercise[] = [
      ex("Med Ball Rotational Throw", "power-primary", true),
      ex("Med Ball Scoop Throw", "power-primary", true),
    ];
    for (const tier of ["home_basic", "bodyweight"] as const) {
      const names = applyEquipmentTier(day, tier).exercises.map((e) => e.name.toLowerCase()).join(" | ");
      expect(names, tier).not.toMatch(/med ?ball|medicine ball/);
    }
  });

  it("no bar hang survives in a warmup or cooldown without a bar", () => {
    const day: ClassicExercise[] = [ex("Dead Hang", "cooldown"), ex("Passive Hang", "warmup")];
    for (const tier of ["home_basic", "bodyweight"] as const) {
      const out = applyEquipmentTier(day, tier).exercises;
      expect(out, tier).toHaveLength(2); // never dropped
      expect(out.map((e) => e.name.toLowerCase()).join(" | "), tier).not.toMatch(/hang/);
    }
  });

  it("equipment-light warmups and cooldowns are still left alone", () => {
    const day: ClassicExercise[] = [ex("Cat/Cow", "warmup"), ex("Deep Squat Hold", "cooldown"), ex("Band Pull-Apart", "warmup")];
    const out = applyEquipmentTier(day, "home_basic").exercises.map((e) => e.name);
    expect(out).toEqual(["Cat/Cow", "Deep Squat Hold", "Band Pull-Apart"]);
  });

  it("home_basic KEEPS its dumbbells and bands — the exemption is tier-scoped", () => {
    const gear: ClassicExercise[] = [ex("DB Hammer Curl", "accessory"), ex("Band Pull-Apart", "accessory")];
    const { exercises } = applyEquipmentTier(gear, "home_basic");
    expect(exercises.map((e) => e.name)).toEqual(["DB Hammer Curl", "Band Pull-Apart"]);
  });
});

// Week 22 v4 (2026-10-11): every lift is a ladder — 12 easy → 8 moderate → 5RM.
// The swap copied set 1 onto every set, so a home member's 5RM attempt became a
// third easy set of 12.
describe("a ladder survives the equipment swap", () => {
  const ladder = (name: string): ClassicExercise => ({
    name, role: "strength-primary", rest: "2min", coachingCue: `${name} cue`, prTracked: true,
    sets: [
      { targetReps: 12, repsText: "12 easy", weight: "", actualReps: "", completed: false },
      { targetReps: 8, repsText: "8 moderate", weight: "", actualReps: "", completed: false },
      { targetReps: 5, repsText: "5RM", weight: "", actualReps: "", completed: false },
    ],
  });

  it("Back Squat → Goblet Squat keeps 12 easy / 8 moderate / 5RM", () => {
    const [sq] = applyEquipmentTier([ladder("Back Squat")], "home_basic").exercises;
    expect(sq.name).not.toBe("Back Squat");
    expect(sq.sets.map((s) => [s.targetReps, s.repsText])).toEqual([[12, "12 easy"], [8, "8 moderate"], [5, "5RM"]]);
  });

  it("a unilateral sub puts the side on the number, not after the word", () => {
    const [ht] = applyEquipmentTier([ladder("Barbell Hip Thrust")], "home_basic").exercises;
    expect(ht.name).toMatch(/Single-Leg/i);
    expect(ht.sets.map((s) => s.repsText)).toEqual(["12/leg easy", "8/leg moderate", "5RM/leg"]);
  });

  it("a playbook dose still wins over the ladder (Derek's own prescription for the sub)", () => {
    const [pp] = applyEquipmentTier([ladder("Barbell Overhead Press")], "bodyweight").exercises;
    expect(new Set(pp.sets.map((s) => s.repsText)).size).toBe(1);
  });
});

describe("two lifts that swap to the same movement appear once (Derek, 2026-10-11)", () => {
  const sets = (n: number) => Array.from({ length: n }, () => ({ targetReps: 10, weight: "", actualReps: "", completed: false }));

  it("Bodyweight Week 22 Thursday: deadlift and hip thrust both become Single-Leg Hip Thrust, shown once", () => {
    const day = [
      ex("Conventional/Seedman Hybrid Deadlift", "strength-primary", true),
      ex("Bench Press", "strength-primary", true),
      ex("Barbell Hip Thrust", "strength-primary", true),
    ];
    const { exercises, changes } = applyEquipmentTier(day, "bodyweight");
    expect(exercises.filter((e) => e.name === "Single-Leg Hip Thrust")).toHaveLength(1);
    expect(exercises.map((e) => e.name)[0]).toBe("Single-Leg Hip Thrust"); // the first slot keeps it
    expect(changes.some((c) => /^Dropped Barbell Hip Thrust\./.test(c))).toBe(true);
  });

  it("a smaller earlier swap gives way to the bigger slot", () => {
    const day = [
      { ...ex("Bodyweight Romanian Deadlift", "accessory"), sets: sets(1) },
      { ...ex("Barbell Hip Thrust", "strength-primary"), sets: sets(2) },
    ];
    const { exercises } = applyEquipmentTier(day, "bodyweight");
    const thrusts = exercises.filter((e) => e.name === "Single-Leg Hip Thrust");
    expect(thrusts).toHaveLength(1);
    expect(thrusts[0].sets).toHaveLength(2);
  });

  it("never removes a superset half, which would re-pair every superset after it", () => {
    const day = [
      ex("Barbell Hip Thrust", "strength-primary"),
      ex("Barbell Hip Thrust", "superset"),
      ex("Leg Curl", "superset"),
    ];
    const { exercises } = applyEquipmentTier(day, "bodyweight");
    expect(exercises.filter((e) => e.role === "superset")).toHaveLength(2);
  });
});
