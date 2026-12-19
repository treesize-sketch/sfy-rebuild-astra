// Server-confirmed funnel rows, written by the Stripe webhook at the same
// points it sends Meta StartTrial and Purchase.
//
// Stored names (funnel_events). src/lib/funnelReport.ts maps:
//   server_start_trial → start_trial
//   server_purchase    → purchase
//
// The names are absent from ALL_FUNNEL_EVENTS, so POST /api/funnel-event
// rejects them. A browser cannot record a server conversion.
//
// Fields match the funnel writer: event, source, ts, plan, anonId, uid,
// utm_campaign, utm_content, utm_medium, utm_source. Email, name, IP, user
// agent, and Meta match keys stay out.
//
// Checkout already stores the Firebase uid on client_reference_id and
// metadata.uid. It does not store the guest id. stripeFunnelMetadata adds
// funnel_anon, funnel_source, and the four utm fields when the browser sends
// them. A client_reference_id that is a safe id and is not the uid is read
// as the anon id.

import {
  FUNNEL_COLLECTION,
  FUNNEL_UTM_PARAMS,
  cleanFunnelId,
  isAlreadyExistsError,
  isCheckoutPlanId,
  normalizeFunnelSource,
  sanitizeFunnelUtm,
  type CheckoutPlanId,
  type FunnelSource,
  type FunnelUtmFields,
  type FunnelUtmParam,
} from "./funnelEvents";
import { stripUndefined } from "./firestoreSafe";

export const SERVER_START_TRIAL = "server_start_trial" as const;
export const SERVER_PURCHASE = "server_purchase" as const;

export const SERVER_FUNNEL_EVENT_NAMES = [SERVER_START_TRIAL, SERVER_PURCHASE] as const;
export type ServerFunnelEventName = (typeof SERVER_FUNNEL_EVENT_NAMES)[number];

/** Stripe metadata keys. utm_* match the funnel document fields. */
export const STRIPE_FUNNEL_ANON_KEY = "funnel_anon";
export const STRIPE_FUNNEL_SOURCE_KEY = "funnel_source";

const STRIPE_EVENT_ID_RE = /^[A-Za-z0-9_-]{8,120}$/;

export type ServerFunnelDoc = {
  event: ServerFunnelEventName;
  source: FunnelSource;
  ts: string;
  plan?: CheckoutPlanId;
  anonId?: string;
  uid?: string;
} & FunnelUtmFields;

export type ServerFunnelWriteInput = {
  stripeEventId: string;
  /** Meta event name at this webhook point. StartTrial or Purchase write a row. */
  metaName?: string | null;
  metadata?: Record<string, string> | null;
  clientReferenceId?: string | null;
  /** Uid already resolved by the webhook (metadata, or the users lookup). */
  uid?: string | null;
  plan?: string | null;
  /** Stripe event.created, unix seconds. */
  eventCreated?: number | null;
  now?: () => string;
};

export type ServerFunnelDb = {
  collection(name: string): {
    doc(id: string): {
      create(data: Record<string, unknown>): Promise<unknown>;
    };
  };
};

export function serverFunnelEventForMeta(name: string | null | undefined): ServerFunnelEventName | null {
  if (name === "StartTrial") return SERVER_START_TRIAL;
  if (name === "Purchase") return SERVER_PURCHASE;
  return null;
}

/** Deterministic funnel_events id. A Stripe retry hits the same document. */
export function serverFunnelDocId(event: ServerFunnelEventName, stripeEventId: string): string | null {
  const id = stripeEventId.trim();
  if (!STRIPE_EVENT_ID_RE.test(id)) return null;
  return `${event}_${id}`;
}

function metaValue(metadata: Record<string, string> | null | undefined, key: string): string | null {
  const value = metadata?.[key];
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/**
 * Attribution copied onto the Checkout Session (and the subscription).
 * Empty and unsafe values are omitted. uid and plan are not accepted here.
 */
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

function eventTimestamp(eventCreated: number | null | undefined, now: () => string): string {
  if (typeof eventCreated === "number" && Number.isFinite(eventCreated) && eventCreated > 0) {
    return new Date(Math.floor(eventCreated) * 1000).toISOString();
  }
  return now();
}

/**
 * The row and its doc id, or null when this webhook point is not a
 * StartTrial or Purchase, or the Stripe event id cannot be a doc id.
 */
export function buildServerFunnelWrite(
  input: ServerFunnelWriteInput
): { id: string; data: ServerFunnelDoc } | null {
  const event = serverFunnelEventForMeta(input.metaName);
  if (!event) return null;
  const id = serverFunnelDocId(event, input.stripeEventId);
  if (!id) return null;

  const uid =
    cleanFunnelId(input.uid, 128) ??
    cleanFunnelId(metaValue(input.metadata, "uid"), 128) ??
    cleanFunnelId(input.clientReferenceId, 128) ??
    undefined;
  const explicitAnon = cleanFunnelId(metaValue(input.metadata, STRIPE_FUNNEL_ANON_KEY));
  const referenceAnon = cleanFunnelId(input.clientReferenceId);
  const anonId = explicitAnon ?? (referenceAnon && referenceAnon !== uid ? referenceAnon : undefined);
  const planRaw = metaValue(input.metadata, "plan") ?? input.plan ?? null;
  const plan = isCheckoutPlanId(planRaw) ? planRaw : undefined;
  const utms: Partial<Record<FunnelUtmParam, string>> = {};
  for (const key of FUNNEL_UTM_PARAMS) {
    const value = sanitizeFunnelUtm(metaValue(input.metadata, key));
    if (value) utms[key] = value;
  }

  const data = stripUndefined({
    event,
    source: normalizeFunnelSource(metaValue(input.metadata, STRIPE_FUNNEL_SOURCE_KEY)),
    ts: eventTimestamp(input.eventCreated, input.now ?? (() => new Date().toISOString())),
    plan,
    anonId,
    uid,
    ...utms,
  }) as ServerFunnelDoc;
  return { id, data };
}

/**
 * create() on a fixed doc id. A repeat of the same Stripe event id is an
 * already-exists, not a second row. Any other failure is logged and swallowed.
 */
export async function writeServerFunnelEvent(
  db: ServerFunnelDb,
  input: ServerFunnelWriteInput
): Promise<"stored" | "duplicate" | "skipped"> {
  try {
    const event = serverFunnelEventForMeta(input.metaName);
    const built = buildServerFunnelWrite(input);
    if (!built) {
      if (event) {
        console.error(`funnel_events server write skipped: Stripe event id cannot be a doc id (${event})`);
      }
      return "skipped";
    }
    await db.collection(FUNNEL_COLLECTION).doc(built.id).create(built.data);
    return "stored";
  } catch (err) {
    if (isAlreadyExistsError(err)) return "duplicate";
    console.error(`funnel_events server write failed (${input.stripeEventId}):`, err);
    return "skipped";
  }
}
