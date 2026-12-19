// Admin-only record of Stripe trial_will_end handling.
// Document id is the Stripe event id, so a webhook retry is a no-op.
// Clients never write this collection. The webhook uses the Admin SDK.

import type { Firestore } from "firebase-admin/firestore";
import type { ReminderRecord, ReminderStore } from "./trialReminder";

const EVENT_TYPE = "customer.subscription.trial_will_end";

function isAlreadyExists(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  return code === 6 || code === "already-exists" || code === "ALREADY_EXISTS";
}

function asRecord(data: Record<string, unknown> | undefined): ReminderRecord | null {
  if (!data) return null;
  const status = data.status;
  if (status !== "claimed" && status !== "sent" && status !== "skipped" && status !== "no_recipient") {
    return null;
  }
  return {
    status,
    reason: typeof data.reason === "string" ? data.reason : undefined,
    claimedAt: typeof data.claimedAt === "string" ? data.claimedAt : undefined,
  };
}

export function firestoreReminderStore(db: Firestore): ReminderStore {
  const col = db.collection("stripeEvents");
  return {
    async get(id) {
      const snap = await col.doc(id).get();
      return snap.exists ? asRecord(snap.data() as Record<string, unknown> | undefined) : null;
    },
    async create(id, record) {
      try {
        await col.doc(id).create({ ...record, type: EVENT_TYPE });
        return "created";
      } catch (err) {
        if (isAlreadyExists(err)) return "exists";
        throw err;
      }
    },
    async update(id, record) {
      await col.doc(id).set({ ...record, type: EVENT_TYPE }, { merge: true });
    },
    async remove(id) {
      await col.doc(id).delete();
    },
  };
}
