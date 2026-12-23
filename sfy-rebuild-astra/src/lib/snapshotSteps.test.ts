import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LONGEVITY_TESTS } from "./longevityTests";
import { SNAPSHOT_AGE_STEP_COUNT, snapshotStepCounter, snapshotStepTotal } from "./onboardingSteps";

const PAGE = readFileSync(new URL("../app/snapshot/page.tsx", import.meta.url), "utf8");

const TESTS = LONGEVITY_TESTS.length;

function label(c: { step: number; total: number }): string {
  return `${c.step} of ${c.total}`;
}

describe("snapshot test-screen counter", () => {
  it("counts the age screen plus the five tests, one total", () => {
    expect(TESTS).toBe(5);
    expect(SNAPSHOT_AGE_STEP_COUNT).toBe(1);
    expect(snapshotStepTotal(TESTS)).toBe(6);
  });

  it("reads 1 of 6 through 6 of 6 and ends on the total, never of 7", () => {
    const labels = [
      label(snapshotStepCounter({ onAge: true, testIndex: 0, testCount: TESTS })),
      ...Array.from({ length: TESTS }, (_, i) =>
        label(snapshotStepCounter({ onAge: false, testIndex: i, testCount: TESTS }))
      ),
    ];
    expect(labels).toEqual(["1 of 6", "2 of 6", "3 of 6", "4 of 6", "5 of 6", "6 of 6"]);
    expect(labels.join(" ")).not.toMatch(/of 7/);
    const last = snapshotStepCounter({ onAge: false, testIndex: TESTS - 1, testCount: TESTS });
    expect(last.step).toBe(last.total);
  });

  it("keeps the same total on every screen and never runs past it", () => {
    const totals = new Set<number>();
    for (const onAge of [true, false]) {
      for (let i = -1; i <= TESTS + 1; i++) {
        const c = snapshotStepCounter({ onAge, testIndex: i, testCount: TESTS });
        totals.add(c.total);
        expect(c.step).toBeGreaterThanOrEqual(1);
        expect(c.step).toBeLessThanOrEqual(c.total);
      }
    }
    expect([...totals]).toEqual([6]);
  });
});

describe("snapshot page wires the one counter", () => {
  it("renders both counters through snapshotStepCounter with the real test count", () => {
    expect(PAGE).toContain('import { snapshotStepCounter } from "@/lib/onboardingSteps"');
    const uses = [...PAGE.matchAll(/<Progress [^\n]*\/>/g)].map((m) => m[0]);
    expect(uses).toEqual([
      "<Progress {...snapshotStepCounter({ onAge: true, testIndex: 0, testCount: total })} />",
      "<Progress {...snapshotStepCounter({ onAge: false, testIndex, testCount: total })} />",
    ]);
    expect(PAGE).toContain("const total = LONGEVITY_TESTS.length;");
    expect(PAGE).not.toMatch(/total=\{total \+ 1\}/);
  });

  it("prints the counter as given, with nothing added on top", () => {
    const progress = PAGE.slice(PAGE.indexOf("function Progress("), PAGE.indexOf("function JourneyStepper"));
    expect(progress).toContain("{step} of {total}");
    expect(progress).toContain("(step / total) * 100");
    expect(progress).not.toMatch(/step \+ 1|total \+ 1/);
  });
});
