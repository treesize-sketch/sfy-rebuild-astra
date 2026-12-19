import { NextRequest, NextResponse } from "next/server";
import { stripe, type PlanId } from "@/lib/stripe";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";

// Called by the /welcome page after Stripe redirects back. Requires a Firebase
// ID token. The verified uid must match the Checkout Session's
// client_reference_id — a uid in the body is ignored. Writes subscription
// state to /users/{uid} with the Admin SDK. A failed write still returns the
// verified state so the client can persist it. Without Admin credentials the
// token cannot be checked, so this route returns 503.
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const adminAuth = getAdminAuth();
  const adminDb = getAdminDb();
  if (!adminAuth || !adminDb) {
    return NextResponse.json(
      { error: "admin_not_configured", detail: "Set FIREBASE_ADMIN_CREDENTIALS to confirm checkout." },
      { status: 503 }
    );
  }

  let body: { sessionId?: unknown; idToken?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  if (typeof body.idToken !== "string" || !body.idToken) {
    return NextResponse.json({ error: "missing_token" }, { status: 401 });
  }

  let uid: string;
  try {
    const decoded = await adminAuth.verifyIdToken(body.idToken);
    uid = decoded.uid;
  } catch {
    return NextResponse.json({ error: "invalid_token" }, { status: 401 });
  }
  if (typeof body.sessionId !== "string" || !body.sessionId) {
    return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
  }

  try {
    const session = await stripe.checkout.sessions.retrieve(body.sessionId, {
      expand: ["subscription"],
    });

    if (session.client_reference_id !== uid) {
      return NextResponse.json({ error: "Session does not match user" }, { status: 403 });
    }

    const paid = session.payment_status === "paid" || session.status === "complete";
    const sub = session.subscription as import("stripe").Stripe.Subscription | null;

    // Timestamp fields vary by Stripe API version; current_period_end lives on the
    // subscription item in newer versions. Read defensively.
    const subTs = sub as unknown as {
      status?: string;
      trial_end?: number | null;
      current_period_end?: number | null;
      items?: { data?: Array<{ current_period_end?: number | null }> };
    } | null;
    const periodEnd = subTs?.current_period_end ?? subTs?.items?.data?.[0]?.current_period_end ?? null;

    const plan = (session.metadata?.plan as PlanId) || "monthly";
    const status = sub?.status === "trialing" ? "trialing" : sub?.status === "active" ? "active" : paid ? "active" : "none";
    const stripeCustomerId =
      typeof session.customer === "string" ? session.customer : (session.customer?.id ?? null);
    const trialEndsAt = subTs?.trial_end ? new Date(subTs.trial_end * 1000).toISOString() : null;
    const currentPeriodEnd = periodEnd ? new Date(periodEnd * 1000).toISOString() : null;

    // Server-side write so the rules can deny client writes on these fields.
    // A failed write still returns the verified state for the client persist path.
    let serverWritten = false;
    try {
      await adminDb
        .collection("users")
        .doc(uid)
        .set(
          {
            subscriptionStatus: status,
            subscriptionPlan: plan,
            stripeCustomerId,
            trialEndsAt,
            currentPeriodEnd,
          },
          { merge: true }
        );
      serverWritten = true;
    } catch (e) {
      console.error("verify-session: admin write failed, falling back to client write:", e);
    }

    return NextResponse.json({
      ok: paid || status === "trialing",
      subscriptionStatus: status,
      subscriptionPlan: plan,
      stripeCustomerId,
      trialEndsAt,
      currentPeriodEnd,
      serverWritten,
    });
  } catch (error) {
    console.error("verify-session error:", error);
    const message = error instanceof Error ? error.message : "Verification failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
