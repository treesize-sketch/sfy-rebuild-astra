import { describe, it, expect } from "vitest";
import { hasAccess, SIGNUP_FREE_WEEK_CUTOFF_MS, signupCreationGrantsAccess, trialDaysLeft } from "./access";

const NOW = Date.parse("2026-07-15T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW - n * 86400000).toUTCString();
const inDays = (n: number) => new Date(NOW + n * 86400000).toISOString();

describe("hasAccess — stripe mode (card-required trial; access = Stripe state)", () => {
  const M = { mode: "stripe" as const, now: NOW };

  it("active subscribers always pass", () => {
    expect(hasAccess({ ...M, subscriptionStatus: "active", creationTime: daysAgo(400) })).toBe(true);
  });

  it("signing up alone does NOT grant access — must complete checkout", () => {
    // fresh signup, no subscription yet → gated (the Brenda case)
    expect(hasAccess({ ...M, subscriptionStatus: "none", creationTime: daysAgo(0) })).toBe(false);
    expect(hasAccess({ ...M, subscriptionStatus: "none", creationTime: daysAgo(2) })).toBe(false);
    // undefined status (profile has no sub field yet) → gated
    expect(hasAccess({ ...M, creationTime: daysAgo(1) })).toBe(false);
    expect(hasAccess({ ...M })).toBe(false);
  });

  it("Stripe-managed trials pass until trialEndsAt", () => {
    expect(hasAccess({ ...M, subscriptionStatus: "trialing", trialEndsAt: inDays(1) })).toBe(true);
    expect(hasAccess({ ...M, subscriptionStatus: "trialing", trialEndsAt: inDays(-1) })).toBe(false);
    // lenient if Stripe didn't hand us a date
    expect(hasAccess({ ...M, subscriptionStatus: "trialing" })).toBe(true);
  });

  it("past_due keeps access during dunning; canceled is gated", () => {
    expect(hasAccess({ ...M, subscriptionStatus: "past_due", creationTime: daysAgo(60) })).toBe(true);
    expect(hasAccess({ ...M, subscriptionStatus: "canceled", creationTime: daysAgo(2) })).toBe(false);
  });
});

describe("hasAccess — signup mode (legacy free week; the safe default)", () => {
  const M = { mode: "signup" as const, now: NOW };

  it("is the default when NEXT_PUBLIC_PAYWALL_MODE is unset", () => {
    // No explicit mode → paywallMode() falls back to "signup" → free week applies.
    expect(hasAccess({ subscriptionStatus: "none", creationTime: daysAgo(2), now: NOW })).toBe(true);
    expect(hasAccess({ subscriptionStatus: "none", creationTime: daysAgo(10), now: NOW })).toBe(false);
  });

  it("grants the 7-day free week from signup, then gates", () => {
    expect(hasAccess({ ...M, subscriptionStatus: "none", creationTime: daysAgo(0) })).toBe(true);
    expect(hasAccess({ ...M, subscriptionStatus: "none", creationTime: daysAgo(6.5) })).toBe(true);
    expect(hasAccess({ ...M, subscriptionStatus: "none", creationTime: daysAgo(7.5) })).toBe(false);
    // no subscription field yet, recent signup → still in the free week
    expect(hasAccess({ ...M, creationTime: daysAgo(1) })).toBe(true);
    // unknown creation time → cannot compute a window → gated (no free ride forever)
    expect(hasAccess({ ...M })).toBe(false);
  });

  it("still honors real Stripe state (subscribers/trials/dunning pass, canceled after week gates)", () => {
    expect(hasAccess({ ...M, subscriptionStatus: "active", creationTime: daysAgo(400) })).toBe(true);
    expect(hasAccess({ ...M, subscriptionStatus: "trialing", trialEndsAt: inDays(1) })).toBe(true);
    expect(hasAccess({ ...M, subscriptionStatus: "past_due", creationTime: daysAgo(60) })).toBe(true);
    expect(hasAccess({ ...M, subscriptionStatus: "canceled", creationTime: daysAgo(30) })).toBe(false);
  });
});

describe("trialDaysLeft", () => {
  it("counts down a Stripe trial in either mode", () => {
    expect(trialDaysLeft({ subscriptionStatus: "trialing", trialEndsAt: inDays(6.5), now: NOW })).toBe(6);
    expect(trialDaysLeft({ subscriptionStatus: "trialing", trialEndsAt: inDays(0.5), now: NOW })).toBe(0);
    expect(trialDaysLeft({ subscriptionStatus: "trialing", trialEndsAt: inDays(-1), now: NOW })).toBeNull();
    // real subscriber → no countdown
    expect(trialDaysLeft({ subscriptionStatus: "active", now: NOW })).toBeNull();
  });

  it("stripe mode: no Stripe trial → no countdown", () => {
    expect(
      trialDaysLeft({ mode: "stripe", subscriptionStatus: "none", creationTime: daysAgo(1), now: NOW })
    ).toBeNull();
  });

  it("signup mode: counts down the creation-based free week", () => {
    expect(
      trialDaysLeft({ mode: "signup", subscriptionStatus: "none", creationTime: daysAgo(0.5), now: NOW })
    ).toBe(6);
    expect(
      trialDaysLeft({ mode: "signup", subscriptionStatus: "none", creationTime: daysAgo(7.5), now: NOW })
    ).toBeNull();
  });
});

describe("signup mode after guest checkout", () => {
  const now = Date.parse("2026-09-29T15:00:00.000Z");
  const created = new Date("2026-09-29T14:00:00.000Z").toUTCString();

  it("does not open the program from creation time before a trial or pass", () => {
    expect(SIGNUP_FREE_WEEK_CUTOFF_MS).toBe(Date.parse("2026-09-28T00:00:00.000Z"));
    expect(signupCreationGrantsAccess(created, now)).toBe(false);
    expect(hasAccess({ mode: "signup", subscriptionStatus: "none", creationTime: created, now })).toBe(false);
    expect(hasAccess({ mode: "signup", creationTime: created, now })).toBe(false);
    expect(hasAccess({ mode: "signup", subscriptionStatus: "canceled", creationTime: created, now })).toBe(false);
    expect(trialDaysLeft({ mode: "signup", subscriptionStatus: "none", creationTime: created, now })).toBeNull();
  });

  it("still opens the program once Stripe says trialing or active", () => {
    expect(
      hasAccess({
        mode: "signup",
        subscriptionStatus: "trialing",
        trialEndsAt: new Date(now + 6 * 86400000).toISOString(),
        creationTime: created,
        now,
      })
    ).toBe(true);
    expect(hasAccess({ mode: "signup", subscriptionStatus: "active", creationTime: created, now })).toBe(true);
    expect(hasAccess({ mode: "signup", subscriptionStatus: "past_due", creationTime: created, now })).toBe(true);
  });

  it("keeps the free week for an account created before the cutoff", () => {
    const earlier = new Date("2026-09-27T15:00:00.000Z").toUTCString();
    expect(signupCreationGrantsAccess(earlier, now)).toBe(true);
    expect(hasAccess({ mode: "signup", subscriptionStatus: "none", creationTime: earlier, now })).toBe(true);
    expect(hasAccess({ mode: "stripe", subscriptionStatus: "none", creationTime: earlier, now })).toBe(false);
  });
});
