// Vercel Web Analytics forwarding for funnel events.
//
// The injected Vercel script reads window.va("event", { name, data }). Passing
// the event name as a bare string makes it post a body with no `en` field, and
// the /<base>/event ingest answers HTTP 400 "body must have required property
// 'en'". These tests lock the object shape so the console 400s stay fixed.

import { afterEach, describe, expect, it, vi } from "vitest";
import { ALL_FUNNEL_EVENTS, fireFunnelEvent, memoryFunnelStorage } from "./funnelEvents";

const FIXED_TS = "2026-10-02T17:15:00.000Z";

function stubBrowser() {
  const va = vi.fn();
  const fetchMock = vi.fn((_input: string, _init?: RequestInit) =>
    Promise.resolve(new Response(null, { status: 200 }))
  );
  vi.stubGlobal("window", { va, dispatchEvent: () => true, location: { search: "" } });
  vi.stubGlobal("fetch", fetchMock);
  return { va, fetchMock };
}

function fire(name: string) {
  return fireFunnelEvent(
    name,
    { score: 72, weakArea: "Dead hang" },
    {
      storage: memoryFunnelStorage(),
      anonStorage: memoryFunnelStorage(),
      search: "?source=fb",
      now: () => FIXED_TS,
    }
  );
}

describe("funnel events forwarded to Vercel Analytics", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("calls va with an { name, data } object so the ingest gets `en`", () => {
    const { va } = stubBrowser();
    const payload = fire("results_viewed");
    expect(payload?.event).toBe("results_viewed");
    expect(va).toHaveBeenCalledTimes(1);
    expect(va).toHaveBeenCalledWith(
      "event",
      expect.objectContaining({
        name: "results_viewed",
        data: expect.objectContaining({ source: "fb", score: 72, weakArea: "Dead hang" }),
      })
    );
  });

  it("never passes the event name as a bare string, for every funnel event", () => {
    for (const name of ALL_FUNNEL_EVENTS) {
      const { va } = stubBrowser();
      fire(name);
      expect(va).toHaveBeenCalledTimes(1);
      const [command, event] = va.mock.calls[0];
      expect(command).toBe("event");
      expect(typeof event).toBe("object");
      expect(event).toMatchObject({ name });
      vi.unstubAllGlobals();
    }
  });

  it("still posts the Firestore copy to /api/funnel-event", () => {
    const { fetchMock } = stubBrowser();
    fire("checkout_started");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/funnel-event");
  });
});
