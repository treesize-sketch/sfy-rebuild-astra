import { describe, it, expect } from "vitest";
import { isTrackedPRName, isRepPRName, repPRKey, isRepPRKey, displayPRName, REP_PR_SUFFIX } from "./prRules";

describe("isTrackedPRName", () => {
  it("blocks the spec's never-eligible movements", () => {
    for (const bad of ["Barbell Row", "Band Lat Pulldown", "Single-Leg Lateral Raise", "Suitcase Carry", "Side Plank"]) {
      expect(isTrackedPRName(bad)).toBe(false);
    }
  });
  it("allows compounds and isolation arm work", () => {
    for (const ok of ["Back Squat", "DB Bench Press", "Goblet Squat", "Bayesian Cable Curl", "Push-Up"]) {
      expect(isTrackedPRName(ok)).toBe(true);
    }
  });
});

describe("rep-PR rules", () => {
  it("rep-PRs are limited to meaningful bodyweight movements (no junk from blank weights)", () => {
    for (const ok of ["Push-Up", "Incline Push-Up", "Pike Push-Up", "Pull-Up", "Bulgarian Split Squat", "Single-Leg Hip Thrust", "Glute Bridge"]) {
      expect(isRepPRName(ok)).toBe(true);
    }
    // A gym member forgetting to type a weight must NOT mint a rep-PR.
    for (const bad of ["Bench Press", "Back Squat", "DB Romanian Deadlift", "Inverted Row"]) {
      expect(isRepPRName(bad)).toBe(false);
    }
  });

  it("rep-PR keys are namespaced away from weight-PR history", () => {
    const key = repPRKey("Push-Up");
    expect(key).toBe(`Push-Up${REP_PR_SUFFIX}`);
    expect(isRepPRKey(key)).toBe(true);
    expect(isRepPRKey("Push-Up")).toBe(false);
    expect(displayPRName(key)).toBe("Push-Up");
    expect(displayPRName("Back Squat")).toBe("Back Squat");
  });

  it("rep-PR keys survive the tracked-name filter (they show on the dashboard)", () => {
    expect(isTrackedPRName(repPRKey("Push-Up"))).toBe(true);
  });
});
