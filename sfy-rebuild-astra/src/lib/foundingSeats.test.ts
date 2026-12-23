import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  FOUNDING_CAP,
  FOUNDING_LINE_FULL,
  FOUNDING_LINE_STATIC,
  collectSeatKeys,
  countFoundingSeats,
  foundingLine,
  foundingPriceIdsFromEnv,
  fullyRefunded,
  invoiceRefundedNeverSeated,
  remainingFromSeated,
  seatedFromLists,
  seatedOverrideFromEnv,
  type FoundingStripeClient,
  type SeatCheckoutSession,
  type SeatInvoice,
  type SeatSubscription,
} from "./foundingSeats";

const PRICES = ["price_monthly", "price_annual", "price_pass"];

const sub = (over: Partial<SeatSubscription> & { id: string }): SeatSubscription => ({
  status: "active",
  customer: `cus_${over.id}`,
  metadata: { plan: "monthly" },
  ...over,
});

const invoice = (over: Partial<SeatInvoice> & { id: string }): SeatInvoice => ({
  status: "paid",
  amount_paid: 1900,
  customer: `cus_${over.id}`,
  subscription: `sub_${over.id}`,
  period_start: 1_700_000_000,
  lines: { data: [{ price: { id: "price_monthly" } }] },
  ...over,
});

const pass = (over: Partial<SeatCheckoutSession> & { id: string }): SeatCheckoutSession => ({
  mode: "payment",
  status: "complete",
  payment_status: "paid",
  customer: `cus_${over.id}`,
  metadata: { plan: "pass" },
  line_items: { data: [{ price: { id: "price_pass" } }] },
  ...over,
});

function seats(opts: {
  subscriptions?: SeatSubscription[];
  invoices?: SeatInvoice[];
  passSessions?: SeatCheckoutSession[];
  foundingPriceIds?: string[];
}) {
  return seatedFromLists({
    subscriptions: opts.subscriptions ?? [],
    invoices: opts.invoices ?? [],
    passSessions: opts.passSessions ?? [],
    foundingPriceIds: opts.foundingPriceIds ?? PRICES,
  });
}

describe("founding remaining copy", () => {
  it("caps at FOUNDING_CAP (25) and never goes negative", () => {
    expect(FOUNDING_CAP).toBe(25);
    expect(remainingFromSeated(0)).toBe(FOUNDING_CAP);
    expect(remainingFromSeated(1)).toBe(FOUNDING_CAP - 1);
    expect(remainingFromSeated(FOUNDING_CAP)).toBe(0);
    expect(remainingFromSeated(FOUNDING_CAP + 1)).toBe(0);
    expect(remainingFromSeated(-3)).toBe(FOUNDING_CAP);
  });

  it("0 seats → N of N spots left", () => {
    expect(foundingLine(remainingFromSeated(0))).toBe(
      `Founding prices for the first ${FOUNDING_CAP} members. Your price is locked for life. ${FOUNDING_CAP} of ${FOUNDING_CAP} spots left.`
    );
  });

  it("one founding checkout decrements remaining", () => {
    expect(foundingLine(remainingFromSeated(1))).toBe(
      `Founding prices for the first ${FOUNDING_CAP} members. Your price is locked for life. ${FOUNDING_CAP - 1} of ${FOUNDING_CAP} spots left.`
    );
    expect(foundingLine(20)).toBe(
      `Founding prices for the first ${FOUNDING_CAP} members. Your price is locked for life. 20 of ${FOUNDING_CAP} spots left.`
    );
    expect(foundingLine(20)).not.toMatch(/—/);
  });

  it("seated ≥ cap → founding-full copy, no leftover dollars", () => {
    expect(foundingLine(remainingFromSeated(FOUNDING_CAP))).toBe(FOUNDING_LINE_FULL);
    expect(foundingLine(0)).toBe("Founding cohort full");
    expect(foundingLine(-1)).toBe("Founding cohort full");
    expect(FOUNDING_LINE_FULL).not.toMatch(/\$\d/);
    expect(foundingLine(0)).not.toMatch(/\$\d/);
  });

  it("soft-fail copy is the static first-N line, never a guessed remaining", () => {
    expect(FOUNDING_LINE_STATIC).toBe(
      `Founding prices for the first ${FOUNDING_CAP} members. Your price is locked for life.`
    );
    expect(FOUNDING_LINE_STATIC).not.toMatch(/—/);
    expect(FOUNDING_LINE_STATIC).not.toMatch(/\d+ of \d+/);
    expect(FOUNDING_LINE_STATIC).not.toMatch(/first 50 members/);
  });
});

describe("who counts as a seat", () => {
  it("0 lists → 0 seated (cap remaining)", () => {
    expect(seats({})).toBe(0);
    expect(remainingFromSeated(seats({}))).toBe(FOUNDING_CAP);
  });

  it("one paid monthly invoice seats one member", () => {
    const s = sub({ id: "m1", metadata: { plan: "monthly" } });
    const inv = invoice({ id: "m1", subscription: "m1" });
    expect(seats({ subscriptions: [s], invoices: [inv] })).toBe(1);
    expect(remainingFromSeated(1)).toBe(FOUNDING_CAP - 1);
  });

  it("unconverted trial does not seat", () => {
    const s = sub({ id: "t1", status: "trialing" });
    const inv = invoice({
      id: "t1",
      subscription: "t1",
      amount_paid: 0,
      customer: "cus_t1",
    });
    expect(seats({ subscriptions: [s], invoices: [inv] })).toBe(0);
  });

  it("canceled during trial (never paid) does not seat", () => {
    const s = sub({
      id: "c1",
      status: "canceled",
      trial_end: 2_000,
      canceled_at: 1_500,
    });
    expect(seats({ subscriptions: [s], invoices: [] })).toBe(0);
  });

  it("canceled after a paid invoice still seats (they used a founding slot)", () => {
    const s = sub({ id: "c2", status: "canceled", metadata: { plan: "annual" } });
    const inv = invoice({
      id: "c2",
      subscription: "c2",
      amount_paid: 15900,
      lines: { data: [{ price: { id: "price_annual" } }] },
    });
    expect(seats({ subscriptions: [s], invoices: [inv] })).toBe(1);
  });

  it("completed Pass seats; fully refunded Pass does not", () => {
    expect(seats({ passSessions: [pass({ id: "p1" })] })).toBe(1);
    const refunded = pass({
      id: "p2",
      payment_intent: {
        latest_charge: { refunded: true, amount: 9900, amount_refunded: 9900 },
      },
    });
    expect(seats({ passSessions: [refunded] })).toBe(0);
  });

  it("subscription refunded before period start is never-seated", () => {
    const inv = invoice({
      id: "r1",
      subscription: "r1",
      period_start: 1_000,
      charge: {
        refunded: true,
        amount: 1900,
        amount_refunded: 1900,
        refunds: { data: [{ created: 900 }] },
      },
    });
    expect(invoiceRefundedNeverSeated(inv)).toBe(true);
    expect(seats({ subscriptions: [sub({ id: "r1" })], invoices: [inv] })).toBe(0);
  });

  it("subscription refunded after period start still seats", () => {
    const inv = invoice({
      id: "r2",
      subscription: "r2",
      period_start: 1_000,
      charge: {
        refunded: true,
        amount: 1900,
        amount_refunded: 1900,
        refunds: { data: [{ created: 1_500 }] },
      },
    });
    expect(invoiceRefundedNeverSeated(inv)).toBe(false);
    expect(seats({ subscriptions: [sub({ id: "r2" })], invoices: [inv] })).toBe(1);
  });

  it("two invoices for the same customer are one seat", () => {
    const s = sub({ id: "same", customer: "cus_same" });
    const a = invoice({ id: "a", customer: "cus_same", subscription: "same" });
    const b = invoice({ id: "b", customer: "cus_same", subscription: "same", amount_paid: 1900 });
    expect(seats({ subscriptions: [s], invoices: [a, b] })).toBe(1);
  });

  it("active founding sub counts even with no invoice page yet", () => {
    expect(seats({ subscriptions: [sub({ id: "live" })] })).toBe(1);
  });

  it("subscription checkout sessions (trials) are not Pass seats", () => {
    expect(
      seats({
        passSessions: [
          {
            id: "cs_trial",
            mode: "subscription",
            status: "complete",
            payment_status: "unpaid",
            metadata: { plan: "monthly" },
            customer: "cus_trial",
          },
        ],
      })
    ).toBe(0);
  });

  it("reads the 2026 Invoice parent + pricing.price_details shape", () => {
    const s = sub({ id: "sub_new", status: "canceled" });
    const inv: SeatInvoice = {
      id: "in_new",
      status: "paid",
      amount_paid: 1900,
      customer: "cus_sub_new",
      parent: { subscription_details: { subscription: "sub_new" } },
      lines: { data: [{ pricing: { price_details: { price: "price_monthly" } } }] },
    };
    expect(seats({ subscriptions: [s], invoices: [inv] })).toBe(1);
  });

  it("fully refunded sub without a refund timestamp still seats (cannot prove before period start)", () => {
    const inv = invoice({
      id: "r3",
      subscription: "r3",
      charge: { refunded: true, amount: 1900, amount_refunded: 1900 },
    });
    expect(invoiceRefundedNeverSeated(inv)).toBe(false);
    expect(seats({ subscriptions: [sub({ id: "r3", status: "canceled" })], invoices: [inv] })).toBe(1);
  });

  it("non-founding products do not seat", () => {
    const s = sub({
      id: "other",
      metadata: { plan: undefined },
      items: { data: [{ price: { id: "price_tote" } }] },
    });
    const inv = invoice({
      id: "other",
      subscription: "other",
      lines: { data: [{ price: { id: "price_tote" } }] },
    });
    expect(seats({ subscriptions: [s], invoices: [inv] })).toBe(0);
  });

  it("seated ≥ cap never produces a negative remaining", () => {
    const subscriptions = Array.from({ length: 52 }, (_, i) =>
      sub({ id: `n${i}`, metadata: { plan: "monthly" } })
    );
    const invoices = subscriptions.map((s) =>
      invoice({ id: s.id, customer: idOfCustomer(s), subscription: s.id })
    );
    const seated = seats({ subscriptions, invoices });
    expect(seated).toBe(52);
    expect(remainingFromSeated(seated)).toBe(0);
    expect(foundingLine(remainingFromSeated(seated))).toBe(FOUNDING_LINE_FULL);
  });

  it("collectSeatKeys is stable unique customer ids", () => {
    const keys = collectSeatKeys({
      subscriptions: [sub({ id: "m", customer: "cus_m", metadata: { plan: "monthly" } })],
      invoices: [invoice({ id: "m", customer: "cus_m", subscription: "m" })],
      passSessions: [pass({ id: "m", customer: "cus_m" })],
      foundingPriceIds: PRICES,
    });
    expect(keys).toEqual(["cus:cus_m"]);
  });
});

describe("fullyRefunded helper", () => {
  it("needs an expanded charge object", () => {
    expect(fullyRefunded("ch_abc")).toBe(false);
    expect(fullyRefunded(null)).toBe(false);
    expect(fullyRefunded({ refunded: true })).toBe(true);
    expect(fullyRefunded({ amount: 100, amount_refunded: 100 })).toBe(true);
    expect(fullyRefunded({ amount: 100, amount_refunded: 40 })).toBe(false);
  });
});

describe("env helpers", () => {
  it("reads founding price ids only when they look like Stripe prices", () => {
    expect(
      foundingPriceIdsFromEnv({
        STRIPE_MONTHLY_PRICE_ID: "price_m",
        STRIPE_ANNUAL_PRICE_ID: "not-a-price",
        STRIPE_22WEEK_PRICE_ID: "price_p",
      })
    ).toEqual(["price_m", "price_p"]);
  });

  it("FOUNDING_SEATED_OVERRIDE seeds preview/dev and is ignored in production", () => {
    expect(seatedOverrideFromEnv({ FOUNDING_SEATED_OVERRIDE: "3" })).toBe(3);
    expect(seatedOverrideFromEnv({ FOUNDING_SEATED_OVERRIDE: "0" })).toBe(0);
    expect(
      seatedOverrideFromEnv({ VERCEL_ENV: "production", FOUNDING_SEATED_OVERRIDE: "3" })
    ).toBeNull();
    expect(seatedOverrideFromEnv({ FOUNDING_SEATED_OVERRIDE: "1.5" })).toBeNull();
    expect(seatedOverrideFromEnv({ FOUNDING_SEATED_OVERRIDE: "-1" })).toBeNull();
    expect(seatedOverrideFromEnv({})).toBeNull();
  });
});

describe("countFoundingSeats talks to Stripe-shaped lists", () => {
  it("decrements after one seeded founding checkout", async () => {
    const client = fakeStripe({
      invoices: [invoice({ id: "m1", customer: "cus_m1", subscription: "sub_m1" })],
      subscriptions: [sub({ id: "sub_m1", customer: "cus_m1" })],
    });
    expect(await countFoundingSeats(client, PRICES)).toBe(1);
    expect(remainingFromSeated(1)).toBe(FOUNDING_CAP - 1);
  });

  it("throws when Stripe list fails (API route must 503 / static fallback)", async () => {
    const client: FoundingStripeClient = {
      subscriptions: { list: async () => { throw new Error("stripe down"); } },
      invoices: { list: async () => ({ data: [] }) },
      checkout: { sessions: { list: async () => ({ data: [] }) } },
    };
    await expect(countFoundingSeats(client, PRICES)).rejects.toThrow("stripe down");
  });
});

describe("pricing surface wiring", () => {
  it("replaces the static hero line with FoundingRemaining and keeps dollars", () => {
    const page = readFileSync(resolve(__dirname, "../app/pricing/page.tsx"), "utf8");
    const comp = readFileSync(resolve(__dirname, "../components/FoundingRemaining.tsx"), "utf8");
    const route = readFileSync(resolve(__dirname, "../app/api/founding-remaining/route.ts"), "utf8");
    expect(page).toMatch(/FoundingRemaining/);
    expect(page).not.toMatch(/from ["']@\/lib\/stripe["']/);
    expect(page).toContain("${PRICING.pass}");
    expect(page).toContain("${PRICING.annual}");
    expect(page).toContain("${PRICING.monthly}");
    expect(page).not.toMatch(/\$29/);
    expect(page).not.toMatch(/\$249/);
    expect(comp).toMatch(/FOUNDING_LINE_STATIC/);
    expect(comp).toMatch(/\/api\/founding-remaining/);
    expect(comp).toMatch(/"use client"/);
    expect(route).toMatch(/status: 503/);
    expect(route).toMatch(/countFoundingSeats/);
    expect(route).not.toMatch(/NEXT_PUBLIC_STRIPE_/);
  });

  it("does not invent post-founding dollars in the counter module", () => {
    const src = readFileSync(resolve(__dirname, "foundingSeats.ts"), "utf8");
    expect(src).not.toMatch(/\$29/);
    expect(src).not.toMatch(/\$249/);
    expect(src).toMatch(/Source of truth: live Stripe/);
  });

  it("does not put the live counter on home (Ticket 4/7 / home stay put)", () => {
    const home = readFileSync(resolve(__dirname, "../app/page.tsx"), "utf8");
    expect(home).not.toMatch(/FoundingRemaining|founding-remaining/);
  });
});

function idOfCustomer(s: SeatSubscription): string {
  const c = s.customer;
  return typeof c === "string" ? c : c?.id ?? `cus_${s.id}`;
}

function fakeStripe(opts: {
  subscriptions?: SeatSubscription[];
  invoices?: SeatInvoice[];
  passSessions?: SeatCheckoutSession[];
}): FoundingStripeClient {
  return {
    subscriptions: { list: async () => ({ data: opts.subscriptions ?? [], has_more: false }) },
    invoices: { list: async () => ({ data: opts.invoices ?? [], has_more: false }) },
    checkout: { sessions: { list: async () => ({ data: opts.passSessions ?? [], has_more: false }) } },
  };
}
