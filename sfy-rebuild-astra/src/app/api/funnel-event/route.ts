import { NextRequest, NextResponse } from "next/server";
import { addDoc, collection, doc as firestoreDoc, setDoc } from "firebase/firestore";
import { funnelClient, getAdminDb } from "@/server/funnelDb";
import { checkRateLimit } from "@/server/rateLimit";
import {
  FUNNEL_COLLECTION,
  buildFunnelEventDoc,
  canonicalFunnelEvent,
  funnelIdentityStitchDoc,
  isAlreadyExistsError,
  isOncePerUidFunnelEvent,
  normalizeFunnelSource,
  onceFunnelDocId,
} from "@/lib/funnelEvents";

export const runtime = "nodejs";

// Ticket 7 storage. Public Snapshot visitors have no Firebase Auth, so this
// route is the write path — the browser never talks to Firestore directly.
//
// Both SDK paths are restricted to local emulators.
export async function POST(req: NextRequest) {
  try {
    const rl = checkRateLimit(req, { key: "funnel-event", limit: 40, windowMs: 60_000 });
    if (!rl.ok) {
      return NextResponse.json({ ok: true, stored: false, error: "rate_limited" });
    }

    const body = (await req.json().catch(() => ({}))) as {
      event?: string;
      source?: string;
      ts?: string;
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
      stitch?: boolean;
    };

    if (body.stitch === true) {
      const stitch = funnelIdentityStitchDoc({ anonId: body.anonId, uid: body.uid, ts: body.ts });
      if (!stitch) {
        return NextResponse.json({ ok: true, stored: false, error: "bad_stitch" });
      }
      let stored = false;
      const adminDb = getAdminDb();
      if (adminDb) {
        try {
          await adminDb.collection(FUNNEL_COLLECTION).add(stitch);
          stored = true;
        } catch {
          // Analytics failures are non-blocking.
        }
      }
      if (!stored) {
        try {
          await addDoc(collection(funnelClient(), FUNNEL_COLLECTION), stitch);
          stored = true;
        } catch {
          // Analytics failures are non-blocking.
        }
      }
      return NextResponse.json({ ok: true, stored });
    }

    const event = canonicalFunnelEvent(body.event);
    if (!event) {
      return NextResponse.json({ ok: true, stored: false, error: "unknown_event" });
    }

    const doc = buildFunnelEventDoc({
      event,
      source: normalizeFunnelSource(body.source),
      ts: typeof body.ts === "string" && body.ts.trim() ? body.ts.trim() : new Date().toISOString(),
      score: body.score,
      weakArea: body.weakArea,
      sessionId: body.sessionId,
      plan: body.plan,
      question: body.question,
      anonId: body.anonId,
      uid: body.uid,
      method: body.method,
      test: body.test,
      skipped: body.skipped,
      utm_campaign: body.utm_campaign,
      utm_content: body.utm_content,
      utm_medium: body.utm_medium,
      utm_source: body.utm_source,
      path: body.path,
      start_level: body.start_level,
    });

    // first_session_complete is stored once per uid under a fixed doc id.
    // create() fails on a repeat; that counts as stored, not as an error.
    const onceId = onceFunnelDocId(event, doc.uid);
    if (isOncePerUidFunnelEvent(event) && !onceId) {
      return NextResponse.json({ ok: true, stored: false, error: "missing_uid" });
    }

    let stored = false;
    const adminDb = getAdminDb();
    if (adminDb) {
      try {
        if (onceId) await adminDb.collection(FUNNEL_COLLECTION).doc(onceId).create(doc);
        else await adminDb.collection(FUNNEL_COLLECTION).add(doc);
        stored = true;
      } catch (e) {
        if (onceId && isAlreadyExistsError(e)) {
          return NextResponse.json({ ok: true, stored: true, duplicate: true });
        }
        // Analytics failures are non-blocking.
      }
    }
    if (!stored && onceId) {
      // Client SDK has no create(). The same fixed id still keeps one doc per uid.
      try {
        await setDoc(firestoreDoc(funnelClient(), FUNNEL_COLLECTION, onceId), doc);
        stored = true;
      } catch {
        // Analytics failures are non-blocking.
      }
    }
    if (!stored && !onceId) {
      try {
        await addDoc(collection(funnelClient(), FUNNEL_COLLECTION), doc);
        stored = true;
      } catch {
        // Analytics failures are non-blocking.
      }
    }

    return NextResponse.json({ ok: true, stored });
  } catch {
    // Analytics failures are non-blocking.
    return NextResponse.json({ ok: true, stored: false });
  }
}
