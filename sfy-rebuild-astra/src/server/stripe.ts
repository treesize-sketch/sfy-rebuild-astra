import Stripe from "stripe";
import { PLANS as catalog, type PlanId } from "../lib/stripe";
import { billingConfig } from "./environment";
export type { PlanId };

const config = billingConfig();
const fixture = ["sk_test_fixture","sk_test_placeholder"].includes(config.stripeSecretKey ?? "");
export const configured = Boolean(config.stripeSecretKey);
export const appUrl = config.appUrl || "http://localhost:3000";
export const stripe = new Stripe(config.stripeSecretKey || "sk_test_disabled", {
  apiVersion: "2026-05-27.dahlia",
  ...(fixture || !configured ? {host:"127.0.0.1", port:3342, protocol:"http" as const, maxNetworkRetries:0} : {}),
});

export const PLANS = {
  monthly: {...catalog.monthly, ...config.monthly},
  annual: {...catalog.annual, ...config.annual},
  pass: {...catalog.pass, ...config.pass},
};

export function getPlan(planId: string): (typeof PLANS)[PlanId] | null {
  if (planId === "monthly" || planId === "annual" || planId === "pass") return PLANS[planId];
  return null;
}

export function planLabel(plan?: string | null): string {
  const p = getPlan(plan ?? "");
  if (!p) return "membership";
  if (p.interval === "year") return `Annual ($${p.price}/yr)`;
  if (p.interval === "month") return `Monthly ($${p.price}/mo)`;
  return `22-Week Pass ($${p.price})`;
}

/** Stripe Checkout Session params. Price IDs stay server-side. */
export function buildCheckoutParams(opts: {
  plan: (typeof PLANS)[PlanId];
  planId: PlanId;
  uid: string;
  email?: string;
  appUrl: string;
  /** Meta match keys (stripeMetaMatch in metaCapi.ts), read back by the webhook. */
  metaMatch?: Record<string, string>;
  /**
   * Funnel attribution (stripeFunnelMetadata). Copied onto the session and,
   * for a subscription, onto subscription_data so the trial-conversion
   * webhook still has it. uid and plan are applied after this and always win.
   */
  funnel?: Record<string, string>;
  /** Existing Stripe customer. Checkout reuses it instead of creating another. */
  customerId?: string;
  /**
   * Subscription plans only. False omits trial_period_days. Default true, so a
   * first subscription keeps the plan's trial. Pass is never a trial.
   */
  grantTrial?: boolean;
}): Stripe.Checkout.SessionCreateParams {
  const metadata = { ...opts.metaMatch, ...opts.funnel, uid: opts.uid, plan: opts.planId };
  const grantTrial =
    opts.plan.mode === "subscription" && opts.grantTrial !== false && opts.plan.trialDays > 0;
  const base: Stripe.Checkout.SessionCreateParams = {
    mode: opts.plan.mode,
    line_items: [{ price: opts.plan.priceId, quantity: 1 }],
    client_reference_id: opts.uid,
    metadata,
    allow_promotion_codes: true,
    success_url: `${opts.appUrl}/welcome?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${opts.appUrl}/pricing?canceled=1`,
    // Shown above the pay button. Names and descriptions stay on the Stripe
    // Products. Do not send product_data or price_data overrides.
    custom_text: {
      submit: {
        message:
          opts.plan.mode === "subscription"
            ? grantTrial
              ? "We email you before your free week ends. Cancel anytime in Settings."
              : "Cancel anytime in Settings."
            : "One payment. No subscription, nothing renews.",
      },
    },
  };
  // Stripe rejects customer and customer_email together. A known customer is
  // reused; otherwise Checkout creates one from the email.
  if (opts.customerId) base.customer = opts.customerId;
  else base.customer_email = opts.email || undefined;
  if (opts.plan.mode === "subscription") {
    base.payment_method_collection = "always";
    base.subscription_data = {
      metadata,
      ...(grantTrial ? { trial_period_days: opts.plan.trialDays } : {}),
    };
  } else if (!opts.customerId) {
    // One-time Pass: create a Customer so webhook/verify can attach stripeCustomerId.
    // Not allowed when `customer` is already set.
    base.customer_creation = "always";
  }
  return base;
}
