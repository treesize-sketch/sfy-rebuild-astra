import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";

// Creates a Stripe Billing Portal session so a signed-in member can update their
// card, change plan, or cancel. The "Update payment method" / "Manage my plan"
// links in transactional emails send people to /settings, where a button calls
// this route. Auth: a valid Firebase ID token whose uid owns the Stripe customer.
//
// SETUP: enable the Customer Portal once in Stripe
//   (Settings → Billing → Customer portal → Activate). No code change needed after.

export const runtime = "nodejs";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://sfy-coach.vercel.app";

export async function POST(req: NextRequest) {
  const adminAuth = getAdminAuth();
  const adminDb = getAdminDb();
  if (!adminAuth || !adminDb) {
    return NextResponse.json(
      { error: "admin_not_configured", detail: "Set FIREBASE_ADMIN_CREDENTIALS to enable billing management." },
      { status: 503 }
    );
  }

  let body: { idToken?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (!body.idToken) return NextResponse.json({ error: "missing_token" }, { status: 401 });

  let uid: string;
  try {
    const decoded = await adminAuth.verifyIdToken(body.idToken);
    uid = decoded.uid;
  } catch {
    return NextResponse.json({ error: "invalid_token" }, { status: 401 });
  }

  const snap = await adminDb.collection("users").doc(uid).get();
  const customerId = snap.exists ? (snap.data()?.stripeCustomerId as string | undefined) : undefined;
  if (!customerId) {
    // No Stripe customer yet (e.g. comped/never subscribed) — send them to pricing.
    return NextResponse.json({ error: "no_customer", url: `${APP_URL}/pricing` }, { status: 200 });
  }

  try {
    const portal = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${APP_URL}/settings`,
    });
    return NextResponse.json({ url: portal.url });
  } catch (e) {
    console.error("billing-portal error:", e);
    const message = e instanceof Error ? e.message : "portal_failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
