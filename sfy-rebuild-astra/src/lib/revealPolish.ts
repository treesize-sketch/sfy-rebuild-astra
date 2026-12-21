// Reveal polish (checkout PR A2).
//
// The 22-week map opens on Block 1 (Push). Later blocks stay collapsed so the
// plan reads as a map, not five paragraphs above the checkout button.
// Age-group comparison is a reward after session one, never a second ask on
// the reveal. Copy here is the user-facing voice for that screen: plain
// English, gain framing, no em dashes.

import { resolveScoringProfile, type ScoringProfileInput } from "./scoringProfile";
import { PRICING_TESTIMONIALS } from "../data/testimonials";

/** First training block. Assessment is week 0; Push is Block 1 (weeks 1–4). */
export const REVEAL_OPEN_BLOCK = "push";

export function revealBlockStartsOpen(key: string): boolean {
  return key === REVEAL_OPEN_BLOCK;
}

/** "Your plan is ready, [Name]". A missing name still gets a headline. */
export function revealHeadline(name?: string): string {
  const n = name?.trim();
  return n ? `Your plan is ready, ${n}` : "Your plan is ready";
}

/**
 * First line under the chips. Wording follows the quiz hints for that goal,
 * so the reveal adds no new claim. A missing or unknown goal stays generic.
 */
const GOAL_LINES: Record<string, string> = {
  longevity: "Built to keep you strong and independent for the long haul.",
  physique: "Built to add lean size and shape.",
  performance: "Built for athletic power and conditioning.",
  fat_loss: "Built to lean out and keep your strength.",
  balanced: "Built to look good, feel good and live long.",
};

export function revealGoalLine(primaryGoal?: string | null): string {
  if (!primaryGoal) return "Built from what you just told us.";
  return GOAL_LINES[primaryGoal] ?? "Built from what you just told us.";
}

/**
 * One plain line for how the weeks are shaped. On-ramp wins over the time
 * tier. A missing tier uses the efficient line, the same default the peek uses.
 * This line does not say "22 weeks" or "five tests". The on-ramp minute
 * count lives only here: authored days are 23–30 min, so the chip states none.
 */
export function revealShapeLine(input: { onRamp?: boolean; timeTier?: string | null }): string {
  if (input.onRamp) {
    return "Two sessions a week, about 25 minutes. Four weeks to learn the moves, then you build.";
  }
  if (input.timeTier === "optimal") {
    return "Four sessions a week. Four weeks per phase, long enough to get good at the lifts.";
  }
  return "Three sessions a week. Four weeks per phase, long enough to get good at the lifts.";
}

export const REVEAL_COPY = {
  firstMoveLead: "Find your starting numbers.",
  firstMoveBody:
    "Five quick life tests plus your first lifts. Week 22 uses those numbers to show how far you've come.",
  flexWeek: "Week 13 is open on purpose. A trip or a hard stretch can land here.",
  ageWhy: "Sets how fast the weights climb, so the early weeks feel like progress.",
  timeSubtitle: "Either choice covers the full 22 weeks.",
  signupLead: "Six short questions, then your plan.",
  // Campaign A walk (2026-10-07), fix 2: later phases fold behind one toggle.
  // 2026-10-22: that toggle sits with the Push card, under the Week 1 peek.
  showAllBlocks: "See all 22 weeks",
  hideBlocks: "Show less",
  ageCompareHeadline: "Track where you stand",
  ageCompareBody:
    "You finished a session. This is where that work lines up with people your own age. Add a birth year and a chart, or skip it. Your training stays the same either way.",
} as const;

/**
 * One line of proof next to the Week 1 peek. An excerpt of Veronica's quote,
 * which is already live under the /pricing cards. Sliced from that quote at
 * run time so it cannot drift; null (and nothing renders) if it ever changes.
 */
export function revealProof(): { quote: string; name: string; label: string } | null {
  const veronica = PRICING_TESTIMONIALS.find((t) => t.name === "Veronica");
  if (!veronica) return null;
  const at = veronica.quote.indexOf("even if you are older");
  if (at < 0) return null;
  const excerpt = veronica.quote.slice(at);
  return {
    quote: excerpt.charAt(0).toUpperCase() + excerpt.slice(1),
    name: veronica.name,
    label: veronica.label,
  };
}

/**
 * Program `why` lines stay authored for the rest of the app. On the reveal,
 * an em dash is punctuation we don't print.
 */
export function plainRevealLine(text: string): string {
  return text
    .replace(/\s*—\s*/g, ", ")
    .replace(/\s+,/g, ",")
    .replace(/,\s+/g, ", ")
    .replace(/,{2,}/g, ",")
    .trim();
}

/**
 * Program `why` stays authored for the rest of the app. On the reveal, Push
 * drops the lift names so an on-ramp member doing a goblet squat and a DB
 * bench is not promised a barbell. Every other phase passes through
 * plainRevealLine.
 */
export function revealWhy(blockKey: string, why: string): string {
  if (blockKey === "push") {
    return "Four weeks building the leg and pressing strength behind almost everything you do.";
  }
  return plainRevealLine(why);
}

export function ageCompareDismissKey(uid: string): string {
  return `sfy_age_compare_${uid}`;
}

/**
 * They already answered the chart question (including "skip"), or we have a
 * birth year and a chart. Birth year alone, including the year carried from
 * a Snapshot age, is not enough: the comparison still needs a chart choice.
 */
export function hasAgeGroupAnswers(input: ScoringProfileInput): boolean {
  const profile = resolveScoringProfile(input);
  if (profile.declinedSex) return true;
  return profile.canScoreBodyweightFree;
}

/**
 * After session one, until they dismiss it or answer it. Zero finished
 * sessions is the early path (questions, reveal, checkout). Never true there.
 */
export function showAgeGroupCompare(
  input: ScoringProfileInput & { finishedSessionCount: number; dismissed: boolean }
): boolean {
  if (input.dismissed) return false;
  if (input.finishedSessionCount < 1) return false;
  if (hasAgeGroupAnswers(input)) return false;
  return true;
}
