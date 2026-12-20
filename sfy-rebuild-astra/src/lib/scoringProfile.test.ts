import { describe, it, expect } from "vitest";
import {
  ageFromBirthYear,
  resolveScoringProfile,
  liftRatio,
  missingPrompt,
  toKg,
} from "./scoringProfile";

const NOW = new Date(2026, 7, 4); // Aug 4 2026

describe("ageFromBirthYear", () => {
  it("computes age from the year", () => {
    expect(ageFromBirthYear(1974, NOW)).toBe(52);
  });

  it("rejects impossible years rather than scoring a typo", () => {
    expect(ageFromBirthYear(2025, NOW)).toBeNull(); // age 1
    expect(ageFromBirthYear(1850, NOW)).toBeNull(); // age 176
    expect(ageFromBirthYear(undefined, NOW)).toBeNull();
    expect(ageFromBirthYear(NaN, NOW)).toBeNull();
  });
});

describe("resolveScoringProfile", () => {
  it("reports everything missing for a member who has given us nothing", () => {
    const p = resolveScoringProfile({}, NOW);
    expect(p.canScoreBodyweightFree).toBe(false);
    expect(p.canScoreRatioMetrics).toBe(false);
    expect(p.missing).toEqual(["birth_year", "sex", "bodyweight"]);
  });

  it("unlocks bodyweight-free metrics with just age and sex", () => {
    const p = resolveScoringProfile({ birthYear: 1974, sex: "male" }, NOW);
    expect(p.age).toBe(52);
    expect(p.sex).toBe("male");
    expect(p.canScoreBodyweightFree).toBe(true);
    expect(p.canScoreRatioMetrics).toBe(false); // still needs bodyweight
    expect(p.missing).toEqual(["bodyweight"]);
  });

  it("unlocks the ratio metrics once bodyweight is known", () => {
    const p = resolveScoringProfile({ birthYear: 1974, sex: "female", weight: 150 }, NOW);
    expect(p.canScoreRatioMetrics).toBe(true);
    expect(p.missing).toEqual([]);
  });

  it("treats 'prefer not to say' as an ANSWER, not a gap — the UI must not nag", () => {
    const p = resolveScoringProfile({ birthYear: 1974, sex: "prefer_not_to_say", weight: 150 }, NOW);
    expect(p.declinedSex).toBe(true);
    expect(p.sex).toBeNull();
    expect(p.missing).toEqual([]); // nothing left to ask for
    // …and the explicit consequence the scoring contract demands: no scoring.
    expect(p.canScoreBodyweightFree).toBe(false);
    expect(p.canScoreRatioMetrics).toBe(false);
  });

  it("never silently defaults an unspecified sex to male", () => {
    expect(resolveScoringProfile({ birthYear: 1974, weight: 150 }, NOW).sex).toBeNull();
  });

  it("prefers the at-test bodyweight over the current one", () => {
    const p = resolveScoringProfile({ birthYear: 1974, sex: "male", weight: 180, bodyweightAtTest: 195 }, NOW);
    expect(p.bodyweightLb).toBe(195);
  });

  it("rejects a kg/lb mix-up instead of coaching off a 2.2x error", () => {
    for (const w of [60, 68, 600, 0, NaN]) {
      expect(resolveScoringProfile({ birthYear: 1974, sex: "male", weight: w }, NOW).bodyweightLb).toBeNull();
    }
  });
});

describe("liftRatio", () => {
  it("is unit-independent — lb/lb equals kg/kg", () => {
    const lb = liftRatio(315, 180)!;
    const kg = liftRatio(315 / 2.20462, 180 / 2.20462)!;
    expect(lb).toBeCloseTo(kg, 6);
    expect(lb).toBeCloseTo(1.75, 2);
  });

  it("refuses junk", () => {
    expect(liftRatio(0, 180)).toBeNull();
    expect(liftRatio(315, 0)).toBeNull();
    expect(liftRatio(NaN, 180)).toBeNull();
  });
});

describe("copy", () => {
  it("names what's missing in plain language", () => {
    const p = resolveScoringProfile({}, NOW);
    expect(missingPrompt(p)).toMatch(/your birth year, whether to use the men's or women's charts and your bodyweight/);
  });

  it("says nothing when nothing is missing", () => {
    expect(missingPrompt(resolveScoringProfile({ birthYear: 1974, sex: "male", weight: 180 }, NOW))).toBeNull();
  });

  it("converts pounds to kg for the metrics that need it", () => {
    expect(toKg(220.462)).toBeCloseTo(100, 2);
  });
});
