import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SNAPSHOT_EVENTS } from "./snapshotHandoff";
import {
  ALL_FUNNEL_EVENTS,
  CHECKOUT_FUNNEL_EVENTS,
  FUNNEL_COLLECTION,
  FUNNEL_COMPOSITE_INDEXES,
  FUNNEL_EVENTS,
  SNAPSHOT_PATH_EVENTS,
  SNAPSHOT_PROGRESS_EVENTS,
  canonicalFunnelEvent,
  captureFunnelSource,
  captureSnapshotArrivalSource,
  fireFunnelEvent,
  funnelIdentityStitchDoc,
  getOrCreateAnonId,
  memoryFunnelStorage,
  readFunnelUid,
  stitchFunnelAnonToUid,
  newlyAnsweredOnboardingQuestions,
  normalizeFunnelSource,
  recordFunnelEvent,
  resolveFunnelSource,
  runFunnelPath,
  sourceForPricingTap,
  tallyFunnelEvents,
} from "./funnelEvents";

const SNAPSHOT_PAGE = readFileSync(new URL("../app/snapshot/page.tsx", import.meta.url), "utf8");
const FUNNEL_LANDING = readFileSync(new URL("../components/FunnelLanding.tsx", import.meta.url), "utf8");
const FUNNEL_ROUTE = readFileSync(new URL("../app/api/funnel-event/route.ts", import.meta.url), "utf8");
const CAPTURE_ROUTE = readFileSync(new URL("../app/api/snapshot-capture/route.ts", import.meta.url), "utf8");
const PRICING_BUTTON = readFileSync(new URL("../components/SubscribeButton.tsx", import.meta.url), "utf8");
const ONBOARDING_PAGE = readFileSync(new URL("../app/onboarding/page.tsx", import.meta.url), "utf8");
const WELCOME_PAGE = readFileSync(new URL("../app/welcome/page.tsx", import.meta.url), "utf8");
const INDEXES = JSON.parse(
  readFileSync(new URL("../../firestore.indexes.json", import.meta.url), "utf8")
) as {
  indexes: Array<{
    collectionGroup: string;
    queryScope: string;
    fields: Array<{ fieldPath: string; order: string }>;
  }>;
};

const FIXED_TS = "2026-09-16T12:00:00.000Z";

describe("funnel source normalization", () => {
  it("prefers ?source= over utm_source and maps the allowlist", () => {
    expect(resolveFunnelSource("?source=fb&utm_source=email")).toBe("fb");
    expect(resolveFunnelSource("?utm_source=ig")).toBe("ig");
    expect(normalizeFunnelSource("facebook")).toBe("fb");
    expect(normalizeFunnelSource("instagram")).toBe("ig");
    expect(normalizeFunnelSource("newsletter")).toBe("email");
    expect(normalizeFunnelSource("other")).toBe("other");
    expect(normalizeFunnelSource("snapshot")).toBe("snapshot");
    expect(normalizeFunnelSource("pricing")).toBe("pricing");
    expect(normalizeFunnelSource("week1")).toBe("week1");
  });

  it("keeps fb, ig, and email on a pricing tap, and tags everything else pricing", () => {
    expect(sourceForPricingTap("?source=fb")).toBe("fb");
    expect(sourceForPricingTap("?utm_source=ig")).toBe("ig");
    expect(sourceForPricingTap("?source=email")).toBe("email");
    expect(sourceForPricingTap("?source=newsletter")).toBe("email");
    expect(sourceForPricingTap("")).toBe("pricing");
    expect(sourceForPricingTap("?source=direct")).toBe("pricing");
    expect(sourceForPricingTap("?source=other")).toBe("pricing");
    expect(sourceForPricingTap("?source=snapshot")).toBe("pricing");
    expect(sourceForPricingTap("", "fb")).toBe("fb");
    expect(sourceForPricingTap("", "snapshot")).toBe("pricing");
    expect(sourceForPricingTap("?source=ig", "snapshot")).toBe("ig");
  });

  it("maps missing, empty, and unknown values to direct", () => {
    expect(resolveFunnelSource("")).toBe("direct");
    expect(resolveFunnelSource("?source=")).toBe("direct");
    expect(resolveFunnelSource("?utm_source=")).toBe("direct");
    expect(normalizeFunnelSource("tiktok")).toBe("direct");
    expect(normalizeFunnelSource("  ")).toBe("direct");
    expect(normalizeFunnelSource(null)).toBe("direct");
  });

  it("persists the landing source so a later empty URL keeps it", () => {
    const storage = memoryFunnelStorage();
    expect(captureFunnelSource("?source=fb", storage)).toBe("fb");
    expect(resolveFunnelSource("", storage.getItem("sfy_funnel_source"))).toBe("fb");
    expect(captureFunnelSource("", storage)).toBe("fb");
  });
});

describe("Ticket 7 funnel path", () => {
  it("one run fires all four events in order for ?source=fb", () => {
    const events = runFunnelPath({
      search: "?source=fb",
      extras: { score: 72, weakArea: "Dead hang" },
      now: () => FIXED_TS,
    });
    expect(events.map((e) => e.event)).toEqual([...SNAPSHOT_PATH_EVENTS]);
    expect(events.every((e) => e.source === "fb")).toBe(true);
    expect(events.every((e) => e.ts === FIXED_TS)).toBe(true);
    expect(events[0]?.score).toBe(72);
    expect(events[0]?.weakArea).toBe("Dead hang");
    expect(events[0]?.sessionId).toBeTruthy();
    expect(new Set(events.map((e) => e.sessionId)).size).toBe(1);
  });

  it("bare /snapshot is source=direct and still fires all four once", () => {
    const storage = memoryFunnelStorage();
    const events = runFunnelPath({
      search: "",
      storage,
      extras: { score: 61, weakArea: "Single-leg balance" },
      now: () => FIXED_TS,
    });
    expect(events.map((e) => e.event)).toEqual([...SNAPSHOT_PATH_EVENTS]);
    expect(events.every((e) => e.source === "direct")).toBe(true);

    const again = recordFunnelEvent({
      name: "results_viewed",
      search: "",
      storage,
      now: () => FIXED_TS,
    });
    expect(again).toBeNull();
  });

  it("aliases snapshot_trial_click and snapshot_results_view onto the Ticket 7 names", () => {
    expect(canonicalFunnelEvent(SNAPSHOT_EVENTS.trialClick)).toBe("trial_cta_clicked");
    expect(canonicalFunnelEvent(SNAPSHOT_EVENTS.resultsView)).toBe("results_viewed");
    expect(canonicalFunnelEvent(SNAPSHOT_EVENTS.saveBaselineSubmit)).toBeNull();
    expect(canonicalFunnelEvent("email_submitted")).toBe("email_submitted");
    expect(canonicalFunnelEvent("trial_cta_viewed")).toBe("trial_cta_viewed");
  });

  it("keeps source=fb on post-submit events after the query string is gone", () => {
    const storage = memoryFunnelStorage();
    captureFunnelSource("?source=fb", storage);
    const viewed = recordFunnelEvent({
      name: "results_viewed",
      search: "?source=fb",
      storage,
      now: () => FIXED_TS,
    });
    const clicked = recordFunnelEvent({
      name: "snapshot_trial_click",
      search: "",
      storage,
      extras: { score: 72, weakArea: "Dead hang" },
      now: () => FIXED_TS,
    });
    expect(viewed?.source).toBe("fb");
    expect(clicked?.event).toBe("trial_cta_clicked");
    expect(clicked?.source).toBe("fb");
  });
});

describe("funnel analytics soft-fail", () => {
  it("does not throw when the send path throws, so Save/trial can still complete", () => {
    const storage = memoryFunnelStorage();
    let saveCompleted = false;
    let trialCompleted = false;

    expect(() => {
      fireFunnelEvent(
        "results_viewed",
        { score: 72 },
        { storage, search: "?source=fb", send: () => { throw new Error("analytics down"); }, now: () => FIXED_TS }
      );
      saveCompleted = true;
      fireFunnelEvent(
        "email_submitted",
        { score: 72 },
        { storage, search: "?source=fb", send: () => Promise.reject(new Error("network")), now: () => FIXED_TS }
      );
      trialCompleted = true;
    }).not.toThrow();

    expect(saveCompleted).toBe(true);
    expect(trialCompleted).toBe(true);
  });

  it("still records later events in order after a failed send", () => {
    const storage = memoryFunnelStorage();
    const sent: string[] = [];
    const send = (payload: { event: string }) => {
      if (payload.event === "email_submitted") throw new Error("store failed");
      sent.push(payload.event);
    };
    for (const name of FUNNEL_EVENTS) {
      fireFunnelEvent(name, { score: 70 }, { storage, search: "?source=ig", send, now: () => FIXED_TS });
    }
    expect(sent).toEqual([
      "results_viewed",
      "trial_cta_viewed",
      "trial_cta_clicked",
      "snapshot_view",
      "snapshot_started",
      "snapshot_age_done",
      "snapshot_test_done",
    ]);
    expect(JSON.parse(storage.getItem("sfy_funnel_fired") || "[]")).toEqual([...FUNNEL_EVENTS]);
  });
});

describe("weekly event × source counts", () => {
  it("buckets one week and ignores rows outside it", () => {
    const counts = tallyFunnelEvents(
      [
        { event: "results_viewed", source: "fb", ts: "2026-09-15T10:00:00.000Z" },
        { event: "email_submitted", source: "fb", ts: "2026-09-15T10:01:00.000Z" },
        { event: "snapshot_trial_click", source: "facebook", ts: "2026-09-16T09:00:00.000Z" },
        { event: "results_viewed", source: "direct", ts: "2026-09-14T23:59:59.000Z" },
        { event: "results_viewed", source: "ig", ts: "2026-09-22T00:00:00.000Z" },
      ],
      { startIso: "2026-09-15T00:00:00.000Z", endIso: "2026-09-22T00:00:00.000Z" }
    );
    expect(counts.results_viewed.fb).toBe(1);
    expect(counts.email_submitted.fb).toBe(1);
    expect(counts.trial_cta_clicked.fb).toBe(1);
    expect(counts.results_viewed.direct).toBe(0);
    expect(counts.results_viewed.ig).toBe(0);
  });

  it("declares source+ts and event+ts composites matching Elli's weekly filters", () => {
    const funnel = INDEXES.indexes.filter((i) => i.collectionGroup === FUNNEL_COLLECTION);
    expect(funnel).toEqual([
      {
        collectionGroup: "funnel_events",
        queryScope: "COLLECTION",
        fields: [
          { fieldPath: "source", order: "ASCENDING" },
          { fieldPath: "ts", order: "ASCENDING" },
        ],
      },
      {
        collectionGroup: "funnel_events",
        queryScope: "COLLECTION",
        fields: [
          { fieldPath: "event", order: "ASCENDING" },
          { fieldPath: "ts", order: "ASCENDING" },
        ],
      },
    ]);
    expect(FUNNEL_COMPOSITE_INDEXES).toEqual([
      { collectionGroup: "funnel_events", fields: ["source", "ts"] },
      { collectionGroup: "funnel_events", fields: ["event", "ts"] },
    ]);
    const firebaseJson = JSON.parse(readFileSync(new URL("../../firebase.json", import.meta.url), "utf8"));
    expect(firebaseJson.firestore.indexes).toBe("firestore.indexes.json");
  });
});

describe("checkout funnel events", () => {
  it("keeps the Snapshot four untouched and adds the checkout steps beside them", () => {
    expect([...SNAPSHOT_PATH_EVENTS]).toEqual([
      "results_viewed",
      "email_submitted",
      "trial_cta_viewed",
      "trial_cta_clicked",
    ]);
    expect([...SNAPSHOT_PROGRESS_EVENTS]).toEqual([
      "snapshot_view",
      "snapshot_started",
      "snapshot_age_done",
      "snapshot_test_done",
    ]);
    expect(FUNNEL_EVENTS).toEqual([...SNAPSHOT_PATH_EVENTS, ...SNAPSHOT_PROGRESS_EVENTS]);
    expect([...CHECKOUT_FUNNEL_EVENTS]).toEqual([
      "landing_view",
      "trial_click",
      "onboarding_q1",
      "onboarding_q2",
      "onboarding_q3",
      "onboarding_q4",
      "onboarding_q5",
      "onboarding_q6",
      "reveal_viewed",
      "reveal_auth_open",
      "account_created",
      "reveal_auth_abandon",
      "checkout_started",
      "card_entered",
      "trial_started",
    ]);
    expect([...ALL_FUNNEL_EVENTS]).toEqual([...FUNNEL_EVENTS, ...CHECKOUT_FUNNEL_EVENTS, "first_session_complete"]);
  });

  it("records a pricing tap per plan and keeps the landing source", () => {
    const storage = memoryFunnelStorage();
    const monthly = recordFunnelEvent({
      name: "trial_click",
      search: "?source=ig",
      storage,
      extras: { plan: "monthly" },
      dedupe: "monthly",
      now: () => FIXED_TS,
    });
    const again = recordFunnelEvent({
      name: "trial_click",
      search: "",
      storage,
      extras: { plan: "monthly" },
      dedupe: "monthly",
      now: () => FIXED_TS,
    });
    const annual = recordFunnelEvent({
      name: "trial_click",
      search: "",
      storage,
      extras: { plan: "annual" },
      dedupe: "annual",
      now: () => FIXED_TS,
    });
    expect(monthly).toMatchObject({ event: "trial_click", source: "ig", plan: "monthly", ts: FIXED_TS });
    expect(again).toBeNull();
    expect(annual?.plan).toBe("annual");
    expect(annual?.source).toBe("ig");
  });

  it("drops a plan or question that is not on the allowlist", () => {
    const storage = memoryFunnelStorage();
    const payload = recordFunnelEvent({
      name: "checkout_started",
      search: "?source=email",
      storage,
      extras: { plan: "lifetime", question: "nickname" },
      now: () => FIXED_TS,
    });
    expect(payload?.plan).toBeUndefined();
    expect(payload?.question).toBeUndefined();
    expect(payload?.source).toBe("email");
  });

  it("maps the six quiz answers in order and ignores a field that was already known", () => {
    const first = newlyAnsweredOnboardingQuestions({}, { primaryGoal: "longevity", name: "Ada" });
    expect(first).toEqual([{ event: "onboarding_q1", question: "primaryGoal" }]);
    const rest = newlyAnsweredOnboardingQuestions(
      { primaryGoal: "longevity", ageBand: "45-64" },
      {
        primaryGoal: "longevity",
        trainingStatus: "light",
        ageBand: "45-64",
        dietaryPreference: "vegan",
        timeTier: "efficient",
        equipmentTier: "home_basic",
      }
    );
    expect(rest.map((row) => row.event)).toEqual([
      "onboarding_q2",
      "onboarding_q4",
      "onboarding_q5",
      "onboarding_q6",
    ]);
  });

  it("counts the new events in the same weekly source buckets", () => {
    const counts = tallyFunnelEvents(
      [
        { event: "trial_click", source: "fb", ts: "2026-09-16T00:00:00.000Z" },
        { event: "onboarding_q1", source: "fb", ts: "2026-09-16T00:01:00.000Z" },
        { event: "reveal_viewed", source: "ig", ts: "2026-09-16T00:02:00.000Z" },
        { event: "trial_started", source: "direct", ts: "2026-09-14T00:00:00.000Z" },
      ],
      { startIso: "2026-09-15T00:00:00.000Z", endIso: "2026-09-22T00:00:00.000Z" }
    );
    expect(counts.trial_click.fb).toBe(1);
    expect(counts.onboarding_q1.fb).toBe(1);
    expect(counts.reveal_viewed.ig).toBe(1);
    expect(counts.trial_started.direct).toBe(0);
    expect(counts.checkout_started.email).toBe(0);
  });

  it("fires the pricing tap before auth, and checkout_started only after a Stripe URL", () => {
    const tap = PRICING_BUTTON.indexOf('fireFunnelEvent("trial_click"');
    const auth = PRICING_BUTTON.indexOf("if (!user)");
    const urlGate = PRICING_BUTTON.indexOf("!data.url");
    const started = PRICING_BUTTON.indexOf('fireFunnelEvent("checkout_started"');
    const pixel = PRICING_BUTTON.indexOf('trackMetaEvent("InitiateCheckout"');
    expect(tap).toBeGreaterThan(-1);
    expect(auth).toBeGreaterThan(tap);
    expect(urlGate).toBeGreaterThan(auth);
    expect(started).toBeGreaterThan(urlGate);
    expect(pixel).toBeGreaterThan(started);
    expect(PRICING_BUTTON).not.toContain('trackMetaEvent("StartTrial"');
    expect(PRICING_BUTTON).not.toContain('trackMetaEvent("Purchase"');
  });

  it("fires q1-q6 from the quiz and the coach, and reveal_viewed when the plan is shown", () => {
    expect(ONBOARDING_PAGE).toContain("newlyAnsweredOnboardingQuestions");
    const coach = ONBOARDING_PAGE.indexOf("async (history: ChatMsg[]");
    const pick = ONBOARDING_PAGE.indexOf('const pick = (key: ChoiceStep["key"]');
    expect(coach).toBeGreaterThan(-1);
    expect(pick).toBeGreaterThan(coach);
    expect(ONBOARDING_PAGE.indexOf("newlyAnsweredOnboardingQuestions", coach)).toBeLessThan(pick);
    expect(ONBOARDING_PAGE.indexOf("newlyAnsweredOnboardingQuestions", pick)).toBeGreaterThan(pick);
    expect(ONBOARDING_PAGE).toContain('fireFunnelEvent("reveal_viewed"');
    expect(ONBOARDING_PAGE).not.toMatch(/await fireFunnelEvent/);
  });

  it("records the Stripe return on /welcome, and trial_started only after a trialing confirm", () => {
    const landed = WELCOME_PAGE.indexOf('fireFunnelEvent("card_entered"');
    const ok = WELCOME_PAGE.indexOf("!res.ok || !data.ok");
    const trialGate = WELCOME_PAGE.indexOf('data.subscriptionStatus === "trialing"');
    const started = WELCOME_PAGE.indexOf('fireFunnelEvent("trial_started"');
    const pixel = WELCOME_PAGE.indexOf("trackVerifiedMetaCheckout({");
    expect(landed).toBeGreaterThan(-1);
    expect(ok).toBeGreaterThan(landed);
    expect(trialGate).toBeGreaterThan(ok);
    expect(started).toBeGreaterThan(trialGate);
    expect(pixel).toBeGreaterThan(started);
    expect(WELCOME_PAGE).not.toMatch(/trackMetaEvent\(|InitiateCheckout|StartTrial|Purchase/);
  });

  it("persists plan and question on the existing funnel_events write", () => {
    expect(FUNNEL_ROUTE).toContain("plan: body.plan");
    expect(FUNNEL_ROUTE).toContain("question: body.question");
    expect(FUNNEL_ROUTE).toContain("anonId: body.anonId");
    expect(FUNNEL_ROUTE).toContain("uid: body.uid");
    expect(FUNNEL_ROUTE).toContain("method: body.method");
    expect(FUNNEL_ROUTE).toContain("funnelIdentityStitchDoc");
    expect(FUNNEL_ROUTE).toContain("FUNNEL_COLLECTION");
  });

  it("stamps a guest anon id on question events and stitches it to a uid at auth", () => {
    const local = memoryFunnelStorage();
    const session = memoryFunnelStorage();
    const anonId = getOrCreateAnonId(local);
    expect(anonId.length).toBeGreaterThanOrEqual(8);
    expect(getOrCreateAnonId(local)).toBe(anonId);
    expect(local.getItem("sfy_funnel_anon")).toBe(anonId);

    const q1 = recordFunnelEvent({
      name: "onboarding_q1",
      search: "?source=pricing",
      storage: session,
      extras: { question: "primaryGoal" },
      anonId,
      now: () => FIXED_TS,
    });
    expect(q1).toMatchObject({
      event: "onboarding_q1",
      question: "primaryGoal",
      anonId,
      source: "pricing",
    });
    expect(q1?.uid).toBeUndefined();

    const reveal = recordFunnelEvent({
      name: "reveal_viewed",
      search: "",
      storage: session,
      anonId,
      now: () => FIXED_TS,
    });
    expect(reveal?.anonId).toBe(anonId);

    const uid = "memberUid1234567890";
    stitchFunnelAnonToUid(uid, local);
    expect(readFunnelUid(local)).toBe(uid);
    expect(funnelIdentityStitchDoc({ anonId, uid, ts: FIXED_TS })).toEqual({
      event: "identity_stitch",
      anonId,
      uid,
      ts: FIXED_TS,
    });
    expect(funnelIdentityStitchDoc({ anonId: "nope", uid })).toBeNull();

    const created = recordFunnelEvent({
      name: "account_created",
      search: "",
      storage: session,
      extras: { method: "google" },
      anonId,
      uid,
      now: () => FIXED_TS,
    });
    expect(created).toMatchObject({ event: "account_created", method: "google", anonId, uid });

    const email = recordFunnelEvent({
      name: "account_created",
      search: "",
      storage: memoryFunnelStorage(),
      extras: { method: "sms" },
      anonId,
      uid,
      now: () => FIXED_TS,
    });
    expect(email?.method).toBeUndefined();
    expect(email?.event).toBe("account_created");

    const open = recordFunnelEvent({
      name: "reveal_auth_open",
      search: "",
      storage: memoryFunnelStorage(),
      anonId,
      now: () => FIXED_TS,
    });
    expect(open?.event).toBe("reveal_auth_open");
    expect(open?.anonId).toBe(anonId);
  });
});

describe("snapshot page + storage wiring", () => {
  it("stores the three progress names and five test rows with skips marked", () => {
    expect(canonicalFunnelEvent("snapshot_started")).toBe("snapshot_started");
    expect(canonicalFunnelEvent("snapshot_age_done")).toBe("snapshot_age_done");
    expect(canonicalFunnelEvent("snapshot_test_done")).toBe("snapshot_test_done");
    expect(canonicalFunnelEvent("not_a_real_event")).toBeNull();
    expect(FUNNEL_ROUTE).toContain('error: "unknown_event"');
    expect(FUNNEL_ROUTE).toContain("test: body.test");
    expect(FUNNEL_ROUTE).toContain("skipped: body.skipped");

    const storage = memoryFunnelStorage();
    const started = recordFunnelEvent({
      name: "snapshot_started",
      search: "?source=fb",
      storage,
      now: () => FIXED_TS,
    });
    const age = recordFunnelEvent({
      name: "snapshot_age_done",
      search: "",
      storage,
      now: () => FIXED_TS,
    });
    const keys = ["balanceSeconds", "floorSitRise", "deadHangSeconds", "chairStandSeconds", "reactionMs"];
    const tests = keys.map((key, i) =>
      recordFunnelEvent({
        name: "snapshot_test_done",
        search: "",
        storage,
        extras: { test: key, skipped: i === 1 },
        dedupe: key,
        now: () => FIXED_TS,
      })
    );
    expect(started?.event).toBe("snapshot_started");
    expect(age?.event).toBe("snapshot_age_done");
    expect(recordFunnelEvent({ name: "snapshot_started", search: "", storage, now: () => FIXED_TS })).toBeNull();
    expect(tests.map((row) => row?.test)).toEqual(keys);
    expect(tests[1]?.skipped).toBe(true);
    expect(tests[0]?.skipped).toBe(false);
    expect(
      recordFunnelEvent({
        name: "snapshot_test_done",
        search: "",
        storage,
        extras: { test: "balanceSeconds", skipped: true },
        dedupe: "balanceSeconds",
        now: () => FIXED_TS,
      })
    ).toBeNull();
    expect(
      recordFunnelEvent({
        name: "snapshot_test_done",
        search: "",
        storage,
        extras: { test: "not-a-test", skipped: false },
        dedupe: "not-a-test",
        now: () => FIXED_TS,
      })?.test
    ).toBeUndefined();

    expect(SNAPSHOT_PAGE).toContain('fireFunnelEvent("snapshot_started"');
    expect(SNAPSHOT_PAGE).toContain('fireFunnelEvent("snapshot_age_done"');
    expect(SNAPSHOT_PAGE).toContain('fireFunnelEvent("snapshot_test_done"');
    expect(SNAPSHOT_PAGE).toContain("dedupe: test.key");
    const build = SNAPSHOT_PAGE.slice(SNAPSHOT_PAGE.indexOf("async function buildPlan"));
    expect(build.indexOf("SNAPSHOT_EVENTS.trialClick")).toBeGreaterThan(-1);
    expect(build.indexOf("SNAPSHOT_EVENTS.trialClick")).toBeLessThan(build.indexOf("router.push"));
    expect(build).not.toMatch(/await fireFunnelEvent/);
  });

  it("records snapshot_view once for a bare /snapshot arrival and keeps UTM arrivals", () => {
    // A page view is not snapshot_started. That name fires only from the Start tap.
    const intro = SNAPSHOT_PAGE.slice(SNAPSHOT_PAGE.indexOf('stage === "intro"'), SNAPSHOT_PAGE.indexOf('stage === "age"'));
    expect(intro).toContain('fireFunnelEvent("snapshot_started")');
    expect(intro).not.toContain("snapshot_view");
    expect(FUNNEL_LANDING).toContain('fireFunnelEvent("snapshot_view"');
    expect(FUNNEL_LANDING).toContain('"/snapshot"');
    expect(SNAPSHOT_PAGE).toContain("captureSnapshotArrivalSource");

    const bare = memoryFunnelStorage();
    expect(captureSnapshotArrivalSource("", bare)).toBe("snapshot_direct");
    const view = recordFunnelEvent({
      name: "snapshot_view",
      search: "",
      storage: bare,
      extras: { path: "/snapshot" },
      now: () => FIXED_TS,
    });
    expect(view).toMatchObject({
      event: "snapshot_view",
      source: "snapshot_direct",
      path: "/snapshot",
      ts: FIXED_TS,
    });
    expect(
      recordFunnelEvent({
        name: "snapshot_view",
        search: "",
        storage: bare,
        extras: { path: "/snapshot" },
        now: () => FIXED_TS,
      })
    ).toBeNull();

    const tagged = memoryFunnelStorage();
    expect(captureSnapshotArrivalSource("?utm_source=ig&utm_campaign=spring", tagged)).toBe("ig");
    expect(
      recordFunnelEvent({
        name: "snapshot_view",
        search: "?utm_source=ig&utm_campaign=spring",
        storage: tagged,
        extras: { path: "/snapshot" },
        now: () => FIXED_TS,
      })
    ).toMatchObject({
      event: "snapshot_view",
      source: "ig",
      utm_source: "ig",
      utm_campaign: "spring",
      path: "/snapshot",
    });

    const campaignOnly = memoryFunnelStorage();
    expect(captureSnapshotArrivalSource("?utm_campaign=print_ad", campaignOnly)).toBe("direct");
    expect(
      recordFunnelEvent({
        name: "snapshot_view",
        search: "?utm_campaign=print_ad",
        storage: campaignOnly,
        extras: { path: "/snapshot" },
        now: () => FIXED_TS,
      })
    ).toMatchObject({ source: "direct", utm_campaign: "print_ad" });
  });

  it("captures source on mount and fires the four Ticket 7 events on the results path", () => {
    expect(SNAPSHOT_PAGE).toContain("captureSnapshotArrivalSource");
    expect(SNAPSHOT_PAGE).toContain("fireFunnelEvent");
    expect(SNAPSHOT_PAGE).toContain('fireFunnelEvent("email_submitted"');
    expect(SNAPSHOT_PAGE).not.toContain('fireFunnelEvent("trial_cta_viewed"');
    expect(SNAPSHOT_PAGE).toContain("snapshotOnboardingHref");
    expect(SNAPSHOT_PAGE).toContain("SNAPSHOT_EVENTS.resultsView");
    expect(SNAPSHOT_PAGE).not.toMatch(/await fireFunnelEvent/);
  });

  it("fires email_submitted only after a successful capture, not on the attempt", () => {
    const sendResults = SNAPSHOT_PAGE.slice(
      SNAPSHOT_PAGE.indexOf("async function sendResults"),
      SNAPSHOT_PAGE.indexOf("function startProgram")
    );
    expect(sendResults).toMatch(/if \(!res\.ok\) throw[\s\S]*setEmailSent\(true\)[\s\S]*fireFunnelEvent\("email_submitted"/);
    expect(sendResults.indexOf("setEmailSent(true)")).toBeLessThan(sendResults.indexOf('fireFunnelEvent("email_submitted"'));
    expect(sendResults.indexOf("SNAPSHOT_EVENTS.saveBaselineSubmit")).toBeLessThan(sendResults.indexOf("setEmailSent(true)"));
  });

  it("keeps email_submitted after a successful capture, and does not wait on email for the plan button", () => {
    const sendResults = SNAPSHOT_PAGE.slice(
      SNAPSHOT_PAGE.indexOf("async function sendResults"),
      SNAPSHOT_PAGE.indexOf("async function buildPlan")
    );
    expect(sendResults.indexOf("setEmailSent(true)")).toBeLessThan(sendResults.indexOf('fireFunnelEvent("email_submitted"'));
    expect(SNAPSHOT_PAGE).toContain("snapshotOnboardingHref");
    expect(SNAPSHOT_PAGE).not.toContain('router.push("/pricing")');
  });

  it("stores in Firestore funnel_events and never 500s the client", () => {
    expect(FUNNEL_ROUTE).toContain(`FUNNEL_COLLECTION`);
    expect(FUNNEL_ROUTE).toContain('collection(db, FUNNEL_COLLECTION)');
    expect(FUNNEL_ROUTE).toContain("getAdminDb");
    expect(FUNNEL_ROUTE).toMatch(/return NextResponse\.json\(\{ ok: true, stored: false \}\)/);
    expect(FUNNEL_ROUTE).not.toMatch(/status:\s*500/);
    expect(FUNNEL_COLLECTION).toBe("funnel_events");
    expect(CAPTURE_ROUTE).toContain('collection(db, "leads")');
  });
});
