import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import DailyFiveCard from "../components/DailyFiveCard";
import { buildActionItems, type ActionContext } from "./actionItems";
import { fallbackFocus } from "./brief";
import type { Gamification } from "./gamification";
import type { UserProfile } from "./gemini";
import { getProgramPosition } from "./program";
import {
  dailyFiveStreakCopy,
  homeStreakLine,
  streakFocusCard,
} from "./streakVoice";

const SHAME =
  /\b(broke|broken|break|missed|skipped|protect|restart|yesterday|guilt|nag)\b|keep it alive|keep the .+ alive|don't lose|✗|✕/i;
const EM = /—/;

const ITEMS = [
  { key: "log", label: "Notice what you ate today" },
  { key: "salad", label: "Eat one big salad" },
  { key: "beans", label: "Have a serving of beans, lentils, or tofu" },
  { key: "plants", label: "Add a serving of plants to every meal" },
  { key: "walk", label: "Take a 10-minute walk after one meal" },
];

function card(streak: number | null, checked: string[]) {
  const set = new Set(checked);
  return renderToStaticMarkup(
    createElement(DailyFiveCard, {
      items: ITEMS,
      streak,
      isChecked: (key: string) => set.has(key),
      onToggle: () => {},
      autoLog: false,
    })
  );
}

function game(partial: Partial<Gamification>): Gamification {
  return {
    currentStreak: 0,
    longestStreak: 0,
    totalCheckIns: 0,
    lastDate: null,
    badges: [],
    workoutCheckIns: 0,
    nutritionCheckIns: 0,
    ...partial,
  };
}

const POS = getProgramPosition(new Date(Date.now() - 21 * 86400000).toISOString(), new Date(), true);

function actions(g: Gamification | null) {
  const ctx: ActionContext = {
    profile: { assessmentCompleted: true } as UserProfile,
    pos: POS,
    game: g,
    loggedMealToday: false,
    daysSinceLongevity: null,
    tribeWin: null,
  };
  return buildActionItems(ctx);
}

describe("daily five streak copy", () => {
  it("celebrates a live run and does not mention a gap", () => {
    const copy = dailyFiveStreakCopy(4, false);
    expect(copy.badge).toBe("4-day showing-up streak");
    expect(copy.note).toBeNull();
    const html = card(4, ["salad", "beans"]);
    expect(html).toContain("4-day showing-up streak");
    expect(html).toContain("2 of 5 today");
    expect(html).not.toMatch(SHAME);
    expect(html).not.toMatch(EM);
  });

  it("stays warm when the streak is 0", () => {
    const copy = dailyFiveStreakCopy(0, false);
    expect(copy.badge).toBeNull();
    expect(copy.note).toBe("Check them off as you go.");
    const html = card(0, []);
    expect(html).toContain("Check them off as you go.");
    expect(html).not.toContain("data-streak-badge");
    expect(html).not.toMatch(SHAME);
    expect(html).not.toMatch(EM);
  });

  it("rewards all five without an em dash", () => {
    const copy = dailyFiveStreakCopy(6, true);
    expect(copy.note).toBe("All five. That's the day done. It counts toward your streak.");
    expect(copy.note).not.toMatch(EM);
    const html = card(6, ITEMS.map((i) => i.key));
    expect(html).toContain("All five. That&#x27;s the day done. It counts toward your streak.");
    expect(html).toContain("6-day showing-up streak");
  });

  it("keeps the checklist labels", () => {
    const html = card(0, []);
    for (const item of ITEMS) expect(html).toContain(item.label);
  });
});

describe("home and today streak voice", () => {
  it("shows a home glance only after training has started and the streak is live", () => {
    expect(homeStreakLine(5, true)).toBe("5-day showing-up streak");
    expect(homeStreakLine(0, true)).toBeNull();
    expect(homeStreakLine(5, false)).toBeNull();
    expect(homeStreakLine(null, true)).toBeNull();
  });

  it("celebrates a 3+ day focus and does not invent urgency under that", () => {
    const card = streakFocusCard(7);
    expect(card.title).toBe("7 days showing up");
    expect(card.text).toMatch(/7 days in a row/);
    expect(`${card.title} ${card.text}`).not.toMatch(SHAME);
    expect(`${card.title} ${card.text}`).not.toMatch(EM);

    const focus = fallbackFocus({ recent: { streak: 7, daysSinceLastActivity: 0 }, position: POS });
    expect(focus.type).toBe("streak");
    expect(focus.text).not.toMatch(/alive|protect|broke|missed/);
    expect(focus.text).not.toMatch(EM);

    const quiet = fallbackFocus({ recent: { streak: 2 }, position: POS });
    expect(quiet.type).toBe("prep");
  });

  it("does not offer a restart item when the streak is 0", () => {
    const zero = actions(game({ currentStreak: 0, totalCheckIns: 12, longestStreak: 9 }));
    expect(zero.map((i) => i.id)).not.toContain("streak");
    expect(zero.map((i) => i.id)).not.toContain("streak-restart");
    const text = zero.map((i) => `${i.title} ${i.detail ?? ""} ${i.cta}`).join(" ");
    expect(text).not.toMatch(SHAME);

    const short = actions(game({ currentStreak: 2, totalCheckIns: 2 }));
    expect(short.map((i) => i.id)).not.toContain("streak");

    const run = actions(game({ currentStreak: 5, totalCheckIns: 5, lastDate: "2000-01-01" }));
    const streak = run.find((i) => i.id === "streak");
    expect(streak?.title).toBe("5 days showing up");
    expect(`${streak?.title} ${streak?.detail} ${streak?.cta}`).not.toMatch(/alive|protect|broke|restart/);
    expect(streak?.cta).not.toBe("Keep it alive");
  });
});
