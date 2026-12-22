import { staffSetting } from "@/server/environment";
// Server-only staff allowlists, same pattern as the comp list (compEmails.ts):
//   ADMIN_EMAILS    = who may open the /admin team dashboard
//   COACHING_EMAILS = who may message Derek directly outside billing
// Both are server env vars (comma-separated, no NEXT_PUBLIC_ prefix), so Next.js
// never inlines them into the browser bundle. Import this module only from
// server code (API routes). The browser learns its own flags from
// /api/access-flags, which verifies the Firebase ID token. There is no
// NEXT_PUBLIC_ fallback.
//
// SETUP (Vercel, Production and Preview): set ADMIN_EMAILS and COACHING_EMAILS.
// Read per request, so a change takes effect on the next deploy of the server
// functions.

/** Comma-separated list, each entry trimmed and lowercased, blanks dropped. */
export function parseEmailList(raw: string | null | undefined): string[] {
  return (raw || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/** The live admin list from the server env. */
export function adminEmails(): string[] {
  return parseEmailList(staffSetting("ADMIN_EMAILS"));
}

/** The live coaching list from the server env. */
export function coachingEmails(): string[] {
  return parseEmailList(staffSetting("COACHING_EMAILS"));
}

function onList(email: string | null | undefined, list: readonly string[]): boolean {
  const e = (email || "").trim().toLowerCase();
  return !!e && list.includes(e);
}

/** Comped accounts have active membership in Settings, including direct coaching. */
export function hasCoachingException(email?:string){
  return isCoachingEmail(email)||onList(email,parseEmailList(staffSetting("COMP_EMAILS")));
}

/** True when the email (any case, surrounding spaces ignored) is on ADMIN_EMAILS. */
export function isAdminEmail(email: string | null | undefined, list: readonly string[] = adminEmails()): boolean {
  return onList(email, list);
}

/** True when the email (any case, surrounding spaces ignored) is on COACHING_EMAILS. */
export function isCoachingEmail(email: string | null | undefined, list: readonly string[] = coachingEmails()): boolean {
  return onList(email, list);
}
