import Stripe from "stripe";

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-05-27.dahlia",
});

export type PlanId = "monthly" | "annual" | "pass";

export const PLANS: Record<PlanId, {
  priceId: string | undefined;
  name: string;
  price: number;
  interval: "month" | "year" | "one_time";
  trialDays: number;
  mode: "subscription" | "payment";
  blurb: string;
}> = {
  monthly: {
    priceId: process.env.STRIPE_MONTHLY_PRICE_ID,
    name: "Monthly",
    price: 19,
    interval: "month",
    trialDays: 7,
    mode: "subscription",
    blurb: "Full access, billed monthly. Cancel anytime.",
  },
  annual: {
    priceId: process.env.STRIPE_ANNUAL_PRICE_ID,
    name: "Annual",
    price: 159,
    interval: "year",
    trialDays: 7,
    mode: "subscription",
    blurb: "Best value — about $13.25/mo. Over three months free vs monthly.",
  },
  pass: {
    // One-time 22-week Program Pass. Server-only env — never NEXT_PUBLIC_.
    priceId: process.env.STRIPE_22WEEK_PRICE_ID,
    name: "22-Week Program Pass",
    price: 99,
    interval: "one_time",
    trialDays: 0,
    mode: "payment",
    blurb:
      "One-time access to Derek's full 22-week program, daily session adjustments, and a Youthspan retest at Week 22. No subscription. $99.",
  },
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
