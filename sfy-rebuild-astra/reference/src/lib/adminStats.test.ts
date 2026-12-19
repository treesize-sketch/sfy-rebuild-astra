import { describe, it, expect } from "vitest";
import { classifyMembership, computeStats, type AdminUserRecord } from "./adminStats";

const NOW = Date.parse("2026-07-20T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW - n * 86400000).toISOString();

describe("classifyMembership", () => {
  it("comp allowlist wins over everything", () => {
    const u: AdminUserRecord = { email: "Friend@Example.com", subscriptionStatus: "none", creationTime: daysAgo(100) };
    expect(classifyMembership(u, ["friend@example.com"], NOW)).toBe("comped");
  });

  it("active subscriber is active", () => {
    expect(classifyMembership({ email: "a@b.com", subscriptionStatus: "active", creationTime: daysAgo(100) }, [], NOW)).toBe("active");
  });

  it("stripe trialing within window is trialing, expired after", () => {
    expect(classifyMembership({ subscriptionStatus: "trialing", trialEndsAt: daysAgo(-3) }, [], NOW)).toBe("trialing");
    expect(classifyMembership({ subscriptionStatus: "trialing", trialEndsAt: daysAgo(3) }, [], NOW)).toBe("expired");
  });

  it("fresh signup with no sub is on the free trial, old one is expired", () => {
    expect(classifyMembership({ subscriptionStatus: "none", creationTime: daysAgo(2) }, [], NOW)).toBe("free_trial");
    expect(classifyMembership({ subscriptionStatus: "none", creationTime: daysAgo(10) }, [], NOW)).toBe("expired");
  });

  it("unknown creation time never locks the user out", () => {
    expect(classifyMembership({ subscriptionStatus: "none" }, [], NOW)).toBe("free_trial");
  });

  it("past_due is its own bucket", () => {
    expect(classifyMembership({ email: "pd@x.com", subscriptionStatus: "past_due", creationTime: daysAgo(90) }, [], NOW)).toBe("past_due");
  });
});

describe("computeStats", () => {
  const users: AdminUserRecord[] = [
    { uid: "1", email: "pay@x.com", subscriptionStatus: "active", creationTime: daysAgo(40) },
    { uid: "2", email: "comp@x.com", subscriptionStatus: "none", creationTime: daysAgo(3) },
    { uid: "3", email: "new@x.com", subscriptionStatus: "none", creationTime: daysAgo(1) },
    { uid: "4", email: "old@x.com", subscriptionStatus: "none", creationTime: daysAgo(20) },
    { uid: "5", email: "trial@x.com", subscriptionStatus: "trialing", trialEndsAt: daysAgo(-4), creationTime: daysAgo(2) },
  ];
  const stats = computeStats(users, ["comp@x.com"], { now: NOW });

  it("counts total and each membership bucket", () => {
    expect(stats.total).toBe(5);
    expect(stats.byMembership.active).toBe(1);
    expect(stats.byMembership.comped).toBe(1);
    expect(stats.byMembership.free_trial).toBe(1); // uid 3
    expect(stats.byMembership.expired).toBe(1); // uid 4
    expect(stats.byMembership.trialing).toBe(1); // uid 5
  });

  it("activeNow excludes expired", () => {
    expect(stats.activeNow).toBe(4);
  });

  it("windows and recency ordering", () => {
    expect(stats.signupsLast7Days).toBe(3); // uids 2,3,5
    expect(stats.signupsLast30Days).toBe(4); // + uid 4
    expect(stats.recent[0].uid).toBe("3"); // newest first
  });
});

describe("computeStats — revenue, paying, conversion, attention", () => {
  const users: AdminUserRecord[] = [
    { uid: "1", email: "m@x.com", subscriptionStatus: "active", subscriptionPlan: "monthly", creationTime: daysAgo(40) },
    { uid: "2", email: "a@x.com", subscriptionStatus: "active", subscriptionPlan: "annual", creationTime: daysAgo(40) },
    { uid: "3", email: "pd@x.com", subscriptionStatus: "past_due", subscriptionPlan: "monthly", creationTime: daysAgo(90) },
    { uid: "4", email: "t@x.com", subscriptionStatus: "trialing", trialEndsAt: daysAgo(-3), creationTime: daysAgo(1) },
    { uid: "5", email: "x@x.com", subscriptionStatus: "none", creationTime: daysAgo(30) }, // expired
  ];
  const stats = computeStats(users, [], { now: NOW });

  it("counts paying (active + past_due)", () => {
    expect(stats.activePaying).toBe(3);
    expect(stats.byMembership.past_due).toBe(1);
  });

  it("MRR amortizes annual and includes past_due", () => {
    // monthly 22 + annual 189/12 (~15.75) + past_due monthly 22 = ~59.75 → 60
    expect(stats.mrr).toBe(60);
  });

  it("one-time Program Pass does not count as MRR", () => {
    const withPass = computeStats(
      [
        ...users,
        { uid: "p", email: "pass@x.com", subscriptionStatus: "active", subscriptionPlan: "pass", creationTime: daysAgo(10) },
      ],
      [],
      { now: NOW }
    );
    expect(withPass.activePaying).toBe(4);
    expect(withPass.mrr).toBe(60);
  });

  it("conversion = active / (active + expired)", () => {
    expect(stats.conversionRate).toBeCloseTo(2 / 3, 5); // 2 active, 1 expired
  });

  it("needsAttention lists past_due accounts", () => {
    expect(stats.needsAttention.map((u) => u.uid)).toEqual(["3"]);
  });
});
