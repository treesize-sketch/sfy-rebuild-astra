// streakVoice.ts — showing-up copy for the Daily Five and Today focus.
//
// The streak still counts (gamification.ts). What a member reads never nags a
// gap: no "broke", no missed-day count, no "protect it / keep it alive".
// A run of 3+ is celebrated. Zero, or a short run, stays quiet or warm-neutral.

/** Model instruction for the Today focus card. Not rendered in the UI. */
export const STREAK_FOCUS_RULE =
  "streak ≥ 3. Celebrate the current run in real numbers. Gain framing only: name what showing up adds. Never say the streak must be protected, kept alive, or that a missed day would end it. Under 3, do not invent urgency about the streak.";

/** Model instruction for a gap. Not rendered in the UI. */
export const REENTRY_FOCUS_RULE =
  "they haven't checked in for a few days. Warm and forward. ONE small action for today. Do not count missed days, and do not say a streak broke.";

export interface DailyFiveStreakCopy {
  /** Gold badge. Null when there is nothing to celebrate. */
  badge: string | null;
  /** One line under the count. Null when the badge already says it. */
  note: string | null;
}

/**
 * Nutrition Daily Five header. `streak` null means the count has not loaded
 * yet, so the header stays quiet rather than flashing a zero.
 */
export function dailyFiveStreakCopy(streak: number | null, allDone: boolean): DailyFiveStreakCopy {
  if (streak == null) return { badge: null, note: null };
  if (allDone) {
    return {
      badge: streak > 0 ? `${streak}-day showing-up streak` : null,
      note: streak > 0
        ? "All five. That's the day done. It counts toward your streak."
        : "All five. That's a day of showing up.",
    };
  }
  if (streak > 0) return { badge: `${streak}-day showing-up streak`, note: null };
  return { badge: null, note: "Check them off as you go." };
}

/** Today focus card. Only for a run worth celebrating. */
export function streakFocusCard(streak: number): { title: string; text: string } {
  return {
    title: `${streak} days showing up`,
    text: `You've shown up ${streak} days in a row. Today's session adds to that.`,
  };
}

/**
 * One Home glance after training has started. Hidden at 0 so a gap has no
 * surface at all (no red X, no calendar of empty days).
 */
export function homeStreakLine(streak: number | null, startedTraining: boolean): string | null {
  if (!startedTraining || streak == null || streak <= 0) return null;
  return `${streak}-day showing-up streak`;
}
