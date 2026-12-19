import { isOnRamp } from "@/lib/onRamp";
import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { collection, addDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { checkRateLimit } from "@/lib/rateLimit";
import { weakestLongevityTest } from "@/lib/longevityTests";
import { sendWeek1Email } from "@/lib/week1Email";
import { isSnapshotHandoffId } from "@/lib/snapshotCarry";
import { readSnapshotHandoffForCapture, saveSnapshotHandoff } from "@/lib/snapshotCarryStore";
import { week1Track } from "@/lib/snapshotHandoff";
import { isLeadEventId, leadMetaEvent, newLeadEventId } from "@/lib/metaEvents";
import { metaMatchFromHeaders, sendMetaConversion } from "@/lib/metaCapi";
import { PLAN_PATH_TAG, planPathEquipment } from "@/lib/snapshotPlanEmail";

export const maxDuration = 30;

// Snapshot email capture -- A1 in claude/app-dev-handoff.md, spec by Marcella
// 2026-08-30, wired 2026-08-31.
//
// Deliberately its OWN route, not a reuse of /api/lead: /api/lead's Mailchimp
// push sends a different merge-field set (FNAME, GOAL, AGE, EQUIP, NOTES) and
// tags by a generic `source` string, and that route is shared with the booth
// / waitlist capture surface. The 5-day nurture sequence sitting in Draft in
// Mailchimp reads exactly two merge fields, SCORE and WEAKAREA, off exactly
// one tag, `youthspan-snapshot-2026` -- if those drifted because a shared
// route's schema changed for an unrelated reason, Email 1 would send with
// blanks. A single-purpose route keeps that contract from moving by accident,
// and /api/lead is untouched by this ticket.
//
// XPRIZE testing clause: this is a capture on the RESULTS screen, never a
// gate in front of it. /snapshot always renders the score first regardless of
// whether this route is ever called, and calling it is entirely optional --
// see the comment above the email block in src/app/snapshot/page.tsx.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAILCHIMP_TIMEOUT_MS = 5000;
const SNAPSHOT_TAG = "youthspan-snapshot-2026";

// WEAKAREA must never go out empty -- Email 1 of the nurture sequence reads it
// into a sentence, and Mailchimp renders a missing merge field as nothing at
// all, so a blank ships a broken sentence to a real person (Marcella,
// 2026-08-31). weakestLongevityTest() returns null when the visitor skipped
// every one of the five tests -- rare, since /snapshot still scores a fully
// skipped battery off its deterministic fallback, but reachable. This is what
// goes out in that case. It is deliberately NOT one of the five test names: we
// measured nothing, so naming a specific weakness would be an invention, and
// the whole reason WEAKAREA is computed here instead of read off the model's
// output is that a merge field feeding live email has to be explainable.
const WEAKAREA_FALLBACK = "Overall movement";

// PUT (upsert), then tag as a separate call. The members PUT/PATCH endpoint
// does not reliably apply tags -- the tags sub-resource is Mailchimp's
// documented way to add one -- and PUT (vs /api/lead's POST) means a member
// who already exists, including someone retaking the Snapshot, gets SCORE and
// WEAKAREA refreshed instead of a 400 "Member Exists" that goes nowhere.
async function tagInMailchimp(
  email: string,
  score: number | null,
  weakArea: string | null,
  tags: string[]
): Promise<boolean> {
  const apiKey = process.env.MAILCHIMP_API_KEY;
  const audienceId = process.env.MAILCHIMP_AUDIENCE_ID;
  // Server prefix is the part after the dash in the API key, e.g. "us21".
  const serverPrefix = apiKey?.split("-")[1];
  if (!apiKey || !audienceId || !serverPrefix) return false;

  const auth = `Basic ${Buffer.from(`anystring:${apiKey}`).toString("base64")}`;
  const hash = crypto.createHash("md5").update(email.trim().toLowerCase()).digest("hex");
  const base = `https://${serverPrefix}.api.mailchimp.com/3.0/lists/${audienceId}/members`;

  const upsert = await fetch(`${base}/${hash}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Authorization: auth },
    body: JSON.stringify({
      email_address: email,
      status_if_new: "subscribed",
      merge_fields: {
        SCORE: score != null ? String(score) : "",
        WEAKAREA: weakArea ?? "",
      },
    }),
    signal: AbortSignal.timeout(MAILCHIMP_TIMEOUT_MS),
  });
  if (!upsert.ok) return false;

  const tagRes = await fetch(`${base}/${hash}/tags`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: auth },
    body: JSON.stringify({ tags: tags.map((name) => ({ name, status: "active" })) }),
    signal: AbortSignal.timeout(MAILCHIMP_TIMEOUT_MS),
  });
  return tagRes.ok;
}

export async function POST(req: NextRequest) {
  // Same shape as /api/lead's stopgap limiter: per-IP, per-instance.
  const rl = checkRateLimit(req, { key: "snapshot-capture", limit: 10, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
    );
  }

  try {
    const { email, score, values, age, firstName, performingAge, timeTier, equipmentTier, trainingStatus, path, handoffId, eventId } = (await req.json().catch(() => ({}))) as {
      email?: string;
      score?: number | null;
      values?: Record<string, number | undefined>;
      age?: number | null;
      firstName?: string | null;
      performingAge?: number | null;
      timeTier?: string | null;
      equipmentTier?: string | null;
      /** Activity answer from the questions; picks the beginner on-ramp Week 1. */
      trainingStatus?: string | null;
      path?: string | null;
      handoffId?: string | null;
      eventId?: string | null;
    };
    const isPlan = path === "plan";

    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 254) {
      return NextResponse.json({ error: "invalid_email" }, { status: 400 });
    }

    const planHandoff = isPlan && typeof handoffId === "string" ? await readSnapshotHandoffForCapture(handoffId) : null;
    const cleanScore = isPlan
      ? planHandoff?.score ?? null
      : typeof score === "number" && Number.isFinite(score)
        ? Math.max(0, Math.min(100, Math.round(score)))
        : null;
    const weakArea = isPlan
      ? planHandoff?.weakArea?.trim() || WEAKAREA_FALLBACK
      : weakestLongevityTest(values ?? {}) ?? WEAKAREA_FALLBACK;
    const cleanAge = isPlan
      ? planHandoff?.age ?? null
      : typeof age === "number" && Number.isFinite(age)
        ? age
        : null;
    const cleanFirst = !isPlan && typeof firstName === "string" ? firstName : null;
    const cleanPerforming =
      !isPlan && typeof performingAge === "number" && Number.isFinite(performingAge) ? performingAge : null;
    // The handoff holds age, score, and weak area only. The five test values
    // are never stored on it, so the plan path sends the weak area instead and
    // the email names that test without citing numbers.
    const emailValues = isPlan ? {} : values ?? {};
    const emailWeakArea = isPlan ? planHandoff?.weakArea ?? null : null;

    // Same collection /api/lead writes to -- Firestore is schemaless per doc
    // and this repo has no firestore.rules file to add a new collection to,
    // so reusing "leads" means no new console step for Derek. Extra fields
    // (score, weakArea, tag) are additive; nothing reading "leads" for its
    // existing fields (firstName, goal, ...) breaks by their absence here.
    let storedInFirestore = false;
    try {
      await addDoc(collection(db, "leads"), {
        email: cleanEmail,
        source: isPlan ? "youthspan-snapshot-plan" : "youthspan-snapshot",
        tag: SNAPSHOT_TAG,
        ...(isPlan ? { path: "plan", tags: [SNAPSHOT_TAG, PLAN_PATH_TAG] } : {}),
        score: cleanScore,
        weakArea,
        age: cleanAge,
        createdAt: new Date().toISOString(),
      });
      storedInFirestore = true;
    } catch (e) {
      console.error("snapshot-capture firestore write failed (check rules):", e);
    }

    // Token for the Week 1 email link. Age + score live on snapshot_handoffs
    // with no email on that doc. A missed write still sends the email; the
    // link then opens the questions without a prefill.
    const emailHandoffId = isPlan
      ? typeof handoffId === "string" && isSnapshotHandoffId(handoffId)
        ? handoffId
        : null
      : await saveSnapshotHandoff({
          age: cleanAge,
          score: cleanScore,
          weakArea,
        });

    // Day-0 Week 1 is Resend transactional. Mailchimp keeps the tag + SCORE /
    // WEAKAREA merge fields for Elli's list; do not also fire her 6003 Email 1
    // from this route (she owns skip/rewrite of that automation).
    const leadId = isLeadEventId(eventId) ? eventId : newLeadEventId();
    const [pushedToMailchimp, week1EmailSent] = await Promise.all([
      tagInMailchimp(cleanEmail, cleanScore, weakArea, isPlan ? [SNAPSHOT_TAG, PLAN_PATH_TAG] : [SNAPSHOT_TAG]).catch((e) => {
        console.error("snapshot-capture mailchimp push failed:", e);
        return false;
      }),
      sendWeek1Email({
        to: cleanEmail,
        score: cleanScore,
        values: emailValues,
        age: cleanAge,
        firstName: cleanFirst,
        performingAge: cleanPerforming,
        // Track picked in the questions, when the page has one. Only picks
        // the Week 1 sessions. Not stored and not sent to Mailchimp. No track
        // keeps the four-session email.
        tier: week1Track(timeTier) ?? undefined,
        handoffId: emailHandoffId,
        // Plan path: score, age, and weak area come from the handoff. With no
        // handoff the email skips the score and the gap line entirely.
        weakArea: emailWeakArea,
        planPath: isPlan,
        // Plan path: the equipment card picks the gear wording. Like the
        // track, it is not stored and not sent to Mailchimp.
        equipment: isPlan ? planPathEquipment(equipmentTier) : null,
        // Beginner on-ramp (audit item 23): a new beginner is emailed the
        // on-ramp's 2-session Week 1, not the standard 3 or 4.
        onRamp: isOnRamp({ trainingStatus: typeof trainingStatus === "string" ? trainingStatus : null }),
      }).catch((e) => {
        console.error("snapshot-capture week1 email failed:", e);
        return false;
      }),
    ]);

    // If BOTH capture destinations failed the lead is effectively lost -- surface it.
    // A missed Resend send does not fail the capture; the tag still landed.
    if (!storedInFirestore && !pushedToMailchimp) {
      return NextResponse.json(
        { ok: false, storedInFirestore, pushedToMailchimp, week1EmailSent, error: "capture_failed" },
        { status: 502 }
      );
    }

    // Same event id the browser pixel sends, so Meta dedupes one Lead.
    // A Meta miss must not fail a capture that already landed.
    await sendMetaConversion({
      event: leadMetaEvent(leadId),
      email: cleanEmail,
      name: cleanFirst,
      ...metaMatchFromHeaders(req.headers, { url: req.url }),
      actionSource: "website",
      sourceUrl: `${req.nextUrl.origin}${isPlan ? "/onboarding" : "/snapshot"}`,
    });

    return NextResponse.json({ ok: true, storedInFirestore, pushedToMailchimp, week1EmailSent, weakArea });
  } catch (error) {
    console.error("snapshot-capture error:", error);
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}
