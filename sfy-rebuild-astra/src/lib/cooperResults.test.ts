import { describe, it, expect } from "vitest";
import {
  cooperEntry,
  latestCooper,
  baselineCooper,
  saveCooper,
  compareCooper,
  comparisonLine,
  refusalLine,
  formatDistance,
  type CooperResult,
} from "./cooperResults";

const r = (week: number, distance: number, unit: "mi" | "km" | "m", recordedAt: string): CooperResult => {
  const out = cooperEntry({ week, distance, unit, nowIso: recordedAt });
  if (!out.ok) throw new Error("bad fixture");
  return out.result;
};

describe("cooperEntry", () => {
  it("uses Derek's Cooper formula on the entered distance", () => {
    const out = cooperEntry({ week: 22, distance: "1.5", unit: "mi", nowIso: "2026-10-14T12:00:00Z" });
    // 1.5 mi = 2414 m → (2414 − 504.9) / 44.73 = 42.7
    expect(out.ok && out.result.vo2max).toBe(42.7);
  });

  it("accepts a comma decimal", () => {
    const out = cooperEntry({ week: 22, distance: "2,4", unit: "km", nowIso: "2026-10-14T12:00:00Z" });
    expect(out.ok && out.result.distance).toBe(2.4);
  });

  it("refuses a distance no one covers on foot in 12 minutes, instead of scoring it", () => {
    const out = cooperEntry({ week: 22, distance: 6, unit: "mi", nowIso: "2026-10-14T12:00:00Z" });
    expect(out).toEqual({ ok: false, refusal: "distance_implausible" });
    expect(refusalLine("distance_implausible")).toMatch(/12 minutes on foot/);
  });

  it("refuses an empty or non-numeric entry", () => {
    expect(cooperEntry({ week: 22, distance: "", unit: "mi", nowIso: "x" })).toEqual({ ok: false, refusal: "not_a_number" });
  });
});

describe("saving readings", () => {
  const w0 = r(0, 1.1, "mi", "2026-05-08T12:00:00Z");

  it("a correction in the same week replaces the reading", () => {
    const a = r(22, 1.3, "mi", "2026-10-14T12:00:00Z");
    const b = r(22, 1.35, "mi", "2026-10-14T12:05:00Z");
    const list = saveCooper(saveCooper([w0], a), b);
    expect(list).toHaveLength(2);
    expect(latestCooper(list, 22)?.distance).toBe(1.35);
  });

  it("a later cycle's Week 22 is a new reading, never an edit of the first", () => {
    const a = r(22, 1.3, "mi", "2026-10-14T12:00:00Z");
    const b = r(22, 1.45, "mi", "2027-03-17T12:00:00Z");
    const list = saveCooper(saveCooper([w0], a), b);
    expect(list).toHaveLength(3);
    expect(latestCooper(list, 22)?.distance).toBe(1.45);
    expect(latestCooper(list, 0)).toEqual(w0);
  });
});

describe("compareCooper uses the minimum detectable change (2.5)", () => {
  const w0 = r(0, 2000, "m", "2026-05-08T12:00:00Z"); // 33.4

  it("up past the MDC is a real change", () => {
    const c = compareCooper(w0, r(22, 2200, "m", "2026-10-14T12:00:00Z"))!; // 37.9
    expect(c.verdict).toBe("up");
    expect(c.delta).toBe(4.5);
    expect(comparisonLine(c)).toMatch(/up 4\.5/);
  });

  it("under the MDC either way is 'about the same'", () => {
    expect(compareCooper(w0, r(22, 2080, "m", "2026-10-14T12:00:00Z"))!.verdict).toBe("same");
    expect(compareCooper(w0, r(22, 1950, "m", "2026-10-14T12:00:00Z"))!.verdict).toBe("same");
  });

  it("down past the MDC is said plainly, without blame", () => {
    const c = compareCooper(w0, r(22, 1800, "m", "2026-10-14T12:00:00Z"))!;
    expect(c.verdict).toBe("down");
    expect(comparisonLine(c)).toMatch(/One test is one day/);
  });

  it("no comparison without both readings", () => {
    expect(compareCooper(null, w0)).toBeNull();
  });

  it("never mentions AI", () => {
    const c = compareCooper(w0, r(22, 2200, "m", "2026-10-14T12:00:00Z"))!;
    expect(comparisonLine(c)).not.toMatch(/\bAI\b|model|algorithm/i);
  });
});

describe("formatDistance", () => {
  it("rounds miles and km to two places, metres to whole", () => {
    expect(formatDistance({ distance: 1.456, unit: "mi" })).toBe("1.46 mi");
    expect(formatDistance({ distance: 2412.6, unit: "m" })).toBe("2413 m");
  });
});

describe("one cycle at a time (review of #224)", () => {
  const w0 = r(0, 1.1, "mi", "2026-05-08T12:00:00Z");
  const c1 = r(22, 1.3, "mi", "2026-10-14T12:00:00Z");

  it("a second cycle's Week 22 card does not show the first cycle's reading", () => {
    expect(latestCooper([w0, c1], 22, { since: "2027-03-15T00:00:00Z" })).toBeNull();
  });

  it("the Week 0 it compares against must come before the reading", () => {
    const lateW0 = r(0, 1.0, "mi", "2026-11-01T12:00:00Z");
    expect(latestCooper([w0, lateW0], 0, { before: c1.recordedAt })).toEqual(w0);
  });

  it("a Week 0 typed in after today's reading still compares", () => {
    const today = r(22, 1.35, "mi", "2026-10-14T12:00:00Z");
    const written = r(0, 1.1, "mi", "2026-10-14T12:05:00Z");
    expect(baselineCooper([today, written], today)).toEqual(written);
    const line = comparisonLine(compareCooper(written, today)!);
    expect(line).toMatch(/Week 0: 1\.1 mi, VO2 max about 28\.3/);
    expect(line).toMatch(/You're up 9/);
  });

  it("an earlier Week 0 still wins over one typed in later", () => {
    const today = r(22, 1.35, "mi", "2026-10-14T12:00:00Z");
    const later = r(0, 1.0, "mi", "2026-10-14T12:05:00Z");
    expect(baselineCooper([w0, today, later], today)).toEqual(w0);
  });
});

describe("the card the box hangs on exists in the embedded Week 22", () => {
  it("COOPER_TASK_ID is a real segment id on Week 22 Wednesday", async () => {
    const { BLOCK_SOURCES } = await import("./blockData");
    const { sliceWeek, listDays, sliceDay } = await import("./sessionPlan");
    const { parseDay } = await import("./parseSession");
    const { exercisesToSegments } = await import("./classicSegments");
    const { COOPER_TASK_ID } = await import("./cooperResults");
    const wk = sliceWeek(BLOCK_SOURCES.retest, 22);
    const wed = listDays(wk).find((d) => d.label.startsWith("Wednesday"))!;
    const p = parseDay(sliceDay(wk, wed.id));
    const segs = exercisesToSegments(p.exercises.map((e) => ({
      name: e.name, role: e.role, rest: e.rest, coachingCue: e.cue, prTracked: e.prTracked,
      sets: [{ targetReps: e.reps, weight: "", actualReps: "", completed: false }],
    })));
    expect(segs.map((s) => s.id)).toContain(COOPER_TASK_ID);
  });
});
