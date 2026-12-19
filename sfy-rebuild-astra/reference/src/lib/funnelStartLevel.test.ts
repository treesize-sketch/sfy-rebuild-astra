// start_level on the reveal funnel steps.
//
// PlanReveal decides the opening program with isOnRamp(known): Just getting
// started / Lightly active (sedentary, light) open the beginner on-ramp, and
// Regularly / Very active open the standard program. The stored value is that
// assignment, as a short enum, never the chip sentence.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ONRAMP_PROGRAM_START_CUTOFF } from "./onRamp";
import {
  START_LEVELS,
  buildFunnelEventDoc,
  fireFunnelEvent,
  memoryFunnelStorage,
  recordFunnelEvent,
  startLevelForReveal,
} from "./funnelEvents";

const FIXED_TS = "2026-10-24T18:00:00.000Z";
const ONBOARDING_PAGE = readFileSync(new URL("../app/onboarding/page.tsx", import.meta.url), "utf8");
const FUNNEL_ROUTE = readFileSync(new URL("../app/api/funnel-event/route.ts", import.meta.url), "utf8");
const PRICING_BUTTON = readFileSync(new URL("../components/SubscribeButton.tsx", import.meta.url), "utf8");

const BEFORE_CUTOFF = "2026-10-01T00:00:00.000Z";

describe("start level the reveal assigns", () => {
  it("uses the two program assignments, not the quiz labels", () => {
    expect([...START_LEVELS]).toEqual(["onramp", "standard"]);
  });

  it("maps a new beginner onto the on-ramp and an active member onto the standard program", () => {
    expect(startLevelForReveal({ trainingStatus: "sedentary" })).toBe("onramp");
    expect(startLevelForReveal({ trainingStatus: "light" })).toBe("onramp");
    expect(startLevelForReveal({ trainingStatus: "moderate" })).toBe("standard");
    expect(startLevelForReveal({ trainingStatus: "serious" })).toBe("standard");
  });

  it("follows an explicit on-ramp flag and the same cutoff PlanReveal uses", () => {
    expect(startLevelForReveal({ onRamp: true })).toBe("onramp");
    expect(startLevelForReveal({ onRamp: false, trainingStatus: "sedentary" })).toBe("standard");
    expect(
      startLevelForReveal({ trainingStatus: "light", programStartDate: ONRAMP_PROGRAM_START_CUTOFF })
    ).toBe("onramp");
    expect(startLevelForReveal({ trainingStatus: "light", programStartDate: BEFORE_CUTOFF })).toBe("standard");
  });

  it("omits a level when activity was never answered", () => {
    expect(startLevelForReveal(null)).toBeNull();
    expect(startLevelForReveal({})).toBeNull();
    expect(startLevelForReveal({ trainingStatus: "" })).toBeNull();
  });

  it("does not treat a chip sentence as the beginner program", () => {
    expect(startLevelForReveal({ trainingStatus: "Just getting started" })).toBe("standard");
    expect(startLevelForReveal({ trainingStatus: "Beginner on-ramp" })).toBe("standard");
  });
});

describe("start_level on funnel events", () => {
  const events = [
    "reveal_viewed",
    "reveal_auth_open",
    "reveal_auth_abandon",
    "account_created",
    "checkout_started",
  ] as const;

  it("keeps an allowlisted level on the five reveal steps and drops it everywhere else", () => {
    for (const event of events) {
      const doc = buildFunnelEventDoc({
        event,
        source: "direct",
        ts: FIXED_TS,
        start_level: "onramp",
        plan: event === "checkout_started" ? "monthly" : undefined,
        method: event === "account_created" ? "email" : undefined,
      });
      expect(doc.start_level).toBe("onramp");
    }

    for (const event of ["landing_view", "onboarding_q2", "trial_click", "card_entered", "trial_started"] as const) {
      const doc = buildFunnelEventDoc({
        event,
        source: "ig",
        ts: FIXED_TS,
        start_level: "onramp",
        path: event === "landing_view" ? "/onboarding" : undefined,
        plan: event === "trial_click" || event === "trial_started" ? "annual" : undefined,
      });
      expect(doc.start_level).toBeUndefined();
    }
  });

  it("drops a free-text level and any value off the enum", () => {
    const doc = buildFunnelEventDoc({
      event: "reveal_viewed",
      source: "direct",
      ts: FIXED_TS,
      start_level: "Just getting started",
    });
    expect(doc.start_level).toBeUndefined();
    expect(doc.event).toBe("reveal_viewed");

    const beginner = recordFunnelEvent({
      name: "reveal_viewed",
      search: "?source=email",
      storage: memoryFunnelStorage(),
      extras: { start_level: "onramp" },
      now: () => FIXED_TS,
    });
    expect(beginner).toMatchObject({ event: "reveal_viewed", source: "email", start_level: "onramp" });

    const sentence = recordFunnelEvent({
      name: "reveal_auth_open",
      search: "",
      storage: memoryFunnelStorage(),
      extras: { start_level: "Beginner on-ramp" },
      now: () => FIXED_TS,
    });
    expect(sentence?.event).toBe("reveal_auth_open");
    expect(sentence?.start_level).toBeUndefined();
  });

  it("rides on the browser send for those steps", () => {
    const sent: Array<Record<string, unknown>> = [];
    const payload = fireFunnelEvent(
      "checkout_started",
      { plan: "monthly", start_level: "standard" },
      {
        storage: memoryFunnelStorage(),
        anonStorage: memoryFunnelStorage(),
        search: "?source=ig",
        now: () => FIXED_TS,
        dedupe: "monthly",
        send: (body) => {
          sent.push(body);
        },
      }
    );
    expect(payload?.start_level).toBe("standard");
    expect(sent[0]?.start_level).toBe("standard");
  });

  it("the route allowlist passes start_level into the same writer", () => {
    expect(FUNNEL_ROUTE).toContain("start_level: body.start_level");
    expect(FUNNEL_ROUTE).toContain("buildFunnelEventDoc");
  });

  it("onboarding stamps the reveal assignment on each of the five events", () => {
    for (const name of events) {
      const at = ONBOARDING_PAGE.indexOf(`fireFunnelEvent("${name}"`);
      expect(at).toBeGreaterThan(-1);
      const call = ONBOARDING_PAGE.slice(at, ONBOARDING_PAGE.indexOf(");", at));
      expect(call).toContain("start_level");
    }
    expect(ONBOARDING_PAGE).toContain("startLevelForReveal(known)");
    expect(PRICING_BUTTON).toContain("start_level");
    expect(PRICING_BUTTON).toContain("startLevelForReveal(");
  });
});
