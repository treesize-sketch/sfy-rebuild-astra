import {isLeadEventId,newLeadEventId,leadMetaEvent} from "@/lib/metaEvents";
import {sendMetaConversion} from "@/lib/metaCapi";
import { isOnRamp } from "@/lib/onRamp";
import { NextRequest, NextResponse } from "next/server";
import {localAdmin} from "@/server/identity";
import {mailFixture} from "@/server/environment";
import { checkRateLimit } from "@/server/rateLimit";
import { weakestLongevityTest } from "@/lib/longevityTests";
import { sendWeek1Email } from "@/lib/week1Email";
import { isSnapshotHandoffId } from "@/lib/snapshotCarry";
import { readSnapshotHandoffForCapture, saveSnapshotHandoff } from "@/lib/snapshotCarryStore";
import { week1Track } from "@/lib/snapshotHandoff";
import { PLAN_PATH_TAG, planPathEquipment } from "@/lib/snapshotPlanEmail";

export const maxDuration = 30;

// Keep the Snapshot tag and merge fields separate from the booth form.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAILCHIMP_TIMEOUT_MS = 5000;
const SNAPSHOT_TAG = "youthspan-snapshot-2026";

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
  const base = mailFixture();
  if (!base || !/^[^@\s]+@example\.test$/i.test(email)) return false;
  const member = base + "/members/" + encodeURIComponent(email);
  const upsert = await fetch(`${member}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", }, redirect: "error",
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

  const tagRes = await fetch(`${member}/tags`, {
    method: "POST",
    headers: { "Content-Type": "application/json", }, redirect: "error",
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
    const { email, score, values, age, firstName, performingAge, timeTier, equipmentTier, trainingStatus, path, handoffId, eventId } = (await req.json().catch(() => null) ?? {}) as {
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

    let storedInFirestore = false;
    try {
      await localAdmin().db.collection("leads").add({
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
    } catch {
      storedInFirestore = false;
    }

    // Token for the Week 1 email link. Age + score live on snapshot_handoffs
    // with no email on that doc. A missed write still sends the email; the
    // link then opens the questions without a prefill.
    const emailHandoffId = isPlan
      ? planHandoff && typeof handoffId === "string" && isSnapshotHandoffId(handoffId)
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
    const [pushedToMailchimp, week1EmailSent] = await Promise.all([
      tagInMailchimp(cleanEmail, cleanScore, weakArea, isPlan ? [SNAPSHOT_TAG, PLAN_PATH_TAG] : [SNAPSHOT_TAG]).catch(() => {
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
      }).catch(() => {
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

    const leadId=isLeadEventId(eventId)?eventId:newLeadEventId();
    await sendMetaConversion({event:leadMetaEvent(leadId)}).catch(()=>false);
    return NextResponse.json({ ok: true, storedInFirestore, pushedToMailchimp, week1EmailSent, weakArea });
  } catch {
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}
