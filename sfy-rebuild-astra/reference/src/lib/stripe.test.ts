import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type Stripe from "stripe";
import { PRICING } from "./site";

// Stripe types `custom_text.submit` as `Submit | ""` (empty string clears it),
// so narrow before reading the message.
const submitMessage = (params: Stripe.Checkout.SessionCreateParams) => {
  const submit = params.custom_text?.submit;
  return submit ? submit.message : undefined;
};

const stripeSrc = () => readFileSync(resolve(__dirname, "stripe.ts"), "utf8");
const checkoutSrc = () => readFileSync(resolve(__dirname, "../app/api/checkout/route.ts"), "utf8");
const pricingPageSrc = () => readFileSync(resolve(__dirname, "../app/pricing/page.tsx"), "utf8");
const pricingLayoutSrc = () => readFileSync(resolve(__dirname, "../app/pricing/layout.tsx"), "utf8");
const subscribeSrc = () => readFileSync(resolve(__dirname, "../components/SubscribeButton.tsx"), "utf8");
const faqSrc = () => readFileSync(resolve(__dirname, "../data/faq.ts"), "utf8");

describe("Stripe price IDs are server-only", () => {
  it("reads STRIPE_22WEEK_PRICE_ID (and monthly/annual) from process.env, never NEXT_PUBLIC_", () => {
    const src = stripeSrc();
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
    process.env.STRIPE_SECRET_KEY = "sk_test_placeholder";
    process.env.STRIPE_MONTHLY_PRICE_ID = "price_monthly_test";
    process.env.STRIPE_ANNUAL_PRICE_ID = "price_annual_test";
    process.env.STRIPE_22WEEK_PRICE_ID = "price_22week_test";
    return import("./stripe");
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

describe("pricing + checkout UI copy", () => {
  it("shows three paths, founding first-N via FoundingRemaining, and no leftover $29/$249", () => {
    const page = pricingPageSrc();
    const layout = pricingLayoutSrc();
    expect(page).toContain("${PRICING.pass}");
    expect(page).toContain("${PRICING.annual}");
    expect(page).toContain("${PRICING.monthly}");
    expect(page).toMatch(/FoundingRemaining/);
    expect(page).not.toMatch(/first \{PRICING\.foundingCap\} members/);
    expect(page).not.toMatch(/first 50|of 50 spots/);
    expect(layout).not.toMatch(/first 50|of 50 spots/);
    expect(page).toMatch(/22-week pass/);
    expect(page).toMatch(/plan="pass"/);
    expect(page).toMatch(/plan="annual"/);
    expect(page).toMatch(/plan="monthly"/);
    expect(page).toMatch(/What you get/);
    expect(page).toMatch(/Derek's program, adjusted every day/);
    expect(page).not.toMatch(/Everything included|Your personal coach|PR detection|supplement protocols/);
    expect(page).not.toMatch(/\$29/);
    expect(page).not.toMatch(/\$249/);
    expect(page).not.toMatch(/—/);
    expect(layout).not.toMatch(/\$29/);
    expect(layout).not.toMatch(/\$249/);
    expect(page).toContain('href="/faq"');
    expect(page).toMatch(/WEEK22_GUARANTEE_SHORT/);
    expect(subscribeSrc()).toMatch(/Get the 22-week pass/);
    expect(subscribeSrc()).toMatch(/Start my free week/);
  });

  it("FAQ Money uses the approved three answers and no leftover $29/$249", () => {
    const src = faqSrc();
    expect(src).toMatch(/id: "money"/);
    expect(src).toMatch(/id: "free-trial"/);
    expect(src).toMatch(/Will I be charged during the free week\?/);
    expect(src).toMatch(/What if it doesn't work for me\?/);
    expect(src).toMatch(/How is this different from hiring a trainer\?/);
    expect(src).toMatch(/you get a full refund/);
    expect(src).not.toMatch(/cost-after-trial/);
    expect(src).not.toMatch(/first 50 members/);
    expect(src).not.toMatch(/\$29/);
    expect(src).not.toMatch(/\$249/);
    expect(src).not.toMatch(/—/);
    const answers = [...src.matchAll(/\ba: "([^"]*)"/g)].map((m) => m[1]);
    expect(answers.length).toBeGreaterThan(0);
    for (const a of answers) {
      expect(a).not.toMatch(/\$29/);
      expect(a).not.toMatch(/\$249/);
      expect(a).not.toMatch(/—/);
    }
  });
});
