import {
  browserEventForVerifiedCheckout,
  getMetaPixelId,
  hasMetaEvent,
  isLeadEventId,
  rememberMetaEvent,
  type MetaEventStorage,
} from "./metaEvents";

export { getMetaPixelId };

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    _fbq?: unknown;
  }
}

/** eventId from a /api/snapshot-capture body, when the caller sent a Lead id. */
export function leadEventIdFromFetchInit(init: RequestInit | undefined): string | undefined {
  const body = init?.body;
  if (typeof body !== "string") return undefined;
  try {
    const parsed = JSON.parse(body) as { eventId?: unknown };
    return isLeadEventId(parsed.eventId) ? parsed.eventId : undefined;
  } catch {
    return undefined;
  }
}

export function trackMetaEvent(
  event: string,
  params?: Record<string, unknown>,
  eventId?: string
) {
  if (typeof window === "undefined") return;
  if (!getMetaPixelId()) return;
  if (typeof window.fbq !== "function") return;
  try {
    // Pixel option is eventID. The Conversions API field is event_id. Same value.
    if (eventId) window.fbq("track", event, params ?? {}, { eventID: eventId });
    else if (params) window.fbq("track", event, params);
    else window.fbq("track", event);
  } catch {
    // never block UX
  }
}

const PIXEL_RETRY_MS = 300;
const PIXEL_RETRY_MAX = 40;

let metaPixelReady = false;

/** Facebook's preload stub queues calls and has no callMethod yet. */
export function isLiveFbq(fbq: (...args: unknown[]) => void): boolean {
  const pixel = fbq as { callMethod?: unknown; queue?: unknown };
  if (Array.isArray(pixel.queue) && typeof pixel.callMethod !== "function") return false;
  return true;
}

export function isMetaPixelReady(): boolean {
  return metaPixelReady;
}

/** Called from the pixel bootstrap after fbq('init'). Not before. */
export function markMetaPixelReady(): void {
  metaPixelReady = true;
}

function sessionStorageOrNull(): MetaEventStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Fire StartTrial or Purchase once per browser session after verify-session.
 * Retries until the pixel has finished init. The preload stub is not a send,
 * and the dedupe flag is written only after fbq('track') actually runs.
 * A refresh hits sessionStorage; Meta also dedupes the same eventID for 48 hours.
 */
export function deliverVerifiedMetaCheckout(
  input: {
    sessionId: string | null | undefined;
    subscriptionStatus: string | null | undefined;
    plan: string | null | undefined;
  },
  deps: {
    pixelId: string | undefined;
    getFbq: () => ((...args: unknown[]) => void) | null;
    storage: MetaEventStorage | null;
    schedule: (fn: () => void, ms: number) => void;
    attempt?: number;
  }
): void {
  const event = browserEventForVerifiedCheckout(input);
  if (!event || !deps.pixelId) return;
  if (deps.storage && hasMetaEvent(event.eventId, deps.storage)) return;
  const fbq = deps.getFbq();
  // A missing pixel, or the preload stub, is not a send. Remembering it here
  // made a refresh skip StartTrial after the real pixel had loaded.
  if (!fbq || !isLiveFbq(fbq)) {
    const attempt = deps.attempt ?? 0;
    if (attempt >= PIXEL_RETRY_MAX) return;
    deps.schedule(() => {
      deliverVerifiedMetaCheckout(input, { ...deps, attempt: attempt + 1 });
    }, PIXEL_RETRY_MS);
    return;
  }
  try {
    fbq("track", event.name, event.params, { eventID: event.eventId });
  } catch {
    return;
  }
  if (deps.storage) rememberMetaEvent(event.eventId, deps.storage);
}

export function trackVerifiedMetaCheckout(input: {
  sessionId: string | null | undefined;
  subscriptionStatus: string | null | undefined;
  plan: string | null | undefined;
}): void {
  try {
    if (typeof window === "undefined") return;
    deliverVerifiedMetaCheckout(input, {
      pixelId: getMetaPixelId(),
      storage: sessionStorageOrNull(),
      getFbq: () => {
        if (!metaPixelReady) return null;
        return typeof window.fbq === "function" && isLiveFbq(window.fbq) ? window.fbq : null;
      },
      schedule: (fn, ms) => window.setTimeout(fn, ms),
    });
  } catch {
    // never block UX
  }
}

const FIRST_SESSION_PIXEL_EVENT = "FirstSessionComplete";

/** Meta event id for a member's first finished workout. One per uid. */
export function firstSessionPixelEventId(uid: string): string {
  return `FirstSession_${uid}`;
}

function localStorageOrNull(): MetaEventStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Fire the FirstSessionComplete custom event once per uid. Same retry and
 * stub rule as StartTrial: a missing pixel or the preload stub is not a send.
 * The guard is written only after fbq runs, in localStorage so a later visit
 * on this device does not fire it again. Meta also dedupes the eventID.
 */
export function deliverFirstSessionComplete(
  uid: string | null | undefined,
  deps: {
    pixelId: string | undefined;
    getFbq: () => ((...args: unknown[]) => void) | null;
    storage: MetaEventStorage | null;
    schedule: (fn: () => void, ms: number) => void;
    attempt?: number;
  }
): void {
  const id = uid?.trim();
  if (!id || !deps.pixelId) return;
  const eventId = firstSessionPixelEventId(id);
  if (deps.storage && hasMetaEvent(eventId, deps.storage)) return;
  const fbq = deps.getFbq();
  if (!fbq || !isLiveFbq(fbq)) {
    const attempt = deps.attempt ?? 0;
    if (attempt >= PIXEL_RETRY_MAX) return;
    deps.schedule(() => {
      deliverFirstSessionComplete(id, { ...deps, attempt: attempt + 1 });
    }, PIXEL_RETRY_MS);
    return;
  }
  try {
    fbq("trackCustom", FIRST_SESSION_PIXEL_EVENT, { content_name: "first_session" }, { eventID: eventId });
  } catch {
    return;
  }
  if (deps.storage) rememberMetaEvent(eventId, deps.storage);
}

/** Browser entry point. Waits for markMetaPixelReady, like StartTrial. */
export function trackFirstSessionComplete(uid: string | null | undefined): void {
  try {
    if (typeof window === "undefined") return;
    deliverFirstSessionComplete(uid, {
      pixelId: getMetaPixelId(),
      storage: localStorageOrNull(),
      getFbq: () => {
        if (!isMetaPixelReady()) return null;
        return typeof window.fbq === "function" && isLiveFbq(window.fbq) ? window.fbq : null;
      },
      schedule: (fn, ms) => window.setTimeout(fn, ms),
    });
  } catch {
    // never block UX
  }
}

/** Advanced-matching user data for fbq("init"). Hashed here, so the raw email never reaches Meta's script. */
export type PixelUserData = { em?: string; external_id?: string };

async function sha256Hex(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Same normalization as hashMetaEmail / hashMetaExternalId in metaCapi.ts, so
 * the browser and server copies of an event carry identical values. Meta
 * leaves a value that is already a SHA-256 hash alone. Null when there is
 * nothing to match on, or when the browser cannot hash.
 */
export async function pixelUserData(input: {
  email?: string | null;
  uid?: string | null;
}): Promise<PixelUserData | null> {
  try {
    const email = input.email?.trim().toLowerCase();
    const uid = input.uid?.trim();
    const data: PixelUserData = {};
    if (email) data.em = await sha256Hex(email);
    if (uid) data.external_id = await sha256Hex(uid);
    return data.em || data.external_id ? data : null;
  } catch {
    return null;
  }
}

/** email from a /api/snapshot-capture body, so the rest of the visit can match on it. */
export function emailFromFetchInit(init: RequestInit | undefined): string | undefined {
  const body = init?.body;
  if (typeof body !== "string") return undefined;
  try {
    const parsed = JSON.parse(body) as { email?: unknown };
    return typeof parsed.email === "string" && parsed.email.includes("@") ? parsed.email : undefined;
  } catch {
    return undefined;
  }
}
