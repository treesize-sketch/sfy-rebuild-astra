// Checkout C1: Week 0 as a gift, the session-one win, and the age-group reward.
//
// In-app only. The pre-checkout reveal keeps its own lines (revealPolish /
// revealDepth). When a Snapshot score exists, Week 0 repeats that B2 sentence
// and does not invent a second number. Prices, the trial line, and funnel
// events are not touched here.

import { week0ScoreLine } from "./revealDepth";

export const WEEK0_GIFT = {
  eyebrow: "Week 0",
  title: "Find your starting numbers.",
  /** No Snapshot score. Never names a test result that is not on file. */
  plain:
    "These numbers are yours from this week. Week 22 lines them up beside where you finish.",
  cta: "Find my numbers",
  /** The first workout stays one tap away. Nothing is locked behind the tests. */
  train: "Just train today",
} as const;

export function week0CardCopy(score: number | null | undefined): {
  mode: "score" | "plain";
  body: string;
} {
  const scoreLine = week0ScoreLine(score);
  if (scoreLine) return { mode: "score", body: scoreLine };
  return { mode: "plain", body: WEEK0_GIFT.plain };
}
