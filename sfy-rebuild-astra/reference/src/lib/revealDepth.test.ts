import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PlanReveal from "../components/PlanReveal";
import { BLOCK_SOURCES } from "./blockData";
import { parseDay } from "./parseSession";
import { absWeekFor, listDays, sliceDay, sliceWeek, sourceKeyFor, type Tier } from "./sessionPlan";
import { plainRevealLine } from "./revealPolish";
import { REVEAL_PROGRESS, week0PurposeLine, week0ScoreLine, week1Day1Peek } from "./revealDepth";

const page = readFileSync(new URL("../app/onboarding/page.tsx", import.meta.url), "utf8");
const handoff = readFileSync(new URL("../app/api/snapshot-handoff/route.ts", import.meta.url), "utf8");

function cleanDay(title: string): string {
  return plainRevealLine(title)
    .replace(/\s*·\s*~?\s*\d+\s*min.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function doseOf(sets: number, repsText: string | undefined, reps: number): string {
  const raw = (repsText || (reps ? String(reps) : "")).trim().replace(/\s*[—–]\s*/g, " to ");
  return `${sets} x ${raw}`;
}

/** First three loggable movements of Push week 1 day 1, straight from the file. */
function authoredDay1(tier: Tier): { day: string; lines: string[] } {
  const key = sourceKeyFor("push", tier)!;
  const weekText = sliceWeek(BLOCK_SOURCES[key], absWeekFor("push", 1));
  const day = listDays(weekText)[0];
  const parsed = parseDay(sliceDay(weekText, day.id));
  const work = parsed.exercises
    .filter((e) => !["warmup", "core", "cooldown"].includes(e.role))
    .slice(0, 3);
  return {
    day: cleanDay(parsed.title),
    lines: work.map((e) => `${e.name}, ${doseOf(e.sets, e.repsText, e.reps)}`),
  };
}

describe("reveal progress", () => {
  it("marks Plan built as the current stop", () => {
    expect(REVEAL_PROGRESS.map((s) => s.label)).toEqual(["Plan built", "First session", "Week 22 retest"]);
    expect(REVEAL_PROGRESS.filter((s) => s.current).map((s) => s.id)).toEqual(["plan"]);
    const blob = REVEAL_PROGRESS.map((s) => s.label).join(" ");
    expect(blob).not.toMatch(/—/);
    expect(blob).not.toMatch(/behind|missed|fail|shame/i);
  });
});

describe("week 0 score line", () => {
  it("uses the Snapshot sentence only when a real score exists", () => {
    expect(week0ScoreLine(72)).toBe(
      "Your Snapshot gave you a Youthspan score of 72. Week 0 adds your lift baselines so Week 22 can show both moving."
    );
    expect(week0ScoreLine(72.6)).toContain("score of 73");
    expect(week0ScoreLine(null)).toBeNull();
    expect(week0ScoreLine(undefined)).toBeNull();
    expect(week0ScoreLine(Number.NaN)).toBeNull();
    expect(week0PurposeLine(null)).toBe("Five quick life tests plus your first lifts. Week 22 uses those numbers to show how far you've come.");
    expect(week0PurposeLine(72)).toContain("Youthspan score of 72");
    expect(week0PurposeLine(72)).not.toContain("Five quick life tests");
    expect(week0ScoreLine(72)).not.toMatch(/—/);
    expect(week0ScoreLine(72)).not.toMatch(/dead hang|chair stand|balance|reaction/i);
  });
});

describe("week 1 day 1 peek", () => {
  it("matches the authored first day and stays at three lines", () => {
    for (const tier of ["optimal", "efficient"] as const) {
      const peek = week1Day1Peek({ timeTier: tier, equipmentTier: "full_gym" });
      const authored = authoredDay1(tier);
      expect(peek.heading).toBe("Week 1, Day 1");
      expect(peek.day).toBe(authored.day);
      expect(peek.lines).toEqual(authored.lines);
      expect(peek.lines).toHaveLength(3);
      expect(peek.lines.join(" ")).not.toMatch(/—/);
    }
    expect(week1Day1Peek({ timeTier: "optimal" }).lines[2]).toContain("Bench Press");
    expect(week1Day1Peek({ timeTier: "efficient" }).lines).toContain("Back Squat, 3 x 8");
  });

  it("swaps the peek to the gear they actually have", () => {
    const home = week1Day1Peek({ timeTier: "efficient", equipmentTier: "home_basic" });
    expect(home.lines[0]).toContain("DB Clean");
    expect(home.lines[1]).toContain("Goblet Squat");
    expect(home.lines.join(" ")).not.toContain("Back Squat");
    expect(home.lines.join(" ")).not.toContain("KB Clean");

    const body = week1Day1Peek({ timeTier: "optimal", equipmentTier: "bodyweight" });
    expect(body.lines.some((line) => line.startsWith("Push-Up,"))).toBe(true);
    expect(body.lines.join(" ")).not.toContain("Bench Press");
  });
});

describe("rendered reveal depth", () => {
  const known = {
    name: "Ada",
    timeTier: "optimal" as const,
    equipmentTier: "full_gym" as const,
  };

  it("shows the progress bar and a short day 1 peek, with one place for the checkout button", () => {
    const html = renderToStaticMarkup(createElement(PlanReveal, { known }));
    expect(html).toContain('data-reveal-progress="plan"');
    expect(html).toContain("minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)");
    expect(html).toContain("Plan built");
    expect(html).toContain("First session");
    expect(html).toContain("Week 22 retest");
    expect(html).toContain('data-current="true"');
    expect(html.match(/data-current="true"/g)).toHaveLength(1);
    expect(html).toContain('aria-current="step"');
    expect(html).toContain('data-reveal-peek="day1"');
    expect(html).toContain("Week 1, Day 1");
    expect(html).toContain("First three movements.");
    expect(html).toContain("Bench Press, 3 x 10");
    expect(html).not.toContain("Pec Fly");
    expect(html).not.toContain("Rolling DB French Press");
    expect(html).toContain("Find your starting numbers.");
    expect(html).toContain("Five quick life tests");
    expect(html).not.toContain("Youthspan score");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("btn-gold");
    expect(html).not.toMatch(/—/);
  });

  it("prints the score sentence when a Snapshot score was handed over", () => {
    const html = renderToStaticMarkup(createElement(PlanReveal, { known, snapshotScore: 72 }));
    expect(html).toContain('data-reveal-week0="score"');
    expect(html).toContain("Find your starting numbers.");
    expect(html).toContain(
      "Your Snapshot gave you a Youthspan score of 72. Week 0 adds your lift baselines so Week 22 can show both moving."
    );
    expect(html).not.toContain("Five quick life tests");
    expect(html).not.toMatch(/—/);
  });

  it("omits the score sentence when the handoff has no score", () => {
    const html = renderToStaticMarkup(createElement(PlanReveal, { known, snapshotScore: null }));
    expect(html).toContain('data-reveal-week0="plain"');
    expect(html).not.toContain("Youthspan score");
    expect(html).toContain("Five quick life tests");
  });
});

describe("B2 wiring", () => {
  it("keeps the checkout button, the funnel event, and does not invent a score", () => {
    const reveal = page.slice(page.indexOf("PLAN REVEAL"), page.indexOf("PLAN PAUSE"));
    expect(reveal).toContain("overflow-x-clip");
    expect(reveal).toContain("min-w-0");
    expect(reveal).not.toMatch(/overflow-y-auto pr-1/);
    expect(reveal.match(/btn-gold/g)).toHaveLength(1);
    expect(reveal).toContain("void finish()");
    expect(reveal).toContain("snapshotScore={snapshotScore}");
    expect(reveal).not.toContain('router.push("/pricing")');
    expect(page).toContain('if (complete) fireFunnelEvent("reveal_viewed"');
    expect(page).toContain("snapshotScoreFromStorage");
    expect(page).toContain("coerceSnapshotScore");
    expect(page).not.toContain("deadHang");
    expect(page).not.toContain("values");
    expect(handoff).toContain("{ age: row.age, score: row.score }");
    expect(handoff).not.toContain("weakArea: row");
    expect(handoff).not.toContain("values:");
  });
});
