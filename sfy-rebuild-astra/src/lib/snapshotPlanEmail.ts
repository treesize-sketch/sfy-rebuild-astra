// Optional email on the questions screen, only for a Snapshot arrival.
// A pricing arrival never sees the field. A blank field is a skip.
// The results card sets a browser flag when it already saved an email.

import type { EquipmentTier } from "./equipmentTier";
import { isSnapshotHandoffId } from "./snapshotCarry";
import { week1Track } from "./snapshotHandoff";

export const SNAPSHOT_EMAIL_SAVED_KEY = "sfy_snapshot_email_saved";
export const PLAN_PATH_TAG = "snapshot-plan-path";

export const PLAN_PATH_EMAIL = {
  label: "Where should we send your first week? (optional)",
  helper: "Your Week 1 sessions, by email. Skip it if you like.",
  placeholder: "you@email.com",
  // Quiet note on blur. It never blocks a choice; an address that fails the
  // check is simply not sent.
  checkAddress: "That address looks incomplete. Fix it, or leave it blank to skip.",
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The equipment card value, or null when there is none. The Week 1 email reads it for the gear wording. */
export function planPathEquipment(value: unknown): EquipmentTier | null {
  return value === "full_gym" || value === "home_basic" || value === "bodyweight" ? value : null;
}

type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

/** source=snapshot only. A saved results-card email hides the field. */
export function showPlanPathEmailField(input: {
  source: string | null | undefined;
  emailAlreadySaved: boolean;
}): boolean {
  if (input.emailAlreadySaved) return false;
  return input.source === "snapshot";
}

export function markSnapshotEmailSaved(storage: StorageLike | null | undefined): void {
  try {
    storage?.setItem(SNAPSHOT_EMAIL_SAVED_KEY, "1");
  } catch {
    // Private mode. The questions screen will show the field again.
  }
}

export function snapshotEmailAlreadySaved(storage: Pick<StorageLike, "getItem"> | null | undefined): boolean {
  try {
    return storage?.getItem(SNAPSHOT_EMAIL_SAVED_KEY) === "1";
  } catch {
    return false;
  }
}

/** True when something is typed but it would not be sent (a likely typo). Blank is a skip, not a typo. */
export function planPathEmailLooksOff(email: string): boolean {
  const clean = email.trim().toLowerCase();
  if (!clean) return false;
  return !EMAIL_RE.test(clean) || clean.length > 254;
}

export type PlanPathCaptureBody = {
  email: string;
  path: "plan";
  eventId: string;
  handoffId?: string;
  timeTier?: "efficient" | "optimal";
  equipmentTier?: EquipmentTier;
  trainingStatus?: string;
};

/**
 * Body for POST /api/snapshot-capture from the last question.
 * Blank and invalid addresses return null so the reveal is never blocked.
 */
export function planPathCaptureBody(input: {
  email: string;
  handoffId?: string | null;
  timeTier?: string | null;
  equipmentTier?: string | null;
  trainingStatus?: string | null;
  eventId: string;
}): PlanPathCaptureBody | null {
  const email = input.email.trim().toLowerCase();
  if (!email || !EMAIL_RE.test(email) || email.length > 254) return null;
  const eventId = input.eventId.trim();
  if (!eventId) return null;
  const body: PlanPathCaptureBody = { email, path: "plan", eventId };
  if (input.handoffId && isSnapshotHandoffId(input.handoffId)) body.handoffId = input.handoffId;
  const track = week1Track(input.timeTier);
  if (track) body.timeTier = track;
  const equipment = planPathEquipment(input.equipmentTier);
  if (equipment) body.equipmentTier = equipment;
  if(input.trainingStatus) body.trainingStatus=input.trainingStatus;
  return body;
}

function browserLocalStorage(): StorageLike | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Fire-and-forget. A failed capture must not delay the reveal.
 * A successful save sets the same flag the results card sets, so this browser
 * is not asked again.
 */
export function sendPlanPathCapture(body: PlanPathCaptureBody, storage?: StorageLike | null): void {
  if (typeof fetch !== "function") return;
  void fetch("/api/snapshot-capture", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  })
    .then((res) => {
      if (res && res.ok) markSnapshotEmailSaved(storage === undefined ? browserLocalStorage() : storage);
    })
    .catch(() => {
      // The reveal already moved on.
    });
}
