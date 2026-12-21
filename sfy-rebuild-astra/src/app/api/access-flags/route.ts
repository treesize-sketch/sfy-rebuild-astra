import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebaseAdmin";
import { isAdminEmail, isCoachingEmail } from "@/lib/serverAllowlists";

// Staff flags for the signed-in account. The caller sends its Firebase ID
// token; the answer is { admin, coaching } for the token's verified email only.
// The lists themselves (ADMIN_EMAILS, COACHING_EMAILS, server-only) never leave
// the server. Without Admin credentials the token cannot be checked, so this
// returns 503 and the client treats both flags as false.
export const runtime = "nodejs";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: NextRequest) {
  const adminAuth = getAdminAuth();
  if (!adminAuth) {
    return NextResponse.json(
      { error: "admin_not_configured", detail: "Set FIREBASE_ADMIN_CREDENTIALS to check access flags." },
      { status: 503, headers: NO_STORE }
    );
  }

  let body: { idToken?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400, headers: NO_STORE });
  }
  if (typeof body?.idToken !== "string" || !body.idToken) {
    return NextResponse.json({ error: "missing_token" }, { status: 401, headers: NO_STORE });
  }

  let email: string | undefined;
  try {
    const decoded = await adminAuth.verifyIdToken(body.idToken);
    email = decoded.email_verified ? decoded.email : undefined;
  } catch {
    return NextResponse.json({ error: "invalid_token" }, { status: 401, headers: NO_STORE });
  }

  return NextResponse.json({ admin: isAdminEmail(email), coaching: isCoachingEmail(email) }, { headers: NO_STORE });
}
