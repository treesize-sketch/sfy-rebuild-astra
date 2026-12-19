import { describe, it, expect } from "vitest";
import { stripUndefined } from "./firestoreSafe";
import { exercisesToSegments } from "./classicSegments";

/** Every `undefined` reachable in the value, by path. Firestore rejects the
 * whole document if this finds anything. */
function undefinedPaths(v: unknown, path = "$"): string[] {
  if (v === undefined) return [path];
  if (v === null || typeof v !== "object" || v instanceof Date) return [];
  if (Array.isArray(v)) return v.flatMap((x, i) => undefinedPaths(x, `${path}[${i}]`));
  return Object.entries(v as Record<string, unknown>).flatMap(([k, x]) => undefinedPaths(x, `${path}.${k}`));
}

describe("stripUndefined", () => {
  it("drops undefined-valued keys at every depth", () => {
    const out = stripUndefined({ a: 1, b: undefined, c: { d: undefined, e: [{ f: undefined, g: 2 }] } });
    expect(undefinedPaths(out)).toEqual([]);
    expect(out).toEqual({ a: 1, c: { e: [{ g: 2 }] } });
    expect("b" in (out as object)).toBe(false);
  });

  it("keeps null, 0, empty string and false — only undefined goes", () => {
    const out = stripUndefined({ n: null, z: 0, s: "", f: false, u: undefined });
    expect(out).toEqual({ n: null, z: 0, s: "", f: false });
  });

  it("never renumbers an array — an undefined ELEMENT becomes null", () => {
    // Dropping it would shift every later index and silently renumber sets.
    const out = stripUndefined({ sets: [{ done: true }, undefined, { done: false }] }) as {
      sets: unknown[];
    };
    expect(out.sets).toHaveLength(3);
    expect(out.sets[1]).toBeNull();
  });
});

// The bug this was written for, 2026-08-04: ROLE_LABEL has no entry for the
// "core" or "superset" roles, so toSegExercise wrote `intensity: undefined`.
// Every authored day contains a Core item, so setDoc rejected the document and
// NO push/pull/drive/balance session persisted — the member's logged sets were
// gone when they came back. Console said only:
//   "Failed to save engine session … Unsupported field value: undefined"
describe("classic segments are Firestore-writable", () => {
  const day = [
    { name: "Core", role: "core", sets: 3, reps: 12, rest: "-", cue: "", prTracked: false },
    { name: "Back Squat", role: "strength-primary", sets: 4, reps: 8, rest: "2-3min", cue: "", prTracked: true },
    { name: "Seated Leg Curl", role: "superset", sets: 3, reps: 12, rest: "60s", cue: "", prTracked: false },
    { name: "Standing Calf Raise", role: "superset", sets: 3, reps: 15, rest: "60s", cue: "", prTracked: false },
  ].map((e) => ({
    ...e,
    sets: Array.from({ length: e.sets }, () => ({ targetReps: e.reps, weight: "", actualReps: "", completed: false })),
  }));

  it("produces no undefined anywhere — the unmapped roles are the trap", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const segs = exercisesToSegments(day as any);
    expect(undefinedPaths(segs)).toEqual([]);
  });

  it("omits the intensity key entirely rather than setting it undefined", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const segs = exercisesToSegments(day as any);
    const all = segs.flatMap((s) =>
      s.kind === "exercises" ? s.exercises : s.kind === "superset" ? [s.a, s.b] : []
    );
    const core = all.find((e) => e.name === "Core");
    expect(core).toBeDefined();
    expect("intensity" in (core as object)).toBe(false);
    // …and a mapped role still gets its label.
    expect(all.find((e) => e.name === "Back Squat")?.intensity).toBe("Strength");
  });
});
