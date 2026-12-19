// first_session_complete: the member milestone for the first finished workout.
// Funnel POST and Meta pixel each fire at most once per uid (2026-10-02).

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ALL_FUNNEL_EVENTS,
  FIRST_SESSION_COMPLETE,
  buildFunnelEventDoc,
  canonicalFunnelEvent,
  fireFirstSessionComplete,
  firstSessionCompleteKey,
  isAlreadyExistsError,
  isFirstSessionJustFinished,
  isOncePerUidFunnelEvent,
  memoryFunnelStorage,
  onceFunnelDocId,
  type FunnelEventPayload,
} from "./funnelEvents";
import {
  deliverFirstSessionComplete,
  firstSessionPixelEventId,
  markMetaPixelReady,
  trackFirstSessionComplete,
} from "./metaPixel";
import { hasMetaEvent, type MetaEventStorage } from "./metaEvents";

const UID = "uidAbc123XYZ0000000000000001";
const OTHER_UID = "uidAbc123XYZ0000000000000002";
const FIXED_TS = "2026-10-02T22:00:00.000Z";
const PIXEL_ID = "892628893719700";

function memory(): MetaEventStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

describe("first_session_complete funnel event", () => {
  it("is on the allowlist the route checks", () => {
    expect(FIRST_SESSION_COMPLETE).toBe("first_session_complete");
    expect(ALL_FUNNEL_EVENTS).toContain("first_session_complete");
    expect(canonicalFunnelEvent("first_session_complete")).toBe("first_session_complete");
    const doc = buildFunnelEventDoc({
      event: "first_session_complete",
      source: "direct",
      ts: FIXED_TS,
      uid: UID,
    });
    expect(doc).toEqual({ event: "first_session_complete", source: "direct", ts: FIXED_TS, uid: UID });
  });

  it("fires only when the save flips the first session to finished", () => {
    expect(isFirstSessionJustFinished({ finished: true, flipped: true, sessionOne: true })).toBe(true);
    expect(isFirstSessionJustFinished({ finished: true, flipped: false, sessionOne: true })).toBe(false);
    expect(isFirstSessionJustFinished({ finished: false, flipped: true, sessionOne: true })).toBe(false);
    expect(isFirstSessionJustFinished({ finished: true, flipped: true, sessionOne: false })).toBe(false);
    expect(isFirstSessionJustFinished({ finished: false, flipped: false, sessionOne: false })).toBe(false);
  });
});

describe("first_session_complete client guard", () => {
  function fire(uid: string | null, local: ReturnType<typeof memoryFunnelStorage>, sent: FunnelEventPayload[]) {
    return fireFirstSessionComplete(uid, {
      local,
      // A fresh session store each call: a new tab or a later visit.
      storage: memoryFunnelStorage(),
      anonStorage: memoryFunnelStorage(),
      search: "",
      now: () => FIXED_TS,
      send: (payload) => {
        sent.push(payload);
      },
    });
  }

  it("posts once per uid, even from a new tab", () => {
    const local = memoryFunnelStorage();
    const sent: FunnelEventPayload[] = [];
    const first = fire(UID, local, sent);
    expect(first?.event).toBe("first_session_complete");
    expect(first?.uid).toBe(UID);
    expect(local.getItem(firstSessionCompleteKey(UID))).toBe(FIXED_TS);
    expect(fire(UID, local, sent)).toBeNull();
    expect(fire(UID, local, sent)).toBeNull();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ event: "first_session_complete", uid: UID, ts: FIXED_TS });
  });

  it("keys the guard by uid, so another member on the same device still counts", () => {
    const local = memoryFunnelStorage();
    const sent: FunnelEventPayload[] = [];
    fire(UID, local, sent);
    fire(OTHER_UID, local, sent);
    expect(sent.map((p) => p.uid)).toEqual([UID, OTHER_UID]);
    expect(firstSessionCompleteKey(UID)).toBe(`sfy_first_session_${UID}`);
  });

  it("does nothing without a safe uid and never throws", () => {
    const local = memoryFunnelStorage();
    const sent: FunnelEventPayload[] = [];
    expect(fire(null, local, sent)).toBeNull();
    expect(fire("", local, sent)).toBeNull();
    expect(fire("a/b/c/d/e/f", local, sent)).toBeNull();
    expect(sent).toHaveLength(0);
    const throwing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(() =>
      fireFirstSessionComplete(UID, { local: throwing, storage: memoryFunnelStorage(), send: () => undefined })
    ).not.toThrow();
  });
});

describe("first_session_complete server dedupe", () => {
  it("gives the event a fixed doc id per uid", () => {
    expect(onceFunnelDocId("first_session_complete", UID)).toBe(`first_session_complete_${UID}`);
    expect(onceFunnelDocId("first_session_complete", ` ${UID} `)).toBe(`first_session_complete_${UID}`);
    expect(onceFunnelDocId("first_session_complete", OTHER_UID)).not.toBe(
      onceFunnelDocId("first_session_complete", UID)
    );
  });

  it("returns null for other events and for an unsafe or missing uid", () => {
    expect(onceFunnelDocId("trial_started", UID)).toBeNull();
    expect(onceFunnelDocId("results_viewed", UID)).toBeNull();
    expect(onceFunnelDocId("first_session_complete", undefined)).toBeNull();
    expect(onceFunnelDocId("first_session_complete", "short")).toBeNull();
    expect(onceFunnelDocId("first_session_complete", "users/abc123456")).toBeNull();
    expect(onceFunnelDocId("first_session_complete", 12345678)).toBeNull();
    expect(isOncePerUidFunnelEvent("first_session_complete")).toBe(true);
    expect(isOncePerUidFunnelEvent("trial_started")).toBe(false);
  });

  it("recognizes create() on an existing doc from either SDK", () => {
    expect(isAlreadyExistsError({ code: 6 })).toBe(true);
    expect(isAlreadyExistsError({ code: "already-exists" })).toBe(true);
    expect(isAlreadyExistsError({ message: "6 ALREADY_EXISTS: Document already exists" })).toBe(true);
    expect(isAlreadyExistsError({ code: 7, message: "PERMISSION_DENIED" })).toBe(false);
    expect(isAlreadyExistsError(new Error("network"))).toBe(false);
    expect(isAlreadyExistsError(null)).toBe(false);
    expect(isAlreadyExistsError("ALREADY_EXISTS")).toBe(false);
  });
});

describe("FirstSessionComplete pixel", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends trackCustom with eventID FirstSession_<uid>, once per uid", () => {
    expect(firstSessionPixelEventId(UID)).toBe(`FirstSession_${UID}`);
    const storage = memory();
    const calls: unknown[][] = [];
    const deps = {
      pixelId: PIXEL_ID,
      storage,
      getFbq: () => (...args: unknown[]) => {
        calls.push(args);
      },
      schedule: () => undefined,
    };
    deliverFirstSessionComplete(UID, deps);
    deliverFirstSessionComplete(UID, deps);
    expect(calls).toEqual([
      ["trackCustom", "FirstSessionComplete", { content_name: "first_session" }, { eventID: `FirstSession_${UID}` }],
    ]);
    expect(hasMetaEvent(`FirstSession_${UID}`, storage)).toBe(true);

    deliverFirstSessionComplete(OTHER_UID, deps);
    expect(calls).toHaveLength(2);
    expect(calls[1][3]).toEqual({ eventID: `FirstSession_${OTHER_UID}` });
  });

  it("does not count the preload stub as a send, and retries until the pixel is live", () => {
    const storage = memory();
    const calls: unknown[][] = [];
    const queued: Array<() => void> = [];
    const stub = Object.assign((...args: unknown[]) => calls.push(args), { queue: [] as unknown[] });
    let fbq: ((...args: unknown[]) => void) | null = stub;
    const deps = {
      pixelId: PIXEL_ID,
      storage,
      getFbq: () => fbq,
      schedule: (fn: () => void) => {
        queued.push(fn);
      },
    };
    deliverFirstSessionComplete(UID, deps);
    expect(calls).toHaveLength(0);
    expect(hasMetaEvent(`FirstSession_${UID}`, storage)).toBe(false);
    expect(queued).toHaveLength(1);

    fbq = (...args: unknown[]) => calls.push(args);
    queued[0]();
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toBe("trackCustom");
    expect(hasMetaEvent(`FirstSession_${UID}`, storage)).toBe(true);
  });

  it("gives up after the retry budget and leaves the guard unset", () => {
    const storage = memory();
    let scheduled = 0;
    const queue: Array<() => void> = [];
    deliverFirstSessionComplete(UID, {
      pixelId: PIXEL_ID,
      storage,
      getFbq: () => null,
      schedule: (fn) => {
        scheduled += 1;
        queue.push(fn);
      },
    });
    while (queue.length) queue.shift()!();
    expect(scheduled).toBe(40);
    expect(hasMetaEvent(`FirstSession_${UID}`, storage)).toBe(false);
  });

  it("does not remember a send that threw, and no-ops without a uid or pixel id", () => {
    const storage = memory();
    deliverFirstSessionComplete(UID, {
      pixelId: PIXEL_ID,
      storage,
      getFbq: () => () => {
        throw new Error("blocked");
      },
      schedule: () => undefined,
    });
    expect(hasMetaEvent(`FirstSession_${UID}`, storage)).toBe(false);

    const calls: unknown[][] = [];
    const getFbq = () => (...args: unknown[]) => {
      calls.push(args);
    };
    deliverFirstSessionComplete(null, { pixelId: PIXEL_ID, storage, getFbq, schedule: () => undefined });
    deliverFirstSessionComplete("  ", { pixelId: PIXEL_ID, storage, getFbq, schedule: () => undefined });
    deliverFirstSessionComplete(UID, { pixelId: undefined, storage, getFbq, schedule: () => undefined });
    expect(calls).toHaveLength(0);
  });

  it("waits for markMetaPixelReady and guards in localStorage", () => {
    const previous = process.env.NEXT_PUBLIC_META_PIXEL_ID;
    process.env.NEXT_PUBLIC_META_PIXEL_ID = PIXEL_ID;
    const calls: unknown[][] = [];
    const fbq = Object.assign((...args: unknown[]) => calls.push(args), {
      callMethod: (...args: unknown[]) => calls.push(args),
      queue: [] as unknown[],
    });
    const timers: Array<() => void> = [];
    const local = memory();
    const session = memory();
    vi.stubGlobal("window", {
      fbq,
      localStorage: local,
      sessionStorage: session,
      setTimeout: (fn: () => void) => {
        timers.push(fn);
        return 0;
      },
    });
    try {
      trackFirstSessionComplete(UID);
      expect(calls).toHaveLength(0);
      expect(timers).toHaveLength(1);
      markMetaPixelReady();
      timers.shift()!();
      expect(calls).toEqual([
        ["trackCustom", "FirstSessionComplete", { content_name: "first_session" }, { eventID: `FirstSession_${UID}` }],
      ]);
      expect(local.map.get("sfy_meta_fired")).toContain(`FirstSession_${UID}`);
      expect(session.map.size).toBe(0);

      trackFirstSessionComplete(UID);
      expect(calls).toHaveLength(1);
    } finally {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_META_PIXEL_ID;
      else process.env.NEXT_PUBLIC_META_PIXEL_ID = previous;
    }
  });
});
