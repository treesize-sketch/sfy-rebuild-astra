import { staffSetting } from "@/server/environment";
// Server-only comp allowlist. Emails on COMP_EMAILS get full premium access for
// free (beta, friends and family, QA), bypassing Stripe entirely.
//
// COMP_EMAILS is a server env var (comma-separated, no NEXT_PUBLIC_ prefix), so
// Next.js never inlines it into the browser bundle. Import this module only
// from server code (API routes). The browser learns comp status for the
// signed-in account from /api/comp, which verifies the Firebase ID token.
//
// SETUP (Vercel, Production and Preview):
//   COMP_EMAILS = comma-separated emails to comp. Read per request, so a change
//   takes effect on the next deploy of the server functions.

/** Comma-separated list, each entry trimmed and lowercased, blanks dropped. */
export function parseCompEmails(raw: string | null | undefined): string[] {
  return (raw || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** The live comp list from the server env. */
export function compEmails(): string[] {
  return parseCompEmails(staffSetting("COMP_EMAILS"));
}

/** True when the email (any case, surrounding spaces ignored) is on the list. */
export function isCompEmail(
  email: string | null | undefined,
  list: readonly string[] = compEmails()
): boolean {
  const e = (email || "").trim().toLowerCase();
  return !!e && list.includes(e);
}
