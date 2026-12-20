// Ticket 7 — Snapshot funnel events by source (Marcella / Elli, 2026-09-16).
//
// Canonical Snapshot stored names. runFunnelPath walks the first four only:
//   results_viewed → email_submitted → trial_cta_viewed → trial_cta_clicked
// Progress names are appended on FUNNEL_EVENTS and are not part of that walk:
//   snapshot_view, snapshot_started, snapshot_age_done, snapshot_test_done { test, skipped }
// snapshot_view fires once when /snapshot renders, the same session guard as
// landing_view. snapshot_started fires only when the visitor taps Start.
//
// Checkout path (same collection, same ?source= rules, 2026-09-24), once each
// per session unless a dedupe suffix is passed (plan id or Stripe session id):
//   landing_view → trial_click → onboarding_q1..q6 → reveal_viewed → reveal_auth_open
//   → account_created → checkout_started → card_entered → trial_started
//   landing_view fires when an entry page renders (/, /onboarding, /pricing),
//   before any onboarding question is answered. Same session guard as the rest.
//   /snapshot fires snapshot_view instead, once per tab. A visit with no
//   ?source= and no utm_* is source snapshot_direct (the print-ad QR). A visit
//   that brings those tags keeps today's source and utm fields.
//   reveal_auth_abandon is the exit from the reveal auth sheet.
// reveal_viewed, reveal_auth_open, reveal_auth_abandon, account_created, and
// checkout_started also carry start_level: the program the reveal assigns
// (onramp | standard), the same call PlanReveal makes. Other events omit it.
// Guest Q1–Q6 and reveal_viewed carry an anonymous id from localStorage.
// At auth that id is stitched to the Firebase uid (identity_stitch plus uid
// on later events).
// These are Elli's Firestore events. They are not Meta Pixel events.
// trial_click is the pricing-card tap. checkout_started fires only after
// /api/checkout returns a Stripe URL. card_entered is the /welcome return.
// trial_started fires only when verify-session says the subscription is trialing.
// Server-confirmed conversions are written by the Stripe webhook, not here:
// server_start_trial and server_purchase (src/lib/serverFunnelEvents.ts).
// They stay off ALL_FUNNEL_EVENTS so POST /api/funnel-event cannot spoof them.
//
// Member milestone (2026-10-02): first_session_complete fires the first time a
// member finishes a workout, at most once per uid. The client guards it in
// localStorage, and onceFunnelDocId gives /api/funnel-event a fixed doc id so
// a repeat from another tab or device stores nothing new.
//
// Source: prefer ?source= then utm_source. Allowlist:
//   fb | ig | email | direct | other | snapshot | pricing | week1 | snapshot_direct
// Missing / empty / unknown → direct. Explicit ?source=other stays other.
// Persist in sessionStorage so post-submit trial events keep the landing source
// after a navigation to /pricing.
//
// utm_campaign, utm_content, utm_medium, and utm_source persist in the same
// store, at the same capture. A non-empty query value wins. A missing or empty
// value never replaces a stored first touch (an internal navigation drops the
// query string). All four are trimmed, stripped of control characters, and
// length-capped. They ride on every event that already carries source,
// including first_session_complete. utm_source is its own field: an explicit
// ?source= still wins in resolveFunnelSource, and the raw utm_source is kept
// beside it so a week1 visit can stay source=week1 and keep the ad utm.
//
// Path tag (Builder 1): Snapshot → questions uses ?source=snapshot, and that
// explicit query wins over a stored fb/ig/email landing source for the
// checkout steps that follow. A pricing-card tap uses source=pricing unless
// the landing source is already fb, ig, or email (see sourceForPricingTap).
//
// Storage: Firestore collection `funnel_events` via POST /api/funnel-event.
// Also forwarded to Vercel Analytics under the canonical name. Analytics must
// never block Save or the trial CTA (soft-fail).
//
// Aliases of older Snapshot CustomEvent / va names:
//   snapshot_results_view → results_viewed
//   snapshot_trial_click  → trial_cta_clicked
// snapshot_save_baseline_submit is the pre-request click and is NOT aliased;
// email_submitted fires only after a successful /api/snapshot-capture.

import { stripUndefined } from "./firestoreSafe";
import { LONGEVITY_TESTS } from "./longevityTests";
import { isOnRamp } from "./onRamp";

/**
 * Scripted results path. runFunnelPath walks ONLY this list, in this order.
 * Do not append progress or checkout names here.
 */
export const SNAPSHOT_PATH_EVENTS = [
  "results_viewed",
  "email_submitted",
  "trial_cta_viewed",
  "trial_cta_clicked",
] as const;

/**
 * Snapshot progress, stored in funnel_events. Appended after the results path
 * so runFunnelPath's order stays the four names above.
 * snapshot_test_done carries { test, skipped } and dedupes per test key.
 */
export const SNAPSHOT_PROGRESS_EVENTS = [
  "snapshot_view",
  "snapshot_started",
  "snapshot_age_done",
  "snapshot_test_done",
] as const;

/** Results path, then the progress names. Checkout steps stay in CHECKOUT_FUNNEL_EVENTS. */
export const FUNNEL_EVENTS = [...SNAPSHOT_PATH_EVENTS, ...SNAPSHOT_PROGRESS_EVENTS] as const;

const SNAPSHOT_TEST_KEYS = new Set(LONGEVITY_TESTS.map((t) => t.key));

/** Pricing → questions → reveal → Stripe. Same writer as the Snapshot four. */
export const CHECKOUT_FUNNEL_EVENTS = [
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
] as const;

/** First finished workout for a member. Once per uid, not a checkout step. */
export const FIRST_SESSION_COMPLETE = "first_session_complete" as const;

export const ALL_FUNNEL_EVENTS = [...FUNNEL_EVENTS, ...CHECKOUT_FUNNEL_EVENTS, FIRST_SESSION_COMPLETE] as const;

export type FunnelEventName = (typeof ALL_FUNNEL_EVENTS)[number];

/** The six tap-to-select onboarding questions, in the order the quiz asks them. */
export const ONBOARDING_QUESTION_KEYS = [
  "primaryGoal",
  "trainingStatus",
  "ageBand",
  "dietaryPreference",
  "timeTier",
  "equipmentTier",
] as const;

export type OnboardingQuestionKey = (typeof ONBOARDING_QUESTION_KEYS)[number];

export const ONBOARDING_QUESTION_EVENT: Record<OnboardingQuestionKey, FunnelEventName> = {
  primaryGoal: "onboarding_q1",
  trainingStatus: "onboarding_q2",
  ageBand: "onboarding_q3",
  dietaryPreference: "onboarding_q4",
  timeTier: "onboarding_q5",
  equipmentTier: "onboarding_q6",
};

export const CHECKOUT_PLAN_IDS = ["monthly", "annual", "pass"] as const;
export type CheckoutPlanId = (typeof CHECKOUT_PLAN_IDS)[number];

export const FUNNEL_SOURCES = ["fb", "ig", "email", "direct", "other", "snapshot", "pricing", "week1", "snapshot_direct"] as const;
export type FunnelSource = (typeof FUNNEL_SOURCES)[number];

export const FUNNEL_COLLECTION = "funnel_events";

/**
 * Composite indexes for Elli's weekly pulls (firestore.indexes.json).
 * Equality on source|event + ts range needs a composite; ts-only does not.
 * Deploy: `firebase deploy --only firestore:indexes` (or Firebase console).
 */
export const FUNNEL_COMPOSITE_INDEXES = [
  { collectionGroup: FUNNEL_COLLECTION, fields: ["source", "ts"] as const },
  { collectionGroup: FUNNEL_COLLECTION, fields: ["event", "ts"] as const },
] as const;

/** Older Snapshot event names that map onto Ticket 7's stored names. */
export const FUNNEL_EVENT_ALIASES: Record<string, FunnelEventName> = {
  snapshot_results_view: "results_viewed",
  snapshot_trial_click: "trial_cta_clicked",
};

export const FUNNEL_SOURCE_KEY = "sfy_funnel_source";
export const FUNNEL_UTM_CAMPAIGN_KEY = "sfy_funnel_utm_campaign";
export const FUNNEL_UTM_CONTENT_KEY = "sfy_funnel_utm_content";
export const FUNNEL_UTM_MEDIUM_KEY = "sfy_funnel_utm_medium";
export const FUNNEL_UTM_SOURCE_KEY = "sfy_funnel_utm_source";
/** Same cap as the other free-text funnel fields (weakArea, sessionId). */
export const FUNNEL_UTM_MAX = 80;
export const FUNNEL_SESSION_KEY = "sfy_funnel_sid";
export const FUNNEL_FIRED_KEY = "sfy_funnel_fired";
/**
 * Pages where a campaign click can arrive before Q1. The first one in a
 * session records landing_view; later ones in the same tab do not.
 */
export const LANDING_VIEW_PATHS = ["/", "/onboarding", "/pricing"] as const;
/** Persistent anonymous id for guest questions. localStorage, not session. */
export const FUNNEL_ANON_KEY = "sfy_funnel_anon";
/** Written at auth so later events (checkout, welcome) carry the same uid. */
export const FUNNEL_UID_KEY = "sfy_funnel_uid";

export const ACCOUNT_CREATED_METHODS = ["google", "email"] as const;
export type AccountCreatedMethod = (typeof ACCOUNT_CREATED_METHODS)[number];

/**
 * Program the plan reveal opens on. `onramp` is the beginner block (Just
 * getting started / Lightly active). `standard` is the main program
 * (Regularly active / Very active). Chip sentences are not values.
 */
export const START_LEVELS = ["onramp", "standard"] as const;
export type StartLevel = (typeof START_LEVELS)[number];

/** Reveal steps that record which program was assigned. */
const START_LEVEL_EVENTS = new Set<FunnelEventName>([
  "reveal_viewed",
  "reveal_auth_open",
  "reveal_auth_abandon",
  "account_created",
  "checkout_started",
]);

const FUNNEL_ID_RE = /^[A-Za-z0-9_-]{8,128}$/;

export type FunnelEventPayload = {
  event: FunnelEventName;
  source: FunnelSource;
  ts: string;
  score?: number;
  weakArea?: string;
  sessionId?: string;
  /** monthly | annual | pass, on pricing tap, checkout start, and trial start. */
  plan?: CheckoutPlanId;
  /** Which of the six onboarding questions this q-event is. */
  question?: OnboardingQuestionKey;
  /** Guest id from localStorage. Present on Q1–Q6 and the reveal for signed-out visitors. */
  anonId?: string;
  /** Firebase uid, once auth has stitched the guest id. */
  uid?: string;
  /** account_created only: google or email. */
  method?: AccountCreatedMethod;
  /** snapshot_test_done only: longevity test key. */
  test?: string;
  /** snapshot_test_done only: the visitor skipped this test. */
  skipped?: boolean;
  /** First-touch ad campaign from utm_campaign. Omitted when the landing had none. */
  utm_campaign?: string;
  /** First-touch ad content from utm_content. Omitted when the landing had none. */
  utm_content?: string;
  /** First-touch utm_medium. Omitted when the landing had none. */
  utm_medium?: string;
  /** Raw utm_source. Omitted when the landing had none. Not the allowlisted source. */
  utm_source?: string;
  /** landing_view only: pathname of the entry page. */
  path?: string;
  /** Reveal steps only: onramp or standard, the program PlanReveal assigns. */
  start_level?: StartLevel;
};

export type FunnelStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type FunnelTrackExtras = {
  score?: number | null;
  weakArea?: string | null;
  plan?: string | null;
  question?: string | null;
  method?: string | null;
  test?: string | null;
  skipped?: boolean | null;
  path?: string | null;
  /** onramp | standard. Ignored on events outside the reveal steps. */
  start_level?: string | null;
};

export function isAccountCreatedMethod(value: string | null | undefined): value is AccountCreatedMethod {
  return (ACCOUNT_CREATED_METHODS as readonly string[]).includes(String(value));
}

export function isStartLevel(value: string | null | undefined): value is StartLevel {
  return (START_LEVELS as readonly string[]).includes(String(value));
}

/**
 * The opening program PlanReveal assigns via isOnRamp. An explicit onRamp
 * flag wins. Sedentary and light with no start date (a guest still on the
 * reveal) are the on-ramp. Null when activity was never answered.
 */
export function startLevelForReveal(
  profile: {
    trainingStatus?: string | null;
    programStartDate?: string | null;
    onRamp?: boolean | null;
  } | null | undefined
): StartLevel | null {
  if (!profile) return null;
  if (profile.onRamp === true) return "onramp";
  if (profile.onRamp === false) return "standard";
  if (typeof profile.trainingStatus !== "string" || profile.trainingStatus.trim() === "") return null;
  return isOnRamp(profile) ? "onramp" : "standard";
}

export function cleanFunnelId(value: unknown, max = 80): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!FUNNEL_ID_RE.test(v) || v.length > max) return null;
  return v;
}

function newAnonId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `anon_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

/** Stable guest id. Replaces a stored value that is not a safe id. */
export function getOrCreateAnonId(storage: FunnelStorage): string {
  const existing = cleanFunnelId(safeGet(storage, FUNNEL_ANON_KEY));
  if (existing) return existing;
  const id = newAnonId();
  safeSet(storage, FUNNEL_ANON_KEY, id);
  return id;
}

export function readFunnelUid(storage: FunnelStorage | null | undefined): string | null {
  return cleanFunnelId(safeGet(storage, FUNNEL_UID_KEY), 128);
}

/** Guest id already in storage. Does not mint one. */
export function readFunnelAnonId(storage: FunnelStorage | null | undefined): string | null {
  return cleanFunnelId(safeGet(storage, FUNNEL_ANON_KEY));
}

export function funnelIdentityStitchDoc(input: {
  anonId?: unknown;
  uid?: unknown;
  ts?: string;
}): { event: "identity_stitch"; anonId: string; uid: string; ts: string } | null {
  const anonId = cleanFunnelId(input.anonId);
  const uid = cleanFunnelId(input.uid, 128);
  if (!anonId || !uid) return null;
  const ts = typeof input.ts === "string" && input.ts.trim() ? input.ts.trim() : new Date().toISOString();
  return { event: "identity_stitch", anonId, uid, ts };
}

const SOURCE_ALIASES: Record<string, FunnelSource> = {
  fb: "fb",
  facebook: "fb",
  ig: "ig",
  instagram: "ig",
  email: "email",
  "e-mail": "email",
  newsletter: "email",
  direct: "direct",
  other: "other",
  snapshot: "snapshot",
  pricing: "pricing",
  week1: "week1",
  snapshot_direct: "snapshot_direct",
};

/** Landing sources a pricing tap must not overwrite. */
const PRICING_KEPT_SOURCES = new Set<FunnelSource>(["fb", "ig", "email"]);

/**
 * Source stamped on a pricing-card tap and on the onboarding URL it opens.
 * fb, ig, and email stay (query, utm_source, or the persisted landing source).
 * direct, other, snapshot, missing, and unknown become pricing.
 */
export function sourceForPricingTap(search: string, stored?: string | null): FunnelSource {
  const resolved = resolveFunnelSource(search, stored);
  if (PRICING_KEPT_SOURCES.has(resolved)) return resolved;
  return "pricing";
}

export function isFunnelEventName(value: string): value is FunnelEventName {
  return (ALL_FUNNEL_EVENTS as readonly string[]).includes(value);
}

export function isCheckoutPlanId(value: string | null | undefined): value is CheckoutPlanId {
  return (CHECKOUT_PLAN_IDS as readonly string[]).includes(String(value));
}

export function isOnboardingQuestionKey(value: string | null | undefined): value is OnboardingQuestionKey {
  return (ONBOARDING_QUESTION_KEYS as readonly string[]).includes(String(value));
}

/**
 * Questions that just received a value. Seeded fields (Snapshot age) are not
 * events: the caller passes the profile from before this answer.
 */
export function newlyAnsweredOnboardingQuestions(
  before: Partial<Record<string, unknown>> | null | undefined,
  after: Partial<Record<string, unknown>> | null | undefined
): Array<{ event: FunnelEventName; question: OnboardingQuestionKey }> {
  const prev = before ?? {};
  const next = after ?? {};
  const out: Array<{ event: FunnelEventName; question: OnboardingQuestionKey }> = [];
  for (const question of ONBOARDING_QUESTION_KEYS) {
    const was = prev[question];
    const now = next[question];
    const blank = was == null || was === "";
    const filled = now != null && now !== "";
    if (blank && filled) out.push({ event: ONBOARDING_QUESTION_EVENT[question], question });
  }
  return out;
}

export function isFunnelSource(value: string): value is FunnelSource {
  return (FUNNEL_SOURCES as readonly string[]).includes(value);
}

export function canonicalFunnelEvent(name: string | null | undefined): FunnelEventName | null {
  const raw = String(name || "").trim();
  if (!raw) return null;
  if (isFunnelEventName(raw)) return raw;
  return FUNNEL_EVENT_ALIASES[raw] ?? null;
}

/**
 * Normalize a raw query value onto the allowlist.
 * Missing / empty / unknown → direct. Only an explicit "other" uses other.
 */
export function normalizeFunnelSource(raw: string | null | undefined): FunnelSource {
  const v = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (!v) return "direct";
  return SOURCE_ALIASES[v] ?? "direct";
}

/** Raw source/utm_source from a query string, or null when neither is present. */
export function rawSourceFromSearch(search: string): string | null {
  const q = search.startsWith("?") ? search.slice(1) : search;
  const params = new URLSearchParams(q);
  const preferred = params.get("source");
  if (preferred != null && preferred.trim() !== "") return preferred;
  const utm = params.get("utm_source");
  if (utm != null && utm.trim() !== "") return utm;
  return null;
}

export function resolveFunnelSource(search: string, stored?: string | null): FunnelSource {
  const raw = rawSourceFromSearch(search);
  if (raw != null) return normalizeFunnelSource(raw);
  if (stored && isFunnelSource(stored)) return stored;
  return "direct";
}

function safeGet(storage: FunnelStorage | null | undefined, key: string): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(storage: FunnelStorage | null | undefined, key: string, value: string): void {
  if (!storage) return;
  try {
    storage.setItem(key, value);
  } catch {
    // Private mode / quota — keep going; analytics must not throw.
  }
}

/**
 * Free-text ad tag. Trimmed, control characters and angle brackets removed,
 * then capped. Empty after that is "not present" — never stored over a value.
 */
export function sanitizeFunnelUtm(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const cleaned = String(raw)
    .replace(/[\u0000-\u001F\u007F<>]/g, "")
    .trim()
    .slice(0, FUNNEL_UTM_MAX);
  return cleaned ? cleaned : null;
}

/** landing_view path. Pathname only: no query, no hash, no `..`. */
export function sanitizeLandingPath(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const pathOnly = raw.trim().split(/[?#]/)[0];
  if (!pathOnly.startsWith("/") || pathOnly.includes("..")) return null;
  if (!/^\/[A-Za-z0-9/_-]{0,80}$/.test(pathOnly)) return null;
  return pathOnly;
}

export function isLandingViewPath(pathname: string | null | undefined): boolean {
  return (LANDING_VIEW_PATHS as readonly string[]).includes(String(pathname));
}

/** The utm fields stored on funnel_events and copied into Checkout metadata. */
export const FUNNEL_UTM_PARAMS = ["utm_campaign", "utm_content", "utm_medium", "utm_source"] as const;
export type FunnelUtmParam = (typeof FUNNEL_UTM_PARAMS)[number];

const FUNNEL_UTM_STORAGE_KEY: Record<FunnelUtmParam, string> = {
  utm_campaign: FUNNEL_UTM_CAMPAIGN_KEY,
  utm_content: FUNNEL_UTM_CONTENT_KEY,
  utm_medium: FUNNEL_UTM_MEDIUM_KEY,
  utm_source: FUNNEL_UTM_SOURCE_KEY,
};

function utmParam(search: string, key: FunnelUtmParam): string | null {
  const q = search.startsWith("?") ? search.slice(1) : search;
  return sanitizeFunnelUtm(new URLSearchParams(q).get(key));
}

function readStoredUtm(storage: FunnelStorage | null | undefined, key: string): string | null {
  return sanitizeFunnelUtm(safeGet(storage, key));
}

export type FunnelUtmFields = {
  utm_campaign?: string;
  utm_content?: string;
  utm_medium?: string;
  utm_source?: string;
};

/**
 * Persist utm_campaign, utm_content, utm_medium, and utm_source the way source
 * is persisted. A non-empty query value replaces the stored one. A missing or
 * empty query value leaves the stored first touch alone.
 */
export function captureFunnelUtms(search: string, storage: FunnelStorage): FunnelUtmFields {
  const out: FunnelUtmFields = {};
  for (const key of FUNNEL_UTM_PARAMS) {
    const value = utmParam(search, key) ?? readStoredUtm(storage, FUNNEL_UTM_STORAGE_KEY[key]);
    if (!value) continue;
    safeSet(storage, FUNNEL_UTM_STORAGE_KEY[key], value);
    out[key] = value;
  }
  return out;
}

export function captureFunnelSource(search: string, storage: FunnelStorage): FunnelSource {
  const source = resolveFunnelSource(search, safeGet(storage, FUNNEL_SOURCE_KEY));
  safeSet(storage, FUNNEL_SOURCE_KEY, source);
  captureFunnelUtms(search, storage);
  return source;
}

/** True when the URL already carries ?source= or any utm_* tag. */
export function snapshotSearchHasAttribution(search: string): boolean {
  if (rawSourceFromSearch(search) != null) return true;
  const q = search.startsWith("?") ? search.slice(1) : search;
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(q);
  } catch {
    return false;
  }
  return FUNNEL_UTM_PARAMS.some((key) => sanitizeFunnelUtm(params.get(key)) != null);
}

/**
 * Source for a /snapshot arrival. No ?source= and no utm_* means the print-ad
 * QR: snapshot_direct. Tags already on the URL, or a source stored earlier in
 * this tab, stay as captureFunnelSource would leave them.
 */
export function captureSnapshotArrivalSource(search: string, storage: FunnelStorage): FunnelSource {
  if (!snapshotSearchHasAttribution(search)) {
    const stored = safeGet(storage, FUNNEL_SOURCE_KEY);
    if (!stored || !isFunnelSource(stored)) {
      safeSet(storage, FUNNEL_SOURCE_KEY, "snapshot_direct");
      captureFunnelUtms(search, storage);
      return "snapshot_direct";
    }
  }
  return captureFunnelSource(search, storage);
}

export function readPersistedSource(storage: FunnelStorage | null | undefined): FunnelSource | null {
  const stored = safeGet(storage, FUNNEL_SOURCE_KEY);
  return stored && isFunnelSource(stored) ? stored : null;
}

/** Stored first-touch utm fields. Reads only — checkout must not rewrite them. */
export function readPersistedUtms(storage: FunnelStorage | null | undefined): FunnelUtmFields {
  const out: FunnelUtmFields = {};
  for (const key of FUNNEL_UTM_PARAMS) {
    const value = readStoredUtm(storage, FUNNEL_UTM_STORAGE_KEY[key]);
    if (value) out[key] = value;
  }
  return out;
}

/**
 * Attribution the checkout POST copies into Stripe metadata. uid is not
 * included: the route takes that from the verified ID token.
 */
export function checkoutFunnelFields(
  deps: { session?: FunnelStorage | null; local?: FunnelStorage | null } = {}
): {
  anonId?: string;
  source?: FunnelSource;
} & FunnelUtmFields {
  const session = deps.session !== undefined ? deps.session : browserStorage();
  const local = deps.local !== undefined ? deps.local : browserLocalStorage();
  const anonId = readFunnelAnonId(local);
  const source = readPersistedSource(session);
  return {
    ...(anonId ? { anonId } : {}),
    ...(source ? { source } : {}),
    ...readPersistedUtms(session),
  };
}

export function getOrCreateFunnelSessionId(storage: FunnelStorage): string {
  const existing = safeGet(storage, FUNNEL_SESSION_KEY);
  if (existing && existing.length > 0) return existing;
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `s_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  safeSet(storage, FUNNEL_SESSION_KEY, id);
  return id;
}

/** A stored dedupe key is either the event name or `event:suffix` (plan, session id). */
export function isFiredKey(value: string): boolean {
  if (isFunnelEventName(value)) return true;
  const split = value.indexOf(":");
  if (split <= 0) return false;
  return isFunnelEventName(value.slice(0, split));
}

export function parseFiredEvents(raw: string | null | undefined): Set<string> {
  const out = new Set<string>();
  if (!raw) return out;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return out;
    for (const item of parsed) {
      if (typeof item === "string" && isFiredKey(item)) out.add(item);
    }
  } catch {
    // ignore corrupt storage
  }
  return out;
}

export function firedKeyFor(event: FunnelEventName, dedupe?: string | null): string {
  const suffix = String(dedupe ?? "")
    .trim()
    .replace(/:/g, "")
    .slice(0, 80);
  return suffix ? `${event}:${suffix}` : event;
}

export function markFired(event: FunnelEventName, storage: FunnelStorage, dedupe?: string | null): boolean {
  const key = firedKeyFor(event, dedupe);
  const fired = parseFiredEvents(safeGet(storage, FUNNEL_FIRED_KEY));
  if (fired.has(key)) return false;
  fired.add(key);
  safeSet(storage, FUNNEL_FIRED_KEY, JSON.stringify([...fired]));
  return true;
}

export function buildFunnelEventDoc(input: {
  event: FunnelEventName;
  source: FunnelSource;
  ts: string;
  score?: number | null;
  weakArea?: string | null;
  sessionId?: string | null;
  plan?: string | null;
  question?: string | null;
  anonId?: string | null;
  uid?: string | null;
  method?: string | null;
  test?: string | null;
  skipped?: boolean | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  utm_medium?: string | null;
  utm_source?: string | null;
  path?: string | null;
  start_level?: string | null;
}): FunnelEventPayload {
  const score =
    typeof input.score === "number" && Number.isFinite(input.score) ? Math.round(input.score) : undefined;
  const weakArea =
    typeof input.weakArea === "string" && input.weakArea.trim() ? input.weakArea.trim().slice(0, 80) : undefined;
  const sessionId =
    typeof input.sessionId === "string" && input.sessionId.trim() ? input.sessionId.trim().slice(0, 80) : undefined;
  const plan = isCheckoutPlanId(input.plan) ? input.plan : undefined;
  const question = isOnboardingQuestionKey(input.question) ? input.question : undefined;
  const anonId = cleanFunnelId(input.anonId) ?? undefined;
  const uid = cleanFunnelId(input.uid, 128) ?? undefined;
  const method =
    input.event === "account_created" && isAccountCreatedMethod(input.method) ? input.method : undefined;
  const testKey = typeof input.test === "string" ? input.test.trim() : "";
  const test =
    input.event === "snapshot_test_done" && SNAPSHOT_TEST_KEYS.has(testKey) ? testKey : undefined;
  const skipped =
    input.event === "snapshot_test_done" && typeof input.skipped === "boolean" ? input.skipped : undefined;
  const utm_campaign = sanitizeFunnelUtm(input.utm_campaign) ?? undefined;
  const utm_content = sanitizeFunnelUtm(input.utm_content) ?? undefined;
  const utm_medium = sanitizeFunnelUtm(input.utm_medium) ?? undefined;
  const utm_source = sanitizeFunnelUtm(input.utm_source) ?? undefined;
  const path =
    input.event === "landing_view" || input.event === "snapshot_view"
      ? sanitizeLandingPath(input.path) ?? undefined
      : undefined;
  const start_level =
    START_LEVEL_EVENTS.has(input.event) && isStartLevel(input.start_level) ? input.start_level : undefined;
  return stripUndefined({
    event: input.event,
    source: input.source,
    ts: input.ts,
    score,
    weakArea,
    sessionId,
    plan,
    question,
    anonId,
    uid,
    method,
    test,
    skipped,
    utm_campaign,
    utm_content,
    utm_medium,
    utm_source,
    path,
    start_level,
  });
}

export function recordFunnelEvent(input: {
  name: string;
  search: string;
  storage: FunnelStorage;
  extras?: FunnelTrackExtras;
  now?: () => string;
  dedupe?: string | null;
  anonId?: string | null;
  uid?: string | null;
}): FunnelEventPayload | null {
  const event = canonicalFunnelEvent(input.name);
  if (!event) return null;
  const source = captureFunnelSource(input.search, input.storage);
  const utms = captureFunnelUtms(input.search, input.storage);
  if (!markFired(event, input.storage, input.dedupe)) return null;
  return buildFunnelEventDoc({
    event,
    source,
    ts: (input.now ?? (() => new Date().toISOString()))(),
    score: input.extras?.score,
    weakArea: input.extras?.weakArea,
    plan: input.extras?.plan,
    question: input.extras?.question,
    method: input.extras?.method,
    test: input.extras?.test,
    skipped: input.extras?.skipped,
    path: input.extras?.path,
    start_level: input.extras?.start_level,
    anonId: input.anonId,
    uid: input.uid,
    sessionId: getOrCreateFunnelSessionId(input.storage),
    utm_campaign: utms.utm_campaign,
    utm_content: utms.utm_content,
    utm_medium: utms.utm_medium,
    utm_source: utms.utm_source,
  });
}

export type FunnelSend = (payload: FunnelEventPayload) => void | Promise<void>;

function defaultBrowserSend(payload: FunnelEventPayload): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new CustomEvent(payload.event, { detail: payload }));
  } catch {
    // ignore
  }
  try {
    const analyticsWindow = window as Window & {
      va?: (command: "event", event: { name: string; data?: Record<string, string | number> }) => void;
    };
    const props: Record<string, string | number> = { source: payload.source };
    if (typeof payload.score === "number") props.score = payload.score;
    if (payload.weakArea) props.weakArea = payload.weakArea;
    if (payload.sessionId) props.sessionId = payload.sessionId;
    if (payload.plan) props.plan = payload.plan;
    if (payload.question) props.question = payload.question;
    if (payload.anonId) props.anonId = payload.anonId;
    if (payload.uid) props.uid = payload.uid;
    if (payload.method) props.method = payload.method;
    if (payload.test) props.test = payload.test;
    if (typeof payload.skipped === "boolean") props.skipped = payload.skipped ? "true" : "false";
    if (payload.utm_campaign) props.utm_campaign = payload.utm_campaign;
    if (payload.utm_content) props.utm_content = payload.utm_content;
    if (payload.utm_medium) props.utm_medium = payload.utm_medium;
    if (payload.utm_source) props.utm_source = payload.utm_source;
    if (payload.path) props.path = payload.path;
    if (payload.start_level) props.start_level = payload.start_level;
    // The Vercel script reads e.name and e.data. A bare string name posts
    // without `en` and the /event ingest answers HTTP 400.
    analyticsWindow.va?.("event", { name: payload.event, data: props });
  } catch {
    // ignore
  }
  void fetch("/api/funnel-event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // Soft-fail: a dead analytics route must not surface to the visitor.
  });
}

function browserStorage(): FunnelStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function browserLocalStorage(): FunnelStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Link the guest id to a Firebase uid. localStorage write is sync; the POST is not. */
export function stitchFunnelAnonToUid(uid: string, storage?: FunnelStorage | null): void {
  try {
    const target = storage ?? browserLocalStorage();
    if (!target) return;
    const anonId = getOrCreateAnonId(target);
    const doc = funnelIdentityStitchDoc({ anonId, uid });
    if (!doc) return;
    safeSet(target, FUNNEL_UID_KEY, doc.uid);
    if (typeof window === "undefined" || typeof fetch !== "function") return;
    void fetch("/api/funnel-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stitch: true, anonId: doc.anonId, uid: doc.uid, ts: doc.ts }),
      keepalive: true,
    }).catch(() => {
      // Soft-fail. Checkout must not wait on the stitch.
    });
  } catch {
    // ignore
  }
}

/**
 * Fire a Ticket 7 funnel event. Never throws. Drops duplicates for this session.
 * `send` is injectable for tests; the browser default POSTs /api/funnel-event
 * and also forwards to Vercel Analytics.
 */
export function fireFunnelEvent(
  name: string,
  extras: FunnelTrackExtras = {},
  deps: {
    search?: string;
    storage?: FunnelStorage | null;
    send?: FunnelSend;
    now?: () => string;
    dedupe?: string | null;
    anonStorage?: FunnelStorage | null;
    anonId?: string | null;
    uid?: string | null;
  } = {}
): FunnelEventPayload | null {
  try {
    const storage = deps.storage ?? browserStorage();
    if (!storage) return null;
    // A pricing tap passes search `?source=` only. Read the live URL first so
    // that override cannot drop utm_campaign / utm_content, and an empty query
    // cannot wipe a first touch already stored.
    if (typeof window !== "undefined" && window.location?.search) {
      captureFunnelUtms(window.location.search, storage);
    }
    const search =
      deps.search ?? (typeof window !== "undefined" ? window.location.search : "");
    const local = deps.anonStorage ?? browserLocalStorage();
    const anonId = deps.anonId ?? (local ? getOrCreateAnonId(local) : null);
    const uid = deps.uid ?? (local ? readFunnelUid(local) : null);
    const payload = recordFunnelEvent({
      name,
      search,
      storage,
      extras,
      now: deps.now,
      dedupe: deps.dedupe,
      anonId,
      uid,
    });
    if (!payload) return null;
    const send = deps.send ?? defaultBrowserSend;
    try {
      const result = send(payload);
      if (result && typeof (result as Promise<void>).catch === "function") {
        void (result as Promise<void>).catch(() => undefined);
      }
    } catch {
      // Analytics failure must not escape to Save / trial.
    }
    return payload;
  } catch {
    return null;
  }
}

/** localStorage key for the once-per-uid first_session_complete guard. */
export function firstSessionCompleteKey(uid: string): string {
  return `sfy_first_session_${uid}`;
}

/**
 * The workout save that should fire first_session_complete: the day just
 * flipped to finished (not a re-save of a finished day) and it is the
 * member's first finished session.
 */
export function isFirstSessionJustFinished(input: {
  finished: boolean;
  flipped: boolean;
  sessionOne: boolean;
}): boolean {
  return input.finished && input.flipped && input.sessionOne;
}

/**
 * Fire first_session_complete at most once per uid on this device. The
 * session fired list resets with the tab, so the guard lives in localStorage.
 * The route also dedupes by uid (onceFunnelDocId). Never throws.
 */
export function fireFirstSessionComplete(
  uid: string | null | undefined,
  deps: {
    local?: FunnelStorage | null;
    storage?: FunnelStorage | null;
    anonStorage?: FunnelStorage | null;
    search?: string;
    send?: FunnelSend;
    now?: () => string;
  } = {}
): FunnelEventPayload | null {
  try {
    const clean = cleanFunnelId(uid, 128);
    if (!clean) return null;
    const local = deps.local !== undefined ? deps.local : browserLocalStorage();
    const key = firstSessionCompleteKey(clean);
    if (safeGet(local, key)) return null;
    const payload = fireFunnelEvent(
      FIRST_SESSION_COMPLETE,
      {},
      {
        storage: deps.storage,
        anonStorage: deps.anonStorage,
        search: deps.search,
        send: deps.send,
        now: deps.now,
        uid: clean,
        dedupe: clean,
      }
    );
    if (payload) safeSet(local, key, payload.ts);
    return payload;
  } catch {
    return null;
  }
}

/**
 * Fixed Firestore doc id for an event stored once per uid. The route writes
 * it with create(), so a repeat POST for the same uid stores nothing new.
 * Null when the event is not once-per-uid or the uid is not a safe id.
 */
export function onceFunnelDocId(event: FunnelEventName, uid: unknown): string | null {
  if (event !== FIRST_SESSION_COMPLETE) return null;
  const clean = cleanFunnelId(uid, 128);
  return clean ? `${event}_${clean}` : null;
}

/** Once-per-uid events need a uid; the route drops them without one. */
export function isOncePerUidFunnelEvent(event: FunnelEventName): boolean {
  return event === FIRST_SESSION_COMPLETE;
}

/**
 * create() on a doc that already exists. Admin SDK: gRPC code 6
 * (ALREADY_EXISTS). Client SDK: code "already-exists".
 */
export function isAlreadyExistsError(e: unknown): boolean {
  if (!e || typeof e !== "object") return false;
  const err = e as { code?: unknown; message?: unknown };
  if (err.code === 6 || err.code === "already-exists" || err.code === "ALREADY_EXISTS") return true;
  return typeof err.message === "string" && err.message.includes("ALREADY_EXISTS");
}

/** Scripted Snapshot path: results → save → trial view → trial click. Progress names are not walked. */
export function runFunnelPath(input: {
  search: string;
  storage?: FunnelStorage;
  extras?: FunnelTrackExtras;
  now?: () => string;
}): FunnelEventPayload[] {
  const storage = input.storage ?? memoryFunnelStorage();
  captureFunnelSource(input.search, storage);
  const out: FunnelEventPayload[] = [];
  for (const name of SNAPSHOT_PATH_EVENTS) {
    const payload = recordFunnelEvent({
      name,
      search: input.search,
      storage,
      extras: input.extras,
      now: input.now,
    });
    if (payload) out.push(payload);
  }
  return out;
}

export function memoryFunnelStorage(seed: Record<string, string> = {}): FunnelStorage {
  const data = { ...seed };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = value;
    },
  };
}

export type FunnelCounts = Record<FunnelEventName, Record<FunnelSource, number>>;

export function emptyFunnelCounts(): FunnelCounts {
  const out = {} as FunnelCounts;
  for (const event of ALL_FUNNEL_EVENTS) {
    out[event] = {
      fb: 0,
      ig: 0,
      email: 0,
      direct: 0,
      other: 0,
      snapshot: 0,
      pricing: 0,
      week1: 0,
      snapshot_direct: 0,
    };
  }
  return out;
}

/** Elli's weekly rollup: count event × source inside [startIso, endIso). */
export function tallyFunnelEvents(
  events: Array<{ event: string; source: string; ts: string }>,
  range: { startIso: string; endIso: string }
): FunnelCounts {
  const out = emptyFunnelCounts();
  for (const row of events) {
    if (row.ts < range.startIso || row.ts >= range.endIso) continue;
    const event = canonicalFunnelEvent(row.event);
    if (!event) continue;
    const source = normalizeFunnelSource(row.source);
    out[event][source] += 1;
  }
  return out;
}
