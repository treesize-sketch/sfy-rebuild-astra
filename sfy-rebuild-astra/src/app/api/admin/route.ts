import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { computeStats, type AdminUserRecord } from "@/lib/adminStats";
import { compEmails } from "@/lib/compEmails";
import { adminEmails, isAdminEmail } from "@/lib/serverAllowlists";

// Private admin dashboard API. Powers /admin: signup counts, membership-tier
// breakdown, and the feedback inbox. SECURITY is enforced here (not on the
// client): the caller must send a valid Firebase ID token whose email is on the
// ADMIN_EMAILS server allowlist. Reading all users/feedback requires the Firebase
// Admin SDK, so FIREBASE_ADMIN_CREDENTIALS must be set (see firebaseAdmin.ts).
//
// SETUP:
//   ADMIN_EMAILS = comma-separated emails allowed to view /admin (server-only)
//   COMP_EMAILS = comma-separated comp list for the "comped" bucket (server-only)
//   FIREBASE_ADMIN_CREDENTIALS = service-account JSON (already used by billing)

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const adminAuth = getAdminAuth();
  const adminDb = getAdminDb();
  if (!adminAuth || !adminDb) {
    return NextResponse.json(
      { error: "admin_not_configured", detail: "Local admin services unavailable." },
      { status: 503 }
    );
  }
  const admins = adminEmails();
  if (admins.length === 0) {
    return NextResponse.json(
      { error: "admin_allowlist_empty", detail: "Set ADMIN_EMAILS to a comma-separated list of admin emails." },
      { status: 503 }
    );
  }

  let body: { idToken?: string; action?: string; feedbackId?: string; resolved?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  // ---- authenticate + authorize ----
  const token = body?.idToken;
  if (typeof token!=="string" || !token) return NextResponse.json({ error: "missing_token" }, { status: 401 });
  let email: string | undefined;
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    email = decoded.email_verified ? decoded.email : undefined;
  } catch {
    return NextResponse.json({ error: "invalid_token" }, { status: 401 });
  }
  if (!isAdminEmail(email, admins)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  try {
    // ---- action: resolve / reopen a feedback item ----
    if (body.action === "resolveFeedback") {
      if (typeof body.feedbackId!=="string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(body.feedbackId) || typeof body.resolved!=="boolean") return NextResponse.json({ error: "missing_feedbackId" }, { status: 400 });
      await adminDb
        .collection("feedback")
        .doc(body.feedbackId)
        .update(
          {
            status: body.resolved ? "resolved" : "open",
            resolvedAt: body.resolved ? new Date().toISOString() : null,
            resolvedBy: body.resolved ? email : null,
          }
        );
      return NextResponse.json({ ok: true });
    }

    // ---- default action: summary ----
    // 1) All signups come from Firebase Auth (creationTime + email).
    const authRecords: Array<{ uid: string; email: string | null; creationTime?: string }> = [];
    let pageToken: string | undefined;
    do {
      const res = await adminAuth.listUsers(1000, pageToken);
      for (const u of res.users) {
        authRecords.push({
          uid: u.uid,
          email: u.email ?? null,
          creationTime: u.metadata.creationTime,
        });
      }
      pageToken = res.pageToken;
    } while (pageToken && authRecords.length < 5000);

    // 2) Merge with the Firestore users doc for subscription/tier + name.
    const profiles = new Map<string, Record<string, unknown>>();
    const snap = await adminDb.collection("users").get();
    snap.forEach((d) => profiles.set(d.id, d.data()));

    const users: AdminUserRecord[] = authRecords.map((a) => {
      const p = profiles.get(a.uid) || {};
      return {
        uid: a.uid,
        email: a.email,
        name: (p.name as string) ?? null,
        creationTime: a.creationTime,
        subscriptionStatus: p.subscriptionStatus as AdminUserRecord["subscriptionStatus"],
        subscriptionPlan: p.subscriptionPlan as AdminUserRecord["subscriptionPlan"],
        trialEndsAt: p.trialEndsAt as string | undefined,
        currentPeriodEnd: p.currentPeriodEnd as string | undefined,
        stripeCustomerId: (p.stripeCustomerId as string | null | undefined) ?? null,
      };
    });

    const stats = computeStats(users, compEmails(), { recentLimit: 30 });

    // 3) Feedback inbox (newest first).
    const fbSnap = await adminDb
      .collection("feedback")
      .orderBy("createdAt", "desc")
      .limit(200)
      .get();
    const feedback = fbSnap.docs.map((d) => {
      const f = d.data();
      return {
        id: d.id,
        text: (f.text as string) ?? "",
        email: (f.email as string) ?? null,
        name: (f.name as string) ?? null,
        path: (f.path as string) ?? null,
        createdAt: (f.createdAt as string) ?? null,
        status: (f.status as string) ?? "open",
      };
    });
    const openCount = feedback.filter((f) => f.status !== "resolved").length;

    return NextResponse.json({ ok: true, stats, feedback, openCount });
  } catch {
    return NextResponse.json({ error: "server_error" }, { status: 500 });
  }
}
