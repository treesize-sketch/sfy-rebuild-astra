import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/server/rateLimit";
import { handoffRecord, isSnapshotHandoffId } from "@/lib/snapshotCarry";
import { readSnapshotHandoff, saveSnapshotHandoff } from "@/lib/snapshotCarryStore";

export const runtime = "nodejs";

// Token lookup for the Snapshot → questions handoff.
//
// POST creates a record (age, score, weak area) and returns its id. The
// results button puts that id on /onboarding. Email capture does the same
// write from /api/snapshot-capture and puts the id in the Week 1 email.
// GET returns { age, score }. A fresh browser can prefill the age band and
// cite the Youthspan score without localStorage. Email, name, and the five
// test values are not in this response.

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(req, { key: "snapshot-handoff-read", limit: 30, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
    );
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!isSnapshotHandoffId(id)) {
    return NextResponse.json({ error: "invalid_id" }, { status: 400 });
  }

  const row = await readSnapshotHandoff(id);
  if (!row) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ age: row.age, score: row.score }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, { key: "snapshot-handoff-write", limit: 10, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfter) } }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    age?: unknown;
    score?: unknown;
    weakArea?: unknown;
  };
  const preview = handoffRecord(body ?? {});
  if (preview.age == null && preview.score == null) {
    return NextResponse.json({ error: "nothing_to_save" }, { status: 400 });
  }
  const id = await saveSnapshotHandoff(body);
  if (!id) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  return NextResponse.json({ id });
}
