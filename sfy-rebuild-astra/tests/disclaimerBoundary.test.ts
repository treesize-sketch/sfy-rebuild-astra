import { expect, it } from "vitest";
import { parseDay } from "@/lib/parseSession";
import { bestLoggedRecord, revokedRecord } from "@/lib/prRevoke";
import { filterTrackedPRs } from "@/lib/prs";
import fixture from "@/lib/fixtures/c-history-session.json";

it("reads the saved bench history without making an untracked swap a record", () => {
  const rows = [{ id: "week3_push_d0", data: fixture }];
  const exercise = "Dumbbell Bench Press";
  expect(bestLoggedRecord(rows, exercise, false)).toMatchObject({ weight: 50, reps: 8 });
  expect(revokedRecord({ exercise, rows, repPR: false,
    current: { weight: 150, reps: 8, e1rm: 190, date: "x" },
    set: { weight: "150", reps: "8", unit: "lb" } })).toBeNull();
});

it("keeps disclaimed primary work off the sheet and a NO press cue eligible", () => {
  const [primary] = parseDay("## Day\n- **C. Deadlift** — 3×5 @ RPE 7 — *maintenance, NOT PR-tracked*\n").exercises;
  expect(primary).toMatchObject({ role: "strength-primary", prTracked: false });
  const [power] = parseDay("## Day\n1. **Landmine Clean** — *HEAVY POWER, PR: LANDMINE CLEAN*\n   - 4×5/side, 120s — explosive clean to shoulder, NO press\n").exercises;
  expect(power.prTracked).toBe(true);
  const current = { weight: 500, reps: 5, e1rm: 583, date: "x" };
  const sets = [{ weight: "300", actualReps: "5", completed: true }];
  const rows = [{ id: "day", data: { segments: [{ exercises: [{ ...primary, sets }] }] } }];
  expect(revokedRecord({ exercise: primary.name, rows, repPR: false, current,
    set: { weight: "500", reps: "5", unit: "lb" } })).toBeNull();
  expect(filterTrackedPRs({ "DB Row": current, Deadlift: current })).toEqual({ Deadlift: current });
});

it.each([true, undefined])("retains eligible and legacy rep sets (%s) while skipping an untracked superset half", prTracked => {
  const exercise = "Push-Up";
  const lift = (reps: number) => ({ name: exercise, sets: [{ completed: true, weight: "", actualReps: String(reps) }] });
  const rows = [{ id: "day", data: { segments: [{ a: { ...lift(30), prTracked: false }, b: { ...lift(18), prTracked } }] } }];
  expect(revokedRecord({ exercise, rows, repPR: true, current: { weight: 0, reps: 50, e1rm: 0, date: "x" },
    set: { weight: "", reps: "50", unit: "lb" } })).toMatchObject({ weight: 0, reps: 18, e1rm: 0 });
});
