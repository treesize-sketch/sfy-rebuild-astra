// nutritionWeek.ts — the weekly pattern note: Spotter reads the last 7 days of
// logged meals and writes ONE synthesis line in Daily-Five language (no numbers).
// Pure gating + prompt + parse, unit-tested; the Gemini call lives in the route.

import { canonBlock } from "./canon";
import type { UserProfile } from "./profile";

export interface WeekMeal {
  meal: string;
  observations?: string[];
  proteinFeel?: string;
  at: string; // ISO timestamp
}

/** Meals from the last `days` days, newest first. Tolerates junk timestamps. */
export function mealsInLastDays(log: WeekMeal[], days: number, now: Date = new Date()): WeekMeal[] {
  const cutoff = now.getTime() - days * 86400000;
  return (log || []).filter((m) => {
    const t = new Date(m?.at ?? "").getTime();
    return !isNaN(t) && t >= cutoff && t <= now.getTime() + 60000 && !!m.meal;
  });
}

/**
 * The note only earns its place with enough signal: ≥ 3 meals across ≥ 2 distinct days.
 *
 * Loosened from 4/3 on 2026-07-28. A pattern still needs more than one day to exist,
 * but the old bar sat outside the 7-day trial for most people: someone who logged
 * Monday and Wednesday saw nothing, and the trial-conversion decision was made
 * before the best sentence on the screen had ever fired. Every safety rail
 * (no-numbers parse, no fallback, per-day cache) is unchanged.
 */
export function shouldGenerateWeeklyNote(log: WeekMeal[], now: Date = new Date()): boolean {
  const recent = mealsInLastDays(log, 7, now);
  if (recent.length < 3) return false;
  const days = new Set(recent.map((m) => new Date(m.at).toDateString()));
  return days.size >= 2;
}

export function buildWeeklyNotePrompt(meals: WeekMeal[], profile: UserProfile | null): string {
  const goal = profile?.primaryGoal ?? "balanced";
  const lines = meals
    .slice(0, 21)
    .map((m) => {
      const day = new Date(m.at).toLocaleDateString("en-US", { weekday: "short" });
      const obs = (m.observations || []).slice(0, 3).join(", ");
      return `- ${day}: ${m.meal}${obs ? ` (${obs})` : ""}${m.proteinFeel ? ` — ${m.proteinFeel} protein` : ""}`;
    })
    .join("\n");

  return `${canonBlock({ nutrition: true })}

You are Spotter, the coach inside the SFY app. Below is everything this user (goal: ${goal}) logged over the past week. Write their WEEKLY PATTERN NOTE — the one thing a great coach would notice that no single meal shows.

THIS WEEK'S MEALS (newest first):
${lines}

RULES:
- ONE OR TWO sentences, ≤ 35 words total. Named foods, plain language.
- Notice a PATTERN across days (a win to keep, a gap to close, or both): "Beans showed up almost every day — that's the anchor working. Greens went missing after Tuesday; one big salad tomorrow closes the week strong."
- Daily-Five language only (greens, beans, mushrooms, colorful plants, whole foods). NEVER grams, calories, macros, or protein numbers. Protein stays qualitative.
- Celebrate first if there's anything to celebrate. Never shame. Never suggest restriction.

Respond with ONLY JSON: {"note": string}`;
}

/** Defensive parse — returns null so the card simply doesn't render on failure. */
export function parseWeeklyNote(raw: string): string | null {
  let s = (raw || "").trim();
  if (s.startsWith("```")) s = s.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start >= 0 && end > start) s = s.slice(start, end + 1);
  try {
    const parsed = JSON.parse(s) as { note?: string };
    const note = String(parsed.note || "").trim();
    if (!note || note.length < 10) return null;
    if (/\d+\s*(g|grams|kcal|cal|calories)\b/i.test(note)) return null; // numbers ban, enforced
    return note.slice(0, 300);
  } catch {
    return null;
  }
}
