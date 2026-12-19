// Server Conversions API for StartTrial and Purchase.
//
// Sends only when META_CAPI_ACCESS_TOKEN is set. Without it the call no-ops
// and the browser pixel still records the event. Never throws: the Stripe
// webhook must keep confirming email and Firestore even if Meta is down.
//
// Env (Vercel, server-only unless noted):
//   META_CAPI_ACCESS_TOKEN     — Events Manager → pixel → Settings → Conversions API
//   META_CAPI_TEST_EVENT_CODE  — optional Test Events code; unset in production
//   NEXT_PUBLIC_META_PIXEL_ID  — already 892628893719700; build-time, redeploy to change
//
// Webhook touch points (src/app/api/stripe-webhook/route.ts):
//   checkout.session.completed
//     subscription trialing → StartTrial
//     status active (pass, or a plan that charged immediately) → Purchase
//   customer.subscription.updated
//     previous status trialing and status active → Purchase
//     (the browser is not open seven days later)
//
// Match keys (REVIEW.md C-capi): hashed email, uid and name, plus fbp, fbc,
// client IP and user agent when the member's browser supplied them. Meta
// wants the last four unhashed. Checkout copies them from the browser's
// request into Stripe metadata (stripeMetaMatch) so the webhook can send them.

import { createHash } from "node:crypto";
import { getMetaPixelId, type MetaConversionEvent } from "./metaEvents";

export const META_CAPI_TOKEN_ENV = "META_CAPI_ACCESS_TOKEN";
export const META_CAPI_TEST_CODE_ENV = "META_CAPI_TEST_EVENT_CODE";
export const META_GRAPH_VERSION = "v25.0";

export type MetaCapiActionSource = "website" | "system_generated";

export type MetaCapiInput = {
  event: MetaConversionEvent | null;
  email?: string | null;
  externalId?: string | null;
  /** Unix seconds. Stripe event.created is the right value. */
  eventTime?: number | null;
  actionSource: MetaCapiActionSource;
  sourceUrl?: string | null;
  /** Full name ("Ana Maria Lopez"). Split on the first space into fn and ln. */
  name?: string | null;
  fbp?: string | null;
  fbc?: string | null;
  clientIp?: string | null;
  userAgent?: string | null;
};

/** What the member's own browser request tells Meta. Every field optional. */
export type MetaMatch = {
  fbp?: string;
  fbc?: string;
  clientIp?: string;
  userAgent?: string;
};

export type MetaCapiResult = { sent: boolean; reason?: string };

type CapiUserData = {
  em?: string[];
  external_id?: string[];
  fn?: string[];
  ln?: string[];
  fbp?: string;
  fbc?: string;
  client_ip_address?: string;
  client_user_agent?: string;
};

type CapiEvent = {
  event_name: "StartTrial" | "Purchase" | "Lead";
  event_time: number;
  event_id: string;
  action_source: MetaCapiActionSource;
  event_source_url?: string;
  user_data: CapiUserData;
  custom_data: Record<string, unknown>;
};

export type MetaCapiPayload = {
  data: CapiEvent[];
  test_event_code?: string;
};

let warnedMissingToken = false;

function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function hashMetaEmail(email: string): string {
  return sha256(email.trim().toLowerCase());
}

export function hashMetaExternalId(id: string): string {
  return sha256(id.trim());
}

export function hashMetaName(name: string): string {
  return sha256(name.trim().toLowerCase());
}

/** "Ana Maria Lopez" → first "ana", last "maria lopez". One word → first only. */
export function splitMetaName(name: string | null | undefined): { first?: string; last?: string } {
  const clean = (name ?? "").trim().replace(/\s+/g, " ");
  if (!clean) return {};
  const space = clean.indexOf(" ");
  if (space < 0) return { first: clean };
  return { first: clean.slice(0, space), last: clean.slice(space + 1) };
}

type HeaderSource = { get(name: string): string | null };

function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() !== name) continue;
    const value = part.slice(eq + 1).trim();
    try {
      return decodeURIComponent(value) || undefined;
    } catch {
      return value || undefined;
    }
  }
  return undefined;
}

function fbclidFrom(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  try {
    return new URL(url).searchParams.get("fbclid")?.trim() || undefined;
  } catch {
    return undefined;
  }
}

/**
 * fbp, fbc, IP and user agent from a request the member's browser made.
 * The pixel sets _fbp on every visit and _fbc when the visit came from an ad
 * click. With no _fbc cookie, an fbclid on the request URL or referer is
 * turned into one (fb.1.<ms>.<fbclid>), the format the pixel itself writes.
 */
export function metaMatchFromHeaders(
  headers: HeaderSource | null | undefined,
  opts: { url?: string | null; now?: number } = {}
): MetaMatch {
  // Match keys are a bonus. A missing or odd header must never fail the
  // checkout or capture that called this.
  try {
    return readMetaMatch(headers, opts);
  } catch {
    return {};
  }
}

function readMetaMatch(headers: HeaderSource | null | undefined, opts: { url?: string | null; now?: number }): MetaMatch {
  if (!headers || typeof headers.get !== "function") return {};
  const cookie = headers.get("cookie");
  const match: MetaMatch = {};
  const fbp = readCookie(cookie, "_fbp");
  if (fbp) match.fbp = fbp;
  const fbc = readCookie(cookie, "_fbc");
  const fbclid = fbc ? undefined : fbclidFrom(opts.url) ?? fbclidFrom(headers.get("referer"));
  if (fbc) match.fbc = fbc;
  else if (fbclid) match.fbc = `fb.1.${opts.now ?? Date.now()}.${fbclid}`;
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim();
  if (ip) match.clientIp = ip;
  const ua = headers.get("user-agent")?.trim();
  if (ua) match.userAgent = ua;
  return match;
}

// Stripe metadata keys. Values are capped at 500 characters by Stripe.
const STRIPE_META_KEYS = { fbp: "meta_fbp", fbc: "meta_fbc", clientIp: "meta_ip", userAgent: "meta_ua" } as const;

/** MetaMatch → Stripe metadata entries. Missing fields write nothing. */
export function stripeMetaMatch(match: MetaMatch): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of Object.keys(STRIPE_META_KEYS) as (keyof MetaMatch)[]) {
    const value = match[key]?.trim();
    if (value) out[STRIPE_META_KEYS[key]] = value.slice(0, 500);
  }
  return out;
}

/** Stripe metadata → MetaMatch. The inverse of stripeMetaMatch. */
export function metaMatchFromStripe(metadata: Record<string, string> | null | undefined): MetaMatch {
  const match: MetaMatch = {};
  if (!metadata) return match;
  for (const key of Object.keys(STRIPE_META_KEYS) as (keyof MetaMatch)[]) {
    const value = metadata[STRIPE_META_KEYS[key]]?.trim();
    if (value) match[key] = value;
  }
  return match;
}

function customData(event: MetaConversionEvent): Record<string, unknown> {
  if (event.name === "Purchase") {
    return {
      content_name: event.params.content_name,
      value: event.params.value,
      currency: event.params.currency,
    };
  }
  return { content_name: event.params.content_name };
}

export function buildMetaCapiPayload(
  input: MetaCapiInput,
  opts: { now?: number; testEventCode?: string | null } = {}
): MetaCapiPayload | null {
  if (!input.event) return null;
  const userData: CapiUserData = {};
  const email = input.email?.trim();
  const externalId = input.externalId?.trim();
  if (email) userData.em = [hashMetaEmail(email)];
  if (externalId) userData.external_id = [hashMetaExternalId(externalId)];
  if (!userData.em && !userData.external_id) return null;
  const { first, last } = splitMetaName(input.name);
  if (first) userData.fn = [hashMetaName(first)];
  if (last) userData.ln = [hashMetaName(last)];
  const fbp = input.fbp?.trim();
  const fbc = input.fbc?.trim();
  const clientIp = input.clientIp?.trim();
  const userAgent = input.userAgent?.trim();
  if (fbp) userData.fbp = fbp;
  if (fbc) userData.fbc = fbc;
  if (clientIp) userData.client_ip_address = clientIp;
  if (userAgent) userData.client_user_agent = userAgent;

  const eventTime =
    typeof input.eventTime === "number" && Number.isFinite(input.eventTime)
      ? Math.floor(input.eventTime)
      : Math.floor((opts.now ?? Date.now()) / 1000);

  const row: CapiEvent = {
    event_name: input.event.name,
    event_time: eventTime,
    event_id: input.event.eventId,
    action_source: input.actionSource,
    user_data: userData,
    custom_data: customData(input.event),
  };
  const sourceUrl = input.sourceUrl?.trim();
  if (sourceUrl) row.event_source_url = sourceUrl;

  const payload: MetaCapiPayload = { data: [row] };
  const testCode = opts.testEventCode?.trim();
  if (testCode) payload.test_event_code = testCode;
  return payload;
}

function warnMissingToken(): void {
  if (warnedMissingToken) return;
  warnedMissingToken = true;
  console.warn(
    `meta capi skipped: ${META_CAPI_TOKEN_ENV} is not set. Browser pixel events still fire. Add the token in Vercel (server-only) and redeploy.`
  );
}

function eventsReceivedLabel(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(Math.trunc(value));
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return value.trim();
  return undefined;
}

/** Graph trace ids are short tokens. Anything else is dropped so the log cannot carry an address. */
function fbtraceLabel(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const id = value.trim();
  if (!id || id.length > 128) return undefined;
  if (!/^[A-Za-z0-9._:-]+$/.test(id)) return undefined;
  return id;
}

/**
 * A 2xx used to return {sent:true} with no line, so Vercel could not show
 * whether Purchase reached Meta. Log the count and ids only — never the body.
 */
async function logCapiSuccess(res: Response, event: { name: string; eventId: string }): Promise<void> {
  let eventsReceived = "unknown";
  let fbtraceId: string | undefined;
  try {
    const json = JSON.parse(await res.text()) as Record<string, unknown>;
    eventsReceived = eventsReceivedLabel(json.events_received) ?? "unknown";
    fbtraceId = fbtraceLabel(json.fbtrace_id);
  } catch {
    // HTTP already succeeded. A non-JSON body still gets a line.
  }
  const trace = fbtraceId ? ` fbtrace_id=${fbtraceId}` : "";
  console.log(`meta capi ${event.name} sent: events_received=${eventsReceived}${trace} event_id=${event.eventId}`);
}

export async function sendMetaConversion(
  input: MetaCapiInput,
  deps: { fetchImpl?: typeof fetch; now?: number } = {}
): Promise<MetaCapiResult> {
  try {
    if (!input.event) return { sent: false, reason: "no_event" };
    const token = process.env[META_CAPI_TOKEN_ENV]?.trim();
    const pixelId = getMetaPixelId();
    if (!token) {
      warnMissingToken();
      return { sent: false, reason: "missing_META_CAPI_ACCESS_TOKEN" };
    }
    if (!pixelId) return { sent: false, reason: "missing_pixel_id" };

    const payload = buildMetaCapiPayload(input, {
      now: deps.now,
      testEventCode: process.env[META_CAPI_TEST_CODE_ENV],
    });
    if (!payload) return { sent: false, reason: "no_user_data" };

    const fetchImpl = deps.fetchImpl ?? fetch;
    const url = `https://graph.facebook.com/${META_GRAPH_VERSION}/${pixelId}/events?access_token=${encodeURIComponent(token)}`;
    const res = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error(`meta capi ${input.event.name} failed: ${res.status} ${text.slice(0, 300)}`);
      return { sent: false, reason: `http_${res.status}` };
    }
    try {
      await logCapiSuccess(res, input.event);
    } catch {
      // Logging must not turn a delivered event into request_failed.
    }
    return { sent: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "meta capi failed";
    console.error(`meta capi error: ${message}`);
    return { sent: false, reason: "request_failed" };
  }
}
