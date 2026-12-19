import { describe, it, expect } from "vitest";
import { mealsInLastDays, shouldGenerateWeeklyNote, parseWeeklyNote, type WeekMeal } from "./nutritionWeek";

const NOW = new Date("2026-07-13T12:00:00");

function meal(daysAgo: number, name = "Lentil bowl"): WeekMeal {
  return { meal: name, at: new Date(NOW.getTime() - daysAgo * 86400000).toISOString(), observations: ["lentils"], proteinFeel: "solid" };
}

describe("mealsInLastDays", () => {
  it("filters to the window and drops junk", () => {
    const log = [meal(1), meal(3), meal(9), { meal: "ghost", at: "not-a-date" } as WeekMeal];
    expect(mealsInLastDays(log, 7, NOW)).toHaveLength(2);
  });
});

describe("shouldGenerateWeeklyNote", () => {
  it("needs ≥3 meals across ≥2 distinct days", () => {
    expect(shouldGenerateWeeklyNote([meal(0), meal(1), meal(2)], NOW)).toBe(true);
    expect(shouldGenerateWeeklyNote([meal(0), meal(0), meal(1)], NOW)).toBe(true); // 3 meals, 2 days
    expect(shouldGenerateWeeklyNote([meal(0), meal(1), meal(2), meal(3)], NOW)).toBe(true);
  });

  it("still refuses to fire without a real pattern", () => {
    expect(shouldGenerateWeeklyNote([meal(0), meal(0), meal(0)], NOW)).toBe(false); // one day
    expect(shouldGenerateWeeklyNote([meal(0), meal(1)], NOW)).toBe(false); // too few meals
    expect(shouldGenerateWeeklyNote([], NOW)).toBe(false);
  });

  it("ignores meals outside the 7-day window", () => {
    // Two recent + one stale = not enough signal inside the window.
    expect(shouldGenerateWeeklyNote([meal(0), meal(1), meal(9)], NOW)).toBe(false);
  });

  it("fires within a 7-day trial: Mon, Wed, Wed", () => {
    expect(shouldGenerateWeeklyNote([meal(0), meal(0), meal(2)], NOW)).toBe(true);
  });
});

describe("parseWeeklyNote", () => {
  it("parses valid notes (incl. fenced)", () => {
    expect(parseWeeklyNote('{"note": "Beans showed up every day — keep that anchor."}')).toContain("Beans");
    expect(parseWeeklyNote('```json\n{"note": "Greens went missing after Tuesday."}\n```')).toContain("Greens");
  });

  it("enforces the no-numbers rule and rejects junk", () => {
    expect(parseWeeklyNote('{"note": "You averaged 120g protein this week."}')).toBeNull();
    expect(parseWeeklyNote('{"note": "Aim for 1800 calories."}')).toBeNull();
    expect(parseWeeklyNote('{"note": ""}')).toBeNull();
    expect(parseWeeklyNote("nonsense")).toBeNull();
  });
});
