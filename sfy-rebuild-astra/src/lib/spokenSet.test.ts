// spokenSet.test.ts — "60 kilos for 5" lands as 60 in a kilogram session.

import { describe, it, expect } from "vitest";
import { fallbackSpokenSet, inSessionUnit, spokenUnit } from "./spokenSet";

describe("spoken units", () => {
  it("hears the unit when it's said, and only then", () => {
    expect(spokenUnit("60 kilos for 5")).toBe("kg");
    expect(spokenUnit("135 pounds for 8")).toBe("lb");
    expect(spokenUnit("135 for 8")).toBeNull();
  });

  it("an unnamed load is in the session's unit", () => {
    expect(fallbackSpokenSet("60 for 5", "kg")).toMatchObject({ weight: 60, reps: 5 });
    expect(fallbackSpokenSet("135 for 8", "lb")).toMatchObject({ weight: 135, reps: 8 });
  });

  it("a named load in the other unit is converted into the session's", () => {
    expect(fallbackSpokenSet("135 pounds for 8", "kg")).toMatchObject({ weight: 61, reps: 8 });
    expect(fallbackSpokenSet("20 kilos for 10", "lb")).toMatchObject({ weight: 44, reps: 10 });
    expect(inSessionUnit(100, "kg", "kg")).toBe(100);
  });

  it("allows light kilogram dumbbells but never reads a rep count as a load", () => {
    expect(fallbackSpokenSet("8 kg for 12", "kg")).toMatchObject({ weight: 8, reps: 12 });
    expect(fallbackSpokenSet("for 8 at 60", "kg")).toMatchObject({ weight: 60, reps: 8 });
    expect(fallbackSpokenSet("did 12 reps", "kg").weight).toBeUndefined();
  });

  it("still knows bodyweight", () => {
    expect(fallbackSpokenSet("bodyweight for 15", "kg")).toMatchObject({ bodyweight: true, reps: 15 });
  });
});
