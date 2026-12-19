import { NextRequest, NextResponse } from "next/server";
import { collection, addDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { checkRateLimit } from "@/lib/rateLimit";
import { canContactCoach } from "@/lib/access";
import { isCoachingEmail } from "@/lib/serverAllowlists";

// In-app "message your coach" → reaches Derek.
// ALWAYS stores the message in Firestore ("messages") so nothing is ever lost;
// ALSO emails Derek when an email provider is configured (RESEND_API_KEY +
// CONTACT_TO_EMAIL + CONTACT_FROM_EMAIL) — same "works today, connects later
// with no code change" pattern as the Mailchimp lead flow.
//
// SETUP: Firestore rules must allow creating docs in /messages. For email, add
// RESEND_API_KEY, CONTACT_TO_EMAIL (Derek's inbox), and CONTACT_FROM_EMAIL
// (an address on a Resend-verified domain).

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_TIMEOUT_MS = 5000;

async function emailDerek(msg: {
  name: string;
  email: string;
  body: string;
  page: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO_EMAIL;
  const from = process.env.CONTACT_FROM_EMAIL;
  if (!apiKey || !to || !from) return false;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: msg.email || undefined,
      subject: `New message from ${msg.name || "a member"}`,
      text: `From: ${msg.name || "(no name)"} <${msg.email || "no email"}>\nScreen: ${msg.page || "-"}\n\n${msg.body}`,
    }),
    signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
  });
  return res.ok;
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, { key: "contact", limit: 5, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
    );
  }

  try {
    const { name, email, uid, message, subscriptionStatus, page } = await req.json();

    const body = String(message || "").trim();
    if (body.length < 2) return NextResponse.json({ error: "empty_message" }, { status: 400 });
    if (body.length > 2000) return NextResponse.json({ error: "too_long" }, { status: 400 });

    const cleanEmail = String(email || "").trim().toLowerCase();
    // Entitlement is a product gate, not a security boundary — we still store
    // every message so Derek never loses one, and record whether the sender was
    // entitled at send time.
    const entitled = canContactCoach({ subscriptionStatus, onCoachingList: isCoachingEmail(cleanEmail) });

    const record = {
      name: String(name || "").slice(0, 80),
      email: EMAIL_RE.test(cleanEmail) ? cleanEmail : "",
      uid: String(uid || "").slice(0, 128),
      message: body,
      page: String(page || "").slice(0, 60),
      entitled,
      createdAt: new Date().toISOString(),
    };

    let storedInFirestore = false;
    try {
      await addDoc(collection(db, "messages"), record);
      storedInFirestore = true;
    } catch (e) {
      console.error("contact firestore write failed (check rules):", e);
    }

    let emailed = false;
    try {
      emailed = await emailDerek({ name: record.name, email: record.email, body, page: record.page });
    } catch (e) {
      console.error("contact email send failed:", e);
    }

    if (!storedInFirestore && !emailed) {
      return NextResponse.json({ ok: false, error: "message_delivery_failed" }, { status: 502 });
    }
    return NextResponse.json({ ok: true, storedInFirestore, emailed });
  } catch (error) {
    console.error("contact error:", error);
    return NextResponse.json({ error: "Failed to send" }, { status: 500 });
  }
}
