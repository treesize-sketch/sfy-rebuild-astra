// starterChips.ts — the one-tap questions on an empty Spotter conversation.
//
// These used to be four fixed strings, which meant a member 40 days in with a
// flagged balance marker and three PRs was offered the same "Where do I start?"
// as someone who signed up ninety seconds ago. The chips are the highest-traffic
// entry point into Spotter — they're what a member taps before they trust it
// enough to type — so they should reflect the person actually holding the phone.
//
// Pure and deterministic on purpose: no model call, no network, unit-tested.
// Nothing here invents training content; each chip is a QUESTION that Spotter
// answers from canon + APP_MAP.

import type { CoachContext } from "./coachContext";

/** The four fixed chips a brand-new member sees. Also the no-context fallback. */
export const DEFAULT_CHIPS = [
  "Where do I start?",
  "Why this phase?",
  "What's the 22-week plan?",
  "What should I eat today?",
];

/**
 * Padding for someone who is already training. "Where do I start?" is the wrong
 * thing to offer a member six weeks in, so orientation questions don't appear here.
 */
export const RETURNING_CHIPS = [
  "Why this phase?",
  "What should I eat today?",
  "Something hurts — can you adjust today?",
  "What's the 22-week plan?",
];

const MAX_CHIPS = 4;

/**
 * Up to four starter questions, most personal first, de-duplicated, always
 * padded back to four from the defaults so the row never looks broken.
 */
export function starterChips(ctx: CoachContext | null): string[] {
  if (!ctx) return [...DEFAULT_CHIPS];

  const brandNew = ctx.totalCheckIns === 0;
  if (brandNew) return [...DEFAULT_CHIPS];

  const chips: string[] = [];

  // Coming back after a gap is the moment most likely to end in a churn, and
  // the one a real coach would name first.
  if ((ctx.daysSinceLastActivity ?? 0) >= 3) {
    chips.push("I've been off for a few days — where do I pick back up?");
  }

  // A flagged longevity marker is the most specific thing we know about them.
  if (ctx.weakestMarker) {
    chips.push(`How do I improve my ${ctx.weakestMarker.toLowerCase()}?`);
  }

  // Their own lift, by name.
  if (ctx.recentPRs && ctx.recentPRs.length > 0) {
    chips.push(`How do I beat my ${ctx.recentPRs[0]}?`);
  }

  // Haven't trained yet today → the single most useful next tap.
  if (!ctx.checkedInToday) {
    chips.push("What's my session today?");
  }

  // A streak worth protecting.
  if (ctx.streak >= 3 && ctx.checkedInToday) {
    chips.push("What should I do on a rest day?");
  }

  for (const d of RETURNING_CHIPS) {
    if (chips.length >= MAX_CHIPS) break;
    if (!chips.includes(d)) chips.push(d);
  }

  return chips.slice(0, MAX_CHIPS);
}
