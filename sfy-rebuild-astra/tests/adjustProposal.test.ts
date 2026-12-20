import { describe, expect, it } from "vitest";
import { proposeAdjustment, type AdjustRequest } from "@/lib/adjustProposal";
import { REFER_MESSAGE } from "@/lib/adjustPlaybook";
import type { AdjExercise } from "@/lib/adjust";

const lift = (name: string, role: string, count = 2): AdjExercise => ({
  name, role, rest: "45s", coachingCue: role === "warmup" ? "10 min" : "",
  sets: Array.from({ length: count }, () => ({ weight: "", actualReps: "", completed: false, targetReps: 8 })),
});
const day = () => [lift("Warmup","warmup",1),lift("Box Jump","power-primary"),lift("Back Squat","strength-primary"),
  lift("Side Plank","core"), lift("Barbell Curl","accessory",4)];
const model = (...mods: object[]) => JSON.stringify({ mods, reasoning: "Proposed changes" });

describe("validating adjustment proposals", () => {
  it.each(["pain", "time", "equipment"] as const)("refers before a %s substitution", mode => {
    const request = { mode, exercises: day(), note: "Knee hurts, chest pain, no barbell, 15 min" };
    expect(proposeAdjustment(request, model({ target: "Back Squat", action: "swap", newName: "Goblet Squat" })))
      .toEqual({ kind: "refer", message: REFER_MESSAGE });
  });

  it.each([{ ageBand: "65+" as const }, { ageBand: "30-44" as const, regressionsOn: true },
    { ageBand: "45-64" as const, injuries: [{ region: "knee" as const, since: "2026-10-01" }] }])("preserves warmup, core, primaries and interval minutes", profile => {
    const exercises = day();
    const before = structuredClone(exercises);
    const proposal = proposeAdjustment({ exercises, profile, mode: "time", note: "15 min", intervalMinutes: 2 },
      model({ target: "Back Squat", action: "sets", sets: 1 }));
    if (proposal.kind !== "proposal") throw Error("expected a fitting proposal");
    expect(proposal.source).toBe("fallback");
    expect(proposal.result.exercises.slice(1,3)).toEqual(before.slice(1,3));
    expect(proposal.result.exercises[0].coachingCue).toContain("5 min");
    expect(proposal.result.exercises[3].sets).toHaveLength(1);
    expect(proposal.totalMinutes).toBe(15);
    expect(exercises).toEqual(before);
  });

  it("reports an infeasible target without returning a change to apply", () => {
    const exercises = day();
    const request: AdjustRequest = { exercises, mode: "time", note: "10 minutes", intervalMinutes: 9 };
    expect(proposeAdjustment(request)).toEqual({ kind: "unavailable", reason: "budget" });
    expect(proposeAdjustment({ ...request, intervalMinutes: 12 })).toEqual({ kind: "unavailable", reason: "budget" });
  });

  it("holds logged work even when the model and deterministic fallback agree on a swap", () => {
    const exercises = [lift("Back Squat","strength-primary")];
    exercises[0].sets[1].completed = true;
    const original = structuredClone(exercises);
    const result = proposeAdjustment({ exercises, mode: "pain", note: "my knee hurts" },
      model({ target: "Back Squat", action: "swap", newName: "Leg Press (LIGHT, pain-free range)" }));
    expect(result).toEqual({ kind: "unavailable", reason: "protected" });
    expect(exercises).toEqual(original);
  });

  it("accepts validated reductions and rejects invented swaps, malformed responses and replacement workouts", () => {
    const request: AdjustRequest = { exercises: day(), mode: "time", note: "25 minutes" };
    expect(proposeAdjustment(request, model({ target: "Barbell Curl", action: "sets", sets: 2 })))
      .toMatchObject({ kind: "proposal", source: "model" });
    for (const raw of ["oops", model({ target: "Barbell Curl", action: "swap", newName: "Made up" }),
      JSON.stringify({ exercises: [], mods: [{"target":"Barbell Curl",action:"drop"}], reasoning: "Replace" })])
      expect(proposeAdjustment(request, raw)).toMatchObject({ kind: "proposal", source: "fallback" });
  });

  it("does not treat an unsupported explicit time as a generic cut", () => {
    expect(proposeAdjustment({ mode: "time", exercises: day(), note: "only 5 min" }))
      .toEqual({ kind: "unavailable", reason: "clarify" });
  });

  it.each(["home_basic", "bodyweight"] as const)("blocks a leg press substitution for %s", equipmentTier => {
    expect(proposeAdjustment({ mode: "pain", exercises: [lift("Back Squat","strength-primary")],
      profile: { ageBand: "30-44", equipmentTier }, note: "my knee hurts" }))
      .toEqual({ kind: "unavailable", reason: "protected" });
  });

  it("uses the table prescription when a model suggests an invented movement", () => {
    const request: AdjustRequest = { mode: "equipment", exercises: [lift("Back Squat","strength-primary")],
      note: "dumbbells only" };
    const result = proposeAdjustment(request, model({ target: "Back Squat", action: "swap", newName: "Mystery Squat" }));
    expect(result).toMatchObject({ kind: "proposal", source: "fallback",
      result: { exercises: [{ name: "Goblet Squat", prTracked: false }] } });
  });
});
