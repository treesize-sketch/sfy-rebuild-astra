// Onboarding opening card (Campaign A funnel walk, 2026-10-07, fix 1).
//
// A cold click from an ad used to land on a name field, with no headline, no
// offer and no Derek. About 92% of visitors left before answering anything.
// This card gives before it asks: the ad's promise, how long this takes, who
// built it, and the offer, then one button into the first question.
//
// Copy rules: no em dashes, no age range, never "AI". Prices and trial length
// come from PRICING, and the proof figures come from site.ts, so nothing here
// can drift from /pricing or the homepage.

import type { StoredCheckoutPlan } from "./checkoutPlan";
import { CLIENTS_COACHED, FOUNDER, PRICING, YEARS_COACHING } from "./site";

export const ONBOARDING_INTRO = {
  headline: "Your strongest decade starts with a plan built for you.",
  howLong: "6 quick questions, about a minute, then your 22-week plan.",
  button: "Build my plan",
} as const;

/** One line of proof. The client count only appears when site.ts has one. */
export function introProofLine(): string {
  const clients =
    typeof CLIENTS_COACHED === "number" && CLIENTS_COACHED > 0
      ? `, ${CLIENTS_COACHED.toLocaleString("en-US")}+ clients coached`
      : "";
  return `Built by ${FOUNDER.name}, plant-based trainer for ${YEARS_COACHING} years${clients}.`;
}

/** The offer, matched to the plan this visit's ad or pricing tap chose. */
export function introOfferLine(plan: StoredCheckoutPlan | null): string {
  if (plan === "pass") return `One payment of $${PRICING.pass} covers all 22 weeks.`;
  return `${PRICING.trialDays} days free to try it.`;
}

/**
 * Paid ad links (`?plan=monthly`, `?plan=pass`) open on the first question.
 * Campaign A, 2026-10-09: about 10% of landings reached Q1 with the card in
 * front (14 of 133+ before the Oct 8 card, 5 of 50 after), so for these
 * links the card folds into one line above Q1. Annual and no-plan visits
 * keep the card.
 */
export function isPaidLinkPlan(plan: StoredCheckoutPlan | null): boolean {
  return plan === "monthly" || plan === "pass";
}

/** The card, folded to one line above Q1 on a paid link. */
export function introQ1Line(plan: StoredCheckoutPlan | null): string {
  // The pass offer says "it all": "22 weeks" twice in one line reads as filler.
  const offer = plan === "pass" ? `One payment of $${PRICING.pass} covers it all.` : introOfferLine(plan);
  return `6 quick questions, then your 22-week plan. ${offer}`;
}

/**
 * Show the card only to someone starting from zero. A guest coming back with
 * answers, anyone arriving from the Snapshot (which already gave them a
 * score), or a paid ad link goes straight to the questions.
 */
export function showOnboardingIntro(input: {
  answeredCount: number;
  complete: boolean;
  snapshotArrival: boolean;
  paidLink: boolean;
}): boolean {
  return input.answeredCount === 0 && !input.complete && !input.snapshotArrival && !input.paidLink;
}
