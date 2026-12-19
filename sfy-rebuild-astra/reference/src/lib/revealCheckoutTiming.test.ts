import { afterEach, describe, expect, it, vi } from "vitest";
import { runRevealCheckout } from "./checkoutPlan";

vi.mock("@/lib/firebaseAdmin", () => ({
  getAdminAuth: () => ({
    verifyIdToken: async (token: string) => {
      if (token !== "timing-token") throw new Error("invalid");
      return { uid: "member-1" };
    },
  }),
  getAdminDb: () => null,
}));

afterEach(() => {
  vi.useRealTimers();
});

describe("Starting… timing with Stripe mocked", () => {
  it("times the client overlap and a cold vs warm checkout route, without calling Stripe", async () => {
    vi.resetModules();
    process.env.STRIPE_SECRET_KEY = "sk_test_placeholder";
    process.env.STRIPE_MONTHLY_PRICE_ID = "price_monthly_test";
    process.env.STRIPE_ANNUAL_PRICE_ID = "price_annual_test";
    process.env.STRIPE_22WEEK_PRICE_ID = "price_22week_test";
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";

    const importStart = performance.now();
    const route = await import("../app/api/checkout/route");
    const stripeMod = await import("./stripe");
    const coldImportMs = performance.now() - importStart;

    const seen: { price?: string; plan?: string; uid?: string }[] = [];
    stripeMod.stripe.checkout.sessions.create = (async (params: {
      line_items?: { price?: string }[];
      metadata?: { plan?: string; uid?: string };
      client_reference_id?: string;
    }) => {
      seen.push({
        price: params.line_items?.[0]?.price,
        plan: params.metadata?.plan,
        uid: params.client_reference_id,
      });
      return { url: "https://checkout.stripe.com/c/pay/cs_test_mock" };
    }) as typeof stripeMod.stripe.checkout.sessions.create;

    async function hit(plan: string) {
      const req = { json: async () => ({ plan, idToken: "timing-token", email: "m@example.com", uid: "forged" }) };
      const t = performance.now();
      const res = await route.POST(req as never);
      const ms = performance.now() - t;
      const data = await res.json();
      return { ms, status: res.status, data };
    }

    const cold = await hit("monthly");
    const warmSamples: number[] = [];
    for (let i = 0; i < 30; i++) warmSamples.push((await hit("monthly")).ms);
    warmSamples.sort((a, b) => a - b);
    const warmMedianMs = warmSamples[Math.floor(warmSamples.length / 2)];

    // The client overlap is measured on a fake clock, not the wall clock.
    // The simulated save and checkout delays are the same as before (80 ms and
    // 200 ms); what changed is how the elapsed time is read. Real setTimeout
    // fires a hair early or late under CI load (79.4 ms for an 80 ms save,
    // 199.78 ms for a 200 ms checkout), which made this test flaky. With fake
    // timers the clock only moves when we advance it, so "Starting…" ends at
    // exactly the slower of the two, every run.
    async function timeClient(persistMs: number, postMs: number) {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
      try {
        const t0 = Date.now();
        let settledMs: number | null = null;
        const run = runRevealCheckout({
          plan: "monthly",
          email: "m@example.com",
          idToken: "timing-token",
          persist: () => new Promise((r) => setTimeout(r, persistMs)),
          post: () =>
            new Promise((r) =>
              setTimeout(() => r({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_mock" }), postMs),
            ),
        }).then((outcome) => {
          settledMs = Date.now() - t0;
          return outcome;
        });
        const slower = Math.max(persistMs, postMs);
        if (slower > 0) {
          // One millisecond before the slower step finishes, the button is
          // still waiting: the two steps overlap, neither is skipped.
          await vi.advanceTimersByTimeAsync(slower - 1);
          expect(settledMs, `settled before ${slower} ms`).toBeNull();
          await vi.advanceTimersByTimeAsync(1);
        } else {
          await vi.runAllTimersAsync();
        }
        const outcome = await run;
        expect(settledMs, "never settled").not.toBeNull();
        return { ms: settledMs as unknown as number, outcome };
      } finally {
        vi.useRealTimers();
      }
    }

    const clientInstant = await timeClient(0, 0);
    const clientCheckoutBound = await timeClient(0, 200);
    const clientSaveBound = await timeClient(80, 0);
    // Both slow at once: overlap means the slower of the two, not the sum.
    const clientBothSlow = await timeClient(80, 200);

    const summary = {
      coldImportMs: round(coldImportMs),
      coldHandlerMs: round(cold.ms),
      warmMedianMs: round(warmMedianMs),
      warmMinMs: round(warmSamples[0]),
      warmMaxMs: round(warmSamples[warmSamples.length - 1]),
      clientInstantMs: round(clientInstant.ms),
      clientWhenCheckoutIs200Ms: round(clientCheckoutBound.ms),
      clientWhenSaveIs80Ms: round(clientSaveBound.ms),
    };
    expect(summary.clientWhenCheckoutIs200Ms).toBeGreaterThanOrEqual(200);
    expect(cold.status).toBe(200);
    expect(cold.data.url).toBe("https://checkout.stripe.com/c/pay/cs_test_mock");
    expect(seen[0]).toEqual({ price: "price_monthly_test", plan: "monthly", uid: "member-1" });
    expect(seen.every((s) => s.price === "price_monthly_test" && s.plan === "monthly" && s.uid === "member-1")).toBe(true);
    expect(clientInstant.outcome).toEqual({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_mock" });
    expect(clientCheckoutBound.ms).toBeGreaterThanOrEqual(200);
    expect(clientCheckoutBound.ms).toBeLessThan(400);
    expect(clientCheckoutBound.ms).toBe(200);
    // On the fake clock the 80 ms save is exactly 80 ms, so the floor is back
    // to the simulated delay itself (it was loosened to 70 for wall-clock jitter).
    expect(clientSaveBound.ms).toBeGreaterThanOrEqual(80);
    expect(clientSaveBound.ms).toBeLessThan(200);
    expect(clientSaveBound.ms).toBe(80);
    expect(clientBothSlow.ms).toBe(200);
    expect(clientBothSlow.outcome).toEqual({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_mock" });
    // Mocked handler is local overhead only. A real Stripe round trip is not in this number.
    expect(warmMedianMs).toBeLessThan(50);
    expect(cold.ms).toBeLessThan(200);
  });
});

function round(n: number) {
  return Math.round(n * 100) / 100;
}
