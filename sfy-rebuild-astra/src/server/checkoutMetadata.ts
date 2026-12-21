import { cleanFunnelId, normalizeFunnelSource, FUNNEL_UTM_PARAMS, sanitizeFunnelUtm, type FunnelUtmParam } from "../lib/funnelEvents";

const STRIPE_FUNNEL_ANON_KEY = "funnel_anon";
const STRIPE_FUNNEL_SOURCE_KEY = "funnel_source";
export function stripeFunnelMetadata(
  input: { anonId?: unknown; source?: unknown } & Partial<Record<FunnelUtmParam, unknown>>
): Record<string, string> {
  const out: Record<string, string> = {};
  const anon = cleanFunnelId(input.anonId);
  if (anon) out[STRIPE_FUNNEL_ANON_KEY] = anon;
  if (typeof input.source === "string" && input.source.trim()) {
    out[STRIPE_FUNNEL_SOURCE_KEY] = normalizeFunnelSource(input.source);
  }
  for (const key of FUNNEL_UTM_PARAMS) {
    const raw = input[key];
    const value = sanitizeFunnelUtm(typeof raw === "string" ? raw : null);
    if (value) out[key] = value;
  }
  return out;
}
export type MetaMatch = {
  fbp?: string;
  fbc?: string;
  clientIp?: string;
  userAgent?: string;
};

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

