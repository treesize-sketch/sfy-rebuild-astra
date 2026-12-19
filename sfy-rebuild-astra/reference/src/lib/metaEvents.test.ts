import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PRICING } from "./site";
import {
  browserEventForTrialConversion,
  browserEventForVerifiedCheckout,
  checkoutConversionStatus,
  hasMetaEvent,
  leadMetaEvent,
  newLeadEventId,
  type MetaEventStorage,
} from "./metaEvents";
import {
  META_CAPI_TEST_CODE_ENV,
  META_CAPI_TOKEN_ENV,
  META_GRAPH_VERSION,
  buildMetaCapiPayload,
  hashMetaEmail,
  sendMetaConversion,
} from "./metaCapi";
import { deliverVerifiedMetaCheckout, leadEventIdFromFetchInit, markMetaPixelReady, trackVerifiedMetaCheckout } from "./metaPixel";

const EMAIL_HASH = "fb98d44ad7501a959f3f4f4a3f004fe2d9e581ea6207e218c4b02c08a4d75adf";

function memory(seed: Record<string, string> = {}): MetaEventStorage {
  const data = { ...seed };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = value;
    },
  };
}

function read(rel: string): string {
  return readFileSync(new URL(rel, import.meta.url), "utf8");
}

describe("Meta purchase values", () => {
  it("locks monthly 19, annual 159, and pass 99 USD to the public price list", () => {
    expect(PRICING.monthly).toBe(19);
    expect(PRICING.annual).toBe(159);
    expect(PRICING.pass).toBe(99);
    expect(PRICING.currency).toBe("USD");
    for (const plan of ["monthly", "annual", "pass"] as const) {
      const event = browserEventForVerifiedCheckout({
        sessionId: "cs_price",
        subscriptionStatus: "active",
        plan,
      });
      expect(event?.name).toBe("Purchase");
      expect(event?.params).toEqual({
        content_name: plan,
        value: PRICING[plan],
        currency: "USD",
      });
    }
  });
});

describe("verified checkout events", () => {
  it("fires StartTrial with no value only when Stripe says trialing", () => {
    for (const plan of ["monthly", "annual", "pass"] as const) {
      const event = browserEventForVerifiedCheckout({
        sessionId: "cs_trial",
        subscriptionStatus: "trialing",
        plan,
      });
      expect(event).toEqual({
        name: "StartTrial",
        eventId: "StartTrial_cs_trial",
        params: { content_name: plan },
      });
      expect(event?.params).not.toHaveProperty("value");
      expect(event?.params).not.toHaveProperty("currency");
    }
  });

  it("uses one stable event id per Stripe session", () => {
    const a = browserEventForVerifiedCheckout({
      sessionId: "cs_same",
      subscriptionStatus: "trialing",
      plan: "monthly",
    });
    const b = browserEventForVerifiedCheckout({
      sessionId: "cs_same",
      subscriptionStatus: "trialing",
      plan: "monthly",
    });
    expect(a?.eventId).toBe(b?.eventId);
    expect(a?.eventId).not.toBe(
      browserEventForVerifiedCheckout({
        sessionId: "cs_other",
        subscriptionStatus: "trialing",
        plan: "monthly",
      })?.eventId
    );
  });

  it("does not treat a click-era or unfinished status as a conversion", () => {
    for (const subscriptionStatus of ["none", "past_due", "canceled", "incomplete", "", null]) {
      expect(
        browserEventForVerifiedCheckout({
          sessionId: "cs_1",
          subscriptionStatus,
          plan: "monthly",
        })
      ).toBeNull();
    }
    expect(
      browserEventForVerifiedCheckout({
        sessionId: "cs_1",
        subscriptionStatus: "active",
        plan: "weekly",
      })
    ).toBeNull();
    expect(
      browserEventForVerifiedCheckout({
        sessionId: "  ",
        subscriptionStatus: "trialing",
        plan: "monthly",
      })
    ).toBeNull();
  });
});

describe("checkout webhook status", () => {
  it("trusts the subscription when Stripe returned one", () => {
    expect(
      checkoutConversionStatus({ mode: "subscription", paymentStatus: "unpaid", subscriptionStatus: "trialing" })
    ).toBe("trialing");
    expect(
      checkoutConversionStatus({ mode: "subscription", paymentStatus: "paid", subscriptionStatus: "active" })
    ).toBe("active");
  });

  it("counts a one-time pass as paid and does not guess when the subscription is missing", () => {
    expect(
      checkoutConversionStatus({ mode: "payment", paymentStatus: "paid", subscriptionStatus: null })
    ).toBe("active");
    expect(
      checkoutConversionStatus({ mode: "subscription", paymentStatus: "unpaid", subscriptionStatus: null })
    ).toBeNull();
    expect(
      checkoutConversionStatus({ mode: "subscription", paymentStatus: "paid", subscriptionStatus: "incomplete" })
    ).toBeNull();
  });
});

describe("trial conversion Purchase", () => {
  it("fires once when a trial becomes active, at the plan list price", () => {
    expect(
      browserEventForTrialConversion({
        previousStatus: "trialing",
        status: "active",
        plan: "monthly",
        subscriptionId: "sub_1",
      })?.params
    ).toEqual({ content_name: "monthly", value: 19, currency: "USD" });
    expect(
      browserEventForTrialConversion({
        previousStatus: "trialing",
        status: "active",
        plan: "annual",
        subscriptionId: "sub_1",
      })?.params
    ).toEqual({ content_name: "annual", value: 159, currency: "USD" });
    expect(
      browserEventForTrialConversion({
        previousStatus: "trialing",
        status: "active",
        plan: "pass",
        subscriptionId: "sub_1",
      })
    ).toMatchObject({ name: "Purchase", eventId: "Purchase_trial_sub_1" });
  });

  it("does not fire on a renewal or any other status change", () => {
    expect(
      browserEventForTrialConversion({
        previousStatus: "active",
        status: "active",
        plan: "monthly",
        subscriptionId: "sub_1",
      })
    ).toBeNull();
    expect(
      browserEventForTrialConversion({
        previousStatus: undefined,
        status: "active",
        plan: "monthly",
        subscriptionId: "sub_1",
      })
    ).toBeNull();
    expect(
      browserEventForTrialConversion({
        previousStatus: "trialing",
        status: "past_due",
        plan: "annual",
        subscriptionId: "sub_1",
      })
    ).toBeNull();
    expect(
      browserEventForTrialConversion({
        previousStatus: "trialing",
        status: "active",
        plan: "",
        subscriptionId: "sub_1",
      })
    ).toBeNull();
  });

  it("uses a different id from the checkout Purchase so a trial is not also a purchase", () => {
    const checkout = browserEventForVerifiedCheckout({
      sessionId: "cs_1",
      subscriptionStatus: "trialing",
      plan: "monthly",
    });
    const later = browserEventForTrialConversion({
      previousStatus: "trialing",
      status: "active",
      plan: "monthly",
      subscriptionId: "sub_1",
    });
    expect(checkout?.name).toBe("StartTrial");
    expect(later?.name).toBe("Purchase");
    expect(checkout?.eventId).not.toBe(later?.eventId);
  });
});

describe("confirmed checkout sessions", () => {
  const trialSession = {
    id: "cs_trial",
    status: "complete" as const,
    payment_status: "no_payment_required" as const,
    mode: "subscription" as const,
    metadata: { plan: "monthly" as const },
    subscription: { status: "trialing" as const },
  };

  function eventForSession(session: {
    id: string;
    status?: string;
    mode: string;
    payment_status: string;
    metadata: { plan: string };
    subscription: { status: string } | null;
  }) {
    const subscriptionStatus =
      session.subscription && typeof session.subscription === "object"
        ? session.subscription.status
        : null;
    return browserEventForVerifiedCheckout({
      sessionId: session.id,
      plan: session.metadata.plan,
      subscriptionStatus: checkoutConversionStatus({
        mode: session.mode,
        paymentStatus: session.payment_status,
        subscriptionStatus,
      }),
    });
  }

  it("fires StartTrial for a complete trial checkout and does not count the pixel stub", () => {
    const event = eventForSession(trialSession);
    expect(event).toEqual({
      name: "StartTrial",
      eventId: "StartTrial_cs_trial",
      params: { content_name: "monthly" },
    });

    const storage = memory();
    const calls: unknown[][] = [];
    const queued: Array<() => void> = [];
    // Facebook's bootstrap stub: a function with a queue and no callMethod.
    // Calling it before fbq('init') drops the event, so it must not count as sent.
    const stub = Object.assign((...args: unknown[]) => calls.push(args), { queue: [] as unknown[] });
    let fbq: ((...args: unknown[]) => void) | null = stub;
    const input = {
      sessionId: trialSession.id,
      subscriptionStatus: event?.name === "StartTrial" ? "trialing" : null,
      plan: trialSession.metadata.plan,
    };
    const deps = {
      pixelId: "892628893719700",
      storage,
      getFbq: () => fbq,
      schedule: (fn: () => void) => queued.push(fn),
    };
    deliverVerifiedMetaCheckout(input, deps);
    expect(calls).toHaveLength(0);
    expect(hasMetaEvent("StartTrial_cs_trial", storage)).toBe(false);
    expect(queued.length).toBeGreaterThan(0);

    fbq = (...args: unknown[]) => calls.push(args);
    queued[0]();
    expect(calls).toEqual([
      ["track", "StartTrial", { content_name: "monthly" }, { eventID: "StartTrial_cs_trial" }],
    ]);
    expect(hasMetaEvent("StartTrial_cs_trial", storage)).toBe(true);

    deliverVerifiedMetaCheckout(input, deps);
    expect(calls).toHaveLength(1);
  });

  it("fires Purchase once for a paid one-time pass", () => {
    const session = {
      id: "cs_pass",
      status: "complete" as const,
      payment_status: "paid" as const,
      mode: "payment" as const,
      metadata: { plan: "pass" as const },
      subscription: null,
    };
    const event = eventForSession(session);
    expect(event).toEqual({
      name: "Purchase",
      eventId: "Purchase_cs_pass",
      params: { content_name: "pass", value: 99, currency: "USD" },
    });

    const storage = memory();
    const calls: unknown[][] = [];
    const input = {
      sessionId: session.id,
      subscriptionStatus: "active" as const,
      plan: session.metadata.plan,
    };
    const deps = {
      pixelId: "892628893719700",
      storage,
      getFbq: () => (...args: unknown[]) => calls.push(args),
      schedule: () => undefined,
    };
    deliverVerifiedMetaCheckout(input, deps);
    deliverVerifiedMetaCheckout(input, deps);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual([
      "track",
      "Purchase",
      { content_name: "pass", value: 99, currency: "USD" },
      { eventID: "Purchase_cs_pass" },
    ]);
  });

  it("does not send StartTrial until the pixel bootstrap has called init", () => {
    const previous = process.env.NEXT_PUBLIC_META_PIXEL_ID;
    process.env.NEXT_PUBLIC_META_PIXEL_ID = "892628893719700";
    const calls: unknown[][] = [];
    const fbq = Object.assign((...args: unknown[]) => calls.push(args), {
      callMethod: (...args: unknown[]) => calls.push(args),
      queue: [] as unknown[],
    });
    const timers: Array<() => void> = [];
    const store = new Map<string, string>();
    vi.stubGlobal("window", {
      fbq,
      sessionStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value);
        },
      },
      setTimeout: (fn: () => void) => {
        timers.push(fn);
        return 0;
      },
    });
    try {
      trackVerifiedMetaCheckout({
        sessionId: "cs_trial",
        subscriptionStatus: "trialing",
        plan: "monthly",
      });
      expect(calls).toHaveLength(0);
      expect(store.has("sfy_meta_fired")).toBe(false);
      markMetaPixelReady();
      expect(timers.length).toBeGreaterThan(0);
      timers[0]();
      expect(calls[0]).toEqual([
        "track",
        "StartTrial",
        { content_name: "monthly" },
        { eventID: "StartTrial_cs_trial" },
      ]);
      expect(store.get("sfy_meta_fired")).toContain("StartTrial_cs_trial");
    } finally {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_META_PIXEL_ID;
      else process.env.NEXT_PUBLIC_META_PIXEL_ID = previous;
      vi.unstubAllGlobals();
    }
  });

  it("still treats a $0 paid trial subscription as StartTrial, not Purchase", () => {
    const event = eventForSession({
      id: "cs_zero",
      status: "complete",
      payment_status: "paid",
      mode: "subscription",
      metadata: { plan: "annual" },
      subscription: { status: "trialing" },
    });
    expect(event?.name).toBe("StartTrial");
    expect(event?.params).not.toHaveProperty("value");
  });
});

describe("browser dedupe", () => {
  it("sends StartTrial once, then treats a refresh as already sent", () => {
    const storage = memory();
    const calls: unknown[][] = [];
    const deps = {
      pixelId: "892628893719700",
      storage,
      getFbq: () => (...args: unknown[]) => {
        calls.push(args);
      },
      schedule: () => undefined,
    };
    const input = { sessionId: "cs_1", subscriptionStatus: "trialing" as const, plan: "monthly" };
    deliverVerifiedMetaCheckout(input, deps);
    deliverVerifiedMetaCheckout(input, deps);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual(["track", "StartTrial", { content_name: "monthly" }, { eventID: "StartTrial_cs_1" }]);
    expect(hasMetaEvent("StartTrial_cs_1", storage)).toBe(true);
  });

  it("waits for fbq instead of marking the event sent", () => {
    const storage = memory();
    const calls: unknown[][] = [];
    let fbq: ((...args: unknown[]) => void) | null = null;
    const queued: Array<() => void> = [];
    const input = { sessionId: "cs_9", subscriptionStatus: "active" as const, plan: "pass" as const };
    const deps = {
      pixelId: "892628893719700",
      storage,
      getFbq: () => fbq,
      schedule: (fn: () => void) => queued.push(fn),
    };
    deliverVerifiedMetaCheckout(input, deps);
    expect(calls).toHaveLength(0);
    expect(hasMetaEvent("Purchase_cs_9", storage)).toBe(false);
    expect(queued).toHaveLength(1);
    fbq = (...args: unknown[]) => calls.push(args);
    queued[0]();
    expect(calls).toEqual([
      ["track", "Purchase", { content_name: "pass", value: 99, currency: "USD" }, { eventID: "Purchase_cs_9" }],
    ]);
  });

  it("does nothing when the pixel id is missing", () => {
    const calls: unknown[][] = [];
    deliverVerifiedMetaCheckout(
      { sessionId: "cs_1", subscriptionStatus: "active", plan: "monthly" },
      {
        pixelId: undefined,
        storage: memory(),
        getFbq: () => (...args: unknown[]) => calls.push(args),
        schedule: () => {
          throw new Error("should not retry");
        },
      }
    );
    expect(calls).toHaveLength(0);
  });
});

describe("Conversions API", () => {
  const env = {
    token: process.env[META_CAPI_TOKEN_ENV],
    pixel: process.env.NEXT_PUBLIC_META_PIXEL_ID,
    testCode: process.env[META_CAPI_TEST_CODE_ENV],
  };

  afterEach(() => {
    if (env.token === undefined) delete process.env[META_CAPI_TOKEN_ENV];
    else process.env[META_CAPI_TOKEN_ENV] = env.token;
    if (env.pixel === undefined) delete process.env.NEXT_PUBLIC_META_PIXEL_ID;
    else process.env.NEXT_PUBLIC_META_PIXEL_ID = env.pixel;
    if (env.testCode === undefined) delete process.env[META_CAPI_TEST_CODE_ENV];
    else process.env[META_CAPI_TEST_CODE_ENV] = env.testCode;
    vi.restoreAllMocks();
  });

  it("hashes email and shares the browser event id, with no dollar value on StartTrial", () => {
    const event = browserEventForVerifiedCheckout({
      sessionId: "cs_trial",
      subscriptionStatus: "trialing",
      plan: "annual",
    });
    const payload = buildMetaCapiPayload(
      {
        event,
        email: "A@B.com",
        externalId: "uid_1",
        eventTime: 1_700_000_000,
        actionSource: "website",
        sourceUrl: "https://sfy-coach.vercel.app/welcome?session_id=cs_trial",
      },
      { testEventCode: "" }
    );
    expect(hashMetaEmail("A@B.com")).toBe(EMAIL_HASH);
    expect(payload?.data[0]).toMatchObject({
      event_name: "StartTrial",
      event_time: 1_700_000_000,
      event_id: "StartTrial_cs_trial",
      action_source: "website",
      user_data: {
        em: [EMAIL_HASH],
        external_id: [createHash("sha256").update("uid_1").digest("hex")],
      },
      custom_data: { content_name: "annual" },
    });
    expect(payload?.data[0].custom_data).not.toHaveProperty("value");
    const serialized = JSON.stringify(payload);
    expect(serialized).not.toContain("A@B.com");
    expect(serialized).not.toContain("uid_1");
    expect(payload?.test_event_code).toBeUndefined();
  });

  it("sends Purchase value and currency for an active checkout", () => {
    const event = browserEventForVerifiedCheckout({
      sessionId: "cs_paid",
      subscriptionStatus: "active",
      plan: "monthly",
    });
    const payload = buildMetaCapiPayload({
      event,
      email: "a@b.com",
      eventTime: 1_700_000_100,
      actionSource: "website",
    });
    expect(payload?.data[0].custom_data).toEqual({
      content_name: "monthly",
      value: 19,
      currency: "USD",
    });
    expect(payload?.data[0].event_id).toBe(event?.eventId);
  });

  it("no-ops when the access token is missing and does not call Meta", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    delete process.env[META_CAPI_TOKEN_ENV];
    process.env.NEXT_PUBLIC_META_PIXEL_ID = "892628893719700";
    const fetchImpl = vi.fn();
    const event = browserEventForVerifiedCheckout({
      sessionId: "cs_1",
      subscriptionStatus: "active",
      plan: "pass",
    });
    const result = await sendMetaConversion(
      { event, email: "a@b.com", actionSource: "website" },
      { fetchImpl: fetchImpl as unknown as typeof fetch }
    );
    expect(result).toEqual({ sent: false, reason: "missing_META_CAPI_ACCESS_TOKEN" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("posts to the pixel with the shared Purchase event id", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    process.env[META_CAPI_TOKEN_ENV] = "tok_test";
    process.env.NEXT_PUBLIC_META_PIXEL_ID = "892628893719700";
    process.env[META_CAPI_TEST_CODE_ENV] = "TEST123";
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response("{}", { status: 200 }));
    const event = browserEventForTrialConversion({
      previousStatus: "trialing",
      status: "active",
      plan: "annual",
      subscriptionId: "sub_9",
    });
    const result = await sendMetaConversion(
      {
        event,
        email: "a@b.com",
        externalId: "user1",
        eventTime: 1_700_000_200,
        actionSource: "system_generated",
      },
      { fetchImpl }
    );
    expect(result).toEqual({ sent: true });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const url = String(fetchImpl.mock.calls[0][0]);
    const init = fetchImpl.mock.calls[0][1];
    expect(url).toContain(`https://graph.facebook.com/${META_GRAPH_VERSION}/892628893719700/events`);
    expect(url).toContain("access_token=tok_test");
    const body = JSON.parse(String(init?.body));
    expect(body.test_event_code).toBe("TEST123");
    expect(body.data[0].event_id).toBe("Purchase_trial_sub_9");
    expect(body.data[0].event_name).toBe("Purchase");
    expect(body.data[0].action_source).toBe("system_generated");
    expect(body.data[0].custom_data).toEqual({ content_name: "annual", value: 159, currency: "USD" });
    expect(JSON.stringify(body)).not.toContain("tok_test");
  });

  it("logs events_received, fbtrace_id, event name, and event_id when Meta accepts the event", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    process.env[META_CAPI_TOKEN_ENV] = "tok_test";
    process.env.NEXT_PUBLIC_META_PIXEL_ID = "892628893719700";
    delete process.env[META_CAPI_TEST_CODE_ENV];
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            events_received: 1,
            messages: [],
            fbtrace_id: "AbCtrace123",
            email: "private@example.com",
            external_id: "uid_secret",
            client_ip_address: "203.0.113.5",
            fbp: "fb.1.1.1",
            fbc: "fb.1.2.2",
          }),
          { status: 200 }
        )
    );
    const event = browserEventForVerifiedCheckout({
      sessionId: "cs_log",
      subscriptionStatus: "active",
      plan: "monthly",
    });
    const result = await sendMetaConversion(
      {
        event,
        email: "private@example.com",
        externalId: "uid_secret",
        actionSource: "website",
      },
      { fetchImpl }
    );
    expect(result).toEqual({ sent: true });
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0]).toEqual([
      "meta capi Purchase sent: events_received=1 fbtrace_id=AbCtrace123 event_id=Purchase_cs_log",
    ]);
    const line = String(log.mock.calls[0][0]);
    expect(line).not.toContain("private@example.com");
    expect(line).not.toContain("uid_secret");
    expect(line).not.toContain("tok_test");
    expect(line).not.toContain("203.0.113.5");
    expect(line).not.toContain("fb.1");
  });

  it("omits fbtrace_id when Meta does not return one and still reports sent", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    process.env[META_CAPI_TOKEN_ENV] = "tok_test";
    process.env.NEXT_PUBLIC_META_PIXEL_ID = "892628893719700";
    delete process.env[META_CAPI_TEST_CODE_ENV];
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify({ events_received: 1 }), { status: 200 }));
    const result = await sendMetaConversion(
      {
        event: browserEventForVerifiedCheckout({
          sessionId: "cs_notrace",
          subscriptionStatus: "active",
          plan: "pass",
        }),
        email: "a@b.com",
        actionSource: "website",
      },
      { fetchImpl }
    );
    expect(result).toEqual({ sent: true });
    expect(log.mock.calls[0]).toEqual([
      "meta capi Purchase sent: events_received=1 event_id=Purchase_cs_notrace",
    ]);
  });

  it("does not throw when Meta rejects the event", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    process.env[META_CAPI_TOKEN_ENV] = "tok_test";
    process.env.NEXT_PUBLIC_META_PIXEL_ID = "892628893719700";
    delete process.env[META_CAPI_TEST_CODE_ENV];
    const fetchImpl = vi.fn(async () => new Response("nope", { status: 400 }));
    const result = await sendMetaConversion(
      {
        event: browserEventForVerifiedCheckout({
          sessionId: "cs_1",
          subscriptionStatus: "active",
          plan: "pass",
        }),
        email: "a@b.com",
        actionSource: "website",
      },
      { fetchImpl }
    );
    expect(result.sent).toBe(false);
    expect(result.reason).toBe("http_400");
  });

  it("hashes the email on a Lead and keeps the browser event id", () => {
    const eventId = newLeadEventId();
    const event = leadMetaEvent(eventId);
    const payload = buildMetaCapiPayload(
      {
        event,
        email: "A@B.com",
        actionSource: "website",
        sourceUrl: "https://sfy-coach.vercel.app/snapshot",
      },
      { now: 1_700_000_000_000 }
    );
    expect(event.name).toBe("Lead");
    expect(event.params.content_name).toBe("Youthspan Snapshot");
    expect(payload?.data[0]).toMatchObject({
      event_name: "Lead",
      event_id: eventId,
      action_source: "website",
      event_source_url: "https://sfy-coach.vercel.app/snapshot",
      user_data: { em: [EMAIL_HASH] },
      custom_data: { content_name: "Youthspan Snapshot" },
    });
    expect(JSON.stringify(payload)).not.toContain("A@B.com");
    const body = JSON.stringify({ email: "a@b.com", eventId });
    expect(leadEventIdFromFetchInit({ body })).toBe(eventId);
    expect(leadEventIdFromFetchInit({ body: "{}" })).toBeUndefined();
  });
});

describe("where the events are wired", () => {
  const button = read("../components/SubscribeButton.tsx");
  const welcome = read("../app/welcome/page.tsx");
  const layout = read("../app/layout.tsx");
  const pixel = read("../components/MetaPixel.tsx");
  const webhook = read("../app/api/stripe-webhook/route.ts");

  it("does not treat a pricing click as StartTrial or InitiateCheckout", () => {
    expect(button).not.toContain('trackMetaEvent("StartTrial"');
    expect(button).not.toContain('trackMetaEvent("Purchase"');
    const auth = button.indexOf("if (!user)");
    const urlGate = button.indexOf("!data.url");
    const checkout = button.indexOf('trackMetaEvent("InitiateCheckout"');
    expect(auth).toBeGreaterThan(-1);
    expect(urlGate).toBeGreaterThan(auth);
    expect(checkout).toBeGreaterThan(urlGate);
  });

  it("fires the confirmed conversion from /welcome after verify-session succeeds", () => {
    const ok = welcome.indexOf("!res.ok || !data.ok");
    const track = welcome.indexOf("trackVerifiedMetaCheckout({");
    expect(ok).toBeGreaterThan(-1);
    expect(track).toBeGreaterThan(ok);
    expect(welcome).not.toMatch(/trackMetaEvent\(|InitiateCheckout|StartTrial|Purchase/);
  });

  it("fires the pixel before profile refresh can cancel the effect", () => {
    const track = welcome.indexOf("trackVerifiedMetaCheckout({");
    const refresh = welcome.indexOf("await refreshProfileRef");
    const update = welcome.indexOf("await updateProfileRef");
    expect(track).toBeGreaterThan(-1);
    expect(refresh).toBeGreaterThan(track);
    expect(update).toBeGreaterThan(track);
    const deps = welcome.slice(welcome.lastIndexOf("}, ["));
    expect(deps).not.toContain("updateProfile");
    expect(deps).not.toContain("refreshProfile");
  });

  it("keeps the pixel site-wide and leaves Lead and ViewContent on /snapshot", () => {
    expect(layout).toContain("<MetaPixel />");
    expect(pixel).toContain('p==="/snapshot"');
    expect(pixel).toContain('trackMetaEvent("ViewContent")');
    expect(pixel).toContain("/api/snapshot-capture");
    expect(pixel).toContain('trackMetaEvent("Lead")');
    expect(pixel).toContain("r.ok&&u.includes");
    expect(pixel).not.toMatch(/StartTrial|InitiateCheckout|Purchase/);
  });

  it("sends CAPI from checkout completion and from trial-to-active only", () => {
    expect(webhook.match(/await sendMetaConversion/g)).toHaveLength(2);
    expect(webhook).toContain("checkoutConversionStatus");
    expect(webhook).toContain("browserEventForVerifiedCheckout");
    expect(webhook).toContain("browserEventForTrialConversion");
    expect(webhook).toContain("META_CAPI_ACCESS_TOKEN");
    expect(webhook).toContain('actionSource: "system_generated"');
    const failed = webhook.slice(webhook.indexOf('case "invoice.payment_failed"'));
    expect(failed).not.toContain("sendMetaConversion");
  });
});
