import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";

// Checkout must not open a second trial for someone who already has a Stripe
// relationship. Stripe is mocked; nothing here talks to the network.

const state = vi.hoisted(() => ({
  /** null = no user doc. {} = doc with no Stripe fields. */
  user: null as Record<string, unknown> | null,
}));

vi.mock("@/lib/firebaseAdmin", () => ({
  getAdminAuth: () => ({
    verifyIdToken: async (token: string) => {
      if (token !== "good-token") throw new Error("invalid");
      return { uid: "uid_1", email:"a@b.com",email_verified:true };
    },
  }),
  getAdminDb: () => ({
    collection: () => ({
      doc: () => ({
        get: async () => ({
          exists: state.user != null,
          data: () => state.user ?? undefined,
        }),
      }),
    }),
  }),
}));

type Sub = { id: string; status: string; customer: string };
type CheckoutParams = Stripe.Checkout.SessionCreateParams;

const createSpy = vi.fn(async () => ({
  url: "https://checkout.stripe.com/c/pay/cs_test_mock",
}));
const portalSpy = vi.fn(async () => ({
  url: "https://billing.stripe.com/p/session/test_portal",
}));
const subsList = vi.fn(async (params?: { customer?: string }): Promise<{ data: Sub[] }> => {
  void params;
  return { data: [] };
});
const subsSearch = vi.fn(async (): Promise<{ data: Sub[] }> => ({ data: [] }));
const custSearch = vi.fn(async (): Promise<{ data: { id: string }[] }> => ({ data: [] }));
const custList = vi.fn(async (): Promise<{ data: { id: string }[] }> => ({ data: [] }));

type JsonReq = { json: () => Promise<unknown> };
type RoutePost = (req: JsonReq) => Promise<{ status: number; json: () => Promise<Record<string, unknown>> }>;

let checkoutPost: RoutePost;

const APP = "http://localhost:3000";

function post(body: Record<string, unknown>) {
  return checkoutPost({ json: async () => body });
}

function checkoutBody(plan: string) {
  return { plan, email: "a@b.com", idToken: "good-token", uid: "forged-uid" };
}

function createdParams(): CheckoutParams {
  return (createSpy.mock.calls as unknown[][])[0][0] as CheckoutParams;
}

const submitMessage = (params: CheckoutParams) => {
  const submit = params.custom_text?.submit;
  return submit ? submit.message : undefined;
};

beforeAll(async () => {
  vi.resetModules();
  process.env.STRIPE_SECRET_KEY = "sk_test_fixture";
  process.env.STRIPE_MONTHLY_PRICE_ID = "price_monthly_test";
  process.env.STRIPE_ANNUAL_PRICE_ID = "price_annual_test";
  process.env.STRIPE_22WEEK_PRICE_ID = "price_22week_test";
  process.env.NEXT_PUBLIC_APP_URL = APP;
  const stripeMod = await import("@/server/stripe");
  stripeMod.stripe.checkout.sessions.create = createSpy as unknown as typeof stripeMod.stripe.checkout.sessions.create;
  stripeMod.stripe.billingPortal.sessions.create = portalSpy as unknown as typeof stripeMod.stripe.billingPortal.sessions.create;
  stripeMod.stripe.subscriptions.list = subsList as unknown as typeof stripeMod.stripe.subscriptions.list;
  stripeMod.stripe.subscriptions.search = subsSearch as unknown as typeof stripeMod.stripe.subscriptions.search;
  stripeMod.stripe.customers.search = custSearch as unknown as typeof stripeMod.stripe.customers.search;
  stripeMod.stripe.customers.list = custList as unknown as typeof stripeMod.stripe.customers.list;
  checkoutPost = (await import("../src/app/api/checkout/route")).POST as unknown as RoutePost;
});

beforeEach(() => {
  state.user = null;
  createSpy.mockClear();
  portalSpy.mockClear();
  subsList.mockReset();
  subsList.mockResolvedValue({ data: [] });
  subsSearch.mockReset();
  subsSearch.mockResolvedValue({ data: [] });
  custSearch.mockReset();
  custSearch.mockResolvedValue({ data: [] });
  custList.mockReset();
  custList.mockResolvedValue({ data: [] });
});

describe("checkout reuses the Stripe customer and does not repeat a trial", () => {
  it("gives a new uid a trial and a new customer", async () => {
    const res = await post(checkoutBody("monthly"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: "https://checkout.stripe.com/c/pay/cs_test_mock" });
    expect(custSearch).toHaveBeenCalledWith({ query: "metadata['uid']:'uid_1'", limit: 10 });
    expect(custList).toHaveBeenCalledWith({ email: "a@b.com", limit: 10 });
    expect(subsSearch).toHaveBeenCalledWith({ query: "metadata['uid']:'uid_1'", limit: 100 });
    expect(subsList).not.toHaveBeenCalled();
    const params = createdParams();
    expect(params.customer).toBeUndefined();
    expect(params.customer_email).toBe("a@b.com");
    expect(params.client_reference_id).toBe("uid_1");
    expect(params.subscription_data?.trial_period_days).toBe(7);
    expect(submitMessage(params)).toBe("We email you before your free week ends. Cancel anytime in Settings.");
    expect(portalSpy).not.toHaveBeenCalled();
    expect(JSON.stringify(params)).not.toContain("forged-uid");
  });

  it("reuses the Firestore stripeCustomerId and still grants a trial when they have never subscribed", async () => {
    state.user = { stripeCustomerId: "cus_known" };
    const res = await post(checkoutBody("annual"));
    expect(res.status).toBe(200);
    expect(custSearch).not.toHaveBeenCalled();
    expect(custList).not.toHaveBeenCalled();
    expect(subsList).toHaveBeenCalledWith({ customer: "cus_known", status: "all", limit: 100 });
    const params = createdParams();
    expect(params.customer).toBe("cus_known");
    expect(params).not.toHaveProperty("customer_email");
    expect(params).not.toHaveProperty("customer_creation");
    expect(params.subscription_data?.trial_period_days).toBe(7);
    expect(params.metadata).toMatchObject({ uid: "uid_1", plan: "annual" });
  });

  it("reuses a customer found by email when Firestore has no stripeCustomerId", async () => {
    state.user = {};
    custList.mockResolvedValue({ data: [{ id: "cus_from_email" }] });
    const res = await post(checkoutBody("monthly"));
    expect(res.status).toBe(200);
    const params = createdParams();
    expect(params.customer).toBe("cus_from_email");
    expect(params).not.toHaveProperty("customer_email");
    expect(params.subscription_data?.trial_period_days).toBe(7);
  });

  it("reuses the customer on a prior sub found only by subscription uid metadata", async () => {
    state.user = {};
    subsSearch.mockResolvedValue({
      data: [{ id: "sub_old", status: "canceled", customer: "cus_from_sub" }],
    });
    const res = await post(checkoutBody("monthly"));
    expect(res.status).toBe(200);
    const params = createdParams();
    expect(params.customer).toBe("cus_from_sub");
    expect(params).not.toHaveProperty("customer_email");
    expect(params.subscription_data?.trial_period_days).toBeUndefined();
    expect(portalSpy).not.toHaveBeenCalled();
  });

  it("a prior canceled subscription reuses the customer and grants no trial", async () => {
    state.user = { stripeCustomerId: "cus_known" };
    subsList.mockResolvedValue({
      data: [{ id: "sub_old", status: "canceled", customer: "cus_known" }],
    });
    const res = await post(checkoutBody("monthly"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: "https://checkout.stripe.com/c/pay/cs_test_mock" });
    expect(portalSpy).not.toHaveBeenCalled();
    const params = createdParams();
    expect(params.customer).toBe("cus_known");
    expect(params).not.toHaveProperty("customer_email");
    expect(params.mode).toBe("subscription");
    expect(params.subscription_data?.trial_period_days).toBeUndefined();
    expect(params.subscription_data?.metadata).toMatchObject({ uid: "uid_1", plan: "monthly" });
    expect(submitMessage(params)).toBe("Cancel anytime in Settings.");
  });

  it("a stored hasHadTrial flag grants no trial even when Stripe has no subscriptions", async () => {
    state.user = { stripeCustomerId: "cus_known", hasHadTrial: true };
    const res = await post(checkoutBody("monthly"));
    expect(res.status).toBe(200);
    const params = createdParams();
    expect(params.customer).toBe("cus_known");
    expect(params.subscription_data?.trial_period_days).toBeUndefined();
  });

  it.each(["trialing", "active"] as const)("%s does not open a second checkout", async (status) => {
    state.user = { stripeCustomerId: "cus_known" };
    subsList.mockResolvedValue({
      data: [{ id: "sub_live", status, customer: "cus_known" }],
    });
    const res = await post(checkoutBody("monthly"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: `${APP}/settings`, alreadySubscribed: true });
    expect(createSpy).not.toHaveBeenCalled();
    expect(portalSpy).not.toHaveBeenCalled();
  });

  it.each(["past_due", "unpaid"] as const)("%s returns a billing portal URL instead of checkout", async (status) => {
    state.user = { stripeCustomerId: "cus_known" };
    subsList.mockResolvedValue({
      data: [{ id: "sub_due", status, customer: "cus_known" }],
    });
    const res = await post(checkoutBody("monthly"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: "https://billing.stripe.com/p/session/test_portal" });
    expect(createSpy).not.toHaveBeenCalled();
    expect(portalSpy).toHaveBeenCalledWith({
      customer: "cus_known",
      return_url: `${APP}/settings`,
    });
  });

  it("portals the past_due customer when email matches an empty duplicate and the real one", async () => {
    state.user = {};
    custList.mockResolvedValue({ data: [{ id: "cus_new_empty" }, { id: "cus_old" }] });
    subsList.mockImplementation(async (params?: { customer?: string }) => {
      if (params?.customer === "cus_old") {
        return { data: [{ id: "sub_old", status: "past_due", customer: "cus_old" }] };
      }
      return { data: [] };
    });
    const res = await post(checkoutBody("monthly"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: "https://billing.stripe.com/p/session/test_portal" });
    expect(createSpy).not.toHaveBeenCalled();
    expect(portalSpy).toHaveBeenCalledWith({
      customer: "cus_old",
      return_url: `${APP}/settings`,
    });
  });

  it("blocks when the stored customer is trialing even if another customer is past_due", async () => {
    state.user = { stripeCustomerId: "cus_VW9paBR3405TAA" };
    subsList.mockResolvedValue({
      data: [{ id: "sub_new", status: "trialing", customer: "cus_VW9paBR3405TAA" }],
    });
    subsSearch.mockResolvedValue({
      data: [
        { id: "sub_new", status: "trialing", customer: "cus_VW9paBR3405TAA" },
        { id: "sub_old", status: "past_due", customer: "cus_VTXEWsLTPu4DMn" },
      ],
    });
    const res = await post(checkoutBody("monthly"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ url: `${APP}/settings`, alreadySubscribed: true });
    expect(createSpy).not.toHaveBeenCalled();
    expect(portalSpy).not.toHaveBeenCalled();
  });

  it("a new uid can still buy the 22-week pass, with no trial and no subscription lookup", async () => {
    const res = await post(checkoutBody("pass"));
    expect(res.status).toBe(200);
    expect(subsList).not.toHaveBeenCalled();
    expect(subsSearch).not.toHaveBeenCalled();
    expect(portalSpy).not.toHaveBeenCalled();
    const params = createdParams();
    expect(params.mode).toBe("payment");
    expect(params.customer_email).toBe("a@b.com");
    expect(params.customer).toBeUndefined();
    expect(params.customer_creation).toBe("always");
    expect(params.line_items).toEqual([{ price: "price_22week_test", quantity: 1 }]);
    expect(params.subscription_data).toBeUndefined();
    expect(submitMessage(params)).toBe("One payment. No subscription, nothing renews.");
  });

  it("a past_due member can still buy the 22-week pass on their existing customer", async () => {
    state.user = { stripeCustomerId: "cus_known", subscriptionStatus: "past_due" };
    subsList.mockResolvedValue({
      data: [{ id: "sub_due", status: "past_due", customer: "cus_known" }],
    });
    const res = await post(checkoutBody("pass"));
    expect(res.status).toBe(200);
    expect(portalSpy).not.toHaveBeenCalled();
    expect(subsList).not.toHaveBeenCalled();
    const params = createdParams();
    expect(params.mode).toBe("payment");
    expect(params.customer).toBe("cus_known");
    expect(params).not.toHaveProperty("customer_email");
    expect(params).not.toHaveProperty("customer_creation");
    expect(params.subscription_data).toBeUndefined();
    expect(params.metadata).toMatchObject({ uid: "uid_1", plan: "pass" });
  });
});

describe("pricing checkout client follows the URL the API returns", () => {
  const button = readFileSync(resolve(__dirname, "../src/components/SubscribeButton.tsx"), "utf8");


  it("redirects to data.url and does not inspect subscription status on /pricing", () => {
    expect(button).toContain('fetch("/api/checkout"');
    expect(button).toContain("window.location.href = data.url");
    expect(button).not.toContain("subscriptionStatus");
    expect(button).not.toContain("/api/billing-portal");
  });
});
it("uses verified email for reuse despite a forged body", async()=>{
  await post({...checkoutBody("annual"),email:"other@example.test"});
  expect(custList).toHaveBeenCalledWith({email:"a@b.com",limit:10});
  expect(createdParams().customer_email).toBe("a@b.com");
});
it("rejects a different UID on an email match", async()=>{
  const customer={id:"cus_other",metadata:{uid:"other"}};
  custList.mockResolvedValue({data:[customer]});
  await post(checkoutBody("monthly"));
  expect(createdParams().customer).toBeUndefined();
  expect(portalSpy).not.toHaveBeenCalled();
});
