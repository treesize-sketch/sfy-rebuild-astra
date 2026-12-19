// coachContext.ts — gathers the user's recent real activity so the Today brief
// can reference actual progress ("you're on a 5-day streak", "your balance was
// your weak spot — today has balance work") instead of feeling generic.
// Cheap by design: one Firestore read (gamification) + localStorage.

import { getGamification } from "./gamification";
import { fetchLongevitySessions } from "./longevity";
import { getPRs, displayPRName } from "./prs";
import type { LoggedPlate } from "./nutritionTargets";
import type { UserProfile } from "./gemini";

export interface CoachContext {
  streak: number;
  totalCheckIns: number;
  checkedInToday: boolean;
  youthspanScore?: number;
  youthspanLabel?: string;
  youthspanTopLever?: string;
  weakestMarker?: string; // a longevity test flagged as "watch"
  recentMeals?: string[];
  /** The last few FULL plate analyses. Feeds the silent nutrition signals in
   * nutritionTargets.ts — never rendered, never summarised to the member. */
  recentPlates?: LoggedPlate[];
  /** Most recent PR lift names (up to 3, newest first). */
  recentPRs?: string[];
  /** Days since the last check-in of any kind (workout/meal). Undefined = never. */
  daysSinceLastActivity?: number;
  /** Nutrition intervention level from the profile (0 = foundation default). */
  nutritionLevel?: number;
}

function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export async function gatherCoachContext(uid: string, profile: UserProfile | null): Promise<CoachContext> {
  const ctx: CoachContext = { streak: 0, totalCheckIns: 0, checkedInToday: false };
  ctx.nutritionLevel = profile?.interventionLevel ?? 0;

  try {
    const g = await getGamification(uid);
    ctx.streak = g.currentStreak;
    ctx.totalCheckIns = g.totalCheckIns;
    ctx.checkedInToday = g.lastDate === localDate();
    if (g.lastDate) {
      const days = Math.round(
        (new Date(localDate() + "T00:00:00").getTime() - new Date(g.lastDate + "T00:00:00").getTime()) / 86400000
      );
      if (days >= 0) ctx.daysSinceLastActivity = days;
    }
  } catch {}

  // Recent PRs (one Firestore read) — lets Spotter celebrate real numbers.
  try {
    const prs = await getPRs(uid);
    ctx.recentPRs = Object.entries(prs)
      .sort((a, b) => new Date(b[1].date).getTime() - new Date(a[1].date).getTime())
      .slice(0, 3)
      .map(([name]) => displayPRName(name));
  } catch {}

  // Latest Youthspan (localStorage cache written by the Longevity page)
  try {
    const raw = localStorage.getItem(`sfy_youthspan_${uid}`);
    if (raw) {
      const y = JSON.parse(raw) as { score?: number; label?: string; topLever?: string; drivers?: { label: string; trend: string }[] };
      ctx.youthspanScore = y.score;
      ctx.youthspanLabel = y.label;
      ctx.youthspanTopLever = y.topLever;
      const watch = y.drivers?.find((d) => d.trend === "watch");
      if (watch) ctx.weakestMarker = watch.label;
    }
  } catch {}

  // Recent meals (localStorage cache written by the Nutrition page)
  try {
    const raw = localStorage.getItem(`sfy_meals_${uid}`);
    if (raw) {
      const meals = JSON.parse(raw) as LoggedPlate[];
      ctx.recentMeals = meals.slice(0, 3).map((m) => m.meal ?? "").filter(Boolean);
      // Five, not three: plateSignals' default window. Enough to notice a run of
      // light plates, short enough that a rough Tuesday doesn't follow someone
      // into Friday.
      ctx.recentPlates = meals.slice(0, 5);
    }
  } catch {}

  return ctx;
}

/** Optional richer pull (used sparingly): last longevity test week, for retest nudges. */
export async function lastLongevityWeek(uid: string): Promise<number | null> {
  const s = await fetchLongevitySessions(uid, 1);
  return s[0]?.week ?? null;
}
