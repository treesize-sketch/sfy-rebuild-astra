// Founding remaining counter.
//
// Source of truth: live Stripe (this Stripe account / this API key's mode).
// One seat = one unique Stripe customer who completed a founding purchase.
// Display: remaining = max(0, FOUNDING_CAP − seated). Soft-fail never invents a
// number. The /pricing line keeps FOUNDING_LINE_STATIC until a successful
// count arrives.
//
// Who counts (brief 2026-09-16):
//   Include: converted founding monthly/annual (they paid at least once) even
//            if they later canceled; completed 22-week Pass checkouts.
//   Exclude: unconverted trials; incomplete checkouts; fully refunded Pass;
//            subscription invoices fully refunded before the paid period start.
// Test-mode objects never mix with live: the STRIPE_SECRET_KEY mode is the filter.
//
// Grandfathered $22/$189 members still occupy a seat if checkout set
// metadata.plan (monthly|annual|pass) OR the invoice/sub price is one of the
// current founding Price IDs.

import { PRICING } from "./site";

export const FOUNDING_CAP = PRICING.foundingCap;
export const FOUNDING_LINE_FULL = "Founding cohort full";

/** No remaining count. A Stripe miss must not invent "N of 25". */
export function foundingLockLine(cap: number = FOUNDING_CAP): string {
  return `Founding prices for the first ${cap} members. Your price is locked for life.`;
}

export const FOUNDING_LINE_STATIC = foundingLockLine(FOUNDING_CAP);

export function remainingFromSeated(seated: number, cap: number = FOUNDING_CAP): number {
  const n = Number.isFinite(seated) ? Math.max(0, Math.floor(seated)) : 0;
  return Math.max(0, cap - n);
}

/** Live line when we have a real remaining count. remaining <= 0 → full state. */
export function foundingLine(remaining: number, cap: number = FOUNDING_CAP): string {
  const r = Number.isFinite(remaining) ? Math.max(0, Math.floor(remaining)) : 0;
  if (r <= 0) return FOUNDING_LINE_FULL;
  return `${foundingLockLine(cap)} ${r} of ${cap} spots left.`;
}

/** Preview/dev seed only. Ignored when Vercel env is production so live copy cannot lie. */
export function seatedOverrideFromEnv(
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>
): number | null {
  if (env.VERCEL_ENV === "production") return null;
  const raw = env.FOUNDING_SEATED_OVERRIDE;
  if (raw == null || raw === "") return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) return null;
  return n;
}

export function foundingPriceIdsFromEnv(
  env: Record<string, string | undefined> = process.env as Record<string, string | undefined>
): string[] {
  return [env.STRIPE_MONTHLY_PRICE_ID, env.STRIPE_ANNUAL_PRICE_ID, env.STRIPE_22WEEK_PRICE_ID].filter(
    (id): id is string => !!id && id.startsWith("price_")
  );
}

export function isFoundingPlan(plan?: string | null): boolean {
  return plan === "monthly" || plan === "annual" || plan === "pass";
}

function idOf(ref: string | { id?: string } | null | undefined): string | null {
  if (!ref) return null;
  if (typeof ref === "string") return ref;
  return ref.id ?? null;
}

function priceIdOf(price: string | { id?: string } | null | undefined): string | null {
  return idOf(price);
}

export type SeatSubscription = {
  id: string;
  status?: string | null;
  customer?: string | { id?: string } | null;
  metadata?: { plan?: string | null } | null;
  trial_end?: number | null;
  canceled_at?: number | null;
  ended_at?: number | null;
  items?: {
    data?: Array<{ price?: string | { id?: string } | null }>;
  };
};

export type SeatInvoice = {
  id: string;
  status?: string | null;
  amount_paid?: number | null;
  customer?: string | { id?: string } | null;
  /** Legacy field; 2026 Invoice API puts this on parent.subscription_details. */
  subscription?: string | { id?: string } | null;
  parent?: {
    subscription_details?: {
      subscription?: string | { id?: string } | null;
    } | null;
  } | null;
  period_start?: number | null;
  post_payment_credit_notes_amount?: number | null;
  lines?: {
    data?: Array<{
      price?: string | { id?: string } | null;
      pricing?: { price_details?: { price?: string | { id?: string } | null } } | null;
    }>;
  };
  charge?:
    | string
    | {
        refunded?: boolean;
        amount?: number;
        amount_refunded?: number;
        refunds?: { data?: Array<{ created?: number }> };
      }
    | null;
};

export type SeatCheckoutSession = {
  id: string;
  mode?: string | null;
  status?: string | null;
  payment_status?: string | null;
  customer?: string | { id?: string } | null;
  metadata?: { plan?: string | null } | null;
  line_items?: { data?: Array<{ price?: string | { id?: string } | null }> };
  payment_intent?:
    | string
    | {
        latest_charge?:
          | string
          | {
              refunded?: boolean;
              amount?: number;
              amount_refunded?: number;
            }
          | null;
      }
    | null;
};

export type SeatCharge = {
  refunded?: boolean;
  amount?: number;
  amount_refunded?: number;
  refunds?: { data?: Array<{ created?: number }> };
};

export function fullyRefunded(charge: SeatCharge | string | null | undefined): boolean {
  if (!charge || typeof charge === "string") return false;
  if (charge.refunded) return true;
  const amount = charge.amount ?? 0;
  const refunded = charge.amount_refunded ?? 0;
  return amount > 0 && refunded >= amount;
}

/**
 * Refunded-as-never-seated (subscriptions): fully refunded AND the refund
 * landed before the paid period started.
 *
 * If we cannot see a refund timestamp, we cannot prove "before period start"
 * so the seat stays occupied (brief: only that timed case is excluded).
 * Full credit-notes without a timestamp are the same: counted, not guessed.
 */
export function invoiceRefundedNeverSeated(inv: SeatInvoice): boolean {
  const charge = typeof inv.charge === "object" ? inv.charge : null;
  const creditNotes = inv.post_payment_credit_notes_amount ?? 0;
  const paid = inv.amount_paid ?? 0;
  const refundedViaCredit = paid > 0 && creditNotes >= paid;
  if (!fullyRefunded(charge) && !refundedViaCredit) return false;
  const refundCreated = charge?.refunds?.data?.[0]?.created;
  const periodStart = inv.period_start ?? null;
  if (refundCreated == null || periodStart == null) return false;
  return refundCreated < periodStart;
}

export function passFullyRefunded(session: SeatCheckoutSession): boolean {
  const pi = typeof session.payment_intent === "object" ? session.payment_intent : null;
  const charge = pi?.latest_charge;
  return fullyRefunded(typeof charge === "object" ? charge : null);
}

export function isFoundingSub(sub: SeatSubscription, foundingPriceIds: Set<string>): boolean {
  if (isFoundingPlan(sub.metadata?.plan)) return true;
  return (sub.items?.data ?? []).some((item) => {
    const id = priceIdOf(item.price);
    return !!id && foundingPriceIds.has(id);
  });
}

function invoiceSubscriptionId(inv: SeatInvoice): string | null {
  return (
    idOf(inv.subscription) ?? idOf(inv.parent?.subscription_details?.subscription)
  );
}

function invoicePriceIds(inv: SeatInvoice): string[] {
  const ids: string[] = [];
  for (const line of inv.lines?.data ?? []) {
    const id =
      priceIdOf(line.price) ?? priceIdOf(line.pricing?.price_details?.price);
    if (id) ids.push(id);
  }
  return ids;
}

export function isFoundingInvoice(
  inv: SeatInvoice,
  foundingSubIds: Set<string>,
  foundingPriceIds: Set<string>
): boolean {
  const subId = invoiceSubscriptionId(inv);
  if (subId && foundingSubIds.has(subId)) return true;
  return invoicePriceIds(inv).some((id) => foundingPriceIds.has(id));
}

export function isFoundingPassSession(
  session: SeatCheckoutSession,
  foundingPriceIds: Set<string>
): boolean {
  if (session.metadata?.plan === "pass") return true;
  return (session.line_items?.data ?? []).some((line) => {
    const id = priceIdOf(line.price);
    return !!id && foundingPriceIds.has(id);
  });
}

function customerKey(
  customer: string | { id?: string } | null | undefined,
  fallback: string
): string {
  const id = idOf(customer);
  return id ? `cus:${id}` : `obj:${fallback}`;
}

/**
 * Unique founding seats from already-fetched Stripe pages.
 * One customer = one seat (a monthly member who later buys a Pass is still one member).
 */
export function collectSeatKeys(input: {
  subscriptions: SeatSubscription[];
  invoices: SeatInvoice[];
  passSessions: SeatCheckoutSession[];
  foundingPriceIds: string[];
}): string[] {
  const foundingPrices = new Set(input.foundingPriceIds);
  const foundingSubs = input.subscriptions.filter((s) => isFoundingSub(s, foundingPrices));
  const foundingSubIds = new Set(foundingSubs.map((s) => s.id));

  const keys = new Set<string>();
  const voidedCustomers = new Set<string>();

  for (const inv of input.invoices) {
    if (inv.status && inv.status !== "paid") continue;
    if ((inv.amount_paid ?? 0) <= 0) continue;
    if (!isFoundingInvoice(inv, foundingSubIds, foundingPrices)) continue;
    const key = customerKey(inv.customer, inv.id);
    if (invoiceRefundedNeverSeated(inv)) {
      voidedCustomers.add(key);
      continue;
    }
    keys.add(key);
  }

  // Currently-active founding subs count even if the invoice list is empty
  // (propagation lag). Trials and incomplete checkouts never reach `active`.
  // Do not revive a purchase we already classified as refunded-never-seated.
  for (const sub of foundingSubs) {
    if (sub.status !== "active") continue;
    const key = customerKey(sub.customer, sub.id);
    if (voidedCustomers.has(key) && !keys.has(key)) continue;
    keys.add(key);
  }

  for (const session of input.passSessions) {
    if (session.mode !== "payment") continue;
    if (session.status && session.status !== "complete") continue;
    if (session.payment_status !== "paid") continue;
    if (!isFoundingPassSession(session, foundingPrices)) continue;
    if (passFullyRefunded(session)) continue;
    keys.add(customerKey(session.customer, session.id));
  }

  return [...keys];
}

export function seatedFromLists(
  input: Parameters<typeof collectSeatKeys>[0]
): number {
  return collectSeatKeys(input).length;
}

type StripeListResult<T> = PromiseLike<{ data: T[]; has_more?: boolean }>;

export type FoundingStripeClient = {
  subscriptions: {
    list: (params: Record<string, unknown>) => StripeListResult<SeatSubscription>;
  };
  invoices: {
    list: (params: Record<string, unknown>) => StripeListResult<SeatInvoice>;
  };
  checkout: {
    sessions: {
      list: (params: Record<string, unknown>) => StripeListResult<SeatCheckoutSession>;
    };
  };
};

const PAGE = 100;
const MAX_PAGES = 20;

async function paginateAll<T extends { id: string }>(
  list: (params: Record<string, unknown>) => StripeListResult<T>,
  extra: Record<string, unknown>
): Promise<T[]> {
  const out: T[] = [];
  let starting_after: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await list({ ...extra, limit: PAGE, ...(starting_after ? { starting_after } : {}) });
    const data = res.data ?? [];
    out.push(...data);
    if (!res.has_more || data.length === 0) break;
    starting_after = data[data.length - 1]?.id;
    if (!starting_after) break;
  }
  return out;
}

async function listWithExpandFallback<T extends { id: string }>(
  list: (params: Record<string, unknown>) => StripeListResult<T>,
  extra: Record<string, unknown>,
  expand: string[]
): Promise<T[]> {
  try {
    return await paginateAll(list, { ...extra, expand });
  } catch {
    // Nested expand can 400 on some API versions; retry without it so a
    // refund-detection expand never takes the whole counter down.
    return await paginateAll(list, extra);
  }
}

/** Fetch seated count from Stripe. Throws on API failure so the route can 503 (soft-fail). */
export async function countFoundingSeats(
  client: FoundingStripeClient,
  foundingPriceIds: string[] = foundingPriceIdsFromEnv()
): Promise<number> {
  const [subscriptions, invoices, passSessions] = await Promise.all([
    paginateAll<SeatSubscription>((params) => client.subscriptions.list(params), {
      status: "all",
    }),
    paginateAll<SeatInvoice>((params) => client.invoices.list(params), { status: "paid" }),
    listWithExpandFallback<SeatCheckoutSession>(
      (params) => client.checkout.sessions.list(params),
      { status: "complete" },
      ["data.line_items", "data.payment_intent.latest_charge"]
    ),
  ]);
  return seatedFromLists({ subscriptions, invoices, passSessions, foundingPriceIds });
}
