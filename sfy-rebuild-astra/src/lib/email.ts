import { mailFixture } from "../server/environment";

export type OutgoingEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  fromName?: string;
  tags?: { name: string; value: string }[];
};

/** Loopback delivery for synthetic recipients only. */
export async function sendEmail(message: OutgoingEmail): Promise<boolean> {
  const base = mailFixture();
  if (!base || !/^[^@\s]+@example\.test$/i.test(message.to)) return false;
  try {
    const response = await fetch(base + "/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ ...message, to: [message.to], from: "app@example.test" }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
import { PLANS } from "./stripe";
const APP_URL = "http://localhost:3000";
const PRICING = { annual: PLANS.annual.price, monthly: PLANS.monthly.price };
const BRAND = "Stronger. Faster. Younger.";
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

