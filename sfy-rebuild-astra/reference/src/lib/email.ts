import { PRICING } from "./site";

// email.ts — transactional email via Resend, reusing the same env + "works today,
// connects later" pattern as api/contact/route.ts. All sends are best-effort:
// if Resend isn't configured (no RESEND_API_KEY / CONTACT_FROM_EMAIL) the helpers
// no-op and return false so a webhook never 500s just because email is unwired.
//
// SETUP (Vercel env):
//   RESEND_API_KEY     — Resend API key
//   CONTACT_FROM_EMAIL — a "From" on a Resend-verified domain (e.g. coach@rootforcept.com)
//   CONTACT_TO_EMAIL   — where owner notifications go (derek@rootforcept.com)
//
// Deliverability depends on the sending DOMAIN being verified in Resend.

const RESEND_TIMEOUT_MS = 5000;

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://sfy-coach.vercel.app";
const BRAND = "Stronger. Faster. Younger.";

export function ownerEmail(): string | null {
  return process.env.CONTACT_TO_EMAIL || null;
}

/** Low-level send. Returns true only if Resend accepted the message. */
export async function sendEmail(args: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  fromName?: string;
  tags?: { name: string; value: string }[];
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.CONTACT_FROM_EMAIL;
  if (!apiKey || !from || !args.to) return false;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        from: `${args.fromName || BRAND} <${from}>`,
        to: [args.to],
        reply_to: args.replyTo || process.env.CONTACT_TO_EMAIL || undefined,
        subject: args.subject,
        html: args.html,
        text: args.text,
        tags: args.tags,
      }),
      signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
    });
    if (!res.ok) console.error("sendEmail: Resend rejected", res.status, await res.text().catch(() => ""));
    return res.ok;
  } catch (e) {
    console.error("sendEmail failed:", e);
    return false;
  }
}

/** Notify Derek (owner). Best-effort. */
export async function notifyOwner(subject: string, lines: string[]): Promise<boolean> {
  const to = ownerEmail();
  if (!to) return false;
  const text = lines.join("\n");
  const html = wrap(`<h2 style="margin:0 0 12px">${escapeHtml(subject)}</h2>${lines
    .map((l) => `<p style="margin:4px 0;color:#333">${escapeHtml(l)}</p>`)
    .join("")}`);
  return sendEmail({ to, subject: `[SFY] ${subject}`, html, text });
}

// ---------- shared layout ----------
function wrap(inner: string): string {
  return `<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px">
    <div style="font-weight:800;font-size:15px;letter-spacing:.02em;color:#0a3320;margin-bottom:16px">STRONGER. FASTER. YOUNGER.</div>
    ${inner}
    <hr style="border:none;border-top:1px solid #eee;margin:24px 0"/>
    <p style="font-size:12px;color:#999;margin:0">Root Force Personal Training LLC · <a href="${APP_URL}" style="color:#999">sfy-coach</a></p>
  </div>`;
}
function button(href: string, label: string): string {
  return `<a href="${href}" style="display:inline-block;background:#0a3320;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;margin:8px 0">${escapeHtml(label)}</a>`;
}
function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));
}
function fmtDate(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

// ---------- customer templates ----------

/** Welcome / trial started. */
export async function sendWelcomeEmail(opts: {
  to: string;
  name?: string | null;
  planLabel: string; // "Monthly ($19/mo)" / "22-Week Pass ($99)" etc.
  trialEndsAt?: string | null;
}): Promise<boolean> {
  const first = (opts.name || "").trim().split(" ")[0];
  const hi = first ? `Hi ${escapeHtml(first)},` : "Welcome,";
  const trialLine = opts.trialEndsAt
    ? `Your free trial is active. Your first payment (${escapeHtml(opts.planLabel)}) will be on <strong>${fmtDate(opts.trialEndsAt)}</strong> — cancel anytime before then and you won't be charged.`
    : `Your membership (${escapeHtml(opts.planLabel)}) is active.`;
  const html = wrap(`
    <h2 style="margin:0 0 8px;color:#0a3320">You're in. Let's get to work.</h2>
    <p style="color:#333;line-height:1.5">${hi}</p>
    <p style="color:#333;line-height:1.5">${trialLine}</p>
    <p style="color:#333;line-height:1.5">Everything's unlocked: your 22-week program, Spotter, PR tracking, and meal coaching. Open the app and start today's session.</p>
    ${button(`${APP_URL}/dashboard`, "Open my dashboard →")}
    <p style="color:#333;line-height:1.5;margin-top:16px">Reply to this email any time — it reaches the team.</p>`);
  const text = `${first ? `Hi ${first},` : "Welcome,"}\n\nYou're in. ${
    opts.trialEndsAt
      ? `Your free trial is active. First payment (${opts.planLabel}) on ${fmtDate(opts.trialEndsAt)} — cancel before then and you won't be charged.`
      : `Your membership (${opts.planLabel}) is active.`
  }\n\nEverything's unlocked. Open your dashboard: ${APP_URL}/dashboard\n\nReply any time — it reaches the team.\n— ${BRAND}`;
  return sendEmail({ to: opts.to, subject: "Welcome to SFY — you're in 💪", html, text });
}

export const TRIAL_ENDING_SUBJECT = "Your free week ends soon";

/**
 * Trial-end reminder copy. Stripe trial_will_end is the clock (about 3 days
 * out). This text does not name a day count. Same inline layout as the other
 * messages in this file. docs/samples/trial-will-end-email.md is a review
 * copy of this function. It is not a second template.
 */
export function trialEndingEmailContent(opts: {
  name?: string | null;
  plan: "monthly" | "annual";
  trialEndsAt: string;
}): { subject: string; html: string; text: string } {
  const first = (opts.name || "").trim().split(" ")[0];
  const hi = first ? `Hi ${escapeHtml(first)},` : "Hi,";
  const hiText = first ? `Hi ${first},` : "Hi,";
  const when = fmtDate(opts.trialEndsAt);
  const price = opts.plan === "annual" ? `Annual ($${PRICING.annual}/yr)` : `Monthly ($${PRICING.monthly}/mo)`;
  const whenBit = when ? ` on ${when}` : "";
  const ends = `Your free week ends${whenBit}. After that, ${price} continues. Cancel anytime before then and you won't be charged. To keep training, you do not need to do anything.`;
  const promise = "We said we'd email before it ends.";
  const manageUrl = `${APP_URL}/settings`;
  const html = wrap(`
    <h2 style="margin:0 0 8px;color:#0a3320">${escapeHtml(TRIAL_ENDING_SUBJECT)}</h2>
    <p style="color:#333;line-height:1.5">${hi}</p>
    <p style="color:#333;line-height:1.5">${escapeHtml(promise)}</p>
    <p style="color:#333;line-height:1.5">${escapeHtml(ends)}</p>
    ${button(manageUrl, "Manage billing")}`);
  const text = `${hiText}\n\n${promise}\n\n${ends}\n\nManage billing: ${manageUrl}\n\n${BRAND}`;
  return { subject: TRIAL_ENDING_SUBJECT, html, text };
}

/** Trial ending soon. Best-effort: returns false when Resend is unwired. */
export async function sendTrialEndingEmail(opts: {
  to: string;
  name?: string | null;
  plan: "monthly" | "annual";
  trialEndsAt: string;
}): Promise<boolean> {
  const built = trialEndingEmailContent(opts);
  return sendEmail({
    to: opts.to,
    subject: built.subject,
    html: built.html,
    text: built.text,
    tags: [{ name: "email", value: "trial-will-end" }],
  });
}

/** Payment failed (dunning). */
export async function sendPaymentFailedEmail(opts: {
  to: string;
  name?: string | null;
}): Promise<boolean> {
  const first = (opts.name || "").trim().split(" ")[0];
  const hi = first ? `Hi ${escapeHtml(first)},` : "Hi,";
  const html = wrap(`
    <h2 style="margin:0 0 8px;color:#0a3320">We couldn't process your payment</h2>
    <p style="color:#333;line-height:1.5">${hi}</p>
    <p style="color:#333;line-height:1.5">Your card was declined, so your latest payment didn't go through. This is usually an expired card or a bank hold — an easy fix.</p>
    <p style="color:#333;line-height:1.5">Update your payment method and we'll take care of the rest. We'll keep your access on while you sort it out.</p>
    ${button(`${APP_URL}/settings`, "Update payment method")}
    <p style="color:#333;line-height:1.5;margin-top:16px">Questions? Just reply — it reaches the team.</p>`);
  const text = `${hi}\n\nYour card was declined, so your latest payment didn't go through — usually an expired card or a bank hold. Update your payment method here and we'll keep your access on while you sort it out: ${APP_URL}/settings\n\nQuestions? Just reply.\n— ${BRAND}`;
  return sendEmail({ to: opts.to, subject: "Action needed: your SFY payment didn't go through", html, text });
}
