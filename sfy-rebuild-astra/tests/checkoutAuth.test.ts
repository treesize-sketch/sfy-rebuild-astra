import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => {
  const verifyIdToken = vi.fn();
  const userSet = vi.fn();
  const userGet = vi.fn();
  return {
    verifyIdToken,
    userSet,
    userGet,
    authEnabled: true,
    dbEnabled: true,
  };
});

vi.mock("@/lib/firebaseAdmin", () => ({
  getAdminAuth: () => (state.authEnabled ? { verifyIdToken: state.verifyIdToken } : null),
  getAdminDb: () =>
    state.dbEnabled
      ? {
          collection: () => ({
            doc: (id: string) => ({
              set: (data: unknown, opts?: unknown) => state.userSet(id, data, opts),
              get: () => state.userGet(id),
            }),
          }),
        }
      : null,
}));

type JsonReq = { json: () => Promise<unknown> };
type RoutePost = (req: JsonReq) => Promise<{ status: number; json: () => Promise<Record<string, unknown>> }>;

let checkoutPost: RoutePost;
const createSpy = vi.fn(async () => ({ url: "https://checkout.stripe.com/c/pay/cs_test_mock" }));
const retrieveSpy = vi.fn(async () => ownedSession("verified-user"));

function req(body: unknown): JsonReq {
  return { json: async () => body };
}

function ownedSession(owner: string) {
  return {
    client_reference_id: owner,
    payment_status: "paid",
    status: "complete",
    subscription: {
      status: "trialing",
      trial_end: 1_800_000_000,
      current_period_end: 1_900_000_000,
    },
    metadata: { plan: "monthly" },
    customer: "cus_123",
  };
}

beforeAll(async () => {
  vi.resetModules();
  process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
  process.env.STRIPE_MONTHLY_PRICE_ID = "price_monthly_test";
  process.env.STRIPE_ANNUAL_PRICE_ID = "price_annual_test";
  process.env.STRIPE_22WEEK_PRICE_ID = "price_22week_test";
  const stripeMod = await import("@/server/stripe");
  stripeMod.stripe.checkout.sessions.create = createSpy as unknown as typeof stripeMod.stripe.checkout.sessions.create;
  stripeMod.stripe.checkout.sessions.retrieve = retrieveSpy as unknown as typeof stripeMod.stripe.checkout.sessions.retrieve;
  const emptyPage = async () => ({ data: [] });
  stripeMod.stripe.customers.search = emptyPage as unknown as typeof stripeMod.stripe.customers.search;
  stripeMod.stripe.customers.list = emptyPage as unknown as typeof stripeMod.stripe.customers.list;
  stripeMod.stripe.subscriptions.search = emptyPage as unknown as typeof stripeMod.stripe.subscriptions.search;
  stripeMod.stripe.subscriptions.list = emptyPage as unknown as typeof stripeMod.stripe.subscriptions.list;
  checkoutPost = (await import("../src/app/api/checkout/route")).POST as unknown as RoutePost;
});

beforeEach(() => {
  state.authEnabled = true;
  state.dbEnabled = true;
  state.verifyIdToken.mockReset();
  state.userSet.mockReset();
  state.userSet.mockResolvedValue(undefined);
  state.userGet.mockReset();
  state.userGet.mockResolvedValue({ exists: false, data: () => undefined });
  state.verifyIdToken.mockImplementation(async (token: string) => {
    if (token === "good-token") return { uid: "verified-user", email:"a@b.com",email_verified:true };
    if (token === "attacker-token") return { uid: "attacker-user" };
    throw new Error("invalid");
  });
  createSpy.mockClear();
  retrieveSpy.mockReset();
  retrieveSpy.mockResolvedValue(ownedSession("verified-user"));
});

describe("checkout requires a verified Firebase uid", () => {
  it("returns 401 when the ID token is missing and does not open Stripe", async () => {
    const res = await checkoutPost(req({ plan: "monthly", email: "a@b.com", uid: "attacker-user" }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "missing_token" });
    expect(state.verifyIdToken).not.toHaveBeenCalled();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it("returns 401 when the ID token is invalid", async () => {
    const res = await checkoutPost(req({ plan: "monthly", idToken: "nope", uid: "verified-user" }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "invalid_token" });
    expect(createSpy).not.toHaveBeenCalled();
  });

  it("returns 503 when Admin auth is not configured", async () => {
    state.authEnabled = false;
    const res = await checkoutPost(req({ plan: "monthly", idToken: "good-token" }));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe("admin_not_configured");
    expect(state.verifyIdToken).not.toHaveBeenCalled();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it("opens Checkout for the verified uid and ignores a forged body uid", async () => {
    const res = await checkoutPost(
      req({ plan: "monthly", email: "a@b.com", idToken: "good-token", uid: "attacker-user" })
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: "https://checkout.stripe.com/c/pay/cs_test_mock" });
    expect(state.verifyIdToken).toHaveBeenCalledWith("good-token");
    expect(createSpy).toHaveBeenCalledTimes(1);
    const params = (createSpy.mock.calls as unknown[][])[0][0] as {
      client_reference_id?: string;
      customer_email?: string;
      metadata?: { uid?: string; plan?: string };
    };
    expect(params.client_reference_id).toBe("verified-user");
    expect(params.metadata).toEqual({ uid: "verified-user", plan: "monthly" });
    expect(params.customer_email).toBe("a@b.com");
    expect(JSON.stringify(params)).not.toContain("attacker-user");
  });

  it("copies sanitized funnel attribution into Checkout metadata and keeps the verified uid", async () => {
    const res = await checkoutPost(
      req({
        plan: "monthly",
        email: "a@b.com",
        idToken: "good-token",
        uid: "attacker-user",
        anonId: "anon_abc_1234",
        source: "facebook",
        utm_campaign: "  campaign_a  ",
        utm_content: "ad_1",
        utm_medium: "paid",
        utm_source: "ig",
      })
    );
    expect(res.status).toBe(200);
    const params = (createSpy.mock.calls as unknown[][])[0][0] as {
      metadata?: Record<string, string>;
      customer_email?: string;
    };
    expect(params.metadata).toEqual({
      uid: "verified-user",
      plan: "monthly",
      funnel_anon: "anon_abc_1234",
      funnel_source: "fb",
      utm_campaign: "campaign_a",
      utm_content: "ad_1",
      utm_medium: "paid",
      utm_source: "ig",
    });
    expect(params.customer_email).toBe("a@b.com");
    expect(JSON.stringify(params.metadata)).not.toContain("a@b.com");
    expect(JSON.stringify(params.metadata)).not.toContain("attacker");
  });

  it("still rejects an invalid plan after the token checks out", async () => {
    const res = await checkoutPost(req({ plan: "nope", idToken: "good-token", uid: "attacker-user" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid plan" });
    expect(createSpy).not.toHaveBeenCalled();
  });
});

it("does not grant a new trial when billing history is unavailable", async()=>{
  state.dbEnabled=false;
  const res=await checkoutPost(req({plan:"monthly",idToken:"good-token"}));
  expect(res.status).toBe(503);
  expect(createSpy).not.toHaveBeenCalled();
});
it("requires a fresh token on the pricing client", async()=>{
  const button=(await import("node:fs")).readFileSync("src/components/SubscribeButton.tsx","utf8");
  expect(button).toContain("user.getIdToken()");
  expect(button).toContain("JSON.stringify({ plan, email: user.email, idToken, ...checkoutFunnelFields() })");
  expect(button).not.toContain("uid: user.uid");
});
