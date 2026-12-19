import { NextRequest, NextResponse } from "next/server";
import { collection, addDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { checkRateLimit } from "@/lib/rateLimit";

// Booth / waitlist email capture.
// Always stores the lead in Firestore ("leads"); ALSO pushes to Mailchimp when
// MAILCHIMP_* env vars are present (so it works today and connects later with no code change).
//
// NOTE for setup: Firestore rules must allow creating docs in /leads. See MAILCHIMP_SETUP guide.

// RFC-5322 lite — good enough to bounce "@", "a@", "@b", trailing dots, spaces.
// Real deliverability validation happens at Mailchimp.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAILCHIMP_TIMEOUT_MS = 5000;

async function pushToMailchimp(lead: {
  email: string;
  firstName: string;
  goal: string;
  age: string;
  equipment: string;
  note: string;
  tag: string;
}): Promise<boolean> {
  const apiKey = process.env.MAILCHIMP_API_KEY;
  const audienceId = process.env.MAILCHIMP_AUDIENCE_ID;
  // server prefix is the part after the dash in the API key, e.g. "us21"
  const serverPrefix = apiKey?.split("-")[1];
  if (!apiKey || !audienceId || !serverPrefix) return false;

  const res = await fetch(
    `https://${serverPrefix}.api.mailchimp.com/3.0/lists/${audienceId}/members`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(`anystring:${apiKey}`).toString("base64")}`,
      },
      body: JSON.stringify({
        email_address: lead.email,
        status: "subscribed",
        merge_fields: {
          FNAME: lead.firstName,
          GOAL: lead.goal,
          AGE: lead.age,
          EQUIP: lead.equipment,
          NOTES: lead.note,
        },
        tags: [lead.tag],
      }),
      // A slow Mailchimp shouldn't hang the whole signup request.
      signal: AbortSignal.timeout(MAILCHIMP_TIMEOUT_MS),
    }
  );
  // 200 = added; 400 with "Member Exists" is fine for our purposes.
  if (res.ok) return true;
  const body = await res.json().catch(() => ({}));
  return body?.title === "Member Exists";
}

export async function POST(req: NextRequest) {
  // Cheap stopgap rate-limit: 10 signups per IP per minute.
  const rl = checkRateLimit(req, { key: "lead", limit: 10, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
    );
  }

  try {
    const { firstName, email, goal, age, source, equipment, context } = await req.json();

    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 254) {
      return NextResponse.json({ error: "invalid_email" }, { status: 400 });
    }

    const lead = {
      firstName: String(firstName || "").slice(0, 80),
      email: cleanEmail,
      goal: String(goal || "").slice(0, 60),
      age: String(age || "").slice(0, 30),
      equipment: String(equipment || "").slice(0, 60),
      note: String(context || "").slice(0, 200),
      source: String(source || "vegan-summerfest-2026").slice(0, 60),
      // The Mailchimp tag follows `source` so a new capture surface can segment
      // itself without a code change. Booth leads send source="vegan-summerfest-2026"
      // and therefore tag identically to before — this is backward-compatible by
      // construction, not by coincidence. The Youthspan Snapshot sends
      // source="snapshot-2026-08".
      tag: String(source || "vegan-summerfest-2026").slice(0, 60),
      createdAt: new Date().toISOString(),
    };

    let storedInFirestore = false;
    try {
      await addDoc(collection(db, "leads"), lead);
      storedInFirestore = true;
    } catch (e) {
      console.error("lead firestore write failed (check rules):", e);
    }

    let pushedToMailchimp = false;
    try {
      pushedToMailchimp = await pushToMailchimp(lead);
    } catch (e) {
      console.error("mailchimp push failed:", e);
    }

    // If BOTH destinations failed the lead is effectively lost — surface it.
    if (!storedInFirestore && !pushedToMailchimp) {
      return NextResponse.json(
        { ok: false, storedInFirestore, pushedToMailchimp, error: "lead_storage_failed" },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, storedInFirestore, pushedToMailchimp });
  } catch (error) {
    console.error("lead error:", error);
    return NextResponse.json({ error: "Failed to save" }, { status: 500 });
  }
}
