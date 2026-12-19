// Server StartTrial / Purchase rows in funnel_events.
// Idempotent on the Stripe event id. A Firestore failure does not throw
// and does not stop the Meta send.

import { readFileSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FUNNEL_ANON_KEY,
  FUNNEL_SOURCE_KEY,
  FUNNEL_UTM_CAMPAIGN_KEY,
  FUNNEL_UTM_CONTENT_KEY,
  FUNNEL_UTM_MEDIUM_KEY,
  FUNNEL_UTM_SOURCE_KEY,
  canonicalFunnelEvent,
  checkoutFunnelFields,
  memoryFunnelStorage,
} from "./funnelEvents";
import {
  SERVER_PURCHASE,
  SERVER_START_TRIAL,
  buildServerFunnelWrite,
  serverFunnelDocId,
  stripeFunnelMetadata,
  writeServerFunnelEvent,
  type ServerFunnelDb,
  type ServerFunnelWriteInput,
} from "./serverFunnelEvents";

const state = vi.hoisted(() => {
  process.env.STRIPE_SECRET_KEY = "sk_test_placeholder";
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
  process.env.STRIPE_MONTHLY_PRICE_ID = "price_monthly_test";
  process.env.STRIPE_ANNUAL_PRICE_ID = "price_annual_test";
  process.env.STRIPE_22WEEK_PRICE_ID = "price_22week_test";
  delete process.env.RESEND_API_KEY;
  delete process.env.CONTACT_FROM_EMAIL;
  delete process.env.META_CAPI_ACCESS_TOKEN;
  return {
    docs: new Map<string, Record<string, unknown>>(),
    createError: null as Error | null,
    event: null as unknown,
    subscription: null as unknown,
    sendMeta: vi.fn(async (input: unknown) => ({ sent: true, received: input != null })),
  };
});

vi.mock("@/lib/firebaseAdmin", () => ({
  getAdminDb: () => ({
    collection: (name: string) => ({
      doc: (id: string) => ({
        set: async () => undefined,
        get: async () => ({ exists: false }),
        create: async (data: Record<string, unknown>) => {
          if (name !== "funnel_events") return;
          if (state.createError) throw state.createError;
          if (state.docs.has(id)) throw alreadyExists("ALREADY_EXISTS: Document already exists");
          state.docs.set(id, data);
        },
      }),
      where: () => ({
        limit: () => ({
          get: async () => ({ empty: true, docs: [] }),
        }),
      }),
    }),
  }),
  getAdminAuth: () => null,
}));

vi.mock("@/lib/metaCapi", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/metaCapi")>();
  return {
    ...actual,
    sendMetaConversion: (input: unknown) => state.sendMeta(input),
  };
});

const WEBHOOK = readFileSync(new URL("../app/api/stripe-webhook/route.ts", import.meta.url), "utf8");
const UID = "user_abc_1234";
const ANON = "anon_abc_1234";
const EVENT_TS = 1_700_000_000;

const ATTRIBUTION = {
  uid: UID,
  plan: "monthly",
  funnel_anon: ANON,
  funnel_source: "fb",
  utm_campaign: "campaign_a",
  utm_content: "ad_1",
  utm_medium: "paid",
  utm_source: "facebook",
  meta_ip: "203.0.113.9",
  meta_ua: "Mozilla/5.0 secret",
  meta_fbp: "fb.1.1.1",
  meta_fbc: "fb.1.2.abc",
};

const ALLOWED_KEYS = [
  "event",
  "source",
  "ts",
  "plan",
  "anonId",
  "uid",
  "utm_campaign",
  "utm_content",
  "utm_medium",
  "utm_source",
];

function alreadyExists(message: string): Error {
  const err = new Error(message) as Error & { code: number };
  err.code = 6;
  return err;
}

function memoryDb(fail?: Error): { docs: Map<string, Record<string, unknown>>; db: ServerFunnelDb } {
  const docs = new Map<string, Record<string, unknown>>();
  return {
    docs,
    db: {
      collection(name: string) {
        return {
          doc(id: string) {
            return {
              async create(data: Record<string, unknown>) {
                if (fail) throw fail;
                const key = `${name}/${id}`;
                if (docs.has(key)) throw alreadyExists("ALREADY_EXISTS");
                docs.set(key, data);
              },
            };
          },
        };
      },
    },
  };
}

function trialInput(overrides: Partial<ServerFunnelWriteInput> = {}): ServerFunnelWriteInput {
  return {
    stripeEventId: "evt_checkout_trial_1",
    metaName: "StartTrial",
    metadata: ATTRIBUTION,
    clientReferenceId: UID,
    uid: UID,
    plan: "monthly",
    eventCreated: EVENT_TS,
    ...overrides,
  };
}

describe("server funnel event rows", () => {
  it("uses server_start_trial and server_purchase, which the client route cannot post", () => {
    expect(canonicalFunnelEvent(SERVER_START_TRIAL)).toBeNull();
    expect(canonicalFunnelEvent(SERVER_PURCHASE)).toBeNull();
    expect(canonicalFunnelEvent("StartTrial")).toBeNull();
  });

  it("builds the funnel schema from Stripe metadata and leaves PII out", () => {
    const built = buildServerFunnelWrite(trialInput());
    expect(built?.id).toBe("server_start_trial_evt_checkout_trial_1");
    expect(built?.data).toEqual({
      event: "server_start_trial",
      source: "fb",
      ts: new Date(EVENT_TS * 1000).toISOString(),
      plan: "monthly",
      anonId: ANON,
      uid: UID,
      utm_campaign: "campaign_a",
      utm_content: "ad_1",
      utm_medium: "paid",
      utm_source: "facebook",
    });
    for (const key of Object.keys(built!.data)) expect(ALLOWED_KEYS).toContain(key);
    const packed = JSON.stringify(built);
    expect(packed).not.toContain("ada@");
    expect(packed).not.toContain("203.0.113.9");
    expect(packed).not.toContain("Mozilla");
    expect(packed).not.toContain("fb.1");
  });

  it("reads the uid from client_reference_id and does not treat that uid as the anon id", () => {
    const built = buildServerFunnelWrite(
      trialInput({
        uid: null,
        metadata: { plan: "annual", funnel_source: "ig" },
        clientReferenceId: UID,
      })
    );
    expect(built?.data.uid).toBe(UID);
    expect(built?.data.anonId).toBeUndefined();
    expect(built?.data.plan).toBe("annual");
    expect(built?.data.source).toBe("ig");
  });

  it("keeps a client_reference_id that is not the uid as the anon id", () => {
    const built = buildServerFunnelWrite(
      trialInput({
        metadata: { uid: UID, plan: "monthly" },
        clientReferenceId: ANON,
      })
    );
    expect(built?.data.uid).toBe(UID);
    expect(built?.data.anonId).toBe(ANON);
  });

  it("writes server_purchase for a Meta Purchase and skips anything else", () => {
    const purchase = buildServerFunnelWrite(trialInput({ metaName: "Purchase", stripeEventId: "evt_paid_123456" }));
    expect(purchase?.data.event).toBe("server_purchase");
    expect(purchase?.id).toBe("server_purchase_evt_paid_123456");
    expect(buildServerFunnelWrite(trialInput({ metaName: null }))).toBeNull();
    expect(buildServerFunnelWrite(trialInput({ metaName: "Lead" }))).toBeNull();
    expect(serverFunnelDocId("server_start_trial", "evt/bad")).toBeNull();
    expect(buildServerFunnelWrite(trialInput({ stripeEventId: "evt/bad" }))).toBeNull();
  });

  it("stores one row per Stripe event id", async () => {
    const { db, docs } = memoryDb();
    const input = trialInput();
    expect(await writeServerFunnelEvent(db, input)).toBe("stored");
    expect(await writeServerFunnelEvent(db, input)).toBe("duplicate");
    expect(docs.size).toBe(1);
    expect(docs.get("funnel_events/server_start_trial_evt_checkout_trial_1")?.event).toBe("server_start_trial");
  });

  it("logs a Firestore failure and still resolves", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { db } = memoryDb(new Error("firestore unavailable"));
    await expect(writeServerFunnelEvent(db, trialInput())).resolves.toBe("skipped");
    expect(error.mock.calls.map((call) => String(call[0])).join("\n")).toContain(
      "funnel_events server write failed (evt_checkout_trial_1)"
    );
    error.mockRestore();
  });

  it("sanitizes checkout attribution and drops an email-shaped anon id", () => {
    expect(
      stripeFunnelMetadata({
        anonId: "ada@example.com",
        source: "facebook",
        utm_campaign: "  campaign_a  ",
        utm_content: `ad <1>\n${"x".repeat(200)}`,
        utm_medium: "paid",
        utm_source: "ig",
      })
    ).toEqual({
      funnel_source: "fb",
      utm_campaign: "campaign_a",
      utm_content: `ad 1${"x".repeat(76)}`,
      utm_medium: "paid",
      utm_source: "ig",
    });
    expect(stripeFunnelMetadata({})).toEqual({});
  });

  it("reads stored anon, source, and utm fields for the checkout POST, without a uid", () => {
    const session = memoryFunnelStorage({
      [FUNNEL_SOURCE_KEY]: "email",
      [FUNNEL_UTM_CAMPAIGN_KEY]: "campaign_a",
      [FUNNEL_UTM_CONTENT_KEY]: "ad_1",
      [FUNNEL_UTM_MEDIUM_KEY]: "paid",
      [FUNNEL_UTM_SOURCE_KEY]: "newsletter",
    });
    const local = memoryFunnelStorage({ [FUNNEL_ANON_KEY]: ANON });
    expect(checkoutFunnelFields({ session, local })).toEqual({
      anonId: ANON,
      source: "email",
      utm_campaign: "campaign_a",
      utm_content: "ad_1",
      utm_medium: "paid",
      utm_source: "newsletter",
    });
    expect(checkoutFunnelFields({ session: memoryFunnelStorage(), local: memoryFunnelStorage() })).toEqual({});
  });
});

type WebhookPost = (req: {
  headers: { get(name: string): string | null };
  text: () => Promise<string>;
}) => Promise<{ status: number; json: () => Promise<Record<string, unknown>> }>;

let webhookPost: WebhookPost;

function webhookRequest() {
  return {
    headers: { get: (name: string) => (name === "stripe-signature" ? "t=1,v1=test" : null) },
    text: async () => "{}",
  };
}

function checkoutEvent(overrides: {
  id?: string;
  plan?: string;
  mode?: string;
  subscription?: string | null;
}) {
  return {
    id: overrides.id ?? "evt_checkout_trial_1",
    type: "checkout.session.completed",
    created: EVENT_TS,
    data: {
      object: {
        id: "cs_test_1",
        object: "checkout.session",
        metadata: { ...ATTRIBUTION, plan: overrides.plan ?? "monthly" },
        client_reference_id: UID,
        customer: "cus_1",
        customer_details: { email: "ada@example.com", name: "Ada Lovelace" },
        mode: overrides.mode ?? "subscription",
        payment_status: "paid",
        subscription: overrides.subscription === undefined ? "sub_1" : overrides.subscription,
      },
    },
  };
}

describe("stripe webhook funnel writes", () => {
  beforeAll(async () => {
    const stripeMod = await import("./stripe");
    stripeMod.stripe.webhooks.constructEvent = (() => state.event) as typeof stripeMod.stripe.webhooks.constructEvent;
    stripeMod.stripe.subscriptions.retrieve = (async () =>
      state.subscription) as typeof stripeMod.stripe.subscriptions.retrieve;
    stripeMod.stripe.customers.retrieve = (async () => ({
      id: "cus_1",
      object: "customer",
      email: "ada@example.com",
      name: "Ada Lovelace",
    })) as unknown as typeof stripeMod.stripe.customers.retrieve;
    webhookPost = (await import("../app/api/stripe-webhook/route")).POST as unknown as WebhookPost;
  });

  beforeEach(() => {
    state.docs.clear();
    state.createError = null;
    state.event = null;
    state.subscription = { id: "sub_1", status: "trialing", customer: "cus_1", metadata: ATTRIBUTION };
    state.sendMeta.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("writes one server_start_trial row for a trialing checkout, and a retry does not add another", async () => {
    state.event = checkoutEvent({});
    const first = await webhookPost(webhookRequest());
    const second = await webhookPost(webhookRequest());
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ received: true, persisted: true });
    expect(second.status).toBe(200);
    expect(state.docs.size).toBe(1);
    expect(state.docs.get("server_start_trial_evt_checkout_trial_1")).toMatchObject({
      event: "server_start_trial",
      source: "fb",
      plan: "monthly",
      anonId: ANON,
      uid: UID,
      utm_campaign: "campaign_a",
    });
    expect(JSON.stringify([...state.docs.values()])).not.toContain("ada@example.com");
    const meta = state.sendMeta.mock.calls.map((call) => (call[0] as { event?: { name?: string } }).event?.name);
    expect(meta).toEqual(["StartTrial", "StartTrial"]);
  });

  it("writes server_purchase for a paid pass and for a trial that converts", async () => {
    state.event = checkoutEvent({ id: "evt_pass_purchase_1", plan: "pass", mode: "payment", subscription: null });
    expect((await webhookPost(webhookRequest())).status).toBe(200);
    expect(state.docs.get("server_purchase_evt_pass_purchase_1")?.event).toBe("server_purchase");

    state.event = {
      id: "evt_sub_purchase_1",
      type: "customer.subscription.updated",
      created: EVENT_TS + 100,
      data: {
        object: {
          id: "sub_1",
          object: "subscription",
          status: "active",
          customer: "cus_1",
          metadata: { ...ATTRIBUTION, plan: "annual", funnel_source: "ig" },
        },
        previous_attributes: { status: "trialing" },
      },
    };
    expect((await webhookPost(webhookRequest())).status).toBe(200);
    expect(state.docs.get("server_purchase_evt_sub_purchase_1")).toMatchObject({
      event: "server_purchase",
      plan: "annual",
      source: "ig",
      anonId: ANON,
      uid: UID,
    });
    expect(state.docs.size).toBe(2);
  });

  it("still returns 200 and still sends Meta when the funnel write throws", async () => {
    state.createError = new Error("firestore unavailable");
    state.event = checkoutEvent({});
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const res = await webhookPost(webhookRequest());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ received: true, persisted: true });
    expect(state.docs.size).toBe(0);
    expect(state.sendMeta).toHaveBeenCalledTimes(1);
    expect((state.sendMeta.mock.calls[0][0] as { event?: { name?: string } }).event?.name).toBe("StartTrial");
    expect(error.mock.calls.map((call) => String(call[0])).join("\n")).toContain("funnel_events server write failed");
    error.mockRestore();
  });

  it("does not write a row for a checkout Stripe has not confirmed or for a payment failure", async () => {
    state.subscription = { id: "sub_1", status: "incomplete", customer: "cus_1", metadata: ATTRIBUTION };
    state.event = checkoutEvent({});
    expect((await webhookPost(webhookRequest())).status).toBe(200);
    expect(state.docs.size).toBe(0);

    state.sendMeta.mockClear();
    state.event = {
      id: "evt_invoice_failed_1",
      type: "invoice.payment_failed",
      created: EVENT_TS,
      data: {
        object: {
          object: "invoice",
          customer: "cus_1",
          customer_email: "ada@example.com",
          customer_name: "Ada",
          amount_due: 1900,
          currency: "usd",
        },
      },
    };
    expect((await webhookPost(webhookRequest())).status).toBe(200);
    expect(state.docs.size).toBe(0);
    expect(state.sendMeta).not.toHaveBeenCalled();
  });

  it("keeps the funnel write after the Meta send, inside its own try/catch", () => {
    const fn = WEBHOOK.slice(
      WEBHOOK.indexOf("async function recordServerFunnelConversion"),
      WEBHOOK.indexOf("export async function POST")
    );
    expect(fn).toContain("try {");
    expect(fn).toContain("funnel_events write failed");
    for (const marker of ['case "checkout.session.completed"', 'case "customer.subscription.updated"']) {
      const branch = WEBHOOK.slice(WEBHOOK.indexOf(marker));
      const meta = branch.indexOf("await sendMetaConversion");
      const write = branch.indexOf("await recordServerFunnelConversion");
      expect(meta).toBeGreaterThan(-1);
      expect(write).toBeGreaterThan(meta);
    }
    expect(WEBHOOK.match(/await sendMetaConversion/g)).toHaveLength(2);
  });
});
