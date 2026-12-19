// Skip and idempotency for the existing trial_will_end webhook case.
// The email itself is sendTrialEndingEmail in email.ts. Stripe is the clock.
// The $99 pass has no trial. A subscription that is not trialing is skipped.
// Idempotency is the Stripe event id: a retry must not send a second email.

export type TrialPlan = "monthly" | "annual";

export type TrialReminderSkipReason =
  | "pass"
  | "not_trialing"
  | "no_trial"
  | "trial_already_ended"
  | "unknown_plan";

export type TrialReminderDecision =
  | { send: false; reason: TrialReminderSkipReason }
  | { send: true; plan: TrialPlan; trialEndsAt: string };

const CLAIM_STALE_MS = 2 * 60 * 1000;

export type ReminderStatus = "claimed" | "sent" | "skipped" | "no_recipient";

export type ReminderRecord = {
  status: ReminderStatus;
  reason?: string;
  claimedAt?: string;
};

export type ReminderStore = {
  get(id: string): Promise<ReminderRecord | null>;
  create(id: string, record: ReminderRecord): Promise<"created" | "exists">;
  update(id: string, record: ReminderRecord): Promise<void>;
  remove(id: string): Promise<void>;
};

export function trialReminderDecision(input: {
  status?: string | null;
  trialEndUnix?: number | null;
  plan?: string | null;
  now?: number;
}): TrialReminderDecision {
  const now = input.now ?? Date.now();
  const plan = (input.plan || "").trim();
  if (plan === "pass") return { send: false, reason: "pass" };
  if (input.status !== "trialing") return { send: false, reason: "not_trialing" };
  if (input.trialEndUnix == null || !Number.isFinite(input.trialEndUnix)) {
    return { send: false, reason: "no_trial" };
  }
  if (input.trialEndUnix * 1000 <= now) return { send: false, reason: "trial_already_ended" };
  if (plan !== "monthly" && plan !== "annual") return { send: false, reason: "unknown_plan" };
  return {
    send: true,
    plan,
    trialEndsAt: new Date(input.trialEndUnix * 1000).toISOString(),
  };
}

function claimIsStale(record: ReminderRecord, now: number): boolean {
  if (record.status !== "claimed") return false;
  const at = Date.parse(record.claimedAt || "");
  if (!Number.isFinite(at)) return true;
  return now - at >= CLAIM_STALE_MS;
}

/** Claim the Stripe event id. A fresh claim, a finished record, or a live claim blocks a second send. */
export async function reserveTrialReminder(
  store: ReminderStore,
  eventId: string,
  now = Date.now()
): Promise<"proceed" | "duplicate"> {
  const existing = await store.get(eventId);
  if (existing) {
    if (claimIsStale(existing, now)) {
      await store.update(eventId, { status: "claimed", claimedAt: new Date(now).toISOString() });
      return "proceed";
    }
    return "duplicate";
  }
  const created = await store.create(eventId, {
    status: "claimed",
    claimedAt: new Date(now).toISOString(),
  });
  return created === "created" ? "proceed" : "duplicate";
}

export function memoryReminderStore(): ReminderStore {
  const map = new Map<string, ReminderRecord>();
  return {
    async get(id) {
      return map.get(id) ?? null;
    },
    async create(id, record) {
      if (map.has(id)) return "exists";
      map.set(id, record);
      return "created";
    },
    async update(id, record) {
      map.set(id, record);
    },
    async remove(id) {
      map.delete(id);
    },
  };
}

/** Remember a pass or non-trial event so a retry does not re-enter the send. */
export async function skipTrialWillEnd(
  store: ReminderStore,
  eventId: string,
  reason: TrialReminderSkipReason
): Promise<"skipped" | "duplicate"> {
  const existing = await store.get(eventId);
  if (existing && existing.status !== "claimed") return "duplicate";
  if (!existing) {
    const created = await store.create(eventId, { status: "skipped", reason });
    return created === "created" ? "skipped" : "duplicate";
  }
  await store.update(eventId, { status: "skipped", reason });
  return "skipped";
}
