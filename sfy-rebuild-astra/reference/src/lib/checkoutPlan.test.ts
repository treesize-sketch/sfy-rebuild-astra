import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { PRICING } from "./site";
import {
  CHECKOUT_PLAN_STORAGE_KEY,
  OTHER_PLANS_HREF,
  otherPlanChoices,
  parseCheckoutPlan,
  planForReveal,
  pricingOnboardingHref,
  pricingTapRoute,
  readStoredCheckoutPlan,
  resolveChosenPlan,
  revealAuthNext,
  revealAuthOffer,
  revealAuthTitle,
  revealCta,
  runRevealCheckout,
  unchosenPlanTerms,
  writeStoredCheckoutPlan,
} from "./checkoutPlan";

const ONBOARDING = readFileSync(new URL("../app/onboarding/page.tsx", import.meta.url), "utf8");
const BUTTON = readFileSync(new URL("../components/SubscribeButton.tsx", import.meta.url), "utf8");

function memoryPlanStorage(seed: Record<string, string> = {}) {
  const data = { ...seed };
  return {
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key: string, value: string) {
      data[key] = value;
    },
    dump: data,
  };
}

describe("plan carry-through", () => {
  it("accepts only monthly, annual, and pass", () => {
    expect(parseCheckoutPlan("monthly")).toBe("monthly");
    expect(parseCheckoutPlan("annual")).toBe("annual");
    expect(parseCheckoutPlan("pass")).toBe("pass");
    expect(parseCheckoutPlan("weekly")).toBeNull();
    expect(parseCheckoutPlan("")).toBeNull();
    expect(parseCheckoutPlan(null)).toBeNull();
  });

  it("lets the query win, and keeps storage when the query is gone", () => {
    const storage = memoryPlanStorage();
    writeStoredCheckoutPlan("annual", storage);
    expect(storage.dump[CHECKOUT_PLAN_STORAGE_KEY]).toBe("annual");
    expect(resolveChosenPlan("?plan=pass", storage)).toBe("pass");
    expect(resolveChosenPlan("", storage)).toBe("annual");
    expect(resolveChosenPlan("?source=fb", storage)).toBe("annual");
    expect(readStoredCheckoutPlan(memoryPlanStorage({ [CHECKOUT_PLAN_STORAGE_KEY]: "nope" }))).toBeNull();
  });

  it("defaults a missing plan to the monthly trial and marks it as not chosen", () => {
    expect(planForReveal(null)).toEqual({ plan: "monthly", explicit: false });
    expect(planForReveal("pass")).toEqual({ plan: "pass", explicit: true });
    expect(planForReveal("annual")).toEqual({ plan: "annual", explicit: true });
  });
});

describe("reveal copy", () => {
  it("reads the three prices from PRICING, matching the Stripe plan table", async () => {
    expect(PRICING.monthly).toBe(19);
    expect(PRICING.annual).toBe(159);
    expect(PRICING.pass).toBe(99);
    vi.resetModules();
    process.env.STRIPE_SECRET_KEY = "sk_test_placeholder";
    const { PLANS } = await import("./stripe");
    expect(PLANS.monthly.price).toBe(PRICING.monthly);
    expect(PLANS.annual.price).toBe(PRICING.annual);
    expect(PLANS.pass.price).toBe(PRICING.pass);
    expect(PLANS.monthly.trialDays).toBe(7);
    expect(PLANS.annual.trialDays).toBe(7);
    expect(PLANS.pass.trialDays).toBe(0);
  });

  it("uses one trial label, the annual price on annual, and the pass price on the pass button", () => {
    expect(revealCta("monthly")).toEqual({
      label: "Start my free week",
      terms: "7 days free, then $19/mo. We email you before it ends. Cancel anytime.",
    });
    expect(revealCta("annual")).toEqual({
      label: "Start my free week",
      terms: "7 days free, then $159/yr. We email you before it ends. Cancel anytime.",
    });
    expect(revealCta("pass")).toEqual({
      label: "Get the 22-week pass, $99 once",
      terms: "One payment. Retest included. Nothing renews.",
    });
    for (const plan of ["monthly", "annual"] as const) {
      const copy = `${revealCta(plan).label} ${revealCta(plan).terms ?? ""}`;
      expect(copy).not.toMatch(/—/);
      expect(copy).not.toMatch(/2 days/);
      expect(copy).toMatch(/We email you before it ends/);
    }
    expect(`${revealCta("pass").label} ${revealCta("pass").terms ?? ""}`).not.toMatch(/We email you/);
  });

  it("uses the locked sentence only when no plan was chosen", () => {
    expect(unchosenPlanTerms()).toBe(
      "7 days free, then $19/mo. We email you before it ends. Cancel anytime."
    );
    expect(unchosenPlanTerms()).not.toMatch(/2 days/);
    expect(unchosenPlanTerms()).not.toMatch(/—/);
    expect(revealAuthOffer("monthly")).toBe(unchosenPlanTerms());
    expect(revealAuthOffer("annual")).toBe(
      "7 days free, then $159/yr. We email you before it ends. Cancel anytime."
    );
    expect(revealAuthOffer("pass")).toBe("$99 once. No subscription.");
    expect(revealAuthOffer("pass")).not.toMatch(/—/);
    expect(revealAuthOffer("pass")).not.toMatch(/free week/);
    expect(revealAuthTitle("signup", "monthly")).toBe("Create your login to start your free week");
    expect(revealAuthTitle("signup", "annual")).toBe("Create your login to start your free week");
    expect(revealAuthTitle("signup", "pass")).toBe("Create your login to get your 22 weeks");
    expect(revealAuthTitle("login", "monthly")).toBe("Sign in");
    expect(revealAuthTitle("login", "pass")).toBe("Sign in");
    expect(revealAuthNext("monthly")).toBe("Next: your card on Stripe, then Week 1.");
    expect(revealAuthNext("annual")).toBe("Next: your card on Stripe, then Week 1.");
    expect(revealAuthNext("pass")).toBe("Next: pay once on Stripe, then Week 1.");
    for (const line of [
      revealAuthTitle("signup", "monthly"),
      revealAuthTitle("signup", "pass"),
      revealAuthTitle("login", "annual"),
      revealAuthNext("monthly"),
      revealAuthNext("pass"),
    ]) {
      expect(line).not.toMatch(/—/);
      expect(line).not.toMatch(/\bAI\b/);
      expect(line).not.toMatch(/\bblocks?\b/i);
    }
    expect(otherPlanChoices()).toEqual([
      { plan: "annual", label: "Annual, $159/yr" },
      { plan: "pass", label: "22-week pass, $99" },
    ]);
  });
});

describe("reveal goes to checkout", () => {
  it("stores the plan on a pricing tap and does not send the reveal back to pricing", () => {
    expect(BUTTON).toContain("writeStoredCheckoutPlan(plan)");
    expect(BUTTON).toContain("pricingTapRoute(false, plan, source).href");
    expect(BUTTON).toContain("sourceForPricingTap");
    expect(readFileSync(new URL("./checkoutPlan.ts", import.meta.url), "utf8")).toContain(
      "pricingOnboardingHref",
    );
    const urlGate = BUTTON.indexOf("!data.url");
    expect(BUTTON.indexOf('trackMetaEvent("InitiateCheckout"')).toBeGreaterThan(urlGate);
    expect(ONBOARDING).toContain("resolveChosenPlan");
    expect(ONBOARDING).toContain("planForReveal");
    expect(ONBOARDING).toContain("revealCta");
    expect(ONBOARDING).not.toContain("/pricing?plan=");
    expect(ONBOARDING).not.toContain("Before the questions");
    expect(ONBOARDING).not.toContain("Talk it through with your coach");
    expect(ONBOARDING).toContain("Ask the coach");
    expect(ONBOARDING).toContain("Other plans");
    const revealGate = ONBOARDING.indexOf("!res.ok || !data.url");
    expect(revealGate).toBeGreaterThan(-1);
    expect(ONBOARDING.indexOf('trackMetaEvent("InitiateCheckout"')).toBeGreaterThan(revealGate);
    expect(ONBOARDING).not.toContain('trackMetaEvent("StartTrial"');
    expect(ONBOARDING).not.toContain('trackMetaEvent("Purchase"');
    expect(ONBOARDING).toContain('fireFunnelEvent("checkout_started"');
    expect(ONBOARDING).toContain('fireFunnelEvent("reveal_viewed"');
    expect(ONBOARDING).toContain("newlyAnsweredOnboardingQuestions");
    const hold = ONBOARDING.indexOf("stayForCheckout.current = true");
    const save = ONBOARDING.indexOf("await persistProfile()");
    expect(hold).toBeGreaterThan(-1);
    expect(save).toBeGreaterThan(hold);
  });

  it("posts monthly, annual, pass, and the no-plan default with the matching Stripe price", async () => {
    vi.resetModules();
    process.env.STRIPE_SECRET_KEY = "sk_test_placeholder";
    process.env.STRIPE_MONTHLY_PRICE_ID = "price_monthly_test";
    process.env.STRIPE_ANNUAL_PRICE_ID = "price_annual_test";
    process.env.STRIPE_22WEEK_PRICE_ID = "price_22week_test";
    const { getPlan, buildCheckoutParams } = await import("./stripe");
    const priceFor = {
      monthly: "price_monthly_test",
      annual: "price_annual_test",
      pass: "price_22week_test",
    } as const;
    const cases: { stored: "monthly" | "annual" | "pass" | null; plan: "monthly" | "annual" | "pass" }[] = [
      { stored: "monthly", plan: "monthly" },
      { stored: "annual", plan: "annual" },
      { stored: "pass", plan: "pass" },
      { stored: null, plan: "monthly" },
    ];
    for (const c of cases) {
      const { plan } = planForReveal(c.stored);
      expect(plan).toBe(c.plan);
      const posted: string[] = [];
      const outcome = await runRevealCheckout({
        plan,
        email: "m@example.com",
        idToken: "good-token",
        persist: async () => {},
        post: async (body) => {
          posted.push(body.plan);
          expect(body.idToken).toBe("good-token");
          expect(body).not.toHaveProperty("uid");
          const selected = getPlan(body.plan);
          expect(selected?.priceId).toBe(priceFor[body.plan]);
          const params = buildCheckoutParams({
            plan: selected!,
            planId: body.plan,
            uid: "member-1",
            email: body.email ?? undefined,
            appUrl: "https://example.com",
          });
          expect(params.line_items).toEqual([{ price: priceFor[body.plan], quantity: 1 }]);
          expect(params.metadata).toMatchObject({ plan: body.plan });
          return { ok: true, url: `https://checkout.stripe.com/c/pay/${body.plan}` };
        },
      });
      expect(posted).toEqual([c.plan]);
      expect(outcome).toEqual({ ok: true, url: `https://checkout.stripe.com/c/pay/${c.plan}` });
    }
    const finish = ONBOARDING.slice(
      ONBOARDING.indexOf("const finish = async"),
      ONBOARDING.indexOf("// ---------- AUTH SCREEN"),
    );
    expect(finish).toContain('fetch("/api/checkout"');
    expect(finish).toContain("runRevealCheckout");
    expect(finish).toContain("user.getIdToken()");
    expect(finish).toContain("idToken");
    expect(finish).toContain("JSON.stringify({ ...body, ...checkoutFunnelFields() })");
    expect(finish).not.toContain("/pricing");
    expect(finish).not.toContain("/onboarding");
    const paid = finish.slice(finish.indexOf('setPhase("checkout")'));
    expect(paid).not.toContain("router.push");
    expect(paid).toContain("window.location.href = outcome.url");
    expect(finish.indexOf("!res.ok || !data.url")).toBeLessThan(finish.indexOf('trackMetaEvent("InitiateCheckout"'));
  });
});

describe("Other plans", () => {
  it("shows annual and the pass inline on the no-plan path and does not open /pricing", () => {
    expect(OTHER_PLANS_HREF).toBe("/pricing");
    expect(ONBOARDING).not.toContain("OTHER_PLANS_HREF");
    expect(ONBOARDING).not.toContain('router.push("/pricing")');
    expect(ONBOARDING).not.toContain("router.push('/pricing')");
    expect(ONBOARDING).toContain("otherPlanChoices()");
    expect(ONBOARDING).toContain("unchosenPlanTerms()");
    expect(ONBOARDING).toContain("void finish(choice.plan)");
    expect(pricingOnboardingHref("pass", "pricing")).toBe("/onboarding?plan=pass&source=pricing");
    expect(pricingOnboardingHref("monthly", "fb")).toBe("/onboarding?plan=monthly&source=fb");

    const storage = memoryPlanStorage({ [CHECKOUT_PLAN_STORAGE_KEY]: "monthly" });
    writeStoredCheckoutPlan("annual", storage);
    expect(storage.dump[CHECKOUT_PLAN_STORAGE_KEY]).toBe("annual");
    writeStoredCheckoutPlan("pass", storage);
    expect(readStoredCheckoutPlan(storage)).toBe("pass");

    expect(pricingTapRoute(true, "annual")).toEqual({ to: "checkout" });
    expect(pricingTapRoute(true, "monthly")).toEqual({ to: "checkout" });
    expect(pricingTapRoute(true, "pass")).toEqual({ to: "checkout" });
    expect(pricingTapRoute(false, "pass")).toEqual({
      to: "onboarding",
      href: "/onboarding?plan=pass&source=pricing",
    });
    expect(pricingTapRoute(false, "monthly", "fb")).toEqual({
      to: "onboarding",
      href: "/onboarding?plan=monthly&source=fb",
    });

    const storeAt = BUTTON.indexOf("writeStoredCheckoutPlan(plan)");
    const signedOut = BUTTON.indexOf("if (!user)");
    expect(BUTTON).toContain("user.getIdToken()");
    const checkout = BUTTON.indexOf('fetch("/api/checkout"');
    expect(storeAt).toBeGreaterThan(-1);
    expect(signedOut).toBeGreaterThan(storeAt);
    expect(checkout).toBeGreaterThan(signedOut);
    const signedInBranch = BUTTON.slice(signedOut, checkout);
    expect(signedInBranch).not.toContain("/onboarding");
    expect(signedInBranch).not.toContain("primaryGoal");
    expect(BUTTON.indexOf("/onboarding", checkout)).toBe(-1);
  });
});
