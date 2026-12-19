// setBoxPlaceholder.test.ts — Marcella contract for the set-row inputs.
//
// 390px repro (issue #59): SA DB Snatch weight/reps boxes showed truncated
// placeholder "las" because LogRow used `last ${weight}` / `last ${reps}`.
// The boxes are 64px. The word "last" eats the digits. Prior numbers only.

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { setBoxPlaceholder } from "./setBoxPlaceholder";

// Marcella's screenshot: prior set was 20 × 5 (or similar). The bug is the
// prefix, not the particular numbers.
const SNATCH_LAST = { weight: "20", reps: "5" };

describe("setBoxPlaceholder — issue #59", () => {
  it("shows prior numbers only — never last/las (390px truncation)", () => {
    expect(setBoxPlaceholder("weight", SNATCH_LAST)).toBe("20");
    expect(setBoxPlaceholder("reps", SNATCH_LAST)).toBe("5");
    for (const kind of ["weight", "reps"] as const) {
      const p = setBoxPlaceholder(kind, SNATCH_LAST);
      expect(p).not.toMatch(/las/i);
    }
  });

  it("falls back to unit hints when there is no history", () => {
    expect(setBoxPlaceholder("weight", null)).toBe("lbs");
    expect(setBoxPlaceholder("reps", null)).toBe("reps");
    expect(setBoxPlaceholder("weight", undefined)).toBe("lbs");
    expect(setBoxPlaceholder("weight", { weight: "  ", reps: "" })).toBe("lbs");
    expect(setBoxPlaceholder("reps", { weight: "20", reps: "" })).toBe("reps");
  });

  it("says kg in an empty weight box for a kilogram member, and only there", () => {
    expect(setBoxPlaceholder("weight", null, "kg")).toBe("kg");
    expect(setBoxPlaceholder("weight", null, "lb")).toBe("lbs");
    expect(setBoxPlaceholder("reps", null, "kg")).toBe("reps");
    // A reference number stays a bare number in either unit (#59).
    expect(setBoxPlaceholder("weight", { weight: "60", reps: "5" }, "kg")).toBe("60");
  });

  it("keeps a bodyweight mark as the reference, still without last", () => {
    expect(setBoxPlaceholder("weight", { weight: "BW", reps: "12" })).toBe("BW");
    expect(setBoxPlaceholder("reps", { weight: "BW", reps: "12" })).toBe("12");
    expect(setBoxPlaceholder("weight", { weight: "BW", reps: "12" })).not.toMatch(/las/i);
  });
});

describe("EngineSession LogRow — the word last stays out of the box", () => {
  it("does not interpolate last ${ into the weight/reps placeholders", () => {
    const src = readFileSync(resolve(__dirname, "EngineSession.tsx"), "utf8");
    expect(src).not.toMatch(/`last \$\{/);
    expect(src).not.toMatch(/placeholder=\{last \? `last /);
    expect(src).toMatch(/setBoxPlaceholder\("weight"/);
    expect(src).toMatch(/setBoxPlaceholder\("reps"/);
  });
});
