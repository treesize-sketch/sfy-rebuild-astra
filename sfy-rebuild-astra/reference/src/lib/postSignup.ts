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

export type SessionOneWinCopy = {
  headline: string;
  /** Null when nothing was logged, so the card never says "0 sets". */
  did: string | null;
  next: string;
};

export function sessionOneWin(input: { sets: number; movements: number }): SessionOneWinCopy {
  const sets = Number.isFinite(input.sets) ? Math.max(0, Math.round(input.sets)) : 0;
  const movements = Number.isFinite(input.movements) ? Math.max(0, Math.round(input.movements)) : 0;
  const setWord = sets === 1 ? "set" : "sets";
  const moveWord = movements === 1 ? "movement" : "movements";
  const did =
    sets <= 0
      ? null
      : movements > 0
        ? `You logged ${sets} ${setWord} across ${movements} ${moveWord}.`
        : `You logged ${sets} ${setWord}.`;
  return {
    headline: "Session One complete 🏆",
    did,
    next: "Week 1 builds on what you just did.",
  };
}

/** One label. The celebration renders one button, and only this choice. */
export function sessionOneCtaLabel(offerAgeCompare: boolean): string {
  return offerAgeCompare ? "See how you stack up" : "Back to today";
}
