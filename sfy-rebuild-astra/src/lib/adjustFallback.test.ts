import { describe, it, expect } from "vitest";
import {
  detectPainRegion,
  detectEquipFlags,
  fallbackPainAdjust,
  fallbackEquipmentAdjust,
  CLARIFY_MESSAGE,
} from "./adjustFallback";
import type { AdjExercise } from "./adjust";

const ex = (name: string, role = "accessory", reps = 8, sets = 3): AdjExercise => ({
  name,
  role,
  rest: "90s",
  coachingCue: `${name} cue`,
  prTracked: role.includes("primary"),
  sets: Array.from({ length: sets }, () => ({ targetReps: reps, weight: "", actualReps: "", completed: false })),
});

const PUSH_DAY: AdjExercise[] = [
  ex("Warmup", "warmup", 1, 1),
  ex("Core: Side Plank", "core", 1, 3),
  ex("Box Jump (light)", "power-primary", 5),
  ex("Bench Press (Seedman pause)", "strength-primary", 10),
  ex("Back Squat", "strength-primary", 10),
  ex("Incline DB Press", "superset"),
  ex("Step-Down", "superset"),
];

const PULL_DAY: AdjExercise[] = [
  ex("Warmup", "warmup", 1, 1),
  ex("DB Snatch", "power-primary", 5),
  ex("Deadlift", "strength-primary", 8),
  ex("Pull-Up (Seedman short ROM)", "strength-primary", 6),
  ex("Barbell Row", "accessory"),
  ex("RDL (Sat)", "accessory"),
];

describe("detectPainRegion", () => {
  it("finds regions in natural phrasing", () => {
    expect(detectPainRegion("my left knee aches on squats")).toBe("knee");
    expect(detectPainRegion("lower back is tight today")).toBe("low back");
    expect(detectPainRegion("my back hurts during back squats")).toBe("low back");
    expect(detectPainRegion("shoulder pinches overhead")).toBe("shoulder");
    expect(detectPainRegion("wrist is sore")).toBe("elbow/wrist");
    expect(detectPainRegion("hip thrust bothers my knee")).toBe("knee");
    expect(detectPainRegion("rolled my ankle")).toBe("ankle");
  });
  it("returns null when no region is named", () => {
    expect(detectPainRegion("everything just feels off")).toBeNull();
    expect(detectPainRegion("")).toBeNull();
  });
});

describe("fallbackPainAdjust", () => {
  it("knee: squats → light leg press, jumps → med-ball slam, step-downs → hyperextension", () => {
    const r = fallbackPainAdjust(PUSH_DAY, "achy knee")!;
    const names = r.exercises.map((e) => e.name);
    expect(names).toContain("Leg Press (LIGHT, pain-free range)");
    expect(names).toContain("Med-Ball Slam");
    expect(names).toContain("Hyperextension");
    expect(names).toContain("Bench Press (Seedman pause)"); // untouched
    expect(r.changes.length).toBeGreaterThan(0);
  });

  it("swapped subs carry Derek's load rule and lose PR tracking", () => {
    const r = fallbackPainAdjust(PUSH_DAY, "knee pain")!;
    const sub = r.exercises.find((e) => e.name.startsWith("Leg Press"))!;
    expect(sub.coachingCue).toMatch(/warm-up weight/);
    expect(sub.prTracked).toBe(false);
  });

  it("shoulder: OHP-family and bench swap; warmup/core untouched", () => {
    const day = [ex("Warmup", "warmup", 1, 1), ex("Overhead Press", "strength-primary", 8), ex("Push-Up", "accessory")];
    const r = fallbackPainAdjust(day, "sharp shoulder pain overhead")!;
    expect(r.exercises.map((e) => e.name)).toEqual(["Warmup", "Lateral Raise (light)", "Cable Pushdown"]);
  });

  it("region named but session doesn't load it → honest no-changes result", () => {
    const day = [ex("Warmup", "warmup", 1, 1), ex("Bench Press", "strength-primary", 10)];
    const r = fallbackPainAdjust(day, "ankle is sore")!;
    expect(r.changes).toEqual([]);
    expect(r.reasoning).toMatch(/ankle/);
    expect(r.exercises.map((e) => e.name)).toEqual(["Warmup", "Bench Press"]);
  });

  it("no detectable region → null (caller asks a clarifying question)", () => {
    expect(fallbackPainAdjust(PUSH_DAY, "it hurts")).toBeNull();
    expect(CLARIFY_MESSAGE.pain).toMatch(/knee/);
  });

  it("caps drops at 2 (validator parity)", () => {
    const day = [ex("Box Jump"), ex("Depth Jump"), ex("Jump Lunge"), ex("Pogo Hops")];
    const r = fallbackPainAdjust(day, "sharp knee pain")!;
    const dropped = day.length - r.exercises.length;
    expect(dropped).toBeLessThanOrEqual(2);
  });
});

describe("detectEquipFlags", () => {
  it("recognizes the common setups", () => {
    expect(detectEquipFlags("hotel gym, dumbbells only")?.dbOnly).toBe(true);
    expect(detectEquipFlags("no equipment at all")?.bwOnly).toBe(true);
    expect(detectEquipFlags("machines only here")?.machinesOnly).toBe(true);
    expect(detectEquipFlags("no pull up bar")?.noBar).toBe(true);
    expect(detectEquipFlags("no bench today")?.noBench).toBe(true);
    expect(detectEquipFlags("no barbell, someone's camping the rack")?.noBarbell).toBe(true);
  });
  it("returns null for vague notes", () => {
    expect(detectEquipFlags("my gym is weird")).toBeNull();
    expect(detectEquipFlags("")).toBeNull();
  });
});

describe("fallbackEquipmentAdjust", () => {
  it("dumbbells only: barbell lifts swap per playbook, DB work stays", () => {
    const r = fallbackEquipmentAdjust(PULL_DAY, "hotel gym — dumbbells only")!;
    const names = r.exercises.map((e) => e.name);
    expect(names).toContain("DB Deadlift");
    expect(names).toContain("Single-Leg RDL (DBs)");
    expect(names).toContain("One-Arm DB Row");
    expect(names).toContain("DB Snatch"); // already DB — untouched
    expect(names).toContain("Pull-Up (Seedman short ROM)"); // bar may exist — untouched
  });

  it("Derek's rep rule: subs target more reps, never PR-tracked", () => {
    const r = fallbackEquipmentAdjust(PULL_DAY, "dumbbells only")!;
    const dl = r.exercises.find((e) => e.name === "DB Deadlift")!;
    expect(dl.sets[0].targetReps).toBeGreaterThanOrEqual(8);
    expect(dl.prTracked).toBe(false);
  });

  it("bodyweight only: pulls become inverted rows, bench becomes push-ups", () => {
    const r = fallbackEquipmentAdjust(PULL_DAY, "no gym, bodyweight only")!;
    const names = r.exercises.map((e) => e.name);
    expect(names.some((n) => n.startsWith("Inverted Row"))).toBe(true);
    expect(names).toContain("Single-Leg RDL (bodyweight)");
  });

  it("no-pull-up-bar overlay works alone", () => {
    const r = fallbackEquipmentAdjust(PULL_DAY, "no pull up bar here")!;
    const names = r.exercises.map((e) => e.name);
    expect(names.some((n) => n.startsWith("Inverted Row"))).toBe(true);
    expect(names).toContain("Deadlift"); // everything else untouched
  });

  it("machines only: full swap set", () => {
    const r = fallbackEquipmentAdjust(PUSH_DAY, "machines only")!;
    const names = r.exercises.map((e) => e.name);
    expect(names).toContain("Machine Chest Press");
    expect(names).toContain("Leg Press");
  });

  it("no drops ever in equipment mode (validator parity)", () => {
    const r = fallbackEquipmentAdjust(PULL_DAY, "bodyweight only")!;
    expect(r.exercises.length).toBe(PULL_DAY.length);
  });

  it("unknown setup → null (caller asks a clarifying question)", () => {
    expect(fallbackEquipmentAdjust(PULL_DAY, "the vibes are off")).toBeNull();
    expect(CLARIFY_MESSAGE.equipment).toMatch(/dumbbells only/);
  });
});
