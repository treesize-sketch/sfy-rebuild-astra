import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type Stripe from "stripe";
import { PRICING } from "@/lib/site";

// Stripe types `custom_text.submit` as `Submit | ""` (empty string clears it),
// so narrow before reading the message.
const submitMessage = (params: Stripe.Checkout.SessionCreateParams) => {
  const submit = params.custom_text?.submit;
  return submit ? submit.message : undefined;
};

const stripeSrc = () => readFileSync(resolve(__dirname, "../src/server/environment.ts"), "utf8");
const checkoutSrc = () => readFileSync(resolve(__dirname, "../src/app/api/checkout/route.ts"), "utf8");
const pricingPageSrc = () => readFileSync(resolve(__dirname, "../src/app/pricing/page.tsx"), "utf8");

const subscribeSrc = () => readFileSync(resolve(__dirname, "../src/components/SubscribeButton.tsx"), "utf8");


describe("Stripe price IDs are server-only", () => {
  it("reads STRIPE_22WEEK_PRICE_ID (and monthly/annual) from process.env, never NEXT_PUBLIC_", () => {
    const src = stripeSrc().slice(stripeSrc().indexOf("export function billingConfig"));
    expect(src).toMatch(/priceId:\s*process\.env\.STRIPE_22WEEK_PRICE_ID/);
    expect(src).toMatch(/priceId:\s*process\.env\.STRIPE_MONTHLY_PRICE_ID/);
    expect(src).toMatch(/priceId:\s*process\.env\.STRIPE_ANNUAL_PRICE_ID/);
    expect(src).not.toMatch(/NEXT_PUBLIC_STRIPE_/);
    expect(checkoutSrc()).toMatch(/getPlan|buildCheckoutParams/);
    expect(checkoutSrc()).not.toMatch(/NEXT_PUBLIC_STRIPE_/);
    expect(subscribeSrc()).not.toMatch(/from ["']@\/lib\/stripe["']/);
    expect(pricingPageSrc()).not.toMatch(/from ["']@\/lib\/stripe["']/);
  });
});

describe("PLANS catalog + Checkout params", () => {
  async function loadStripe() {
    vi.resetModules();
    process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
    process.env.STRIPE_MONTHLY_PRICE_ID = "price_monthly_test";
    process.env.STRIPE_ANNUAL_PRICE_ID = "price_annual_test";
    process.env.STRIPE_22WEEK_PRICE_ID = "price_22week_test";
    return import("@/server/stripe");
  }

  it("locks display dollars at $19 / $159 / $99 and matches site.ts", async () => {
    const { PLANS, getPlan } = await loadStripe();
    expect(PLANS.monthly.price).toBe(19);
    expect(PLANS.annual.price).toBe(159);
    expect(PLANS.pass.price).toBe(99);
    expect(PRICING.monthly).toBe(19);
    expect(PRICING.annual).toBe(159);
    expect(PRICING.pass).toBe(99);
    expect(PRICING.foundingCap).toBe(25);
    expect(getPlan("pass")?.name).toBe("22-Week Program Pass");
    expect(getPlan("nope")).toBeNull();
  });

  it("builds a one-time Checkout Session for the Program Pass using STRIPE_22WEEK_PRICE_ID", async () => {
    const { getPlan, buildCheckoutParams, planLabel } = await loadStripe();
    const pass = getPlan("pass")!;
    expect(pass.priceId).toBe("price_22week_test");
    expect(pass.mode).toBe("payment");
    expect(pass.trialDays).toBe(0);
    const params = buildCheckoutParams({
      plan: pass,
      planId: "pass",
      uid: "user1",
      email: "a@b.com",
      appUrl: "https://example.com",
    });
    expect(params.mode).toBe("payment");
    expect(params.line_items).toEqual([{ price: "price_22week_test", quantity: 1 }]);
    expect(params.subscription_data).toBeUndefined();
    expect(params.customer_creation).toBe("always");
    expect(params.metadata).toEqual({ uid: "user1", plan: "pass" });
    expect(submitMessage(params)).toBe("One payment. No subscription, nothing renews.");
    expect(params).not.toHaveProperty("product_data");
    expect(JSON.stringify(params)).not.toMatch(/price_data/);
    expect(planLabel("pass")).toBe("22-Week Pass ($99)");
  });

  it("keeps monthly/annual as card-required trials", async () => {
    const { getPlan, buildCheckoutParams } = await loadStripe();
    const annual = getPlan("annual")!;
    expect(annual.priceId).toBe("price_annual_test");
    const params = buildCheckoutParams({
      plan: annual,
      planId: "annual",
      uid: "user1",
      appUrl: "https://example.com",
    });
    expect(params.mode).toBe("subscription");
    expect(params.payment_method_collection).toBe("always");
    expect(params.subscription_data?.trial_period_days).toBe(7);
    expect(params.customer_creation).toBeUndefined();
    expect(submitMessage(params)).toBe(
      "We email you before your free week ends. Cancel anytime in Settings."
    );
    expect(JSON.stringify(params)).not.toMatch(/product_data|price_data/);
    const monthly = getPlan("monthly")!;
    const monthlyParams = buildCheckoutParams({
      plan: monthly,
      planId: "monthly",
      uid: "user1",
      appUrl: "https://example.com",
    });
    expect(submitMessage(monthlyParams)).toBe(submitMessage(params));
  });

  it("carries Meta match keys on the session and the subscription, and uid/plan always win", async () => {
    const { getPlan, buildCheckoutParams } = await loadStripe();
    const metaMatch = { meta_fbp: "fb.1.1.1", meta_fbc: "fb.1.2.abc", uid: "forged", plan: "forged" };
    const annual = buildCheckoutParams({
      plan: getPlan("annual")!,
      planId: "annual",
      uid: "user1",
      appUrl: "https://example.com",
      metaMatch,
    });
    const expected = { meta_fbp: "fb.1.1.1", meta_fbc: "fb.1.2.abc", uid: "user1", plan: "annual" };
    expect(annual.metadata).toEqual(expected);
    expect(annual.subscription_data?.metadata).toEqual(expected);
    const pass = buildCheckoutParams({
      plan: getPlan("pass")!,
      planId: "pass",
      uid: "user1",
      appUrl: "https://example.com",
      metaMatch,
    });
    expect(pass.metadata).toEqual({ ...expected, plan: "pass" });
  });

  it("copies funnel attribution onto the session and the subscription, and uid/plan still win", async () => {
    const { getPlan, buildCheckoutParams } = await loadStripe();
    const funnel = {
      funnel_anon: "anon_abc_1234",
      funnel_source: "fb",
      utm_campaign: "campaign_a",
      utm_content: "ad_1",
      utm_medium: "paid",
      utm_source: "facebook",
      uid: "forged",
      plan: "forged",
    };
    const monthly = buildCheckoutParams({
      plan: getPlan("monthly")!,
      planId: "monthly",
      uid: "user1",
      appUrl: "https://example.com",
      funnel,
    });
    const expected = {
      funnel_anon: "anon_abc_1234",
      funnel_source: "fb",
      utm_campaign: "campaign_a",
      utm_content: "ad_1",
      utm_medium: "paid",
      utm_source: "facebook",
      uid: "user1",
      plan: "monthly",
    };
    expect(monthly.metadata).toEqual(expected);
    expect(monthly.subscription_data?.metadata).toEqual(expected);
    const pass = buildCheckoutParams({
      plan: getPlan("pass")!,
      planId: "pass",
      uid: "user1",
      appUrl: "https://example.com",
      funnel,
    });
    expect(pass.metadata).toEqual({ ...expected, plan: "pass" });
    expect(pass.subscription_data).toBeUndefined();
  });
});
