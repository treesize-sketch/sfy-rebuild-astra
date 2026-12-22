import { PLANS } from "./stripe";
// adminStats.ts — pure logic for the private /admin dashboard. Buckets members
// by their MEMBERSHIP (billing/access) tier and computes signup counts. Kept
// free of Firebase so it can be unit-tested in isolation; the /api/admin route
// feeds it records it has assembled from Firebase Auth (creationTime, email)
// merged with the Firestore users doc (subscriptionStatus).
//
// NOTE: "membership" here is the billing tier (trial vs paid vs comped) — not to
// be confused with skillTier in tier.ts, which is training difficulty.

import { hasAccess, trialEnd, type AccessInput } from "./access";

export type Membership =
  | "active" // paying subscriber
  | "past_due" // paying subscriber whose latest charge failed (in dunning/grace)
  | "trialing" // Stripe-managed trial (card on file)
  | "comped" // on the free comp allowlist (friends & family / beta / judges)
  | "free_trial" // signed up recently but no subscription yet (e.g. abandoned checkout)
  | "expired"; // no active subscription and past the signup window

// Monthly-equivalent price per plan, in dollars. Kept local (not imported from
// stripe.ts) so this file stays a pure, unit-testable module.
//
// 2026-09-14: live checkout is $19 / $159 / $99 Pass. These stay at the OLD
// grandfathered rates on purpose. Everyone currently paying subscribed at
// $22/$189 and keeps that price, so 22 and 189/12 are correct for them. New
// subscribers from today are billed $19/$159 and this figure will overcount
// them by $3/mo. Pass is one-time — 0 MRR. It is a rough dashboard number, not
// the books — pull the Stripe export for anything that has to be exact.
const PLAN_MRR: Record<string, number> = { monthly: PLANS.monthly.legacyReportPrice, annual: PLANS.annual.legacyReportPrice / 12, pass: PLANS.pass.legacyReportPrice };

export interface AdminUserRecord {
  uid?: string;
  email?: string | null;
  name?: string | null;
  /** Firebase Auth account creation time (RFC 1123 / ISO string). */
  creationTime?: string;
  subscriptionStatus?: AccessInput["subscriptionStatus"];
  subscriptionPlan?: "monthly" | "annual" | "pass";
  /** ISO date — present only when Stripe set it. */
  trialEndsAt?: string;
  /** ISO date — end of current paid period (renewal/expiry). */
  currentPeriodEnd?: string;
  /** Stripe customer id, for a direct dashboard link. */
  stripeCustomerId?: string | null;
}

const norm = (e?: string | null) => (e || "").trim().toLowerCase();

/** Classify a single member into exactly one billing/access bucket. */
export function classifyMembership(
  u: AdminUserRecord,
  compEmails: string[],
  now: number = Date.now()
): Membership {
  const comp = new Set(compEmails.map(norm).filter(Boolean));
  if (u.email && comp.has(norm(u.email))) return "comped";
  if (u.subscriptionStatus === "active") return "active";
  if (u.subscriptionStatus === "past_due") return "past_due";

  const access: AccessInput = {
    subscriptionStatus: u.subscriptionStatus,
    trialEndsAt: u.trialEndsAt,
    creationTime: u.creationTime,
    now,
  };
  if (u.subscriptionStatus === "trialing") {
    return hasAccess(access) ? "trialing" : "expired";
  }
  // No Stripe relationship: fall back to the creation-based free week.
  const end = trialEnd(u.creationTime, now);
  if (end == null) return "free_trial"; // unknown creation time = never lock out
  return now < end ? "free_trial" : "expired";
}

export interface AdminStats {
  total: number;
  byMembership: Record<Membership, number>;
  /** How many people are entitled right now (comped/active/past_due/trialing/free_trial). */
  activeNow: number;
  /** Paying subscribers (active + past_due). */
  activePaying: number;
  /** Monthly recurring revenue in dollars (active + past_due, annual amortized). */
  mrr: number;
  /** Share of resolved prospects who converted: active / (active + expired). 0..1. */
  conversionRate: number;
  signupsLast7Days: number;
  signupsLast30Days: number;
  /** Accounts needing attention (payment past due), newest first. */
  needsAttention: Array<AdminUserRecord & { membership: Membership }>;
  /** Most recent signups first, each tagged with its membership bucket. */
  recent: Array<AdminUserRecord & { membership: Membership }>;
}

const DAY = 86400000;

export function computeStats(
  users: AdminUserRecord[],
  compEmails: string[],
  opts: { now?: number; recentLimit?: number } = {}
): AdminStats {
  const now = opts.now ?? Date.now();
  const recentLimit = opts.recentLimit ?? 25;

  const byMembership: Record<Membership, number> = {
    active: 0,
    past_due: 0,
    trialing: 0,
    comped: 0,
    free_trial: 0,
    expired: 0,
  };

  const tagged = users.map((u) => {
    const membership = classifyMembership(u, compEmails, now);
    byMembership[membership] += 1;
    return { ...u, membership };
  });

  const createdMs = (u: AdminUserRecord) => {
    const t = Date.parse(u.creationTime ?? "");
    return Number.isNaN(t) ? 0 : t;
  };

  const signupsLast7Days = tagged.filter((u) => createdMs(u) >= now - 7 * DAY).length;
  const signupsLast30Days = tagged.filter((u) => createdMs(u) >= now - 30 * DAY).length;

  const activeNow =
    byMembership.active +
    byMembership.past_due +
    byMembership.trialing +
    byMembership.comped +
    byMembership.free_trial;

  const activePaying = byMembership.active + byMembership.past_due;

  // MRR: sum monthly-equivalent price over paying subscribers (active + past_due).
  const mrr = Math.round(
    tagged
      .filter((u) => u.membership === "active" || u.membership === "past_due")
      .reduce((sum, u) => sum + (PLAN_MRR[u.subscriptionPlan ?? "monthly"] ?? PLAN_MRR.monthly), 0)
  );

  // Conversion: of prospects whose trial has resolved, how many pay.
  const resolved = byMembership.active + byMembership.expired;
  const conversionRate = resolved > 0 ? byMembership.active / resolved : 0;

  const byRecency = [...tagged].sort((a, b) => createdMs(b) - createdMs(a));
  const needsAttention = byRecency.filter((u) => u.membership === "past_due");
  const recent = byRecency.slice(0, recentLimit);

  return {
    total: users.length,
    byMembership,
    activeNow,
    activePaying,
    mrr,
    conversionRate,
    signupsLast7Days,
    signupsLast30Days,
    needsAttention,
    recent,
  };
}
