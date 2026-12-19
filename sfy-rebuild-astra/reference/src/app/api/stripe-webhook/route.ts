import { NextRequest, NextResponse } from "next/server";
import { stripe, planLabel, type PlanId } from "@/lib/stripe";
import { getAdminDb } from "@/lib/firebaseAdmin";
import {
  sendWelcomeEmail,
  sendTrialEndingEmail,
  sendPaymentFailedEmail,
  notifyOwner,
} from "@/lib/email";
import { reserveTrialReminder, skipTrialWillEnd, trialReminderDecision } from "@/lib/trialReminder";
import { firestoreReminderStore } from "@/lib/trialReminderStore";
import { metaMatchFromStripe, sendMetaConversion } from "@/lib/metaCapi";
import { writeServerFunnelEvent, type ServerFunnelDb } from "@/lib/serverFunnelEvents";
import {
  browserEventForTrialConversion,
  browserEventForVerifiedCheckout,
  checkoutConversionStatus,
} from "@/lib/metaEvents";
import type Stripe from "stripe";

// Stripe webhook: keeps Firestore subscription state in sync AND drives all
// transactional email (client confirmations + owner notifications).
//
// Requires on Vercel:
//   STRIPE_WEBHOOK_SECRET       — signing secret (Developers → Webhooks → your endpoint)
//   FIREBASE_ADMIN_CREDENTIALS  — service-account JSON (see firebaseAdmin.ts)
//   RESEND_API_KEY / CONTACT_FROM_EMAIL / CONTACT_TO_EMAIL — for email (see email.ts)
//   META_CAPI_ACCESS_TOKEN      — Conversions API token (server-only). Browser pixel
//                                 still fires without it. See src/lib/metaCapi.ts.
//   META_CAPI_TEST_EVENT_CODE   — optional Events Manager test code. Unset in production.
//   NEXT_PUBLIC_META_PIXEL_ID   — pixel id (already set). Build-time; redeploy to change.
//
// Point Stripe at:  https://sfy-coach.vercel.app/api/stripe-webhook
// Enable these events on the endpoint:
//   checkout.session.completed            → welcome email + "new signup" to Derek
//                                           + Meta StartTrial (trialing) or Purchase (active)
//                                           + funnel_events server_start_trial or server_purchase
//   customer.subscription.updated         → status sync + "trial converted" to Derek
//                                           + Meta Purchase when trialing → active
//                                           + funnel_events server_purchase on that same conversion
//   customer.subscription.deleted         → status sync + "canceled" to Derek
//   customer.subscription.trial_will_end  → trial-end reminder (idempotent on event id;
//                                           skips pass and non-trial subs)
//   invoice.payment_failed                → "payment failed" to client + alert to Derek

export const runtime = "nodejs"; // signature verification needs the raw body + node crypto

async function findUidForSubscription(sub: Stripe.Subscription): Promise<string | null> {
  const meta = sub.metadata?.uid;
  if (meta) return meta;
  const adminDb = getAdminDb();
  if (!adminDb) return null;
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
  if (!customerId) return null;
  const snap = await adminDb.collection("users").where("stripeCustomerId", "==", customerId).limit(1).get();
  return snap.empty ? null : snap.docs[0].id;
}

/** Best-effort {email, name} for a subscriber, from the Firestore user doc then
 * the Stripe customer record. */
async function loadContact(
  uid: string | null,
  customerId: string | null
): Promise<{ email: string | null; name: string | null }> {
  let email: string | null = null;
  let name: string | null = null;
  const adminDb = getAdminDb();
  if (adminDb && uid) {
    try {
      const d = await adminDb.collection("users").doc(uid).get();
      if (d.exists) {
        const p = d.data() as Record<string, unknown>;
        email = (p.email as string) || null;
        name = (p.name as string) || null;
      }
    } catch {}
  }
  if ((!email || !name) && customerId) {
    try {
      const c = await stripe.customers.retrieve(customerId);
      if (c && !("deleted" in c && c.deleted)) {
        email = email || (c.email ?? null);
        name = name || (c.name ?? null);
      }
    } catch {}
  }
  return { email, name };
}

interface SubTs {
  status?: string;
  trial_end?: number | null;
  current_period_end?: number | null;
  items?: { data?: Array<{ current_period_end?: number | null }> };
}

function subscriptionPatch(sub: Stripe.Subscription, overrideStatus?: string) {
  const t = sub as unknown as SubTs;
  const periodEnd = t.current_period_end ?? t.items?.data?.[0]?.current_period_end ?? null;
  return {
    subscriptionStatus: overrideStatus ?? sub.status,
    trialEndsAt: t.trial_end ? new Date(t.trial_end * 1000).toISOString() : null,
    currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
  };
}

const subCustomerId = (sub: Stripe.Subscription) =>
  typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null;

function welcomeSourceUrl(sessionId: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "https://sfy-coach.vercel.app").replace(/\/$/, "");
  return `${base}/welcome?session_id=${encodeURIComponent(sessionId)}`;
}

/**
 * funnel_events row for a server-confirmed StartTrial or Purchase.
 * A failed write is logged and does not fail the webhook or the Meta send.
 */
async function recordServerFunnelConversion(
  db: NonNullable<ReturnType<typeof getAdminDb>>,
  input: {
    stripeEventId: string;
    metaName?: string | null;
    metadata?: Record<string, string> | null;
    clientReferenceId?: string | null;
    uid?: string | null;
    plan?: string | null;
    eventCreated?: number | null;
  }
): Promise<void> {
  try {
    await writeServerFunnelEvent(db as unknown as ServerFunnelDb, input);
  } catch (err) {
    console.error(`stripe-webhook funnel_events write failed (${input.stripeEventId}):`, err);
  }
}

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "STRIPE_WEBHOOK_SECRET not configured" }, { status: 501 });
  }
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "missing stripe-signature header" }, { status: 400 });
  }

  const rawBody = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, secret);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "signature verification failed";
    console.error("stripe-webhook: signature verification failed:", msg);
    return NextResponse.json({ error: `signature verification failed: ${msg}` }, { status: 400 });
  }

  const adminDb = getAdminDb();
  if (!adminDb) {
    console.error(
      `stripe-webhook: FIREBASE_ADMIN_CREDENTIALS is not set — cannot persist event ${event.id} (${event.type}).`
    );
    return NextResponse.json({ received: true, persisted: false, reason: "admin_not_configured" });
  }

  try {
    switch (event.type) {
      // ---- new signup completed checkout ----
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const uid = session.metadata?.uid || session.client_reference_id || null;
        const plan = (session.metadata?.plan as PlanId) || "monthly";
        const customerId =
          typeof session.customer === "string" ? session.customer : session.customer?.id ?? null;

        let sub: Stripe.Subscription | null = null;
        if (session.subscription) {
          const subId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
          try {
            sub = await stripe.subscriptions.retrieve(subId);
          } catch {}
        }
        const patch = sub ? subscriptionPatch(sub) : { subscriptionStatus: "active" as const };
        if (uid) {
          await adminDb
            .collection("users")
            .doc(uid)
            .set({ ...patch, subscriptionPlan: plan, stripeCustomerId: customerId }, { merge: true });
        }

        const contact = await loadContact(uid, customerId);
        const email = session.customer_details?.email || contact.email;
        const name = session.customer_details?.name || contact.name;
        const trialEndsAt = (patch as { trialEndsAt?: string | null }).trialEndsAt ?? null;

        if (email) {
          await sendWelcomeEmail({ to: email, name, planLabel: planLabel(plan), trialEndsAt });
        }
        await notifyOwner("New signup 🎉", [
          `Name: ${name || "(none)"}`,
          `Email: ${email || "(none)"}`,
          `Plan: ${planLabel(plan)}`,
          trialEndsAt ? `Trial ends: ${new Date(trialEndsAt).toDateString()}` : `Status: active`,
          customerId ? `Stripe: https://dashboard.stripe.com/customers/${customerId}` : "",
        ]);
        const conversion = browserEventForVerifiedCheckout({
          sessionId: session.id,
          subscriptionStatus: checkoutConversionStatus({
            mode: session.mode,
            paymentStatus: session.payment_status,
            subscriptionStatus: sub?.status ?? null,
          }),
          plan,
        });
        await sendMetaConversion({
          event: conversion,
          email,
          externalId: uid,
          name,
          ...metaMatchFromStripe(session.metadata),
          eventTime: event.created,
          actionSource: "website",
          sourceUrl: welcomeSourceUrl(session.id),
        });
        await recordServerFunnelConversion(adminDb, {
          stripeEventId: event.id,
          metaName: conversion?.name,
          metadata: session.metadata,
          clientReferenceId: session.client_reference_id,
          uid,
          plan,
          eventCreated: event.created,
        });
        break;
      }

      // ---- status changes (trial→active, →past_due, etc.) ----
      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const uid = await findUidForSubscription(sub);
        if (uid) await adminDb.collection("users").doc(uid).set(subscriptionPatch(sub), { merge: true });

        // Notify Derek exactly once when a trial converts to paid.
        const prev = event.data.previous_attributes as { status?: string } | undefined;
        if (prev?.status === "trialing" && sub.status === "active") {
          const { email, name } = await loadContact(uid, subCustomerId(sub));
          await notifyOwner("Trial converted to paid 💰", [
            `Name: ${name || "(none)"}`,
            `Email: ${email || "(none)"}`,
            subCustomerId(sub) ? `Stripe: https://dashboard.stripe.com/customers/${subCustomerId(sub)}` : "",
          ]);
          const plan = sub.metadata?.plan ?? "";
          const purchase = browserEventForTrialConversion({
            previousStatus: prev.status,
            status: sub.status,
            plan,
            subscriptionId: sub.id,
          });
          if (!purchase) {
            console.warn(
              `stripe-webhook: trial converted to active but Meta Purchase was not sent (plan=${plan || "missing"})`
            );
          }
          // Browser and click ids from checkout. IP and user agent are a week
          // old by now and this event has no browser, so they stay off it.
          const { fbp, fbc } = metaMatchFromStripe(sub.metadata);
          await sendMetaConversion({
            event: purchase,
            email,
            externalId: uid,
            name,
            fbp,
            fbc,
            eventTime: event.created,
            actionSource: "system_generated",
          });
          await recordServerFunnelConversion(adminDb, {
            stripeEventId: event.id,
            metaName: purchase?.name,
            metadata: sub.metadata,
            uid,
            plan,
            eventCreated: event.created,
          });
        }
        break;
      }

      // ---- trial ending soon → remind the client ----
      case "customer.subscription.trial_will_end": {
        // Stripe fires this about 3 days before the trial ends. That event is
        // the clock. Resend only delivers, via sendTrialEndingEmail.
        // Idempotent on the Stripe event id: stripeEvents/{event.id} records
        // sent, skipped, or no_recipient, so a retry does not send a second email.
        // A failed send releases the claim so a later delivery can try once.
        // The $99 pass and any subscription that is not trialing are skipped.
        const sub = event.data.object as Stripe.Subscription;
        const uid = await findUidForSubscription(sub);
        if (uid) await adminDb.collection("users").doc(uid).set(subscriptionPatch(sub), { merge: true });
        const t = sub as unknown as SubTs;
        const decision = trialReminderDecision({
          status: sub.status,
          trialEndUnix: t.trial_end ?? null,
          plan: sub.metadata?.plan ?? null,
        });
        const store = firestoreReminderStore(adminDb);
        if (!decision.send) {
          await skipTrialWillEnd(store, event.id, decision.reason);
          break;
        }
        const gate = await reserveTrialReminder(store, event.id);
        if (gate === "duplicate") break;
        try {
          const { email, name } = await loadContact(uid, subCustomerId(sub));
          if (!email) {
            await store.update(event.id, { status: "no_recipient" });
          } else {
            const sent = await sendTrialEndingEmail({
              to: email,
              name,
              plan: decision.plan,
              trialEndsAt: decision.trialEndsAt,
            });
            if (sent) await store.update(event.id, { status: "sent" });
            else await store.remove(event.id);
          }
        } catch (err) {
          await store.remove(event.id);
          throw err;
        }
        break;
      }

      // ---- payment failed → dunning email + alert Derek ----
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const customerId =
          typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id ?? null;
        let uid: string | null = null;
        if (customerId) {
          const snap = await adminDb
            .collection("users")
            .where("stripeCustomerId", "==", customerId)
            .limit(1)
            .get();
          if (!snap.empty) uid = snap.docs[0].id;
        }
        const contact = await loadContact(uid, customerId);
        const email = invoice.customer_email || contact.email;
        const name = invoice.customer_name || contact.name;
        if (email) await sendPaymentFailedEmail({ to: email, name });
        await notifyOwner("⚠️ Payment failed", [
          `Name: ${name || "(none)"}`,
          `Email: ${email || "(none)"}`,
          `Amount due: ${(invoice.amount_due / 100).toLocaleString("en-US", {
            style: "currency",
            currency: (invoice.currency || "usd").toUpperCase(),
          })}`,
          customerId ? `Stripe: https://dashboard.stripe.com/customers/${customerId}` : "",
        ]);
        break;
      }

      // ---- canceled → status sync + alert Derek ----
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const uid = await findUidForSubscription(sub);
        if (uid) await adminDb.collection("users").doc(uid).set(subscriptionPatch(sub, "canceled"), { merge: true });
        const { email, name } = await loadContact(uid, subCustomerId(sub));
        await notifyOwner("Subscription canceled", [
          `Name: ${name || "(none)"}`,
          `Email: ${email || "(none)"}`,
          subCustomerId(sub) ? `Stripe: https://dashboard.stripe.com/customers/${subCustomerId(sub)}` : "",
        ]);
        break;
      }

      default:
        break;
    }
  } catch (err) {
    console.error(`stripe-webhook: handler error for ${event.type}:`, err);
    return NextResponse.json({ error: "handler_error" }, { status: 500 });
  }

  return NextResponse.json({ received: true, persisted: true });
}
