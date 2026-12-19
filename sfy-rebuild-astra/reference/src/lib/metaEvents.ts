// Meta Pixel Phase 0 (2026-09-24). Standard events for the ads plan.
//
// StartTrial and Purchase are conversions. They fire only after Stripe has
// confirmed the state, never on a pricing-button click.
//   trialing  → StartTrial (no value)
//   active    → Purchase at the list price (monthly 19, annual 159, pass 99 USD)
// InitiateCheckout is mid-funnel: the browser fires it only once /api/checkout
// has returned a Stripe URL. It is not an optimize event.
//
// Browser (/welcome) and Conversions API (stripe webhook) share these event
// ids so Meta can dedupe. The id is the Stripe session id, or the subscription
// id for a trial that converts to paid after the browser has left.
// ViewContent stays on the pixel. Lead for a Youthspan Snapshot email save
// is decided here so the browser pixel and the Conversions API share one id.

import { PRICING } from "./site";

export const META_FIRED_STORAGE_KEY = "sfy_meta_fired";

export function getMetaPixelId(): string | undefined {
  const id = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();
  return id || undefined;
}

export type MetaPlanId = "monthly" | "annual" | "pass";

export type MetaEventStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

type StartTrialEvent = {
  name: "StartTrial";
  eventId: string;
  params: { content_name: MetaPlanId };
};

type PurchaseEvent = {
  name: "Purchase";
  eventId: string;
  params: { content_name: MetaPlanId; value: number; currency: "USD" };
};

type LeadEvent = {
  name: "Lead";
  eventId: string;
  params: { content_name: "Youthspan Snapshot" };
};

/** A conversion the browser pixel and the Conversions API both understand. */
export type MetaConversionEvent = StartTrialEvent | PurchaseEvent | LeadEvent;

const LEAD_EVENT_ID_RE = /^Lead_[A-Za-z0-9_-]{8,80}$/;

export function isLeadEventId(value: unknown): value is string {
  return typeof value === "string" && LEAD_EVENT_ID_RE.test(value);
}

/** One id for the browser Lead and the server Lead, so Meta can dedupe them. */
export function newLeadEventId(): string {
  const raw =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().replace(/-/g, "")
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  return `Lead_${raw.slice(0, 80)}`;
}

export function leadMetaEvent(eventId: string): LeadEvent {
  return {
    name: "Lead",
    eventId,
    params: { content_name: "Youthspan Snapshot" },
  };
}

export function isMetaPlan(plan: string | null | undefined): plan is MetaPlanId {
  return plan === "monthly" || plan === "annual" || plan === "pass";
}

export function purchaseValue(plan: MetaPlanId): number {
  return PRICING[plan];
}

/**
 * Status the webhook may turn into a conversion. A subscription whose object
 * could not be read is left unknown: guessing "active" would report a Purchase
 * for a free trial.
 */
export function checkoutConversionStatus(input: {
  mode: string | null | undefined;
  paymentStatus: string | null | undefined;
  subscriptionStatus: string | null | undefined;
}): "trialing" | "active" | null {
  if (input.subscriptionStatus === "trialing" || input.subscriptionStatus === "active") {
    return input.subscriptionStatus;
  }
  const paid =
    input.paymentStatus === "paid" || input.paymentStatus === "no_payment_required";
  if (input.mode === "payment" && paid) return "active";
  return null;
}

/**
 * What to send after /api/verify-session (browser) or checkout.session.completed
 * (webhook). Trialing and active are the only confirmed states.
 */
export function browserEventForVerifiedCheckout(input: {
  sessionId: string | null | undefined;
  subscriptionStatus: string | null | undefined;
  plan: string | null | undefined;
}): MetaConversionEvent | null {
  const sessionId = input.sessionId?.trim();
  if (!sessionId || !isMetaPlan(input.plan)) return null;
  if (input.subscriptionStatus === "trialing") {
    return {
      name: "StartTrial",
      eventId: `StartTrial_${sessionId}`,
      params: { content_name: input.plan },
    };
  }
  if (input.subscriptionStatus === "active") {
    return {
      name: "Purchase",
      eventId: `Purchase_${sessionId}`,
      params: {
        content_name: input.plan,
        value: purchaseValue(input.plan),
        currency: "USD",
      },
    };
  }
  return null;
}

/**
 * Trial → paid, seen only on customer.subscription.updated. A renewal
 * (already active) and any other status change are not a Purchase.
 */
export function browserEventForTrialConversion(input: {
  previousStatus: string | null | undefined;
  status: string | null | undefined;
  plan: string | null | undefined;
  subscriptionId: string | null | undefined;
}): MetaConversionEvent | null {
  if (input.previousStatus !== "trialing" || input.status !== "active") return null;
  const subscriptionId = input.subscriptionId?.trim();
  if (!subscriptionId || !isMetaPlan(input.plan)) return null;
  return {
    name: "Purchase",
    eventId: `Purchase_trial_${subscriptionId}`,
    params: {
      content_name: input.plan,
      value: purchaseValue(input.plan),
      currency: "USD",
    },
  };
}

function readFired(storage: MetaEventStorage): string[] {
  try {
    const raw = storage.getItem(META_FIRED_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => typeof item === "string");
  } catch {
    return [];
  }
}

export function hasMetaEvent(eventId: string, storage: MetaEventStorage): boolean {
  return readFired(storage).includes(eventId);
}

export function rememberMetaEvent(eventId: string, storage: MetaEventStorage): void {
  const fired = readFired(storage);
  if (fired.includes(eventId)) return;
  fired.push(eventId);
  try {
    storage.setItem(META_FIRED_STORAGE_KEY, JSON.stringify(fired));
  } catch {
    // Private mode. The event id still dedupes inside Meta for 48 hours.
  }
}
