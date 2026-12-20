// weightUnits.test.ts — kilograms without rewriting anyone's history.
//
// October 2026: a new member canceled partly because she "couldn't record
// anything in kilograms". The fix must not cost every existing member their
// pound history, so most of what is pinned here is about old data reading
// exactly as it did.

import { readFileSync } from "node:fs";
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  bodyweightLbFromInput,
  convertTyped,
  defaultUnitForLocale,
  displayLoad,
  formatBodyweightInput,
  fromLb,
  normalizeUnit,
  roundForUnit,
  sessionUnit,
  toLb,
  unitLabel,
} from "./weightUnits";
import { collectLastSets, lookupLastSet } from "./lastSets";

const writes: { data: Record<string, unknown> }[] = [];
vi.mock("./firebase", () => ({ localFirebase: () => ({ db: {} }) }));
vi.mock("firebase/firestore", () => ({
  doc: () => ({}),
  deleteField: () => "__DELETE__",
  runTransaction: async (_db: unknown, run: (tx: unknown) => Promise<unknown>) => run({
    get: async () => ({ data: () => undefined }),
    set: (_ref: unknown, data: Record<string, unknown>) => writes.push({data}),
  }),
  getDoc: async () => ({ exists: () => false }),
  setDoc: async (_ref: unknown, data: Record<string, unknown>) => {
    writes.push({ data });
  },
}));

// A real saved session from before units existed (C-history). Every weight in
// it was typed in pounds.
const C_HISTORY = JSON.parse(
  readFileSync(new URL("./fixtures/c-history-session.json", import.meta.url), "utf8")
);

describe("conversion", () => {
  it("round-trips without drift at the precision a member reads", () => {
    for (const kg of [2.5, 10, 20, 32.5, 60, 100, 142.5]) {
      expect(roundForUnit(fromLb(toLb(kg, "kg"), "kg"), "kg")).toBe(kg);
    }
    for (const lb of [5, 45, 95, 135, 225, 315]) {
      expect(roundForUnit(fromLb(toLb(lb, "lb"), "lb"), "lb")).toBe(lb);
    }
  });

  it("labels the empty box in the member's unit", () => {
    expect(unitLabel("lb")).toBe("lbs");
    expect(unitLabel("kg")).toBe("kg");
  });

  it("shows bodyweight in the member's unit and stores pounds", () => {
    expect(formatBodyweightInput(undefined, "kg")).toBe("");
    expect(formatBodyweightInput(0, "lb")).toBe("");
    // Pounds stay exactly as stored. A round trip must not nudge them.
    expect(formatBodyweightInput(175.5, "lb")).toBe("175.5");
    expect(bodyweightLbFromInput("175.5", "lb")).toBe(175.5);
    expect(formatBodyweightInput(180, "kg")).toBe("81.6");
    const stored = bodyweightLbFromInput("80", "kg");
    expect(stored).toBeCloseTo(176.4, 1);
    expect(formatBodyweightInput(stored, "kg")).toBe("80");
    expect(bodyweightLbFromInput("", "kg")).toBeUndefined();
    expect(bodyweightLbFromInput("nope", "lb")).toBeNull();
  });

  it("shows a pound record in kilograms, rounded to the half", () => {
    expect(displayLoad(225, "kg")).toBe("102 kg");
    expect(displayLoad(44.09, "kg")).toBe("20 kg");
    expect(displayLoad(225, "lb")).toBe("225 lb");
  });

  it("converts a typed reference only when there is a number to convert", () => {
    expect(convertTyped("135", "lb", "kg")).toBe("61");
    expect(convertTyped("20", "kg", "lb")).toBe("44");
    expect(convertTyped("BW", "lb", "kg")).toBe("BW");
    expect(convertTyped("135", "lb", "lb")).toBe("135");
  });

  it("treats anything but an explicit kg as pounds", () => {
    expect(normalizeUnit(undefined)).toBe("lb");
    expect(normalizeUnit("KG")).toBe("lb");
    expect(normalizeUnit("kg")).toBe("kg");
  });

  it("starts US browsers in pounds and everyone else in kilograms", () => {
    expect(defaultUnitForLocale("en-US")).toBe("lb");
    expect(defaultUnitForLocale(undefined)).toBe("lb");
    expect(defaultUnitForLocale("en-GB")).toBe("kg");
    expect(defaultUnitForLocale("de-DE")).toBe("kg");
    expect(defaultUnitForLocale("en-AU")).toBe("kg");
  });
});

describe("sessionUnit: which unit a saved day's numbers are in (C-history)", () => {
  it("reads a real pre-units session as pounds, whatever the member now prefers", () => {
    expect(C_HISTORY.weightUnit).toBeUndefined();
    expect(sessionUnit(C_HISTORY, "kg")).toBe("lb");
    expect(sessionUnit(C_HISTORY, "lb")).toBe("lb");
  });

  it("reads a legacy exercises-only log with weights as pounds too", () => {
    // Flat shape (the fixture's) and the real ClassicExercise shape, where the
    // weight lives on each set (classicSegments.ts mergeSavedExercises).
    expect(sessionUnit({ exercises: C_HISTORY.exercises }, "kg")).toBe("lb");
    const classic = {
      exercises: [
        {
          name: "Back Squat",
          role: "strength-primary",
          rest: "180s",
          coachingCue: "",
          sets: [
            { targetReps: 5, weight: "185", actualReps: "5", completed: true },
            { targetReps: 5, weight: "", actualReps: "", completed: false },
          ],
        },
      ],
    };
    expect(sessionUnit(classic, "kg")).toBe("lb");
    const untouched = { exercises: [{ ...classic.exercises[0], sets: [{ targetReps: 5, weight: "", actualReps: "", completed: false }] }] };
    expect(sessionUnit(untouched, "kg")).toBe("kg");
  });

  it("honours a stamp", () => {
    expect(sessionUnit({ ...C_HISTORY, weightUnit: "kg" }, "lb")).toBe("kg");
  });

  it("lets a day with nothing logged yet take the member's preference", () => {
    expect(sessionUnit(null, "kg")).toBe("kg");
    expect(sessionUnit({ segments: [] }, "kg")).toBe("kg");
    const untouched = {
      segments: [{ kind: "exercises", exercises: [{ name: "Bench Press", sets: [{ weight: "", actualReps: "" }] }] }],
    };
    expect(sessionUnit(untouched, "kg")).toBe("kg");
  });
});

describe("lastSets carries the unit it was logged in", () => {
  it("the pre-units fixture's top sets come back as pounds", () => {
    const map = collectLastSets([{ id: "week2_push_d0", data: C_HISTORY }]);
    const any = Object.values(map);
    expect(any.length).toBeGreaterThan(0);
    for (const s of any) expect(s.unit).toBe("lb");
  });

  it("a kilogram session comes back as kilograms, numbers untouched", () => {
    const map = collectLastSets([
      {
        id: "week1_push_d0",
        data: {
          weightUnit: "kg",
          updatedAt: "2026-10-12T10:00:00Z",
          segments: [
            { kind: "exercises", exercises: [{ name: "Bench Press", sets: [{ weight: "60", actualReps: "5", completed: true }] }] },
          ],
        },
      },
    ]);
    expect(lookupLastSet(map, "Bench Press")).toMatchObject({ weight: "60", unit: "kg" });
  });
});

describe("PR records stay in pounds", () => {
  beforeEach(() => {
    writes.length = 0;
  });

  it("a kilogram PR is stored in pounds, with what she typed alongside", async () => {
    const { checkAndRecordPR } = await import("./prs");
    const res = await checkAndRecordPR("u1", "Back Squat", "100", "5", {}, undefined, "kg");
    expect(res.isPR).toBe(true);
    const rec = (writes[0].data.records as Record<string, { weight: number; entered?: unknown }>)["Back Squat"];
    expect(rec.weight).toBeCloseTo(220.46, 1);
    expect(rec.entered).toEqual({ value: 100, unit: "kg" });
  });

  it("compares a kilogram set against a pound record by real load", async () => {
    const { checkAndRecordPR, e1rm } = await import("./prs");
    const existing = { "Back Squat": { weight: 225, reps: 5, e1rm: e1rm(225, 5), date: "2026-09-01" } };
    // 100 kg is 220 lb: lighter than the 225 lb record, so not a PR.
    expect((await checkAndRecordPR("u1", "Back Squat", "100", "5", existing, undefined, "kg")).isPR).toBe(false);
    // 105 kg is 231 lb: heavier, so it is. Compared as raw numbers (105 < 225)
    // this would have been missed.
    expect((await checkAndRecordPR("u1", "Back Squat", "105", "5", existing, undefined, "kg")).isPR).toBe(true);
  });

  it("a pound PR keeps its pound weight, and overwrites any older kilogram entry", async () => {
    // The save merges per record and Firestore merges nested fields: without an
    // explicit pound `entered`, a 100 kg one from an earlier PR would survive
    // and the sheet would keep showing "100 kg" under a newer 250 lb record.
    const { checkAndRecordPR } = await import("./prs");
    await checkAndRecordPR("u1", "Back Squat", "185", "5", {});
    const rec = (writes[0].data.records as Record<string, Record<string, unknown>>)["Back Squat"];
    expect(rec.weight).toBe(185);
    expect(rec.entered).toEqual({ value: 185, unit: "lb" });
  });

  it("shows the sheet in the member's unit", async () => {
    const { displayPRWeight } = await import("./prs");
    expect(displayPRWeight({ weight: 220.46, entered: { value: 100, unit: "kg" } }, "kg")).toBe("100 kg");
    expect(displayPRWeight({ weight: 220.46, entered: { value: 100, unit: "kg" } }, "lb")).toBe("220 lb");
    expect(displayPRWeight({ weight: 225 }, "kg")).toBe("102 kg");
    expect(displayPRWeight({ weight: 225 }, "lb")).toBe("225 lb");
  });
});
