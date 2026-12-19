import { NextRequest, NextResponse } from "next/server";
import { stripe, getPlan, buildCheckoutParams, type PlanId } from "@/lib/stripe";
import { prepareCheckout } from "@/lib/checkoutGuard";
import { getAdminAuth } from "@/lib/firebaseAdmin";
import { metaMatchFromHeaders, stripeMetaMatch } from "@/lib/metaCapi";
import { stripeFunnelMetadata } from "@/lib/serverFunnelEvents";

// Signed-in checkout. The Firebase ID token is verified here; Stripe's
// client_reference_id and metadata.uid come from decoded.uid. A uid in the
// body is ignored, so a forged client uid cannot open a session for someone else.
//
// A uid who already has a Stripe customer is checked out on that customer.
// trial_period_days is sent only when they have never had a subscription.
// trialing/active returns the account page; past_due/unpaid returns the billing
// portal. The $99 pass stays a one-time payment on this same route.
export const runtime = "nodejs";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export async function POST(req: NextRequest) {
  const adminAuth = getAdminAuth();
  if (!adminAuth) {
    return NextResponse.json(
      { error: "admin_not_configured", detail: "Set FIREBASE_ADMIN_CREDENTIALS to enable checkout." },
      { status: 503 }
    );
  }

  let body: {
    plan?: unknown;
    email?: unknown;
    idToken?: unknown;
    anonId?: unknown;
    source?: unknown;
    utm_campaign?: unknown;
    utm_content?: unknown;
    utm_medium?: unknown;
    utm_source?: unknown;
  };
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

  try {
    const plan = typeof body.plan === "string" ? body.plan : "";
    const selected = getPlan(plan);
    if (!selected) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
    }
    if (!selected.priceId || !selected.priceId.startsWith("price_")) {
      return NextResponse.json(
        {
          error:
            "This plan isn't configured yet. The Stripe Price ID is missing or invalid (must start with 'price_'). See the dashboard checklist.",
        },
        { status: 500 }
      );
    }

    const email = typeof body.email === "string" ? body.email : undefined;
    const decision = await prepareCheckout({ uid, email, mode: selected.mode });
    if (decision.action === "already_subscribed") {
      // SubscribeButton and onboarding redirect to whatever url comes back.
      return NextResponse.json({ url: `${APP_URL}/settings`, alreadySubscribed: true });
    }
    if (decision.action === "portal") {
      const portal = await stripe.billingPortal.sessions.create({
        customer: decision.customerId,
        return_url: `${APP_URL}/settings`,
      });
      return NextResponse.json({ url: portal.url });
    }
    const session = await stripe.checkout.sessions.create(
      buildCheckoutParams({
        plan: selected,
        planId: plan as PlanId,
        uid,
        email,
        appUrl: APP_URL,
        customerId: decision.customerId,
        grantTrial: decision.grantTrial,
        // The webhook has no browser to read, so fbp, fbc, IP and user agent
        // ride along in Stripe metadata for the server StartTrial/Purchase.
        metaMatch: stripeMetaMatch(metaMatchFromHeaders(req.headers, { url: req.url })),
        // Guest id, source, and utm fields for the funnel_events row the
        // webhook writes beside that conversion. Sanitized; uid stays the
        // verified token.
        funnel: stripeFunnelMetadata({
          anonId: body.anonId,
          source: body.source,
          utm_campaign: body.utm_campaign,
          utm_content: body.utm_content,
          utm_medium: body.utm_medium,
          utm_source: body.utm_source,
        }),
      })
    );

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Checkout error:", error);
    const message = error instanceof Error ? error.message : "Checkout failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
