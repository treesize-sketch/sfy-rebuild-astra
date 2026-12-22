import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHECKOUT_PLAN_STORAGE_KEY } from "./checkoutPlan";
import { SNAPSHOT_STORAGE_KEY } from "./snapshotCarry";
import {
  GUEST_ONBOARDING_KEY,
  guestProgressFromQuiz,
  readGuestOnboarding,
  sanitizeGuestProgress,
  writeGuestOnboarding,
  type GuestStorage,
} from "./guestOnboarding";


const GATE = readFileSync(new URL("../components/AccessGate.tsx", import.meta.url), "utf8");


function memory(): GuestStorage & { dump: Record<string, string> } {
  const dump: Record<string, string> = {};
  return {
    dump,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(dump, key) ? dump[key] : null;
    },
    setItem(key, value) {
      dump[key] = value;
    },
  };
}

describe("guest onboarding progress", () => {
  it("keeps answers 1 to 3 and the step when question 4 is refreshed", () => {
    const storage = memory();
    writeGuestOnboarding(
      guestProgressFromQuiz({
        name: "Ada",
        answers: {
          primaryGoal: "longevity",
          trainingStatus: "light",
          ageBand: "45-64",
        },
        step: 3,
        needName: false,
        complete: false,
      }),
      storage
    );
    const saved = readGuestOnboarding(storage);
    expect(saved).toEqual({
      name: "Ada",
      answers: {
        primaryGoal: "longevity",
        trainingStatus: "light",
        ageBand: "45-64",
      },
      step: 3,
      needName: false,
      complete: false,
    });
    expect(saved?.answers.dietaryPreference).toBeUndefined();
    expect(GUEST_ONBOARDING_KEY).not.toBe(CHECKOUT_PLAN_STORAGE_KEY);
    expect(GUEST_ONBOARDING_KEY).not.toBe(SNAPSHOT_STORAGE_KEY);
  });

  it("drops a corrupt blob and ignores answers that are not real choices", () => {
    const storage = memory();
    storage.setItem(GUEST_ONBOARDING_KEY, "{");
    expect(readGuestOnboarding(storage)).toBeNull();
    expect(
      sanitizeGuestProgress({
        name: "  Ada   Lee  ",
        answers: { primaryGoal: "fame", timeTier: "efficient", equipmentTier: "bodyweight" },
        step: 4,
        needName: false,
        complete: false,
      })
    ).toEqual({
      name: "Ada Lee",
      answers: { timeTier: "efficient", equipmentTier: "bodyweight" },
      step: 4,
      needName: false,
      complete: false,
    });
    expect(sanitizeGuestProgress({ step: 9 })).toBeNull();
  });
});

it("keeps the program gated for signed-out and unpaid visitors",()=>{
  const shell=readFileSync(new URL("../components/MemberShell.tsx",import.meta.url),"utf8");
  expect(GATE).toContain("if(!hasAccess(input))return");
  expect(GATE).toContain("!user");
  expect(shell).toContain("if (!user) return <SignIn/>");
  expect(shell.indexOf("if (!user) return")).toBeLessThan(shell.indexOf("{children}"));
});
