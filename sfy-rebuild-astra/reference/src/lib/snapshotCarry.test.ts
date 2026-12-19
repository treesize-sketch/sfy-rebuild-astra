import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  SNAPSHOT_HANDOFF_COLLECTION,
  bandForAge,
  firstUnansweredIndex,
  handoffRecord,
  isSnapshotHandoffId,
  profileFromSnapshotAge,
  coerceSnapshotScore,
  publicHandoff,
  publicHandoffAge,
  snapshotAgeFromStorage,
  snapshotScoreFromStorage,
  snapshotOnboardingHref,
  snapshotQuestionsUrl,
} from "./snapshotCarry";

const ONBOARDING = readFileSync(new URL("../app/onboarding/page.tsx", import.meta.url), "utf8");
const HANDOFF_ROUTE = readFileSync(new URL("../app/api/snapshot-handoff/route.ts", import.meta.url), "utf8");
const STORE = readFileSync(new URL("./snapshotCarryStore.ts", import.meta.url), "utf8");

const QUIZ_KEYS = ["primaryGoal", "trainingStatus", "ageBand", "dietaryPreference", "timeTier", "equipmentTier"];

describe("snapshot age maps onto one onboarding field", () => {
  it("uses the four bands and nothing outside 1 to 120", () => {
    expect(bandForAge(29)).toBe("under30");
    expect(bandForAge(30)).toBe("30-44");
    expect(bandForAge(44)).toBe("30-44");
    expect(bandForAge(45)).toBe("45-64");
    expect(bandForAge(64)).toBe("45-64");
    expect(bandForAge(65)).toBe("65+");
    expect(bandForAge(0)).toBeNull();
    expect(bandForAge(121)).toBeNull();
    expect(bandForAge(Number.NaN)).toBeNull();
  });

  it("prefills ageBand and a birth year, and no other answer", () => {
    const seed = profileFromSnapshotAge("54", 2026);
    expect(seed).toEqual({ ageBand: "45-64", birthYear: 1972 });
    expect(profileFromSnapshotAge(null)).toEqual({});
    expect(profileFromSnapshotAge("")).toEqual({});
    expect(profileFromSnapshotAge("nope")).toEqual({});
    for (const key of ["name", "primaryGoal", "trainingStatus", "dietaryPreference", "timeTier", "equipmentTier", "sex", "weight"]) {
      expect(seed).not.toHaveProperty(key);
    }
  });

  it("reads age out of the same-browser backup and ignores other stored fields", () => {
    expect(snapshotAgeFromStorage(JSON.stringify({ age: "54", values: { deadHangSeconds: 15 }, score: 72 }))).toBe(54);
    expect(snapshotAgeFromStorage("{")).toBeNull();
    expect(snapshotAgeFromStorage(null)).toBeNull();
  });

  it("reads the score and nothing else from the same backup", () => {
    const raw = JSON.stringify({ age: "54", values: { deadHangSeconds: 15 }, score: 72.2 });
    expect(snapshotScoreFromStorage(raw)).toBe(72);
    expect(snapshotScoreFromStorage(JSON.stringify({ age: 54, values: { deadHangSeconds: 15 } }))).toBeNull();
    expect(snapshotScoreFromStorage("{")).toBeNull();
    expect(snapshotScoreFromStorage(null)).toBeNull();
    expect(coerceSnapshotScore("nope")).toBeNull();
    expect(coerceSnapshotScore(150)).toBe(100);
  });
});

describe("handoff token", () => {
  it("stores age, score, and weak area, and the public read is age plus score", () => {
    const record = handoffRecord(
      { age: 54.2, score: 72.6, weakArea: "Dead hang" },
      "2026-09-26T00:00:00.000Z"
    );
    expect(record).toEqual({
      age: 54,
      score: 73,
      weakArea: "Dead hang",
      createdAt: "2026-09-26T00:00:00.000Z",
    });
    expect(Object.keys(record).sort()).toEqual(["age", "createdAt", "score", "weakArea"]);
    const leaked = { ...record, email: "a@b.com", dietaryPreference: "vegan", values: { x: 1 } };
    expect(publicHandoff(leaked)).toEqual({ age: 54, score: 73 });
    expect(Object.keys(publicHandoff(leaked)).sort()).toEqual(["age", "score"]);
    expect(publicHandoffAge(leaked)).toEqual({ age: 54 });
    expect(publicHandoff({ email: "a@b.com" })).toEqual({ age: null, score: null });
    expect(publicHandoff(null)).toEqual({ age: null, score: null });
    expect(publicHandoffAge(null)).toEqual({ age: null });
  });

  it("puts source=snapshot and a valid token on the questions URL", () => {
    expect(snapshotOnboardingHref(null)).toBe("/onboarding?source=snapshot");
    expect(snapshotOnboardingHref("short")).toBe("/onboarding?source=snapshot");
    const id = "abcdefghijABCDEFGHIJ_-12";
    expect(isSnapshotHandoffId(id)).toBe(true);
    expect(snapshotOnboardingHref(id)).toBe(`/onboarding?source=snapshot&snap=${id}`);
    expect(snapshotQuestionsUrl("https://sfy-coach.vercel.app/", id)).toBe(
      `https://sfy-coach.vercel.app/onboarding?source=snapshot&snap=${id}`
    );
    expect(SNAPSHOT_HANDOFF_COLLECTION).toBe("snapshot_handoffs");
  });

  it("starts the quiz at the first blank step and keeps a prefilled age in the list", () => {
    const steps = QUIZ_KEYS.map((key) => ({ key }));
    expect(firstUnansweredIndex(steps, { ageBand: "45-64" })).toBe(0);
    expect(firstUnansweredIndex(steps, { primaryGoal: "longevity", trainingStatus: "light", ageBand: "45-64" })).toBe(3);
    expect(firstUnansweredIndex(steps, {})).toBe(0);
  });
});

describe("onboarding and the handoff route", () => {
  it("loads age from the token and does not send the no-plan path to pricing", () => {
    expect(ONBOARDING).toContain('fetch(`/api/snapshot-handoff?id=');
    expect(ONBOARDING).toContain("profileFromSnapshotAge");
    expect(ONBOARDING).toContain('data-prefilled="age"');
    expect(ONBOARDING).not.toContain('router.push("/pricing")');
    expect(ONBOARDING).not.toContain("dietaryPreference: data");
    expect(ONBOARDING).toContain("const chosenPlan = queryPlan;");
    expect(ONBOARDING).not.toContain("checkoutPlanSnapshot");
  });

  it("returns age and score from the lookup and writes the handoff without an email field", () => {
    expect(HANDOFF_ROUTE).toContain("{ age: row.age, score: row.score }");
    expect(HANDOFF_ROUTE).not.toContain("weakArea: row");
    expect(HANDOFF_ROUTE).not.toMatch(/email\s*:/);
    expect(STORE).toContain("publicHandoff");
    expect(STORE).not.toMatch(/email\s*:/);
  });
});
