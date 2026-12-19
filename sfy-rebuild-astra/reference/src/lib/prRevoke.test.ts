// Bogus-PR cleanup (Derek, 2026-10-20). C-history: the fixture is a real
// saved session; the rebuild must read it unchanged.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bestLoggedRecord, recordIsSet, revokedRecord } from "./prRevoke";
import { e1rmOf as e1rm } from "./prRules";

const FIXTURE = JSON.parse(
  readFileSync(new URL("./fixtures/c-history-session.json", import.meta.url), "utf8")
) as Record<string, unknown>;

const benchDay = (id: string, sets: { weight: string; actualReps: string; completed: boolean }[], extra: Record<string, unknown> = {}) => ({
  id,
  data: {
    updatedAt: "2026-10-01T10:00:00.000Z",
    ...extra,
    segments: [{ kind: "exercises", exercises: [{ name: "Back Squat", prTracked: true, sets }] }],
  },
});

describe("bogus PR cleanup", () => {
  it("the typo: 1350 × 5 unticked → the PR falls back to the best set still logged", () => {
    const current = { weight: 1350, reps: 5, e1rm: e1rm(1350, 5), date: "2026-10-20T10:00:00.000Z" };
    const rows = [
      benchDay("week1_push_d0", [{ weight: "135", actualReps: "8", completed: true }]),
      // The open day, already unticked.
      benchDay("week2_push_d0", [{ weight: "1350", actualReps: "5", completed: false }]),
    ];
    const next = revokedRecord({ current, set: { weight: "1350", reps: "5", unit: "lb" }, repPR: false, rows, exercise: "Back Squat" });
    expect(next).toMatchObject({ weight: 135, reps: 8, e1rm: e1rm(135, 8), entered: { value: 135, unit: "lb" } });
  });

  it("nothing else logged → the record is removed", () => {
    const current = { weight: 1350, reps: 5, e1rm: e1rm(1350, 5), date: "x" };
    const rows = [benchDay("week1_push_d0", [{ weight: "1350", actualReps: "5", completed: false }])];
    expect(revokedRecord({ current, set: { weight: "1350", reps: "5", unit: "lb" }, repPR: false, rows, exercise: "Back Squat" })).toBeNull();
  });

  it("a record set by a different set is never touched", () => {
    const current = { weight: 185, reps: 5, e1rm: e1rm(185, 5), date: "x" };
    expect(revokedRecord({ current, set: { weight: "135", reps: "8", unit: "lb" }, repPR: false, rows: [], exercise: "Back Squat" })).toBe("keep");
  });

  it("never raises a PR", () => {
    const current = { weight: 135, reps: 5, e1rm: e1rm(135, 5), date: "x" };
    const rows = [benchDay("week1_push_d0", [{ weight: "200", actualReps: "5", completed: true }])];
    expect(revokedRecord({ current, set: { weight: "135", reps: "5", unit: "lb" }, repPR: false, rows, exercise: "Back Squat" })).toBe("keep");
  });

  it("kilograms: the set is compared in pounds, the rebuilt record keeps what was typed", () => {
    const rec = { weight: Math.round(100 * 2.20462 * 100) / 100, reps: 3 };
    expect(recordIsSet(rec, { weight: "100", reps: "3", unit: "kg" }, false)).toBe(true);
    const rows = [benchDay("week1_push_d0", [{ weight: "90", actualReps: "5", completed: true }], { weightUnit: "kg" })];
    expect(bestLoggedRecord(rows, "Back Squat", false)?.entered).toEqual({ value: 90, unit: "kg" });
  });

  it("rep PRs: an unticked 50-rep push-up typo falls back to the best rep set", () => {
    const current = { weight: 0, reps: 50, e1rm: 0, date: "x" };
    const rows = [
      { id: "week1_push_d1", data: { segments: [{ kind: "exercises", exercises: [{ name: "Push-Up", sets: [{ weight: "", actualReps: "15", completed: true }] }] }] } },
    ];
    expect(revokedRecord({ current, set: { weight: "", reps: "50", unit: "lb" }, repPR: true, rows, exercise: "Push-Up" })).toMatchObject({ weight: 0, reps: 15 });
  });

  it("C-history: reads a real saved session (superset halves included) without change", () => {
    const row = { id: "week3_push_d0", data: FIXTURE };
    const before = JSON.stringify(FIXTURE);
    expect(bestLoggedRecord([row], "Dumbbell Bench Press", false)).toMatchObject({ weight: 50, reps: 8 });
    expect(JSON.stringify(FIXTURE)).toBe(before);
  });
});
