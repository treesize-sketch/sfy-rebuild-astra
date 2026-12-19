import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebaseAdmin";
import { compEmails, parseCompEmails } from "@/lib/compEmails";
import { FUNNEL_COLLECTION } from "@/lib/funnelEvents";
import {
  FUNNEL_REPORT_TIMEZONE,
  bearerMatches,
  buildFunnelReport,
  etDayWindow,
  mergeExclusionEmails,
  parseExcludeUids,
  type FunnelReportInput,
} from "@/lib/funnelReport";

// Internal, read-only funnel counts for agents.
//
// FUNNEL_REPORT_SECRET  bearer token. Unset → 503. Missing or wrong → 401.
// FUNNEL_REPORT_EXCLUDE_UIDS  optional comma-separated Firebase uids.
// COMP_EMAILS and NEXT_PUBLIC_COMP_EMAILS are resolved to uids here and then
// dropped. The JSON has counts only.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };

function json(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function project(data: Record<string, unknown>): FunnelReportInput {
  return {
    event: data.event,
    ts: data.ts,
    anonId: data.anonId,
    uid: data.uid,
    source: data.source,
    path: data.path,
    utm_campaign: data.utm_campaign,
    utm_content: data.utm_content,
    utm_medium: data.utm_medium,
    start_level: data.start_level,
    trainingStatus: data.trainingStatus,
    startingLevel: data.startingLevel,
    level: data.level,
  };
}

async function uidsForEmails(emails: readonly string[]): Promise<string[] | null> {
  if (emails.length === 0) return [];
  const adminAuth = getAdminAuth();
  if (!adminAuth) return null;
  const uids: string[] = [];
  for (const email of emails) {
    try {
      const user = await adminAuth.getUserByEmail(email);
      if (user.uid) uids.push(user.uid);
    } catch {
      // Allowlist email with no Firebase user. Nothing to exclude.
    }
  }
  return uids;
}

export async function GET(req: NextRequest) {
  const secret = process.env.FUNNEL_REPORT_SECRET;
  if (!secret?.trim()) return json({ error: "not_configured" }, 503);
  if (!bearerMatches(req.headers.get("authorization"), secret)) return json({ error: "unauthorized" }, 401);

  const url = new URL(req.url);
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  const bounds = etDayWindow(from, to);
  if (!bounds) return json({ error: "bad_window" }, 400);

  const adminDb = getAdminDb();
  if (!adminDb) return json({ error: "admin_not_configured" }, 503);

  const emails = mergeExclusionEmails(compEmails(), parseCompEmails(process.env.NEXT_PUBLIC_COMP_EMAILS));
  const resolved = await uidsForEmails(emails);
  if (resolved === null) return json({ error: "admin_not_configured" }, 503);

  const excludeUids = [...resolved, ...parseExcludeUids(process.env.FUNNEL_REPORT_EXCLUDE_UIDS)];

  // Read only. The range is one field, so the automatic ts index is enough.
  const snap = await adminDb
    .collection(FUNNEL_COLLECTION)
    .where("ts", ">=", bounds.startIso)
    .where("ts", "<", bounds.endIso)
    .get();

  const events = snap.docs.map((doc) => project(doc.data() as Record<string, unknown>));
  const report = buildFunnelReport({
    events,
    startIso: bounds.startIso,
    endIso: bounds.endIso,
    excludeUids,
  });

  return json(
    {
      from,
      to,
      timezone: FUNNEL_REPORT_TIMEZONE,
      start: bounds.startIso,
      end: bounds.endIso,
      ...report,
    },
    200
  );
}
