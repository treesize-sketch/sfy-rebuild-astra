import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { TRIAL_ENDING_SUBJECT, trialEndingEmailContent } from "./email";
import { PRICING } from "./site";
import {
  memoryReminderStore,
  reserveTrialReminder,
  skipTrialWillEnd,
  trialReminderDecision,
  type TrialReminderDecision,
} from "./trialReminder";

const END = "2026-10-04T15:00:00.000Z";
const FUTURE = Math.floor(Date.parse(END) / 1000);
const NOW = Date.parse("2026-10-01T15:00:00.000Z");

function sendDecision(plan: "monthly" | "annual" = "monthly"): TrialReminderDecision {
  return trialReminderDecision({
    status: "trialing",
    trialEndUnix: FUTURE,
    plan,
    now: NOW,
  });
}

describe("trial reminder decision", () => {
  it("sends for a trialing monthly or annual plan and skips everything else", () => {
    expect(sendDecision("monthly")).toEqual({
      send: true,
      plan: "monthly",
      trialEndsAt: new Date(FUTURE * 1000).toISOString(),
    });
    expect(sendDecision("annual")).toMatchObject({ send: true, plan: "annual" });

    expect(trialReminderDecision({ status: "trialing", trialEndUnix: FUTURE, plan: "pass", now: NOW })).toEqual({
      send: false,
      reason: "pass",
    });
    expect(trialReminderDecision({ status: "active", trialEndUnix: FUTURE, plan: "monthly", now: NOW })).toEqual({
      send: false,
      reason: "not_trialing",
    });
    expect(trialReminderDecision({ status: "trialing", trialEndUnix: null, plan: "monthly", now: NOW })).toEqual({
      send: false,
      reason: "no_trial",
    });
    expect(
      trialReminderDecision({ status: "trialing", trialEndUnix: Math.floor(NOW / 1000) - 10, plan: "monthly", now: NOW })
    ).toEqual({ send: false, reason: "trial_already_ended" });
    expect(trialReminderDecision({ status: "trialing", trialEndUnix: FUTURE, plan: "", now: NOW })).toEqual({
      send: false,
      reason: "unknown_plan",
    });
  });
});

describe("trial ending email copy", () => {
  it("lives in sendTrialEndingEmail and names the price without a day count", async () => {
    vi.resetModules();
    process.env.STRIPE_SECRET_KEY = "sk_test_placeholder";
    const { planLabel } = await import("./stripe");
    const emailSrc = readFileSync(new URL("./email.ts", import.meta.url), "utf8");
    expect(emailSrc).toContain("export async function sendTrialEndingEmail");
    expect(emailSrc).toContain("trialEndingEmailContent");

    const monthly = trialEndingEmailContent({
      name: "Alex Rivera",
      plan: "monthly",
      trialEndsAt: END,
    });
    const annual = trialEndingEmailContent({
      name: "Alex",
      plan: "annual",
      trialEndsAt: END,
    });

    expect(monthly.subject).toBe(TRIAL_ENDING_SUBJECT);
    expect(monthly.subject).toBe("Your free week ends soon");
    expect(monthly.text).toContain("Hi Alex,");
    expect(monthly.text).toContain("We said we'd email before it ends.");
    expect(monthly.text).toContain("October 4, 2026");
    expect(monthly.text).toContain(planLabel("monthly"));
    expect(monthly.text).toContain(`$${PRICING.monthly}/mo`);
    expect(annual.text).toContain(planLabel("annual"));
    expect(annual.text).toContain(`$${PRICING.annual}/yr`);
    expect(monthly.text).toContain("https://sfy-coach.vercel.app/settings");
    expect(monthly.html).toContain("Manage billing");
    expect(monthly.html).toContain("https://sfy-coach.vercel.app/settings");

    const blob = `${monthly.subject}\n${monthly.text}\n${monthly.html}\n${annual.text}\n${annual.html}`;
    expect(blob).not.toMatch(/—|2 days|3 days|two days|three days/i);
    expect(blob).not.toContain(`$${PRICING.pass}`);

    // Normalise line endings: a Windows checkout (core.autocrlf) stores this file with CRLF.
    const sample = readFileSync(new URL("../../docs/samples/trial-will-end-email.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
    expect(sample).toContain("sendTrialEndingEmail");
    expect(sample).toContain("does not send mail");
    expect(sample).toContain(monthly.subject);
    expect(sample).toContain(monthly.text);
    expect(sample).toContain(annual.text);
    expect(sample).toContain(monthly.html);
    expect(sample).toContain(annual.html);
  });
});

describe("trial reminder idempotency", () => {
  it("skips the pass once and treats a retry as a duplicate", async () => {
    const store = memoryReminderStore();
    const first = await skipTrialWillEnd(store, "evt_pass", "pass");
    const again = await skipTrialWillEnd(store, "evt_pass", "pass");
    expect(first).toBe("skipped");
    expect(again).toBe("duplicate");
    expect((await store.get("evt_pass"))?.status).toBe("skipped");
  });

  it("claims an event once, and a second reserve does not proceed", async () => {
    const store = memoryReminderStore();
    expect(await reserveTrialReminder(store, "evt_1", NOW)).toBe("proceed");
    expect(await reserveTrialReminder(store, "evt_1", NOW)).toBe("duplicate");
  });

  it("releases a claim so a later reserve can proceed", async () => {
    const store = memoryReminderStore();
    expect(await reserveTrialReminder(store, "evt_retry", NOW)).toBe("proceed");
    await store.remove("evt_retry");
    expect(await reserveTrialReminder(store, "evt_retry", NOW)).toBe("proceed");
  });

  it("does not reserve over a no-recipient record", async () => {
    const store = memoryReminderStore();
    await store.create("evt_none", { status: "no_recipient" });
    expect(await reserveTrialReminder(store, "evt_none", NOW)).toBe("duplicate");
  });

  it("takes over a stale claim", async () => {
    const store = memoryReminderStore();
    await store.create("evt_stale", {
      status: "claimed",
      claimedAt: new Date(NOW - 10 * 60 * 1000).toISOString(),
    });
    expect(await reserveTrialReminder(store, "evt_stale", NOW)).toBe("proceed");
  });
});

describe("trial reminder webhook", () => {
  const webhook = readFileSync(new URL("../app/api/stripe-webhook/route.ts", import.meta.url), "utf8");

  it("keeps sendTrialEndingEmail on trial_will_end and guards it with the event id", () => {
    const branch = webhook.slice(webhook.indexOf('case "customer.subscription.trial_will_end"'));
    expect(branch).toContain("trialReminderDecision");
    expect(branch).toContain("await sendTrialEndingEmail");
    expect(branch).toContain("reserveTrialReminder");
    expect(branch).toContain("skipTrialWillEnd");
    expect(branch).toContain("firestoreReminderStore");
    expect(branch).toContain("event.id");
    expect(branch).toContain("Idempotent on the Stripe event id");
    expect(branch).not.toContain("deliverTrialReminder");
    expect(branch).not.toContain("2 days");
    expect(webhook.match(/await sendMetaConversion/g)).toHaveLength(2);
  });
});
