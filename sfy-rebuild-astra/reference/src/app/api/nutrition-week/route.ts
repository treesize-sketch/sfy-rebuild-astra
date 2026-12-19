import { NextRequest, NextResponse } from "next/server";
import { getBriefModel } from "@/lib/gemini";
import { mealsInLastDays, shouldGenerateWeeklyNote, buildWeeklyNotePrompt, parseWeeklyNote, type WeekMeal } from "@/lib/nutritionWeek";
import type { UserProfile } from "@/lib/gemini";

export const maxDuration = 60;

// Weekly pattern note: Spotter synthesizes the last 7 days of meals into ONE
// Daily-Five-language line. No fallback — if there's no real signal or the
// model output breaks the no-numbers rule, the card simply doesn't render.
export async function POST(req: NextRequest) {
  const { meals, userProfile } = (await req.json().catch(() => ({}))) as {
    meals?: WeekMeal[];
    userProfile?: UserProfile | null;
  };

  if (!Array.isArray(meals) || !shouldGenerateWeeklyNote(meals)) {
    return NextResponse.json({ note: null, reason: "not_enough_signal" });
  }

  const recent = mealsInLastDays(meals, 7);
  const prompt = buildWeeklyNotePrompt(recent, userProfile ?? null);
  const model = getBriefModel();

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await model.generateContent(prompt);
      const note = parseWeeklyNote(result.response.text());
      if (note) return NextResponse.json({ note, source: "live" });
      console.error(`nutrition-week: invalid note (attempt ${attempt + 1})`);
    } catch (error) {
      console.error(`nutrition-week: generate error (attempt ${attempt + 1}):`, error);
    }
  }
  return NextResponse.json({ note: null, reason: "generation_failed" });
}
