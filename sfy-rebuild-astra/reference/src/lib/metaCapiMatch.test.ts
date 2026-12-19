// C-capi (REVIEW.md): every server conversion carries all the customer info
// we have — hashed email, uid and name, plus fbp, fbc, IP and user agent when
// the member's browser supplied them — and none of it reaches a log line.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildMetaCapiPayload,
  metaMatchFromHeaders,
  metaMatchFromStripe,
  sendMetaConversion,
  splitMetaName,
  stripeMetaMatch,
  META_CAPI_TEST_CODE_ENV,
  META_CAPI_TOKEN_ENV,
} from "./metaCapi";
import { browserEventForVerifiedCheckout, leadMetaEvent, newLeadEventId } from "./metaEvents";

const sha = (v: string) => createHash("sha256").update(v).digest("hex");
const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

const trial = () =>
  browserEventForVerifiedCheckout({ sessionId: "cs_1", subscriptionStatus: "trialing", plan: "annual" });

describe("name normalization", () => {
  it("splits on the first space and collapses extra whitespace", () => {
    expect(splitMetaName("  Ana   Maria Lopez ")).toEqual({ first: "Ana", last: "Maria Lopez" });
    expect(splitMetaName("Cher")).toEqual({ first: "Cher" });
    expect(splitMetaName("   ")).toEqual({});
    expect(splitMetaName(null)).toEqual({});
  });

  it("sends fn and ln lowercased and hashed, never raw", () => {
    const payload = buildMetaCapiPayload({
      event: trial(),
      email: "a@b.com",
      name: "Ana Maria Lopez",
      actionSource: "website",
    });
    const ud = payload!.data[0].user_data;
    expect(ud.fn).toEqual([sha("ana")]);
    expect(ud.ln).toEqual([sha("maria lopez")]);
    expect(JSON.stringify(payload)).not.toMatch(/Ana|Maria|Lopez/);
  });

  it("sends fn only for a one-word name", () => {
    const ud = buildMetaCapiPayload({ event: trial(), email: "a@b.com", name: "Cher", actionSource: "website" })!
      .data[0].user_data;
    expect(ud.fn).toEqual([sha("cher")]);
    expect(ud).not.toHaveProperty("ln");
  });
});

describe("browser match keys", () => {
  it("passes fbp, fbc, IP and user agent through unhashed", () => {
    const ud = buildMetaCapiPayload({
      event: trial(),
      email: "a@b.com",
      fbp: "fb.1.1700000000000.123",
      fbc: "fb.1.1700000000000.AbC",
      clientIp: "203.0.113.5",
      userAgent: "Mozilla/5.0 (iPhone)",
      actionSource: "website",
    })!.data[0].user_data;
    expect(ud).toMatchObject({
      fbp: "fb.1.1700000000000.123",
      fbc: "fb.1.1700000000000.AbC",
      client_ip_address: "203.0.113.5",
      client_user_agent: "Mozilla/5.0 (iPhone)",
    });
  });

  it("omits empty keys", () => {
    const ud = buildMetaCapiPayload({
      event: trial(),
      email: "a@b.com",
      name: " ",
      fbp: "",
      fbc: "  ",
      clientIp: null,
      userAgent: undefined,
      actionSource: "website",
    })!.data[0].user_data;
    expect(Object.keys(ud)).toEqual(["em"]);
  });

  it("still refuses to send with no email and no uid, whatever else is known", () => {
    expect(
      buildMetaCapiPayload({ event: trial(), fbp: "fb.1.1.1", clientIp: "203.0.113.5", actionSource: "website" })
    ).toBeNull();
  });
});

describe("metaMatchFromHeaders", () => {
  const headers = (h: Record<string, string>) => new Headers(h);

  it("reads _fbp and _fbc cookies, the first forwarded IP and the user agent", () => {
    const m = metaMatchFromHeaders(
      headers({
        cookie: "other=1; _fbp=fb.1.111.222; _fbc=fb.1.333.clickid",
        "x-forwarded-for": "203.0.113.5, 10.0.0.1",
        "user-agent": "Mozilla/5.0",
      })
    );
    expect(m).toEqual({
      fbp: "fb.1.111.222",
      fbc: "fb.1.333.clickid",
      clientIp: "203.0.113.5",
      userAgent: "Mozilla/5.0",
    });
  });

  it("builds fbc from an fbclid on the URL or referer when there is no _fbc cookie", () => {
    expect(metaMatchFromHeaders(headers({}), { url: "https://x.test/snapshot?fbclid=URLID", now: 5 }).fbc).toBe(
      "fb.1.5.URLID"
    );
    expect(
      metaMatchFromHeaders(headers({ referer: "https://x.test/pricing?fbclid=REFID" }), {
        url: "https://x.test/api/checkout",
        now: 7,
      }).fbc
    ).toBe("fb.1.7.REFID");
  });

  it("prefers the _fbc cookie over an fbclid", () => {
    const m = metaMatchFromHeaders(headers({ cookie: "_fbc=fb.1.1.COOKIE" }), { url: "https://x.test/?fbclid=URL" });
    expect(m.fbc).toBe("fb.1.1.COOKIE");
  });

  it("falls back to x-real-ip and returns nothing when the browser sent nothing", () => {
    expect(metaMatchFromHeaders(headers({ "x-real-ip": "198.51.100.2" })).clientIp).toBe("198.51.100.2");
    expect(metaMatchFromHeaders(headers({}))).toEqual({});
  });

  it("never throws, so a missing header cannot fail a checkout or capture", () => {
    expect(metaMatchFromHeaders(undefined)).toEqual({});
    expect(metaMatchFromHeaders({} as unknown as Headers)).toEqual({});
    const throwing = { get: () => { throw new Error("boom"); } };
    expect(metaMatchFromHeaders(throwing)).toEqual({});
  });
});

describe("Stripe metadata round trip", () => {
  it("writes only present keys, caps values at 500 characters, and reads them back", () => {
    const longUa = "U".repeat(600);
    const meta = stripeMetaMatch({ fbp: "fb.1.1.1", clientIp: "203.0.113.5", userAgent: longUa });
    expect(meta).toEqual({ meta_fbp: "fb.1.1.1", meta_ip: "203.0.113.5", meta_ua: "U".repeat(500) });
    expect(metaMatchFromStripe({ ...meta, uid: "u", plan: "annual" })).toEqual({
      fbp: "fb.1.1.1",
      clientIp: "203.0.113.5",
      userAgent: "U".repeat(500),
    });
    expect(metaMatchFromStripe(null)).toEqual({});
  });
});

describe("no raw customer info in logs", () => {
  const env = { token: process.env[META_CAPI_TOKEN_ENV], pixel: process.env.NEXT_PUBLIC_META_PIXEL_ID };
  afterEach(() => {
    if (env.token === undefined) delete process.env[META_CAPI_TOKEN_ENV];
    else process.env[META_CAPI_TOKEN_ENV] = env.token;
    if (env.pixel === undefined) delete process.env.NEXT_PUBLIC_META_PIXEL_ID;
    else process.env.NEXT_PUBLIC_META_PIXEL_ID = env.pixel;
    vi.restoreAllMocks();
  });

  const input = {
    event: leadMetaEvent(newLeadEventId()),
    email: "private@example.com",
    name: "Secretname Lastname",
    fbp: "fb.1.999.fbpvalue",
    fbc: "fb.1.999.fbcvalue",
    clientIp: "203.0.113.77",
    userAgent: "SecretAgent/1.0",
    actionSource: "website" as const,
  };
  const leaks = (line: string) =>
    ["private@example.com", "Secretname", "Lastname", "fbpvalue", "fbcvalue", "203.0.113.77", "SecretAgent"].filter(
      (s) => line.includes(s)
    );

  it("on success", async () => {
    process.env[META_CAPI_TOKEN_ENV] = "tok_test";
    process.env.NEXT_PUBLIC_META_PIXEL_ID = "892628893719700";
    delete process.env[META_CAPI_TEST_CODE_ENV];
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      expect(JSON.parse(String(init?.body)).data[0].user_data.client_ip_address).toBe("203.0.113.77");
      return new Response(JSON.stringify({ events_received: 1 }), { status: 200 });
    });
    expect(await sendMetaConversion(input, { fetchImpl })).toEqual({ sent: true });
    expect(leaks(log.mock.calls.map((c) => c.join(" ")).join("\n"))).toEqual([]);
  });

  it("on failure", async () => {
    process.env[META_CAPI_TOKEN_ENV] = "tok_test";
    process.env.NEXT_PUBLIC_META_PIXEL_ID = "892628893719700";
    const err = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetchImpl = vi.fn(async () => new Response("bad", { status: 400 }));
    expect((await sendMetaConversion(input, { fetchImpl })).sent).toBe(false);
    expect(leaks(err.mock.calls.map((c) => c.join(" ")).join("\n"))).toEqual([]);
  });
});

describe("where the match keys are wired", () => {
  const webhook = read("../app/api/stripe-webhook/route.ts");
  const checkout = read("../app/api/checkout/route.ts");
  const snapshot = read("../app/api/snapshot-capture/route.ts");

  it("checkout copies the browser's match keys into Stripe metadata", () => {
    expect(checkout).toMatch(/metaMatch:\s*stripeMetaMatch\(metaMatchFromHeaders\(req\.headers/);
  });

  it("the webhook sends name and the checkout keys on both conversions", () => {
    const calls = webhook.split("await sendMetaConversion({").slice(1).map((c) => c.slice(0, c.indexOf("});")));
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(call).toMatch(/\bemail\b/);
      expect(call).toContain("externalId: uid");
      expect(call).toMatch(/\bname\b/);
    }
    expect(calls[0]).toContain("...metaMatchFromStripe(session.metadata)");
    expect(webhook).toContain("metaMatchFromStripe(sub.metadata)");
    expect(calls[1]).toMatch(/\bfbp\b/);
    expect(calls[1]).toMatch(/\bfbc\b/);
  });

  it("Lead sends the first name and the request's match keys", () => {
    const call = snapshot.slice(snapshot.indexOf("await sendMetaConversion({"));
    expect(call.slice(0, call.indexOf("});"))).toMatch(/name: cleanFirst[\s\S]*metaMatchFromHeaders\(req\.headers/);
  });
});
