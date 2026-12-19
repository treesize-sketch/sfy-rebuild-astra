import type Stripe from "stripe";
import { getAdminDb } from "@/lib/firebaseAdmin";
import { stripe } from "@/lib/stripe";

// Decides whether /api/checkout may open a new Checkout Session.
// Reads the uid's stored Stripe customer, then Stripe. Does not create, cancel,
// or edit a customer. The route either opens Checkout or a billing portal session.

export type SubSnap = { id: string; status: string; customerId?: string };

export type CheckoutDecision =
  | { action: "checkout"; grantTrial: boolean; customerId?: string }
  | { action: "already_subscribed" }
  | { action: "portal"; customerId: string };

const OPEN = new Set(["trialing", "active"]);
const DUE = new Set(["past_due", "unpaid"]);

/** Quote a value for a Stripe search query. */
function stripeSearchLiteral(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

export function readStoredBilling(data: Record<string, unknown> | undefined): {
  stripeCustomerId?: string;
  hasHadTrial: boolean;
} {
  if (!data) return { hasHadTrial: false };
  const raw = data.stripeCustomerId;
  const stripeCustomerId = typeof raw === "string" && raw.startsWith("cus_") ? raw : undefined;
  // Explicit boolean only. trialEndsAt is a date, not a "never trial again" flag.
  const hasHadTrial = data.hasHadTrial === true || data.trial === true;
  return { stripeCustomerId, hasHadTrial };
}

function customerIdOf(customer: Stripe.Subscription["customer"] | string | null | undefined): string | undefined {
  if (!customer) return undefined;
  if (typeof customer === "string") return customer;
  return customer.id;
}

function toSnap(sub: { id: string; status: string; customer?: Stripe.Subscription["customer"] | string | null }): SubSnap {
  return { id: sub.id, status: sub.status, customerId: customerIdOf(sub.customer) };
}

/**
 * Subscription checkout: block a second live sub, send past_due/unpaid to the
 * portal, and grant a trial only when this customer has never had a subscription.
 * The one-time pass (mode payment) always checks out. It is not a trial.
 */
export function decideCheckout(input: {
  mode: "subscription" | "payment";
  customerId?: string;
  subscriptions: SubSnap[];
  hasHadTrial?: boolean;
}): CheckoutDecision {
  if (input.mode === "payment") {
    return { action: "checkout", grantTrial: false, customerId: input.customerId };
  }
  if (input.subscriptions.some((sub) => OPEN.has(sub.status))) {
    return { action: "already_subscribed" };
  }
  const due = input.subscriptions.find((sub) => DUE.has(sub.status));
  const portalCustomer = due?.customerId || input.customerId;
  if (due && portalCustomer) return { action: "portal", customerId: portalCustomer };
  const prior = input.subscriptions.length > 0 || input.hasHadTrial === true;
  const reuse = input.customerId || input.subscriptions.find((sub) => sub.customerId)?.customerId;
  return { action: "checkout", grantTrial: !prior, customerId: reuse };
}

/**
 * Stored id wins. Otherwise metadata uid, then email. When several customers
 * share an email, prefer one that already has a subscription so an empty
 * duplicate does not hide the real one.
 */
async function findCustomerId(uid: string, email?: string): Promise<string | undefined> {
  const ids: string[] = [];
  const seen = new Set<string>();
  const add = (id: string | null | undefined) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    ids.push(id);
  };
  const byMeta = await stripe.customers.search({
    query: `metadata['uid']:'${stripeSearchLiteral(uid)}'`,
    limit: 10,
  });
  for (const customer of byMeta.data) add(customer.id);
  if (email) {
    const byEmail = await stripe.customers.list({ email, limit: 10 });
    for (const customer of byEmail.data) add(customer.id);
  }
  if (ids.length <= 1) return ids[0];
  let bestId = ids[0];
  let bestRank = 0;
  for (const id of ids) {
    const page = await stripe.subscriptions.list({ customer: id, status: "all", limit: 20 });
    for (const sub of page.data) {
      const rank = OPEN.has(sub.status) || DUE.has(sub.status) ? 2 : 1;
      if (rank > bestRank) {
        bestRank = rank;
        bestId = id;
      }
    }
  }
  return bestId;
}

/** Subs on the resolved customer, plus any sub whose metadata.uid is this member. */
async function listUidSubscriptions(uid: string, customerId?: string): Promise<SubSnap[]> {
  const out = new Map<string, SubSnap>();
  if (customerId) {
    const page = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 });
    for (const sub of page.data) out.set(sub.id, toSnap(sub));
  }
  const found = await stripe.subscriptions.search({
    query: `metadata['uid']:'${stripeSearchLiteral(uid)}'`,
    limit: 100,
  });
  for (const sub of found.data) out.set(sub.id, toSnap(sub));
  return [...out.values()];
}

export async function prepareCheckout(opts: {
  uid: string;
  email?: string;
  mode: "subscription" | "payment";
}): Promise<CheckoutDecision> {
  const adminDb = getAdminDb();
  // No Admin Firestore: same path as before this guard (checkout creates the
  // customer). Production has credentials; the billing portal already requires them.
  if (!adminDb) {
    return { action: "checkout", grantTrial: opts.mode === "subscription", customerId: undefined };
  }
  const snap = await adminDb.collection("users").doc(opts.uid).get();
  const stored = readStoredBilling(snap.exists ? (snap.data() as Record<string, unknown> | undefined) : undefined);
  let customerId = stored.stripeCustomerId;
  if (!customerId) customerId = await findCustomerId(opts.uid, opts.email);
  // The pass is a one-time payment. Do not send it to the portal or strip it
  // for an existing subscription; still reuse the customer when we know one.
  if (opts.mode === "payment") {
    return { action: "checkout", grantTrial: false, customerId };
  }
  const subscriptions = await listUidSubscriptions(opts.uid, customerId);
  return decideCheckout({
    mode: "subscription",
    customerId,
    subscriptions,
    hasHadTrial: stored.hasHadTrial,
  });
}
