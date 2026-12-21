import { PLANS } from "./stripe";
// access.ts — the paywall logic.
//
// TWO MODES, switched by NEXT_PUBLIC_PAYWALL_MODE (see paywallMode() below):
//
//   "signup"  (DEFAULT — the safe legacy behavior)
//       Access is granted by account-creation time: every new signup gets a
//       7-day free week, then is gated. This is how the app behaved before the
//       card-required work, so shipping with the flag unset changes NOTHING for
//       existing users — nobody who has access today loses it on deploy.
//
//   "stripe"  (the card-required trial — flip to this when you're ready)
//       Access is granted by the Stripe subscription state, not signup time. A
//       new signup must complete Stripe Checkout (which collects a card) to start
//       their 7-day trial; until then they're gated to /pricing. This closes the
//       loophole where anyone who made an account got a free week with no card.
//
// To flip: set NEXT_PUBLIC_PAYWALL_MODE=stripe in Vercel and redeploy (it's a
// build-time public value, so a one-click Redeploy is needed — no code change).
// To roll back: set it to "signup" (or remove it) and redeploy. Fully reversible.
//
// In BOTH modes:
//   active    → full access (also how comped accounts read; see applyComp)
//   trialing  → full access until trialEndsAt (a real Stripe-managed trial)
//   past_due  → full access during Stripe's dunning/retry window (grace period)
//   Judges / demo / friends-&-family get in with NO card via the comp allowlist
//   (server-only, checked by /api/comp). applyComp makes them read as "active".
//
// The modes only differ for users with NO active Stripe relationship
// (status none/canceled/undefined): "signup" falls back to the free week
// for accounts created BEFORE guest checkout (see SIGNUP_FREE_WEEK_CUTOFF_MS),
// "stripe" gates them. A brand-new account is created at the reveal, before
// Stripe, so creation time alone must not open the program.

export const TRIAL_DAYS = PLANS.monthly.trialDays;

/**
 * Guest checkout (PR E1, 2026-09-28) creates the account before the card.
 * Accounts created at or after this instant do not get a free week from
 * creation time in signup mode. Accounts created earlier keep the week they
 * already had, so a deploy does not lock out someone mid-trial.
 */
export const SIGNUP_FREE_WEEK_CUTOFF_MS = Date.parse("2026-09-28T00:00:00.000Z");

/** Signup-mode free week from account creation. False for new accounts. */
export function signupCreationGrantsAccess(creationTime: string | undefined, now: number): boolean {
  const created = Date.parse(creationTime ?? "");
  if (Number.isNaN(created) || created >= SIGNUP_FREE_WEEK_CUTOFF_MS) return false;
  const end = created + TRIAL_DAYS * 86400000;
  return end > now;
}

export type PaywallMode = "signup" | "stripe";

/** The live paywall mode. Anything other than the explicit string "stripe"
 * means the safe legacy "signup" free-week behavior — so an unset/empty/typo'd
 * value can never accidentally lock users out. */
export function paywallMode(raw?:string): PaywallMode {
  return raw==="stripe"?"stripe":"signup";
}

export interface AccessInput {
  subscriptionStatus?: "trialing" | "active" | "past_due" | "canceled" | "none";
  /** ISO date — the Stripe-managed trial end, set server-side by verify-session/webhook. */
  trialEndsAt?: string;
  /** Firebase user.metadata.creationTime (RFC 1123 string). Drives the free week in "signup" mode. */
  creationTime?: string;
  now?: number;
  /** The server resolves NEXT_PUBLIC_PAYWALL_MODE and supplies the mode. */
  mode?: PaywallMode;
}

/** ms timestamp of the creation-based 7-day window, or null if unknowable.
 * Used by the "signup" paywall mode AND by the /admin dashboard bucketing. */
export function trialEnd(creationTime?: string, _now?: number): number | null {
  void _now;
  const created = Date.parse(creationTime ?? "");
  return isNaN(created) ? null : created + TRIAL_DAYS * 86400000;
}

/** Whole days left in the trial (0 = ends today), or null when not on a trial.
 * Powers the countdown banner. In "stripe" mode it counts the Stripe trial; in
 * "signup" mode it counts the creation-based free week. */
export function trialDaysLeft(input: AccessInput): number | null {
  const now = input.now ?? Date.now();
  // Real subscribers / comped (active) and dunning (past_due): no countdown.
  if (input.subscriptionStatus === "active" || input.subscriptionStatus === "past_due") return null;
  // A real Stripe trial always counts down by its Stripe end date, in either mode.
  if (input.subscriptionStatus === "trialing") {
    const end = Date.parse(input.trialEndsAt ?? "");
    if (isNaN(end) || end <= now) return null;
    return Math.floor((end - now) / 86400000);
  }
  // No Stripe trial. Only the legacy "signup" mode has a free-week countdown,
  // and only for accounts created before guest checkout.
  if ((input.mode ?? paywallMode()) === "signup" && signupCreationGrantsAccess(input.creationTime, now)) {
    const end = trialEnd(input.creationTime);
    if (end == null || end <= now) return null;
    return Math.floor((end - now) / 86400000);
  }
  return null;
}

/** The gate. Active subscribers, in-window Stripe trials, and past_due accounts
 * (grace during dunning) pass in BOTH modes. For users with no active Stripe
 * relationship, "signup" mode grants the creation-based free week while "stripe"
 * mode gates them. Comped accounts read as "active" via applyComp and pass. */
export function hasAccess(input: AccessInput): boolean {
  const now = input.now ?? Date.now();
  // --- these pass regardless of mode ---
  if (input.subscriptionStatus === "active") return true;
  if (input.subscriptionStatus === "past_due") return true; // grace while Stripe retries the card
  if (input.subscriptionStatus === "trialing") {
    const ends = Date.parse(input.trialEndsAt ?? "");
    return isNaN(ends) || ends > now; // lenient if Stripe didn't hand us the date
  }
  // --- no active Stripe relationship (none / canceled / undefined) ---
  if ((input.mode ?? paywallMode()) === "signup") {
    // Legacy free week from account creation, then gated. New accounts
    // (created at the reveal, before Stripe) do not get this week.
    return signupCreationGrantsAccess(input.creationTime, now);
  }
  // "stripe" mode: no subscription = no access (the Brenda fix).
  return false;
}

// ---- direct-coach contact gate (accessible to all, sending gated) ----
// Messaging Derek directly is a paid capability. Until a dedicated "+Derek"
// billing tier exists, the gate is: active subscribers (comped accounts read as
// "active" via applyComp) + an explicit coaching allowlist for anyone Derek
// grants 1:1 access outside billing. The coaching list is server-only
// (src/lib/serverAllowlists.ts): API routes pass isCoachingEmail(),
// and the browser passes the coaching flag from /api/access-flags. Everyone
// else sees the entry point but gets an upsell.
export function canContactCoach(opts: {
  subscriptionStatus?: AccessInput["subscriptionStatus"];
  onCoachingList?: boolean;
}): boolean {
  if (opts.subscriptionStatus === "active") return true;
  return opts.onCoachingList === true;
}
