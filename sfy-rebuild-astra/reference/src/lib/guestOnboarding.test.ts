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

const PAGE = readFileSync(new URL("../app/onboarding/page.tsx", import.meta.url), "utf8");
const GATE = readFileSync(new URL("../components/AccessGate.tsx", import.meta.url), "utf8");
const DASHBOARD = readFileSync(new URL("../app/dashboard/page.tsx", import.meta.url), "utf8");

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

describe("guest reveal auth wiring", () => {
  it("opens the questions for a logged-out visitor and saves the plan from the reveal sheet", () => {
    expect(PAGE).not.toContain("Create your account");
    expect(PAGE).not.toContain("Save your plan");
    expect(PAGE).not.toContain("Save and continue");
    expect(PAGE).toContain("revealAuthTitle");
    expect(PAGE).toContain("Use email instead");
    expect(PAGE).toContain('id="save-plan-title"');
    expect(PAGE).toContain("One moment…");
    expect(PAGE).toContain('? "Continue" : "Sign in"');
    expect(PAGE).toContain("Continue with Google");
    expect(PAGE).toContain("Already have an account? Sign in");
    expect(PAGE).toContain("Use at least 6 characters.");
    expect(PAGE).toContain("You already have an account. Sign in to keep your plan.");
    expect(PAGE).toContain("REVEAL_COPY.signupLead");
    expect(PAGE).toContain("readGuestOnboarding");
    expect(PAGE).toContain("writeGuestOnboarding");
    expect(PAGE).toContain('data-auth-sheet="save-plan"');
    expect(PAGE).toContain('data-auth-surface="solid"');
    expect(PAGE).toContain('background: "var(--sfy-green)"');
    expect(PAGE).toContain('backdropFilter: "none"');
    expect(PAGE).toContain('color: "var(--sfy-muted)"');
    expect(PAGE).toContain("hidden={authSheet}");
    expect(PAGE).toContain('fireFunnelEvent("reveal_auth_open"');
    expect(PAGE).toContain('fireFunnelEvent("account_created"');
    expect(PAGE).toContain('fireFunnelEvent("reveal_auth_abandon"');
    expect(PAGE).toContain("stitchFunnelAnonToUid");
    expect(PAGE).toContain("revealAuthOffer");
    const sheet = PAGE.slice(PAGE.indexOf("function RevealAuthSheet"));
    const offerAt = sheet.indexOf("{props.offer}");
    const nextAt = sheet.indexOf('data-auth-next="step"');
    const gateAt = sheet.lastIndexOf('props.mode === "signup"', offerAt);
    const emailToggle = sheet.indexOf("Use email instead");
    expect(gateAt).toBeGreaterThan(-1);
    expect(offerAt).toBeGreaterThan(gateAt);
    expect(nextAt).toBeGreaterThan(offerAt);
    expect(emailToggle).toBeGreaterThan(nextAt);
    expect(sheet.match(/\{props\.offer\}/g)).toHaveLength(1);
    expect(sheet.match(/data-auth-next="step"/g)).toHaveLength(1);
    const quiz = PAGE.indexOf("QUIZ (fast path)");
    expect(quiz).toBeGreaterThan(-1);
    expect(PAGE).not.toMatch(/if \(!user\) \{\s*return \(/);
    expect(PAGE).toContain("if (isLogin && !user)");
    const reveal = PAGE.slice(PAGE.indexOf("PLAN REVEAL"), PAGE.indexOf("PLAN PAUSE"));
    expect(reveal).toContain("void finish()");
    expect(reveal.match(/btn-gold/g)).toHaveLength(1);
  });

  it("sends an entitled sign-in to the dashboard without writing the profile, then checks out otherwise", () => {
    const cont = PAGE.slice(
      PAGE.indexOf("async function continueAfterAuth"),
      PAGE.indexOf("await finish(planOverride)")
    );
    expect(cont).toContain("hasAccess(");
    expect(cont).toContain('router.push("/dashboard")');
    expect(cont).not.toContain("persistProfile");
    expect(cont).not.toContain("updateProfile");
    expect(PAGE.indexOf("await finish(planOverride)")).toBeGreaterThan(PAGE.indexOf("if (entitled)"));
    const finish = PAGE.slice(PAGE.indexOf("const finish = async"), PAGE.indexOf("// ---------- AUTH SCREEN"));
    expect(finish).toContain("runRevealCheckout");
    expect(finish).toContain("persistProfile");
  });

  it("does not render the program for a signed-out visitor or a new account with no trial", () => {
    expect(GATE).toContain("if (hasAccess(input))");
    expect(GATE).toContain("!user");
    expect(DASHBOARD).toContain('router.push("/onboarding")');
    expect(DASHBOARD).toContain("if (!user) return null");
  });
});
