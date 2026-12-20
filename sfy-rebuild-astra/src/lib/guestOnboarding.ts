// Guest onboarding (checkout PR E1).
//
// Logged-out visitors answer the six questions and see the reveal before they
// create an account. The answers, name, and step live in localStorage so a
// refresh keeps the place. Plan (?plan= / sfy_checkout_plan) and Snapshot
// (?snap= / sfy_snapshot) stay on their own keys.
//
// Sign-out (2026-10-02): nothing used to delete this blob, so after a member
// signed out the /onboarding guard restored complete: true and drew the plan
// reveal with an old name. clearSignedOutPersonalState drops it, plus the other
// personal keys a signed-out screen can read, when auth goes from a user to null.

import { CHECKOUT_PLAN_STORAGE_KEY } from "./checkoutPlan";
import { FUNNEL_UID_KEY } from "./funnelEvents";
import { SNAPSHOT_STORAGE_KEY } from "./snapshotCarry";

export const GUEST_ONBOARDING_KEY = "sfy_onboarding_guest";

export const GUEST_ANSWER_KEYS = [
  "primaryGoal",
  "trainingStatus",
  "ageBand",
  "dietaryPreference",
  "timeTier",
  "equipmentTier",
] as const;

export type GuestAnswerKey = (typeof GUEST_ANSWER_KEYS)[number];

const CHOICES: Record<GuestAnswerKey, readonly string[]> = {
  primaryGoal: ["longevity", "physique", "performance", "fat_loss", "balanced"],
  trainingStatus: ["sedentary", "light", "moderate", "serious"],
  ageBand: ["under30", "30-44", "45-64", "65+"],
  dietaryPreference: ["vegan", "mostly_plant", "omnivore"],
  timeTier: ["efficient", "optimal"],
  equipmentTier: ["full_gym", "home_basic", "bodyweight"],
};

export type GuestAnswers = Partial<Record<GuestAnswerKey, string>>;

export type GuestOnboardingProgress = {
  name: string;
  answers: GuestAnswers;
  /**
   * 0–5 are the six questions, in quiz order. -1 is the name screen, which
   * comes after the last question (Campaign A walk, 2026-10-07). A blob saved
   * before that move has -1 with questions still open; the page resumes it at
   * the first unanswered question, never on the name screen.
   */
  step: number;
  needName: boolean;
  complete: boolean;
};

export type GuestStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  /** Optional so read/write callers and test doubles need not supply it. */
  removeItem?(key: string): void;
};

function cleanName(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, 40);
}

function cleanAnswers(value: unknown): GuestAnswers {
  const out: GuestAnswers = {};
  if (!value || typeof value !== "object") return out;
  const raw = value as Record<string, unknown>;
  for (const key of GUEST_ANSWER_KEYS) {
    const choice = raw[key];
    if (typeof choice === "string" && CHOICES[key].includes(choice)) out[key] = choice;
  }
  return out;
}

/** Drop anything that is not a real answer. Null when the blob is unusable. */
export function sanitizeGuestProgress(value: unknown): GuestOnboardingProgress | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const step = typeof raw.step === "number" && Number.isFinite(raw.step) ? Math.trunc(raw.step) : 0;
  if (step < -1 || step > 5) return null;
  const answers = cleanAnswers(raw.answers);
  const name = cleanName(raw.name);
  const needName = raw.needName === true || (raw.needName !== false && !name);
  return {
    name,
    answers,
    step,
    needName,
    complete: raw.complete === true,
  };
}

export function readGuestOnboarding(storage: GuestStorage | null | undefined): GuestOnboardingProgress | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(GUEST_ONBOARDING_KEY);
    if (!raw) return null;
    return sanitizeGuestProgress(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeGuestOnboarding(
  progress: GuestOnboardingProgress,
  storage: GuestStorage | null | undefined
): void {
  if (!storage) return;
  const clean = sanitizeGuestProgress(progress);
  if (!clean) return;
  try {
    storage.setItem(GUEST_ONBOARDING_KEY, JSON.stringify(clean));
  } catch {
    // Private mode. The visit still works; a refresh starts again.
  }
}

export function guestProgressFromQuiz(input: {
  name?: string | null;
  answers?: Partial<Record<string, unknown>> | null;
  step: number;
  needName: boolean;
  complete: boolean;
}): GuestOnboardingProgress {
  return (
    sanitizeGuestProgress({
      name: input.name ?? "",
      answers: input.answers ?? {},
      step: input.step,
      needName: input.needName,
      complete: input.complete,
    }) ?? {
      name: "",
      answers: {},
      step: -1,
      needName: true,
      complete: false,
    }
  );
}

function removeKey(storage: GuestStorage | null | undefined, key: string): void {
  if (!storage || typeof storage.removeItem !== "function") return;
  try {
    storage.removeItem(key);
  } catch {
    // Private mode or blocked storage. Nothing to clear.
  }
}

/** Delete the guest blob, so the next /onboarding visit starts at the opening card. */
export function clearGuestOnboarding(storage: GuestStorage | null | undefined): void {
  removeKey(storage, GUEST_ONBOARDING_KEY);
}

/**
 * localStorage keys holding the last visitor's personal data that a signed-out
 * screen can read: guest name and answers, Snapshot age and score, the chosen
 * plan, and the uid stamped on guest funnel events.
 *
 * Kept on purpose: sfy_funnel_anon (guest analytics id), the funnel and Meta
 * dedupe keys (sfy_funnel_fired, sfy_meta_fired, sfy_first_session_<uid>), the
 * landing source and session id, the sfy_sess_* program cache, and all
 * uid-scoped keys. sfy_cardio_<uid> and sfy_ladder_rungs_<uid> exist only on
 * this device, so clearing them would delete member data.
 */
export const SIGNED_OUT_PERSONAL_KEYS = [
  GUEST_ONBOARDING_KEY,
  SNAPSHOT_STORAGE_KEY,
  CHECKOUT_PLAN_STORAGE_KEY,
  FUNNEL_UID_KEY,
] as const;

/** Run when auth goes from a signed-in user to null. Never throws. */
export function clearSignedOutPersonalState(local: GuestStorage | null | undefined): void {
  for (const key of SIGNED_OUT_PERSONAL_KEYS) removeKey(local, key);
}

/**
 * Where a saved guest picks up. A question step resumes as is. The name screen
 * (-1) resumes on the name screen when all six questions are answered, with any
 * half-typed name still in the box. A pre-2026-10-07 blob, where -1 meant
 * "name first", resumes at the first unanswered question instead.
 */
export function resumeQuizPosition(saved: Pick<GuestOnboardingProgress, "step" | "answers" | "name">): {
  quizIndex: number;
  onNameStep: boolean;
} {
  const firstOpen = GUEST_ANSWER_KEYS.findIndex((key) => !saved.answers[key]);
  const allAnswered = firstOpen === -1;
  if (saved.step >= 0) return { quizIndex: saved.step, onNameStep: false };
  if (allAnswered) return { quizIndex: GUEST_ANSWER_KEYS.length - 1, onNameStep: true };
  return { quizIndex: firstOpen, onNameStep: false };
}
