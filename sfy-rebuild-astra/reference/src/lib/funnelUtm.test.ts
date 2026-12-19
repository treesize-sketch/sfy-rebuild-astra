// Campaign A attribution: utm_campaign and utm_content travel with source, and
// landing_view records the entry page once per session before Q1.

import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CHECKOUT_FUNNEL_EVENTS,
  FIRST_SESSION_COMPLETE,
  FUNNEL_UTM_CAMPAIGN_KEY,
  FUNNEL_UTM_CONTENT_KEY,
  FUNNEL_UTM_MEDIUM_KEY,
  FUNNEL_UTM_MAX,
  FUNNEL_UTM_SOURCE_KEY,
  LANDING_VIEW_PATHS,
  buildFunnelEventDoc,
  captureFunnelSource,
  captureFunnelUtms,
  fireFunnelEvent,
  isLandingViewPath,
  memoryFunnelStorage,
  recordFunnelEvent,
  sanitizeFunnelUtm,
  sanitizeLandingPath,
} from "./funnelEvents";

const FIXED_TS = "2026-10-07T16:00:00.000Z";
const LANDING = "?utm_source=fb&utm_campaign=campaign_a&utm_content=ad_static_1";
const LAYOUT = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
const LANDING_COMPONENT = readFileSync(new URL("../components/FunnelLanding.tsx", import.meta.url), "utf8");
const FUNNEL_ROUTE = readFileSync(new URL("../app/api/funnel-event/route.ts", import.meta.url), "utf8");
const ONBOARDING_PAGE = readFileSync(new URL("../app/onboarding/page.tsx", import.meta.url), "utf8");
const META_PIXEL = readFileSync(new URL("../lib/metaPixel.ts", import.meta.url), "utf8");

describe("utm capture and persistence", () => {
  it("stores campaign and content at the same capture as source", () => {
    const storage = memoryFunnelStorage();
    expect(captureFunnelSource(LANDING, storage)).toBe("fb");
    expect(storage.getItem(FUNNEL_UTM_CAMPAIGN_KEY)).toBe("campaign_a");
    expect(storage.getItem(FUNNEL_UTM_CONTENT_KEY)).toBe("ad_static_1");
    expect(captureFunnelUtms(LANDING, storage)).toEqual({
      utm_campaign: "campaign_a",
      utm_content: "ad_static_1",
      utm_source: "fb",
    });
    expect(storage.getItem(FUNNEL_UTM_SOURCE_KEY)).toBe("fb");
    expect(storage.getItem(FUNNEL_UTM_MEDIUM_KEY)).toBeNull();
  });

  it("keeps a stored first touch when a later URL has no utm values", () => {
    const storage = memoryFunnelStorage();
    captureFunnelUtms(LANDING, storage);
    expect(captureFunnelUtms("", storage)).toEqual({
      utm_campaign: "campaign_a",
      utm_content: "ad_static_1",
      utm_source: "fb",
    });
    expect(captureFunnelUtms("?source=fb", storage)).toEqual({
      utm_campaign: "campaign_a",
      utm_content: "ad_static_1",
      utm_source: "fb",
    });
    expect(captureFunnelUtms("?utm_campaign=&utm_content=&utm_medium=&utm_source=", storage)).toEqual({
      utm_campaign: "campaign_a",
      utm_content: "ad_static_1",
      utm_source: "fb",
    });
    expect(storage.getItem(FUNNEL_UTM_CAMPAIGN_KEY)).toBe("campaign_a");
    expect(storage.getItem(FUNNEL_UTM_CONTENT_KEY)).toBe("ad_static_1");
    expect(storage.getItem(FUNNEL_UTM_SOURCE_KEY)).toBe("fb");
  });

  it("allows a missing value and does not invent one", () => {
    const storage = memoryFunnelStorage();
    expect(captureFunnelUtms("?utm_source=ig", storage)).toEqual({ utm_source: "ig" });
    expect(storage.getItem(FUNNEL_UTM_CAMPAIGN_KEY)).toBeNull();
    expect(storage.getItem(FUNNEL_UTM_CONTENT_KEY)).toBeNull();
    expect(storage.getItem(FUNNEL_UTM_MEDIUM_KEY)).toBeNull();
    expect(captureFunnelUtms("?utm_campaign=campaign_a", storage)).toEqual({
      utm_campaign: "campaign_a",
      utm_source: "ig",
    });
    expect(storage.getItem(FUNNEL_UTM_CONTENT_KEY)).toBeNull();
    expect(storage.getItem(FUNNEL_UTM_MEDIUM_KEY)).toBeNull();
  });

  it("trims, strips control characters, and length-caps like the other free-text fields", () => {
    const long = `  campaign\n<script>${"a".repeat(200)}`;
    const clean = sanitizeFunnelUtm(long);
    expect(clean).toBeTruthy();
    expect(clean!.length).toBe(FUNNEL_UTM_MAX);
    expect(clean).not.toMatch(/[<>\n]/);
    expect(sanitizeFunnelUtm("   ")).toBeNull();
    expect(sanitizeFunnelUtm(null)).toBeNull();
    expect(FUNNEL_UTM_MAX).toBe(80);
  });

  it("lets a later non-empty query replace the stored tag", () => {
    const storage = memoryFunnelStorage();
    captureFunnelUtms("?utm_campaign=campaign_a&utm_content=ad_1", storage);
    expect(captureFunnelUtms("?utm_content=ad_2", storage)).toEqual({
      utm_campaign: "campaign_a",
      utm_content: "ad_2",
    });
  });
});

describe("utm fields on checkout-path events", () => {
  const checkoutNames = [
    "landing_view",
    "trial_click",
    "onboarding_q1",
    "reveal_viewed",
    "reveal_auth_open",
    "account_created",
    "checkout_started",
    "card_entered",
    "trial_started",
    FIRST_SESSION_COMPLETE,
  ] as const;

  it("attaches the stored tags wherever source is attached, and omits them when absent", () => {
    const storage = memoryFunnelStorage();
    captureFunnelSource(LANDING, storage);
    for (const name of checkoutNames) {
      const row = recordFunnelEvent({
        name,
        search: "",
        storage,
        extras: {
          plan: name === "trial_click" || name === "checkout_started" || name === "trial_started" ? "monthly" : undefined,
          question: name === "onboarding_q1" ? "primaryGoal" : undefined,
          method: name === "account_created" ? "google" : undefined,
          path: name === "landing_view" ? "/onboarding" : undefined,
        },
        dedupe: name === "trial_click" || name === "checkout_started" ? "monthly" : name === FIRST_SESSION_COMPLETE ? "uidAbc123XYZ" : undefined,
        uid: name === "account_created" || name === FIRST_SESSION_COMPLETE ? "uidAbc123XYZ" : undefined,
        now: () => FIXED_TS,
      });
      expect(row, name).not.toBeNull();
      expect(row?.source).toBe("fb");
      expect(row?.utm_campaign).toBe("campaign_a");
      expect(row?.utm_content).toBe("ad_static_1");
      expect(row?.utm_source).toBe("fb");
      expect(row).not.toHaveProperty("utm_medium");
      if (name === "landing_view") expect(row?.path).toBe("/onboarding");
      else expect(row?.path).toBeUndefined();
    }

    const bare = recordFunnelEvent({
      name: "reveal_auth_abandon",
      search: "?source=direct",
      storage: memoryFunnelStorage(),
      now: () => FIXED_TS,
    });
    expect(bare?.source).toBe("direct");
    expect(bare).not.toHaveProperty("utm_campaign");
    expect(bare).not.toHaveProperty("utm_content");
    expect(bare).not.toHaveProperty("utm_medium");
    expect(bare).not.toHaveProperty("utm_source");
    expect(bare).not.toHaveProperty("path");
  });

  it("onboarding keeps week1 utm_medium, utm_source, campaign, and content on later events", () => {
    const storage = memoryFunnelStorage();
    const search =
      "?plan=monthly&source=week1&utm_campaign=x&utm_medium=email&utm_content=y&utm_source=newsletter";
    expect(captureFunnelSource(search, storage)).toBe("week1");
    const view = recordFunnelEvent({
      name: "landing_view",
      search,
      storage,
      extras: { path: "/onboarding" },
      now: () => FIXED_TS,
    });
    const later = recordFunnelEvent({
      name: "onboarding_q1",
      search: "",
      storage,
      extras: { question: "primaryGoal" },
      now: () => FIXED_TS,
    });
    expect(view).toMatchObject({
      event: "landing_view",
      source: "week1",
      path: "/onboarding",
      utm_campaign: "x",
      utm_medium: "email",
      utm_content: "y",
      utm_source: "newsletter",
    });
    expect(later).toMatchObject({
      event: "onboarding_q1",
      source: "week1",
      question: "primaryGoal",
      utm_campaign: "x",
      utm_medium: "email",
      utm_content: "y",
      utm_source: "newsletter",
    });
    expect(storage.getItem(FUNNEL_UTM_MEDIUM_KEY)).toBe("email");
    expect(storage.getItem(FUNNEL_UTM_SOURCE_KEY)).toBe("newsletter");
  });

  it("keeps the live URL tags when a pricing tap passes a source-only search", () => {
    const storage = memoryFunnelStorage();
    vi.stubGlobal("window", {
      location: { search: LANDING },
      dispatchEvent: () => true,
    });
    const sent: Array<Record<string, unknown>> = [];
    const tap = fireFunnelEvent(
      "trial_click",
      { plan: "pass" },
      {
        storage,
        search: "?source=fb",
        send: (payload) => {
          sent.push(payload);
        },
        now: () => FIXED_TS,
        dedupe: "pass",
      }
    );
    expect(tap).toMatchObject({
      event: "trial_click",
      source: "fb",
      plan: "pass",
      utm_campaign: "campaign_a",
      utm_content: "ad_static_1",
    });
    expect(sent[0]).toMatchObject({ utm_campaign: "campaign_a", utm_content: "ad_static_1" });
    vi.unstubAllGlobals();
  });

  it("does not put a landing path on any other event", () => {
    const doc = buildFunnelEventDoc({
      event: "checkout_started",
      source: "fb",
      ts: FIXED_TS,
      plan: "monthly",
      path: "/pricing",
      utm_campaign: "campaign_a",
      utm_content: "ad_1",
    });
    expect(doc.path).toBeUndefined();
    expect(doc.utm_campaign).toBe("campaign_a");
  });

  it("the route passes the two fields into the same writer as source", () => {
    expect(FUNNEL_ROUTE).toContain("utm_campaign: body.utm_campaign");
    expect(FUNNEL_ROUTE).toContain("utm_content: body.utm_content");
    expect(FUNNEL_ROUTE).toContain("utm_medium: body.utm_medium");
    expect(FUNNEL_ROUTE).toContain("utm_source: body.utm_source");
    expect(FUNNEL_ROUTE).toContain("path: body.path");
    expect(FUNNEL_ROUTE).toContain("buildFunnelEventDoc");
  });
});

describe("landing_view", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fires once per session, before onboarding_q1, with source, utms, and path", () => {
    const storage = memoryFunnelStorage();
    const landing = recordFunnelEvent({
      name: "landing_view",
      search: `${LANDING}&source=fb`,
      storage,
      extras: { path: "/onboarding" },
      now: () => FIXED_TS,
    });
    const again = recordFunnelEvent({
      name: "landing_view",
      search: "",
      storage,
      extras: { path: "/pricing" },
      now: () => FIXED_TS,
    });
    const q1 = recordFunnelEvent({
      name: "onboarding_q1",
      search: "",
      storage,
      extras: { question: "primaryGoal" },
      now: () => "2026-10-07T16:00:05.000Z",
    });
    expect(landing).toMatchObject({
      event: "landing_view",
      source: "fb",
      utm_campaign: "campaign_a",
      utm_content: "ad_static_1",
      path: "/onboarding",
      ts: FIXED_TS,
    });
    expect(again).toBeNull();
    expect(q1).toMatchObject({
      event: "onboarding_q1",
      question: "primaryGoal",
      utm_campaign: "campaign_a",
      utm_content: "ad_static_1",
    });
    expect(landing && q1 && landing.ts < q1.ts).toBe(true);
    expect(CHECKOUT_FUNNEL_EVENTS[0]).toBe("landing_view");
    expect(CHECKOUT_FUNNEL_EVENTS.indexOf("landing_view")).toBeLessThan(
      CHECKOUT_FUNNEL_EVENTS.indexOf("onboarding_q1")
    );
  });

  it("drops a path that is not a pathname", () => {
    expect(sanitizeLandingPath("/onboarding?utm_content=ad")).toBe("/onboarding");
    expect(sanitizeLandingPath("/pricing#card")).toBe("/pricing");
    expect(sanitizeLandingPath("/")).toBe("/");
    expect(sanitizeLandingPath("https://evil.example/onboarding")).toBeNull();
    expect(sanitizeLandingPath("/onboarding/../admin")).toBeNull();
    expect(isLandingViewPath("/")).toBe(true);
    expect(isLandingViewPath("/onboarding")).toBe(true);
    expect(isLandingViewPath("/pricing")).toBe(true);
    expect(isLandingViewPath("/workout")).toBe(false);
    expect([...LANDING_VIEW_PATHS]).toEqual(["/", "/onboarding", "/pricing"]);
  });

  it("is mounted on the entry pages and uses the session fired-list, not a new Meta event", () => {
    expect(LAYOUT).toContain("<FunnelLanding />");
    expect(LANDING_COMPONENT).toContain('fireFunnelEvent("landing_view"');
    expect(LANDING_COMPONENT).toContain("captureFunnelSource");
    expect(LANDING_COMPONENT.indexOf("captureFunnelSource")).toBeLessThan(
      LANDING_COMPONENT.indexOf('fireFunnelEvent("landing_view"')
    );
    expect(LANDING_COMPONENT).toContain("isLandingViewPath");
    expect(LANDING_COMPONENT).toContain("useEffect");
    expect(LANDING_COMPONENT).not.toMatch(/trackMetaEvent|fbq\(/);
    expect(META_PIXEL).not.toContain("landing_view");
    // Q1 is still an answer, not a page-load. The entry event is not that handler.
    expect(ONBOARDING_PAGE).not.toContain('fireFunnelEvent("landing_view"');
    const pick = ONBOARDING_PAGE.indexOf('const pick = (key: ChoiceStep["key"]');
    expect(ONBOARDING_PAGE.indexOf("newlyAnsweredOnboardingQuestions", pick)).toBeGreaterThan(pick);
    // Opening card is a screen before Q1. Its button only dismisses the card.
    // landing_view stays on /onboarding render (layout effect), not that tap.
    const introAt = ONBOARDING_PAGE.indexOf('data-onboarding="intro"');
    const intro = ONBOARDING_PAGE.slice(introAt, ONBOARDING_PAGE.indexOf("quizStepCounter({", introAt));
    expect(intro).toContain("setShowIntro(false)");
    expect(intro).not.toContain("fireFunnelEvent");
    expect(LANDING_COMPONENT).not.toContain("onClick");
  });
});
