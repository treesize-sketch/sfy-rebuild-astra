import { describe, it, expect } from "vitest";
import {
  cooperVO2,
  rhrVO2,
  estimatedHRMax,
  toMetres,
  comparableSources,
  isScoreableBenchmark,
  refusalMessage,
  RHR_ESTIMATE_LABEL,
  MODALITY_NOTE,
} from "./vo2Estimate";

describe("Cooper 12-minute run — Derek's formula", () => {
  it("reproduces his worked example: 2400 m", () => {
    // (2400 − 504.9) / 44.73 = 42.3687. Derek's note says "≈42.3" because he
    // truncated; we round to one decimal, so the stored value is 42.4. Same
    // formula, and the 0.1 is far inside the metric's 2.5 MDC — but pinned here
    // so nobody later "fixes" the rounding to match the prose and shifts every
    // aerobic score by a tenth.
    const r = cooperVO2({ distance: 2400, unit: "m", modality: "run", durationMinutes: 12 });
    expect(r.vo2max).toBeCloseTo(42.4, 1);
    expect((2400 - 504.9) / 44.73).toBeCloseTo(42.37, 1);
    expect(r.source).toBe("cooper_run");
    expect(r.celebrationEligible).toBe(true);
  });

  it("converts km and miles before applying the formula", () => {
    expect(toMetres(2.4, "km")).toBeCloseTo(2400, 5);
    expect(toMetres(1, "mi")).toBeCloseTo(1609.344, 3);
    expect(cooperVO2({ distance: 2.4, unit: "km", modality: "run", durationMinutes: 12 }).vo2max).toBeCloseTo(42.4, 1);
  });

  it("accepts the treadmill as on-foot", () => {
    expect(cooperVO2({ distance: 2400, unit: "m", modality: "treadmill", durationMinutes: 12 }).vo2max).not.toBeNull();
  });

  it("REFUSES a bike or rower rather than inventing an elite score", () => {
    // A bike covers ~3x a run's distance in 12 minutes. Through Cooper that is
    // (7200-504.9)/44.73 = 149.7 — nearly double the human ceiling.
    for (const modality of ["bike", "rower", "elliptical", "ski_erg", "swim"] as const) {
      const r = cooperVO2({ distance: 7200, unit: "m", modality, durationMinutes: 12 });
      expect(r.vo2max).toBeNull();
      expect(r.refusal).toBe("modality_not_on_foot");
      expect(r.celebrationEligible).toBe(false);
    }
  });

  it("refuses the 20-minute time trial — a different test entirely", () => {
    expect(cooperVO2({ distance: 4000, unit: "m", modality: "run", durationMinutes: 20 }).refusal).toBe(
      "not_twelve_minutes"
    );
  });

  it("refuses implausible distances instead of returning a negative or superhuman VO2", () => {
    for (const d of [0, 100, 700, 9000, NaN]) {
      const r = cooperVO2({ distance: d, unit: "m", modality: "run", durationMinutes: 12 });
      expect(r.vo2max).toBeNull();
      expect(r.refusal).toBe("distance_implausible");
    }
  });

  it("catches the classic unit mix-up: 2.4 entered as metres", () => {
    expect(cooperVO2({ distance: 2.4, unit: "m", modality: "run", durationMinutes: 12 }).refusal).toBe(
      "distance_implausible"
    );
  });

  it("never returns a value above the human ceiling for anything it accepts", () => {
    for (let m = 800; m <= 5000; m += 100) {
      const v = cooperVO2({ distance: m, unit: "m", modality: "run", durationMinutes: 12 }).vo2max!;
      expect(v).toBeGreaterThan(0);
      expect(v).toBeLessThan(101);
    }
  });
});

describe("HRmax estimate", () => {
  it("uses Tanaka, not 220 − age", () => {
    expect(estimatedHRMax(60)).toBeCloseTo(166, 5);
    expect(estimatedHRMax(60)).not.toBeCloseTo(160, 1); // what 220−age would give
  });

  it("is less pessimistic than 220 − age for older adults, which is the point", () => {
    for (const age of [50, 60, 70, 80]) {
      expect(estimatedHRMax(age)).toBeGreaterThan(220 - age);
    }
  });
});

describe("resting-heart-rate fallback", () => {
  it("computes Uth 2004", () => {
    // 15.3 × 166/60 = 42.3
    expect(rhrVO2({ restingHR: 60, age: 60 }).vo2max).toBeCloseTo(42.3, 1);
  });

  it("is NEVER celebration-eligible, at any input", () => {
    for (const age of [25, 45, 60, 80]) {
      for (const hr of [40, 55, 70, 90]) {
        const r = rhrVO2({ restingHR: hr, age });
        expect(r.vo2max).not.toBeNull();
        expect(r.celebrationEligible).toBe(false);
      }
    }
  });

  it("demonstrates exactly why: 5 bpm of drift moves it more than the 2.5 MDC", () => {
    const a = rhrVO2({ restingHR: 60, age: 60 }).vo2max!;
    const b = rhrVO2({ restingHR: 65, age: 60 }).vo2max!;
    expect(Math.abs(a - b)).toBeGreaterThan(2.5);
  });

  it("refuses an implausible pulse rather than scoring it", () => {
    for (const hr of [0, 20, 150, NaN]) {
      const r = rhrVO2({ restingHR: hr, age: 50 });
      expect(r.vo2max).toBeNull();
      expect(r.refusal).toBe("rhr_implausible");
    }
  });

  it("refuses without a plausible age", () => {
    expect(rhrVO2({ restingHR: 60, age: 4 }).refusal).toBe("age_implausible");
    expect(rhrVO2({ restingHR: 60, age: NaN }).refusal).toBe("age_implausible");
  });
});

describe("sources are not interchangeable", () => {
  it("only compares like with like", () => {
    expect(comparableSources("cooper_run", "cooper_run")).toBe(true);
    expect(comparableSources("rhr_estimate", "rhr_estimate")).toBe(true);
    expect(comparableSources("cooper_run", "rhr_estimate")).toBe(false);
    expect(comparableSources(null, "cooper_run")).toBe(false);
  });
});

describe("copy", () => {
  it("flags every benchmark that can and cannot reach the charts", () => {
    expect(isScoreableBenchmark("run", 12)).toBe(true);
    expect(isScoreableBenchmark("bike", 12)).toBe(false);
    expect(isScoreableBenchmark("run", 20)).toBe(false);
  });

  it("never blames the member for our constraint", () => {
    for (const r of ["modality_not_on_foot", "not_twelve_minutes"] as const) {
      expect(refusalMessage(r)).not.toMatch(/wrong|invalid|error|failed|should have/i);
    }
  });

  it("labels an RHR figure as an estimate wherever it appears", () => {
    expect(RHR_ESTIMATE_LABEL).toMatch(/ballpark, not a test/);
  });

  it("mentions the run once without pushing it", () => {
    expect(MODALITY_NOTE).toMatch(/pick the one you'll actually come back to/);
    expect(MODALITY_NOTE).not.toMatch(/should|must|recommend/i);
  });

  it("never uses banned outward vocabulary", () => {
    const all = [RHR_ESTIMATE_LABEL, MODALITY_NOTE, refusalMessage("modality_not_on_foot"), refusalMessage("rhr_implausible")];
    for (const s of all) expect(s).not.toMatch(/\bAI\b|machine learning|\bLLM\b|algorithm|\bmodel\b/i);
  });
});
