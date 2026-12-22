// Chosen plan, carried from the pricing tap through the questions to checkout.
//
// The query param is the source of truth when it is present (a refresh keeps it).
// localStorage is the backup for a navigation that drops the query. Neither is a
// second pricing page: the reveal reads this and calls /api/checkout.
//
// Prices come from PRICING in site.ts, the same numbers /pricing renders.
// Monthly and annual both say we email before the trial ends. Stripe fires
// customer.subscription.trial_will_end 3 days out, and that timing is not
// configurable, so the line does not name a day count.

import { PRICING } from "./site";

export const CHECKOUT_PLAN_STORAGE_KEY = "sfy_checkout_plan";

export type StoredCheckoutPlan = "monthly" | "annual" | "pass";

export type PlanStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export function parseCheckoutPlan(raw: string | null | undefined): StoredCheckoutPlan | null {
  if (raw === "monthly" || raw === "annual" || raw === "pass") return raw;
  return null;
}

export function readStoredCheckoutPlan(storage: PlanStorage | null | undefined): StoredCheckoutPlan | null {
  if (!storage) return null;
  try {
    return parseCheckoutPlan(storage.getItem(CHECKOUT_PLAN_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function writeStoredCheckoutPlan(
  plan: StoredCheckoutPlan,
  storage?: PlanStorage | null
): void {
  const target =
    storage ?? (typeof window !== "undefined" ? window.localStorage : null);
  if (!target || !parseCheckoutPlan(plan)) return;
  try {
    target.setItem(CHECKOUT_PLAN_STORAGE_KEY, plan);
  } catch {
    // Private mode. The query param still carries the plan.
  }
}

/** Query wins. Storage is only used when the URL has no plan. */
export function resolveChosenPlan(search: string, storage?: PlanStorage | null): StoredCheckoutPlan | null {
  const q = search.startsWith("?") ? search.slice(1) : search;
  const fromQuery = parseCheckoutPlan(new URLSearchParams(q).get("plan"));
  if (fromQuery) return fromQuery;
  return readStoredCheckoutPlan(storage);
}

export function planForReveal(chosen: StoredCheckoutPlan | null): {
  plan: StoredCheckoutPlan;
  explicit: boolean;
} {
  if (chosen) return { plan: chosen, explicit: true };
  return { plan: "monthly", explicit: false };
}

/**
 * Pricing page URL. The no-plan reveal does not send people here.
 * Other plans on that path are inline and go straight to Stripe.
 */
export const OTHER_PLANS_HREF = "/pricing";

/** Signed-out pricing tap. `source` is sourceForPricingTap's result. */
export function pricingOnboardingHref(plan: StoredCheckoutPlan, source: string): string {
  const q = new URLSearchParams({ plan, source });
  return `/onboarding?${q.toString()}`;
}

/**
 * A pricing-card tap. Signed-in members, including someone who just saved a
 * profile, go straight to Checkout. Signed-out visitors start onboarding.
 * Profile completeness is not a second gate.
 */
export function pricingTapRoute(
  signedIn: false,
  plan: StoredCheckoutPlan,
  source?: string,
): { to: "onboarding"; href: string };
export function pricingTapRoute(signedIn: true, plan: StoredCheckoutPlan, source?: string): { to: "checkout" };
export function pricingTapRoute(
  signedIn: boolean,
  plan: StoredCheckoutPlan,
  source = "pricing",
): { to: "checkout" } | { to: "onboarding"; href: string } {
  if (!signedIn) return { to: "onboarding", href: pricingOnboardingHref(plan, source) };
  return { to: "checkout" };
}

export type RevealCheckoutBody = {
  plan: StoredCheckoutPlan;
  email: string | null;
  /** Firebase ID token. The checkout route derives uid from this. */
  idToken: string;
};

export type RevealCheckoutPostResult = {
  ok: boolean;
  url?: string;
  error?: string;
} | null;

/**
 * What the reveal's gold button waits on. The profile save and the checkout
 * POST overlap, so Starting… lasts until the slower of the two finishes.
 */
export async function runRevealCheckout(args: {
  plan: StoredCheckoutPlan;
  email: string | null;
  idToken: string;
  persist: () => Promise<void>;
  post: (body: RevealCheckoutBody) => Promise<RevealCheckoutPostResult>;
}): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const body: RevealCheckoutBody = { plan: args.plan, email: args.email, idToken: args.idToken };
  const checkoutPromise = args.post(body);
  try {
    await args.persist();
  } catch {
    return { ok: false, error: "Couldn't save your answers. Try again." };
  }
  const result = await checkoutPromise;
  if (!result || !result.ok || !result.url) {
    return { ok: false, error: result?.error || "Couldn't start checkout. Try again." };
  }
  return { ok: true, url: result.url };
}

/** Under the pass button: one payment, the Week 22 retest, no renewal. */
export const PASS_TERMS = "One payment. Retest included. Nothing renews.";

export function revealCta(plan: StoredCheckoutPlan): { label: string; terms: string | null } {
  if (plan === "pass") {
    // Campaign A walk (2026-10-07), finding 4: the pass button had nothing
    // under it. Same promise Stripe's pass checkout makes (stripe.ts).
    return { label: `Get the 22-week pass, $${PRICING.pass} once`, terms: PASS_TERMS };
  }
  const price = plan === "annual" ? `$${PRICING.annual}/yr` : `$${PRICING.monthly}/mo`;
  return {
    label: "Start my free week",
    terms: `${PRICING.trialDays} days free, then ${price}. We email you before it ends. Cancel anytime.`,
  };
}

/**
 * No-plan reveal (Snapshot, or any arrival that did not pick a plan).
 * Same monthly sentence as revealCta("monthly").
 */
export function unchosenPlanTerms(): string {
  return `${PRICING.trialDays} days free, then $${PRICING.monthly}/mo. We email you before it ends. Cancel anytime.`;
}

/**
 * Line under the reveal auth sheet. Monthly and annual keep the trial
 * sentence. The pass has no trial, so it names the one payment.
 */
export function revealAuthOffer(plan: StoredCheckoutPlan): string {
  if (plan === "pass") return `$${PRICING.pass} once. No subscription.`;
  return revealCta(plan).terms ?? unchosenPlanTerms();
}

/** Sheet title. Signup continues the button's sentence; login is just sign-in. */
export function revealAuthTitle(mode: "signup" | "login", plan: StoredCheckoutPlan): string {
  if (mode === "login") return "Sign in";
  if (plan === "pass") return "Create your login to get your 22 weeks";
  return "Create your login to start your free week";
}

/** Muted line under the sheet terms. Monthly and annual share the card step. */
export function revealAuthNext(plan: StoredCheckoutPlan): string {
  if (plan === "pass") return "Next: pay once on Stripe, then Week 1.";
  return "Next: your card on Stripe, then Week 1.";
}

/** Inline "Other plans" on the no-plan reveal. Each tap checks out that plan. */
export function otherPlanChoices(): { plan: Exclude<StoredCheckoutPlan, "monthly">; label: string }[] {
  return [
    { plan: "annual", label: `Annual, $${PRICING.annual}/yr` },
    { plan: "pass", label: `22-week pass, $${PRICING.pass}` },
  ];
}
