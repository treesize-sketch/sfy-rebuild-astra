import { describe, it, expect } from "vitest";
import {
  resolveAgeBand,
  percentileIn,
  categoryForPercentile,
  ageEquivalence,
  score,
  celebrationFor,
  meetsMDC,
  applyRateLimit,
  type Celebration,
} from "./performanceScoring";
import { getMetric, sortedBands, parseBand } from "./performanceStandards";

const vo2 = getMetric("vo2max")!;
const grip = getMetric("grip_strength")!;
const squat = getMetric("back_squat_1rm")!;
const pushups = getMetric("push_ups")!;
const chair = getMetric("chair_stand_30s")!;

describe("the standards file loaded and is shaped as expected", () => {
  it("has the metrics the map depends on", () => {
    for (const id of ["vo2max", "grip_strength", "back_squat_1rm", "deadlift_1rm", "bench_press_ratio_general"]) {
      expect(getMetric(id)).not.toBeNull();
    }
  });
  it("every metric is higher_is_better, which the percentile code assumes by default", () => {
    expect(vo2.direction).toBe("higher_is_better");
  });
});

describe("age bands", () => {
  it("parses closed and open-ended labels", () => {
    expect(parseBand("40-49")).toMatchObject({ min: 40, max: 49 });
    expect(parseBand("80+")!.max).toBe(Infinity);
    expect(parseBand("nonsense")).toBeNull();
  });

  it("SORTS bands rather than trusting array order — grip lists '100+' FIRST in the source", () => {
    expect(grip.age_bands[0]).toBe("100+"); // the hazard, still present in the data
    const sorted = sortedBands(grip);
    expect(sorted[0].label).toBe("20-24"); // …and neutralised
    expect(sorted[sorted.length - 1].label).toBe("100+");
  });

  it("resolves an age to its own metric's band, not a global scheme", () => {
    expect(resolveAgeBand(vo2, 52)).toBe("50-59"); // 10-year bands
    expect(resolveAgeBand(grip, 52)).toBe("50-54"); // 5-year bands, same person
  });

  it("returns null outside the range instead of clamping or extrapolating", () => {
    expect(resolveAgeBand(vo2, 19)).toBeNull(); // starts at 20
    expect(resolveAgeBand(pushups, 70)).toBeNull(); // ends at 69
    expect(resolveAgeBand(chair, 55)).toBeNull(); // starts at 60
    expect(resolveAgeBand(chair, 95)).toBeNull(); // ends at 94
  });

  it("handles open-ended top bands", () => {
    expect(resolveAgeBand(vo2, 92)).toBe("80+");
  });
});

describe("percentile interpolation", () => {
  it("returns the published breakpoint exactly", () => {
    // male 40-49 p50 = 37.0
    expect(percentileIn(vo2, "male", "40-49", 37.0)!.percentile).toBeCloseTo(50, 5);
  });

  it("interpolates linearly between breakpoints", () => {
    // male 40-49: p50 = 37.0, p75 = 43.0. Midpoint 40.0 → p62.5
    const p = percentileIn(vo2, "male", "40-49", 40.0)!;
    expect(p.percentile).toBeCloseTo(62.5, 1);
    expect(p.clamped).toBeNull();
  });

  it("clamps outside p5/p95 rather than inventing a value", () => {
    const low = percentileIn(vo2, "male", "40-49", 5)!;
    expect(low.percentile).toBe(5);
    expect(low.clamped).toBe("below");

    const high = percentileIn(vo2, "male", "40-49", 99)!;
    expect(high.percentile).toBe(95);
    expect(high.clamped).toBe("above");
  });

  it("scores men and women against their own tables", () => {
    const m = percentileIn(vo2, "male", "40-49", 37.0)!.percentile;
    const f = percentileIn(vo2, "female", "40-49", 37.0)!.percentile;
    expect(f).toBeGreaterThan(m); // same number is a better result for a woman
  });
});

describe("ACSM categories", () => {
  it("maps the six bands", () => {
    expect(categoryForPercentile(10)).toBe("Poor");
    expect(categoryForPercentile(30)).toBe("Fair");
    expect(categoryForPercentile(50)).toBe("Average");
    expect(categoryForPercentile(70)).toBe("Good");
    expect(categoryForPercentile(85)).toBe("Excellent");
    expect(categoryForPercentile(97)).toBe("Superior");
  });
});

describe("age equivalence", () => {
  it("finds the youngest band whose median the result meets", () => {
    // A 60-year-old man at 42.5 beats the 20-29 median (42.5) → youngest band.
    expect(ageEquivalence(vo2, "male", 42.5)).toBe(25); // midpoint of 20-29
  });

  it("reports the band MIDPOINT, not its floor — the floor overstates the result", () => {
    const eq = ageEquivalence(vo2, "male", 37.0)!; // exactly the 40-49 median
    expect(eq).toBe(45);
  });

  it("returns null when the result doesn't reach any band's median", () => {
    expect(ageEquivalence(vo2, "male", 5)).toBeNull();
  });
});

describe("score()", () => {
  const base = { metricId: "vo2max", age: 45, sex: "male" as const };

  it("scores a normal result", () => {
    const r = score({ ...base, value: 37.0 });
    expect(r.bandLabel).toBe("40-49");
    expect(r.percentile).toBeCloseTo(50, 1);
    expect(r.category).toBe("Average");
    expect(r.eligibleForCelebration).toBe(true);
  });

  it("refuses an out-of-range age without erroring", () => {
    const r = score({ ...base, age: 15, value: 37 });
    expect(r.percentile).toBeNull();
    expect(r.ineligibleReason).toBe("age_out_of_range");
    expect(r.eligibleForCelebration).toBe(false);
  });

  it("attaches the population caveat to tier-2 metrics and not to tier-1", () => {
    const t2 = score({ metricId: "back_squat_1rm", age: 45, sex: "male", value: 1.5 });
    expect(t2.tier).toBe(2);
    expect(t2.populationCaveat).toMatch(/Compared against/);

    const t1 = score({ ...base, value: 37 });
    expect(t1.tier).toBe(1);
    expect(t1.populationCaveat).toBeNull();
  });

  it("never celebrates a tier-3 derived value", () => {
    expect(score({ metricId: "back_squat_1rm", age: 45, sex: "male", value: 1.5, derived: true }).eligibleForCelebration).toBe(false);
  });

  it("never celebrates the explanatory Cooper VO2 table", () => {
    const r = score({ metricId: "vo2max_cooper_acsm", age: 45, sex: "male", value: 40 });
    expect(r.eligibleForCelebration).toBe(false);
  });

  it("refuses a female push-up result logged as standard", () => {
    const std = score({ metricId: "push_ups", age: 45, sex: "female", value: 20, variant: "standard" });
    expect(std.ineligibleReason).toBe("protocol_mismatch");
    expect(std.percentile).toBeNull();

    const knee = score({ metricId: "push_ups", age: 45, sex: "female", value: 20, variant: "modified_knee" });
    expect(knee.percentile).not.toBeNull();
  });

  it("refuses to guess when no push-up variant was recorded — for BOTH sexes", () => {
    expect(score({ metricId: "push_ups", age: 45, sex: "female", value: 20 }).ineligibleReason).toBe("protocol_mismatch");
    expect(score({ metricId: "push_ups", age: 45, sex: "male", value: 20 }).ineligibleReason).toBe("protocol_mismatch");
  });

  it("survives junk input without throwing", () => {
    for (const v of [0, -5, NaN, Infinity]) {
      expect(() => score({ ...base, value: v })).not.toThrow();
      expect(score({ ...base, value: v }).percentile).toBeNull();
    }
    expect(score({ ...base, metricId: "no_such_metric", value: 40 }).ineligibleReason).toBe("unknown_metric");
  });
});

describe("minimum detectable change", () => {
  it("treats an absolute MDC as absolute", () => {
    expect(meetsMDC(vo2, 37, 39)).toBe(false); // +2.0, MDC is 2.5
    expect(meetsMDC(vo2, 37, 39.5)).toBe(true); // +2.5
  });

  it("treats pct_of_value as a fraction of the prior value", () => {
    // back squat MDC is 5% of the ratio
    expect(meetsMDC(squat, 1.0, 1.04)).toBe(false);
    expect(meetsMDC(squat, 1.0, 1.05)).toBe(true);
  });

  it("never counts a decline as progress", () => {
    expect(meetsMDC(vo2, 40, 30)).toBe(false);
  });
});

describe("celebrationFor — the rules that are easy to get wrong", () => {
  const NOW = "2026-08-04T12:00:00.000Z";

  it("stays silent on a first result — a baseline is not an improvement", () => {
    expect(celebrationFor({ current: { metricId: "vo2max", age: 45, sex: "male", value: 40 }, now: NOW })).toBeNull();
  });

  it("NEVER celebrates a birthday (the SILENT_REBASELINE rule)", () => {
    // Identical raw result, but the member crossed 49 → 50 and their percentile
    // rises purely because the older band's norms are lower.
    const c = celebrationFor({
      current: { metricId: "vo2max", age: 50, sex: "male", value: 37.0 },
      prior: { value: 37.0, date: "2025-08-04T12:00:00.000Z", age: 49 },
      now: NOW,
    });
    expect(c).toBeNull();
  });

  it("…and the percentile genuinely does rise across that boundary, so the test above is meaningful", () => {
    const before = percentileIn(vo2, "male", "40-49", 37.0)!.percentile;
    const after = percentileIn(vo2, "male", "50-59", 37.0)!.percentile;
    expect(after).toBeGreaterThan(before);
  });

  it("stays silent below the MDC — noise is not progress", () => {
    const c = celebrationFor({
      current: { metricId: "vo2max", age: 45, sex: "male", value: 38.5 },
      prior: { value: 37.0, date: "2026-05-04T12:00:00.000Z", age: 45 },
      now: NOW,
    });
    expect(c).toBeNull(); // +1.5 against an MDC of 2.5
  });

  it("fires age-equivalence first when it's available", () => {
    // 60-year-old man goes from 31.0 (his own band's median) to 42.5 (the 20-29 median).
    const c = celebrationFor({
      current: { metricId: "vo2max", age: 60, sex: "male", value: 42.5 },
      prior: { value: 31.0, date: "2026-05-04T12:00:00.000Z", age: 60 },
      now: NOW,
    })!;
    expect(c.trigger).toBe("age_equivalence_gain");
    expect(c.headline).toMatch(/matches the median 25-year-old/);
  });

  it("falls back to category crossing when age-equivalence is on cooldown", () => {
    const c = celebrationFor({
      current: { metricId: "vo2max", age: 60, sex: "male", value: 42.5 },
      prior: { value: 31.0, date: "2026-05-04T12:00:00.000Z", age: 60 },
      history: { lastFired: { age_equivalence_gain: "2026-07-01T12:00:00.000Z" } },
      now: NOW,
    })!;
    expect(c.trigger).toBe("category_crossing");
  });

  it("falls all the way to absolute improvement, which has no cooldown", () => {
    const c = celebrationFor({
      current: { metricId: "vo2max", age: 60, sex: "male", value: 42.5 },
      prior: { value: 31.0, date: "2026-05-04T12:00:00.000Z", age: 60 },
      history: {
        lastFired: {
          age_equivalence_gain: "2026-07-01T12:00:00.000Z",
          category_crossing: "2026-07-20T12:00:00.000Z",
        },
      },
      now: NOW,
    })!;
    expect(c.trigger).toBe("absolute_improvement");
  });

  it("only celebrates a category once per direction", () => {
    const args = {
      current: { metricId: "vo2max" as const, age: 45, sex: "male" as const, value: 43.0 },
      prior: { value: 37.0, date: "2026-05-04T12:00:00.000Z", age: 45 },
      now: NOW,
    };
    const first = celebrationFor({ ...args, history: { lastFired: { age_equivalence_gain: NOW } } })!;
    expect(first.trigger).toBe("category_crossing");
    const again = celebrationFor({
      ...args,
      history: { lastFired: { age_equivalence_gain: NOW }, categoriesSeen: [first.headline.match(/into (\w+)/)![1]] },
    })!;
    expect(again.trigger).toBe("absolute_improvement");
  });

  it("refuses a grip comparison across two different dynamometers", () => {
    const c = celebrationFor({
      current: { metricId: "grip_strength", age: 45, sex: "male", value: 55, deviceId: "smedley" },
      prior: { value: 45, date: "2026-05-04T12:00:00.000Z", age: 45, deviceId: "jamar" },
      now: NOW,
    });
    expect(c).toBeNull();
  });

  it("never puts a banned word in front of a member", () => {
    const c = celebrationFor({
      current: { metricId: "vo2max", age: 60, sex: "male", value: 42.5 },
      prior: { value: 31.0, date: "2026-05-04T12:00:00.000Z", age: 60 },
      now: NOW,
    })!;
    expect(`${c.headline} ${c.detail}`).not.toMatch(/\bAI\b|machine learning|\bLLM\b|algorithm|\bmodel\b/i);
  });
});

describe("rate limiting", () => {
  const c = (metricId: string, trigger: Celebration["trigger"]): Celebration => ({
    trigger,
    metricId,
    headline: "h",
    detail: "d",
    percentile: 50,
    populationCaveat: null,
  });

  it("keeps only the highest-priority trigger per metric", () => {
    const out = applyRateLimit([c("vo2max", "absolute_improvement"), c("vo2max", "age_equivalence_gain")]);
    expect(out.length).toBe(1);
    expect(out[0].trigger).toBe("age_equivalence_gain");
  });

  it("caps the session at two celebrations across all metrics", () => {
    const out = applyRateLimit([
      c("vo2max", "age_equivalence_gain"),
      c("back_squat_1rm", "category_crossing"),
      c("deadlift_1rm", "absolute_improvement"),
    ]);
    expect(out.length).toBe(2);
    expect(out[0].trigger).toBe("age_equivalence_gain");
  });
});
