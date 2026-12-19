// gamification.ts — streaks + milestone badges. Adherence engine #2.
// One private doc per user: gamification/{uid}. Counts a "check-in" at most once
// per local day, from any source (workout set logged, meal coached, manual tap,
// community post). Awards badges at milestones and surfaces them on Today.

import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";

export type ActivitySource = "workout" | "nutrition" | "community" | "manual";

export interface Gamification {
  currentStreak: number;
  longestStreak: number;
  totalCheckIns: number;
  lastDate: string | null; // YYYY-MM-DD (local)
  badges: string[];
  workoutCheckIns: number;
  nutritionCheckIns: number;
}

export interface BadgeDef {
  id: string;
  emoji: string;
  label: string;
  hint: string;
  earned: (g: Gamification) => boolean;
}

// Order matters for display (earliest → most prestigious).
export const BADGES: BadgeDef[] = [
  { id: "first_step", emoji: "🌱", label: "First Step", hint: "Your first check-in", earned: (g) => g.totalCheckIns >= 1 },
  { id: "streak_3", emoji: "✨", label: "3-Day Streak", hint: "3 days in a row", earned: (g) => g.longestStreak >= 3 },
  { id: "streak_7", emoji: "🔥", label: "Week Strong", hint: "7-day streak", earned: (g) => g.longestStreak >= 7 },
  { id: "streak_14", emoji: "⚡", label: "Two Weeks", hint: "14-day streak", earned: (g) => g.longestStreak >= 14 },
  { id: "streak_30", emoji: "🏆", label: "Month of Showing Up", hint: "30-day streak", earned: (g) => g.longestStreak >= 30 },
  { id: "streak_100", emoji: "💎", label: "Century", hint: "100-day streak", earned: (g) => g.longestStreak >= 100 },
  { id: "committed_20", emoji: "💪", label: "Committed", hint: "20 total check-ins", earned: (g) => g.totalCheckIns >= 20 },
  { id: "fueled_10", emoji: "🥗", label: "Plant Powered", hint: "10 meals coached", earned: (g) => g.nutritionCheckIns >= 10 },
];

const EMPTY: Gamification = {
  currentStreak: 0,
  longestStreak: 0,
  totalCheckIns: 0,
  lastDate: null,
  badges: [],
  workoutCheckIns: 0,
  nutritionCheckIns: 0,
};

function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function daysBetween(a: string, b: string): number {
  return Math.round((new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) / 86400000);
}

export async function getGamification(uid: string): Promise<Gamification> {
  try {
    const snap = await getDoc(doc(db, "gamification", uid));
    if (snap.exists()) return { ...EMPTY, ...(snap.data() as Partial<Gamification>) };
  } catch (e) {
    console.error("getGamification failed:", e);
  }
  return { ...EMPTY };
}

export function earnedBadges(g: Gamification): BadgeDef[] {
  return BADGES.filter((b) => b.earned(g));
}

/**
 * Record activity for today. Counts once per local day toward the streak, but
 * always bumps per-source counters. Returns the updated state plus any NEW badges.
 */
export async function recordActivity(
  uid: string,
  source: ActivitySource
): Promise<{ state: Gamification; newBadges: BadgeDef[] }> {
  const g = await getGamification(uid);
  const today = localDate();
  const before = new Set(g.badges);

  // per-source counters always increment
  if (source === "workout") g.workoutCheckIns += 1;
  if (source === "nutrition") g.nutritionCheckIns += 1;

  if (g.lastDate !== today) {
    if (g.lastDate && daysBetween(g.lastDate, today) === 1) g.currentStreak += 1;
    else g.currentStreak = 1;
    g.longestStreak = Math.max(g.longestStreak, g.currentStreak);
    g.totalCheckIns += 1;
    g.lastDate = today;
  }

  const nowEarned = earnedBadges(g).map((b) => b.id);
  g.badges = nowEarned;
  const newBadges = earnedBadges(g).filter((b) => !before.has(b.id));

  try {
    await setDoc(doc(db, "gamification", uid), g, { merge: true });
  } catch (e) {
    console.error("recordActivity save failed:", e);
  }
  return { state: g, newBadges };
}

/** Has the user already checked in today? */
export function checkedInToday(g: Gamification): boolean {
  return g.lastDate === localDate();
}
