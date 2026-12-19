import { describe, expect, it } from "vitest";
import { SERVER_PURCHASE, SERVER_START_TRIAL } from "./serverFunnelEvents";
import {
  FIELDS_NOT_STORED,
  FUNNEL_REPORT_STEPS,
  bearerMatches,
  buildFunnelReport,
  etDayWindow,
  mergeExclusionEmails,
  parseExcludeUids,
  type FunnelReportInput,
} from "./funnelReport";

// Counts are unique stitched people. Fixture ids are distinctive so a leak
// into the JSON fails the test.

const ANON = "anonRealPerson01";
const UID = "uidRealPerson0001";
const ANON_2 = "anonOtherPerson02";
const UID_EXCLUDED = "uidCompPerson0001";
const EMAIL = "comp.person@example.com";

const START = "2026-10-01T04:00:00.000Z"; // midnight ET, EDT
const END = "2026-10-02T04:00:00.000Z";

function row(partial: FunnelReportInput & { event: string; ts: string }): FunnelReportInput {
  return partial;
}

describe("ET day bounds", () => {
  it("treats from and to as inclusive America/New_York calendar days", () => {
    expect(etDayWindow("2026-10-01", "2026-10-01")).toEqual({
      startIso: "2026-10-01T04:00:00.000Z",
      endIso: "2026-10-02T04:00:00.000Z",
    });
    // January is EST (UTC-5), not a hardcoded UTC-4.
    expect(etDayWindow("2026-01-15", "2026-01-15")).toEqual({
      startIso: "2026-01-15T05:00:00.000Z",
      endIso: "2026-01-16T05:00:00.000Z",
    });
    // The day after the November fallback is EST.
    expect(etDayWindow("2026-11-02", "2026-11-03")?.startIso).toBe("2026-11-02T05:00:00.000Z");
    expect(etDayWindow("2026-11-02", "2026-11-03")?.endIso).toBe("2026-11-04T05:00:00.000Z");
  });

  it("rejects a missing day, a rolled-over calendar day, and from after to", () => {
    expect(etDayWindow("2026-10-1", "2026-10-01")).toBeNull();
    expect(etDayWindow("2026-02-31", "2026-03-01")).toBeNull();
    expect(etDayWindow("2026-10-05", "2026-10-01")).toBeNull();
    expect(etDayWindow("", "2026-10-01")).toBeNull();
  });
});

describe("bearer secret", () => {
  it("matches the bearer token and rejects a missing, wrong, or different-length token", () => {
    const secret = "funnel-report-secret-value";
    expect(bearerMatches(`Bearer ${secret}`, secret)).toBe(true);
    expect(bearerMatches(`bearer ${secret}`, secret)).toBe(true);
    expect(bearerMatches(null, secret)).toBe(false);
    expect(bearerMatches("", secret)).toBe(false);
    expect(bearerMatches("Bearer", secret)).toBe(false);
    expect(bearerMatches(`Bearer ${secret}x`, secret)).toBe(false);
    expect(bearerMatches("Bearer short", secret)).toBe(false);
    expect(bearerMatches(secret, secret)).toBe(false);
  });
});

describe("exclusion lists", () => {
  it("unions the server comp list and the public comp list without duplicates", () => {
    expect(
      mergeExclusionEmails(
        [" Comp.One@Example.com ", "shared@example.com"],
        ["shared@example.com", "other@example.com", ""]
      )
    ).toEqual(["comp.one@example.com", "shared@example.com", "other@example.com"]);
  });

  it("parses exclude uids as a comma list and does not treat them as emails", () => {
    expect(parseExcludeUids(" uidA , ,uidB ")).toEqual(["uidA", "uidB"]);
    expect(parseExcludeUids(undefined)).toEqual([]);
    expect(parseExcludeUids("")).toEqual([]);
  });
});

describe("funnel report counts", () => {
  const events: FunnelReportInput[] = [
    row({
      event: "landing_view",
      path: "/onboarding",
      ts: "2026-10-01T14:00:00.000Z",
      anonId: ANON,
      source: "ig",
      utm_campaign: "spring",
      utm_content: "ad1",
      utm_medium: "paid",
    }),
    row({
      event: "landing_view",
      path: "/",
      ts: "2026-10-01T14:01:00.000Z",
      anonId: ANON,
      source: "direct",
    }),
    row({
      event: "landing_view",
      path: "/pricing",
      ts: "2026-10-01T14:02:00.000Z",
      anonId: ANON_2,
      source: "email",
    }),
    row({
      event: "onboarding_q1",
      ts: "2026-10-01T14:05:00.000Z",
      anonId: ANON,
      source: "ig",
      utm_campaign: "spring",
      utm_content: "ad1",
      utm_medium: "paid",
    }),
    // Same person, same step, again. Still one person.
    row({
      event: "onboarding_q1",
      ts: "2026-10-01T14:06:00.000Z",
      anonId: ANON,
      source: "direct",
      utm_campaign: "later",
    }),
    row({
      event: "onboarding_q1",
      ts: "2026-10-01T15:00:00.000Z",
      anonId: ANON_2,
      source: "email",
      utm_campaign: "newsletter",
      utm_content: "issue-4",
    }),
    row({
      event: "onboarding_q6",
      ts: "2026-10-01T15:10:00.000Z",
      anonId: ANON,
      source: "ig",
      trainingStatus: "sedentary",
    }),
    row({
      event: "identity_stitch",
      ts: "2026-10-01T16:00:00.000Z",
      anonId: ANON,
      uid: UID,
    }),
    row({
      event: "account_created",
      ts: "2026-10-01T16:00:01.000Z",
      anonId: ANON,
      uid: UID,
      source: "ig",
    }),
    // Post-auth event carries only the uid. The stitch makes it the same person.
    row({
      event: "checkout_started",
      ts: "2026-10-01T16:05:00.000Z",
      uid: UID,
      source: "ig",
    }),
    row({
      event: "checkout_started",
      ts: "2026-10-01T16:06:00.000Z",
      uid: UID,
      source: "ig",
    }),
    // Outside the ET day (03:59Z is still Sept 30 in New York).
    row({
      event: "onboarding_q6",
      ts: "2026-10-01T03:59:00.000Z",
      anonId: ANON_2,
      source: "email",
    }),
    // Exactly the exclusive end.
    row({
      event: "reveal_viewed",
      ts: END,
      anonId: ANON,
      source: "ig",
    }),
    // Client trial event is not server-confirmed StartTrial.
    row({
      event: "trial_started",
      ts: "2026-10-01T17:00:00.000Z",
      uid: UID,
      source: "ig",
    }),
    row({
      event: "reveal_auth_open",
      ts: "2026-10-01T15:30:00.000Z",
      anonId: ANON,
      source: "ig",
    }),
    row({
      event: "reveal_auth_abandon",
      ts: "2026-10-01T15:40:00.000Z",
      anonId: ANON_2,
      source: "email",
    }),
    row({
      event: "reveal_viewed",
      ts: "2026-10-01T15:05:00.000Z",
      anonId: ANON,
      source: "ig",
      startingLevel: "light",
    }),
  ];

  const report = buildFunnelReport({ events, startIso: START, endIso: END, excludeUids: [] });

  it("counts each stitched person once per step they actually reached", () => {
    expect(report.steps.onboarding_view).toBe(1);
    expect(report.steps.q1).toBe(2);
    expect(report.steps.q6).toBe(1);
    expect(report.steps.reveal_viewed).toBe(1);
    expect(report.steps.reveal_auth_open).toBe(1);
    expect(report.steps.reveal_auth_abandon).toBe(1);
    expect(report.steps.account_created).toBe(1);
    expect(report.steps.checkout_start).toBe(1);
    // trial_started in the fixture is the client event, so these stay zero.
    expect(report.steps.start_trial).toBe(0);
    expect(report.steps.purchase).toBe(0);
    expect(report.steps.snapshot_view).toBe(0);
    expect(report.steps.snapshot_started).toBe(0);
    expect(report.steps.results_viewed).toBe(0);
    expect(report.steps.email_submitted).toBe(0);
    expect(report).not.toHaveProperty("stepsWithoutEvents");
    expect(Object.keys(report.steps)).toEqual([...FUNNEL_REPORT_STEPS]);
  });

  it("counts snapshot page, start, results, and email as extra steps", () => {
    const report = buildFunnelReport({
      events: [
        row({
          event: "snapshot_view",
          path: "/snapshot",
          ts: "2026-10-01T14:00:00.000Z",
          anonId: "anonSnapshotPerson1",
          source: "snapshot_direct",
        }),
        row({
          event: "snapshot_started",
          ts: "2026-10-01T14:01:00.000Z",
          anonId: "anonSnapshotPerson1",
          source: "snapshot_direct",
        }),
        row({
          event: "results_viewed",
          ts: "2026-10-01T14:06:00.000Z",
          anonId: "anonSnapshotPerson1",
          source: "snapshot_direct",
        }),
        row({
          event: "email_submitted",
          ts: "2026-10-01T14:07:00.000Z",
          anonId: "anonSnapshotPerson1",
          source: "snapshot_direct",
        }),
        row({
          event: "snapshot_view",
          ts: "2026-10-01T15:00:00.000Z",
          anonId: "anonSnapshotQa00001",
          source: "snapshot_direct",
          utm_campaign: "qa_snapshot_tracking_check",
        }),
      ],
      startIso: START,
      endIso: END,
      excludeUids: [],
    });
    expect(report.steps.snapshot_view).toBe(1);
    expect(report.steps.snapshot_started).toBe(1);
    expect(report.steps.results_viewed).toBe(1);
    expect(report.steps.email_submitted).toBe(1);
    expect(report.breakdowns.source.snapshot_direct.snapshot_view).toBe(1);
    expect(report.excluded.qaCampaign).toBe(1);
    expect(report.mapping.snapshot_view).toBe("snapshot_view");
    expect(report.mapping.snapshot_started).toBe("snapshot_started");
    expect(report.mapping.results_viewed).toBe("results_viewed");
    expect(report.mapping.email_submitted).toBe("email_submitted");
  });

  it("maps steps onto the event names the app emits", () => {
    expect(report.mapping).toMatchObject({
      onboarding_view: "landing_view",
      onboarding_view_path: "/onboarding",
      q1: "onboarding_q1",
      q6: "onboarding_q6",
      reveal_viewed: "reveal_viewed",
      reveal_auth_open: "reveal_auth_open",
      reveal_auth_abandon: "reveal_auth_abandon",
      account_created: "account_created",
      checkout_start: "checkout_started",
      start_trial: SERVER_START_TRIAL,
      purchase: SERVER_PURCHASE,
    });
    expect(report.fieldsNotStored).toEqual([...FIELDS_NOT_STORED]);
  });

  it("breaks unique people down by first-touch source, campaign, content, medium, and starting level", () => {
    expect(report.breakdowns.source.ig).toMatchObject({
      onboarding_view: 1,
      q1: 1,
      q6: 1,
      reveal_viewed: 1,
      account_created: 1,
      checkout_start: 1,
    });
    expect(report.breakdowns.source.email).toMatchObject({
      onboarding_view: 0,
      q1: 1,
      reveal_auth_abandon: 1,
    });
    // Earliest event for ANON carries spring/ad1/paid. A later q1 saying "later" does not replace it.
    expect(report.breakdowns.utm_campaign.spring.q1).toBe(1);
    expect(report.breakdowns.utm_campaign.later).toBeUndefined();
    expect(report.breakdowns.utm_campaign.newsletter.q1).toBe(1);
    expect(report.breakdowns.utm_content.ad1.checkout_start).toBe(1);
    expect(report.breakdowns.utm_content["issue-4"].q1).toBe(1);
    expect(report.breakdowns.utm_medium.paid.onboarding_view).toBe(1);
    expect(report.breakdowns.utm_medium["(not recorded)"].q1).toBe(1);
    // ANON's reveal carries startingLevel light, which is earlier than the q6 trainingStatus.
    expect(report.breakdowns.startingLevel.light.q6).toBe(1);
    expect(report.breakdowns.startingLevel.sedentary).toBeUndefined();
    expect(report.breakdowns.startingLevel["(not recorded)"].q1).toBe(1);
  });

  it("buckets start_level onramp and standard, and prefers it over the older names", () => {
    const report = buildFunnelReport({
      events: [
        row({
          event: "reveal_viewed",
          ts: "2026-10-01T15:00:00.000Z",
          anonId: ANON,
          source: "ig",
          start_level: "onramp",
          startingLevel: "light",
          trainingStatus: "sedentary",
          level: "foundation",
        }),
        row({
          event: "reveal_viewed",
          ts: "2026-10-01T15:10:00.000Z",
          anonId: ANON_2,
          source: "email",
          start_level: "standard",
          trainingStatus: "serious",
        }),
      ],
      startIso: START,
      endIso: END,
    });
    expect(report.breakdowns.startingLevel.onramp.reveal_viewed).toBe(1);
    expect(report.breakdowns.startingLevel.standard.reveal_viewed).toBe(1);
    expect(report.breakdowns.startingLevel.light).toBeUndefined();
    expect(report.breakdowns.startingLevel.sedentary).toBeUndefined();
    expect(report.breakdowns.startingLevel.serious).toBeUndefined();
    expect(report.breakdowns.startingLevel.foundation).toBeUndefined();
    expect(report.fieldsNotStored).toEqual([]);
    expect(report.fieldsNotStored).not.toContain("utm_medium");
    expect(report.fieldsNotStored).not.toContain("startingLevel");
  });

  it("does not put ids or the comp email in the report", () => {
    const json = JSON.stringify(report);
    expect(json).not.toContain(ANON);
    expect(json).not.toContain(ANON_2);
    expect(json).not.toContain(UID);
    expect(json).not.toContain(EMAIL);
    expect(json).not.toContain("anonId");
    expect(json).not.toContain("uid");
  });
});

describe("stitching without a separate stitch doc", () => {
  it("links an anon to a uid when one event carries both, the way account_created does", () => {
    const report = buildFunnelReport({
      events: [
        row({ event: "onboarding_q1", ts: "2026-10-01T14:00:00.000Z", anonId: ANON, source: "direct" }),
        row({
          event: "account_created",
          ts: "2026-10-01T15:00:00.000Z",
          anonId: ANON,
          uid: UID,
          source: "direct",
        }),
        row({ event: "checkout_started", ts: "2026-10-01T16:00:00.000Z", uid: UID, source: "direct" }),
      ],
      startIso: START,
      endIso: END,
      excludeUids: [],
    });
    expect(report.steps.q1).toBe(1);
    expect(report.steps.account_created).toBe(1);
    expect(report.steps.checkout_start).toBe(1);
  });

  it("keeps an unstitched anon and a uid-only event as two people", () => {
    const report = buildFunnelReport({
      events: [
        row({ event: "onboarding_q1", ts: "2026-10-01T14:00:00.000Z", anonId: ANON, source: "direct" }),
        row({ event: "checkout_started", ts: "2026-10-01T16:00:00.000Z", uid: UID, source: "direct" }),
      ],
      startIso: START,
      endIso: END,
      excludeUids: [],
    });
    expect(report.steps.q1).toBe(1);
    expect(report.steps.checkout_start).toBe(1);
    expect(report.breakdowns.source.direct.q1).toBe(1);
    expect(report.breakdowns.source.direct.checkout_start).toBe(1);
  });
});

describe("exclusions", () => {
  it("drops a person tagged utm_campaign=qa_signup_audit from every step, and not a lookalike campaign", () => {
    const report = buildFunnelReport({
      events: [
        row({
          event: "onboarding_q1",
          ts: "2026-10-01T14:00:00.000Z",
          anonId: "anonQaAudit000001",
          source: "direct",
          utm_campaign: "qa_signup_audit",
        }),
        row({
          event: "checkout_started",
          ts: "2026-10-01T16:00:00.000Z",
          anonId: "anonQaAudit000001",
          source: "direct",
        }),
        row({
          event: "onboarding_q1",
          ts: "2026-10-01T14:10:00.000Z",
          anonId: ANON,
          source: "ig",
          utm_campaign: "qa_signup_audit_extra",
        }),
      ],
      startIso: START,
      endIso: END,
      excludeUids: [],
    });
    expect(report.steps.q1).toBe(1);
    expect(report.steps.checkout_start).toBe(0);
    expect(report.excluded.qaCampaign).toBe(1);
    expect(report.excluded.testAccounts).toBe(0);
    expect(report.breakdowns.source.direct).toBeUndefined();
    expect(report.breakdowns.utm_campaign.qa_signup_audit).toBeUndefined();
  });

  it("drops a stitched person whose uid is excluded, including steps taken before the stitch", () => {
    const report = buildFunnelReport({
      events: [
        row({
          event: "onboarding_q1",
          ts: "2026-10-01T14:00:00.000Z",
          anonId: "anonExcluded00001",
          source: "fb",
        }),
        row({
          event: "identity_stitch",
          ts: "2026-10-01T15:00:00.000Z",
          anonId: "anonExcluded00001",
          uid: UID_EXCLUDED,
        }),
        row({
          event: "account_created",
          ts: "2026-10-01T15:00:01.000Z",
          uid: UID_EXCLUDED,
          source: "fb",
        }),
        row({
          event: "onboarding_q6",
          ts: "2026-10-01T14:30:00.000Z",
          anonId: ANON,
          source: "ig",
        }),
      ],
      startIso: START,
      endIso: END,
      excludeUids: [UID_EXCLUDED],
    });
    expect(report.steps.q1).toBe(0);
    expect(report.steps.account_created).toBe(0);
    expect(report.steps.q6).toBe(1);
    expect(report.excluded.testAccounts).toBe(1);
    expect(report.excluded.qaCampaign).toBe(0);
    const json = JSON.stringify(report);
    expect(json).not.toContain(UID_EXCLUDED);
    expect(json).not.toContain("anonExcluded00001");
    expect(json).not.toContain(EMAIL);
  });

  it("counts a person excluded for both reasons in both excluded counters, once", () => {
    const report = buildFunnelReport({
      events: [
        row({
          event: "onboarding_q1",
          ts: "2026-10-01T14:00:00.000Z",
          anonId: "anonBoth00000001",
          uid: UID_EXCLUDED,
          source: "direct",
          utm_campaign: "qa_signup_audit",
        }),
      ],
      startIso: START,
      endIso: END,
      excludeUids: [UID_EXCLUDED],
    });
    expect(report.steps.q1).toBe(0);
    expect(report.excluded.qaCampaign).toBe(1);
    expect(report.excluded.testAccounts).toBe(1);
  });
});

describe("server-confirmed trial and purchase", () => {
  it("counts a stitched person once when the webhook rows carry only the uid", () => {
    const report = buildFunnelReport({
      events: [
        row({
          event: "onboarding_q1",
          ts: "2026-10-01T14:00:00.000Z",
          anonId: ANON,
          source: "ig",
          utm_campaign: "spring",
        }),
        row({ event: "identity_stitch", ts: "2026-10-01T15:00:00.000Z", anonId: ANON, uid: UID }),
        row({
          event: "server_start_trial",
          ts: "2026-10-01T16:00:00.000Z",
          uid: UID,
          source: "direct",
        }),
        // Stripe retry of the same conversion. Still one person.
        row({
          event: "server_start_trial",
          ts: "2026-10-01T16:05:00.000Z",
          uid: UID,
          source: "direct",
        }),
        row({
          event: "server_purchase",
          ts: "2026-10-01T18:00:00.000Z",
          uid: UID,
          source: "direct",
        }),
      ],
      startIso: START,
      endIso: END,
    });
    expect(report.steps.q1).toBe(1);
    expect(report.steps.start_trial).toBe(1);
    expect(report.steps.purchase).toBe(1);
    expect(report.breakdowns.source.ig.q1).toBe(1);
    expect(report.breakdowns.source.ig.start_trial).toBe(1);
    expect(report.breakdowns.source.ig.purchase).toBe(1);
    expect(report.breakdowns.utm_campaign.spring.start_trial).toBe(1);
  });

  it("stitches when the trial row itself carries both the anon id and the uid", () => {
    const report = buildFunnelReport({
      events: [
        row({ event: "checkout_started", ts: "2026-10-01T15:00:00.000Z", anonId: ANON, source: "fb" }),
        row({
          event: "server_start_trial",
          ts: "2026-10-01T16:00:00.000Z",
          anonId: ANON,
          uid: UID,
          source: "fb",
        }),
        row({ event: "server_purchase", ts: "2026-10-01T20:00:00.000Z", uid: UID, source: "fb" }),
      ],
      startIso: START,
      endIso: END,
    });
    expect(report.steps.checkout_start).toBe(1);
    expect(report.steps.start_trial).toBe(1);
    expect(report.steps.purchase).toBe(1);
    expect(report.breakdowns.source.fb).toMatchObject({
      checkout_start: 1,
      start_trial: 1,
      purchase: 1,
    });
  });

  it("leaves the client trial_started event out of start_trial", () => {
    const report = buildFunnelReport({
      events: [
        row({ event: "trial_started", ts: "2026-10-01T16:00:00.000Z", uid: UID, source: "direct" }),
        row({ event: "server_purchase", ts: "2026-10-01T18:00:00.000Z", uid: UID, source: "direct" }),
      ],
      startIso: START,
      endIso: END,
    });
    expect(report.steps.start_trial).toBe(0);
    expect(report.steps.purchase).toBe(1);
  });

  it("keeps an unstitched trial and another person's purchase as two people", () => {
    const report = buildFunnelReport({
      events: [
        row({ event: "server_start_trial", ts: "2026-10-01T16:00:00.000Z", anonId: ANON, source: "fb" }),
        row({ event: "server_purchase", ts: "2026-10-01T17:00:00.000Z", uid: UID, source: "email" }),
      ],
      startIso: START,
      endIso: END,
    });
    expect(report.steps.start_trial).toBe(1);
    expect(report.steps.purchase).toBe(1);
    expect(report.breakdowns.source.fb.start_trial).toBe(1);
    expect(report.breakdowns.source.fb.purchase).toBe(0);
    expect(report.breakdowns.source.email.purchase).toBe(1);
    expect(report.breakdowns.source.email.start_trial).toBe(0);
  });
});
