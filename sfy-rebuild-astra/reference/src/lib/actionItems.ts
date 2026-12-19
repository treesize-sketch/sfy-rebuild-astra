// actionItems.ts — the deterministic engine behind the Today screen.
// The coach's "top action items" served up clearly: next workout, nutrition
// reminders from real habits, repeating to-dos (Longevity retests), streak
// momentum, and a community tie-in. Each item carries a CTA that deep-links
// straight to where it happens. Built from REAL data (no AI latency), so the
// home screen is instant, reliable, and feels automated.

import type { ProgramPosition } from "./program";
import { programPositionLabel } from "./programLabels";
import type { UserProfile } from "./gemini";
import type { Gamification } from "./gamification";
import { WEEK0_GIFT, week0CardCopy } from "./postSignup";
import { streakFocusCard } from "./streakVoice";

export interface ActionItem {
  id: string;
  icon: string;          // emoji
  title: string;         // short, action-first line
  detail?: string;       // one supporting line
  cta: string;           // button label
  href: string;          // route to deep-link into
  accent: string;        // CSS color for the accent + button
  priority: number;      // lower = surfaced first
}

export interface ActionContext {
  profile: UserProfile | null;
  pos: ProgramPosition;
  game: Gamification | null;
  /** Did the user log a meal today? (from the nutrition log) */
  loggedMealToday: boolean;
  /** Whole days since their last Longevity test, or null if never taken. */
  daysSinceLongevity: number | null;
  /** Most recent win from someone in their tribe, if any. */
  tribeWin: { firstName: string; text: string } | null;
}

function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function truncate(s: string, n: number): string {
  const t = (s || "").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
}

/**
 * Builds the prioritized list of action items for the Today screen.
 * Pure: given the gathered context, returns sorted items.
 */
export function buildActionItems(ctx: ActionContext): ActionItem[] {
  const { profile, pos, game } = ctx;
  const assessmentDone = !!profile?.assessmentCompleted;
  const items: ActionItem[] = [];

  // 1) Primary training action — assessment first, otherwise today's session.
  if (pos.week === 0 && !assessmentDone) {
    items.push({
      id: "assessment",
      icon: "🧬",
      title: WEEK0_GIFT.title,
      // Not "Unlocks your Week 1 program". Nothing is locked (2026-07-26).
      detail: week0CardCopy(null).body,
      cta: WEEK0_GIFT.cta,
      href: "/longevity",
      accent: "var(--sfy-gold)",
      priority: 0,
    });
  } else {
    items.push({
      id: "workout",
      icon: "🏋️",
      title: "Today's workout is ready",
      detail: `${programPositionLabel(pos)}${pos.phase !== "n/a" ? ` · ${pos.phase}` : ""}`,
      cta: "Open workout",
      // Deep-link straight into today's session (one tap), bypassing the block browser.
      href: `/workout?block=${pos.block.key}&week=${pos.weekInBlock}&day=0`,
      accent: "#d99400",
      priority: 1,
    });
  }

  // 2) Showing up. Celebrate a run of 3+. A zero or a short run gets no item:
  // a restart prompt is a missed-day nag, and a 1-2 day run is not urgency.
  if (game && game.currentStreak >= 3) {
    const checkedInToday = game.lastDate === localToday();
    const card = streakFocusCard(game.currentStreak);
    items.push({
      id: "streak",
      icon: "🔥",
      title: card.title,
      detail: checkedInToday ? "You've already shown up today." : card.text,
      cta: checkedInToday ? "See your day" : "Open today",
      href: checkedInToday ? "/dashboard" : "/workout",
      accent: "var(--sfy-lime)",
      priority: 2,
    });
  }

  // 3) Nutrition — driven by their actual logging habit today.
  if (assessmentDone || pos.week > 0) {
    if (!ctx.loggedMealToday) {
      items.push({
        id: "nutrition",
        icon: "🥗",
        title: "Log your meals today",
        detail: "Snap a plate — aim for one big salad and a serving of beans.",
        cta: "Log a meal",
        href: "/nutrition",
        accent: "#1f9d57",
        priority: 3,
      });
    } else {
      items.push({
        id: "nutrition-done",
        icon: "✅",
        title: "Meal logged — nicely done",
        detail: "Round out the day: a salad and a serving of beans or lentils.",
        cta: "Open nutrition",
        href: "/nutrition",
        accent: "#1f9d57",
        priority: 6,
      });
    }
  }

  // 4) Repeating to-do — Longevity retest cadence.
  if (assessmentDone) {
    if (pos.week >= 22) {
      items.push({
        id: "retest",
        icon: "📈",
        title: "Week 22: time for your retest",
        detail: "Monday opens with your Youthspan tests, then a short lift day. See how far you've come.",
        cta: "Open Week 22",
        // Into the week, not straight to /longevity: Monday's first card sends
        // the member to the Snapshot, so it is done once, inside the week.
        href: "/workout?block=retest&week=1&day=0",
        accent: "var(--sfy-gold)",
        priority: 4,
      });
    } else if (ctx.daysSinceLongevity != null && ctx.daysSinceLongevity >= 28) {
      items.push({
        id: "longevity-checkin",
        icon: "📈",
        title: "Monthly Youthspan Snapshot check-in",
        detail: `It's been ${ctx.daysSinceLongevity} days. Retake your tests to track progress.`,
        cta: "Update score",
        href: "/longevity",
        accent: "var(--sfy-gold)",
        priority: 4,
      });
    }
  }

  // 5) Community tie-in — nudge them to celebrate a tribemate's win.
  // DORMANT: no caller populates ctx.tribeWin, and /community is the Skool bridge
  // until after Aug 17 (see src/app/community/CommunityFeed.tsx). Do not wire a
  // source for this until the in-app feed is live again, or the CTA lies.
  if (ctx.tribeWin) {
    items.push({
      id: "community",
      icon: "🎉",
      title: `${ctx.tribeWin.firstName} just shared a win`,
      detail: `“${truncate(ctx.tribeWin.text, 80)}” — go cheer them on.`,
      cta: "Congratulate",
      href: "/community",
      accent: "#7c3aed",
      priority: 5,
    });
  }

  return items.sort((a, b) => a.priority - b.priority);
}
