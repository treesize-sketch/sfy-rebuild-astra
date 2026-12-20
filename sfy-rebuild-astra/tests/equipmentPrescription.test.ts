import { afterEach, expect, it, vi } from "vitest";
import { applyEquipmentTier, hipThrustSteps, prescribeEquipment } from "@/lib/equipmentTier";
import { readLadderRungs } from "@/lib/deviceProgress";
import { advanceAfterSave, cachedClassic, equipClassic } from "@/stores/equipment";
import { exercisesToSegments, type ClassicExercise } from "@/lib/classicSegments";
import type { Segment } from "@/lib/engineSession";

const row = (name: string): ClassicExercise => ({
  name, role: "strength-primary", rest: "90s", coachingCue: "",
  sets: [12,8,5].map(n => ({ targetReps:n, repsText: String(n), actualReps:"", weight:"", completed:false })),
});
const thrust = row("Barbell Hip Thrust");
function first(segments: Segment[]) {
  const rows = segments.filter(s => s.kind === "exercises");
  expect(rows).toHaveLength(1);
  expect(rows[0].exercises).toHaveLength(1);
  return rows[0].exercises[0];
}
afterEach(() => vi.unstubAllGlobals());

it("uses the same approved playbook for plural pulls and rows", () => {
  for (const name of ["Barbell Row","Barbell Rows","Pull-Up","Pull-Ups"]) {
    expect(prescribeEquipment([row(name)], "bodyweight").exercises[0].name).toBe("Inverted Row");
    expect(prescribeEquipment([row(name)], "home_basic").exercises[0].name)
      .toBe(name.startsWith("Pull") ? "Band Lat Pulldown" : "1-Arm DB Row");
  }
});

it("changes new hip thrust prescriptions without rewriting earlier passes or hinge progress", () => {
  const store = new Map([["sfy_ladder_rungs_a", '{"hinge":1}']]);
  vi.stubGlobal("window", { localStorage: { getItem: (k: string) => store.get(k), setItem: (k: string,v:string) => store.set(k,v) } });
  expect(first(equipClassic("a","full_gym",[thrust], null).segments).name).toBe(thrust.name);
  const home = first(equipClassic("a","home_basic",[thrust],null).segments);
  expect(home.name).toBe("DB Hip Thrust");
  expect(home.sets.map(s => s.repsLabel)).toEqual(["12","8","5"]);
  for (const [i,name] of hipThrustSteps.entries()) {
    const { segments } = equipClassic("a","bodyweight",[thrust],null);
    const lift = first(segments);
    expect(lift.name).toBe(name);
    expect(lift.sets[0].repsLabel).toBe(i === 2 ? "12/leg" : "12");
    lift.sets.forEach(s => { s.actualReps = String(s.targetReps); s.completed = true; });
    expect(advanceAfterSave("a","bodyweight",segments)).toHaveLength(i === 2 ? 0 : 1);
    expect(advanceAfterSave("a","bodyweight",segments)).toEqual([]);
    expect(readLadderRungs("a")).toEqual({ hinge: 1, hipThrust: Math.min(2,i+1) });
    expect(first(equipClassic("a","bodyweight",[thrust],{ segments }).segments)).toEqual(lift);
  }
  for (const tier of ["home_basic","bodyweight"] as const) {
    const segments = exercisesToSegments(applyEquipmentTier([thrust], tier, { hinge: 0 }).exercises);
    const lift = first(segments);
    lift.sets[0].weight = "18.25";
    lift.sets[0].completed = true;
    expect(first(equipClassic("a",tier,[thrust],{segments}).segments)).toEqual(lift);
  }
});

it("caches only the authored response before adapting the workout", async () => {
  const cache = new Map<string,string>();
  const storage = { getItem: (k: string) => cache.get(k) ?? null, setItem: (k:string,v:string) => cache.set(k,v) };
  const load = vi.fn(async () => ({ exercises: [thrust] }));
  const original = await cachedClassic("test", load, storage);
  equipClassic("a","home_basic",original.exercises,null);
  const second = await cachedClassic("test", load, storage);
  expect(load).toHaveBeenCalledTimes(1);
  expect(second.exercises).toEqual([thrust]);
});
