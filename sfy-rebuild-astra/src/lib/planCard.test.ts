import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LivePlanCard from "../components/LivePlanCard";
import PlanReveal from "../components/PlanReveal";
import {
  BUILDING_HEADLINE,
  PLAN_BUILD_PAUSE_MS,
  PLAN_CARD_TITLE,
  PLAN_CHIP,
  planAnswerChips,
} from "./planCard";

const src = (rel: string) => readFileSync(resolve(__dirname, rel), "utf8");

describe("plan chip key map", () => {
  it("maps the live diet, experience, days, and location keys", () => {
    expect(planAnswerChips({ dietaryPreference: "vegan" })).toEqual([
      { key: "diet", text: PLAN_CHIP.dietPlant },
    ]);
    expect(planAnswerChips({ dietaryPreference: "mostly_plant" })[0]?.text).toBe(
      "Plant-based meal coaching"
    );
    expect(planAnswerChips({ dietaryPreference: "omnivore" })[0]?.text).toBe(
      "Meal coaching, no macros"
    );

    expect(planAnswerChips({ trainingStatus: "sedentary" })[0]?.text).toBe("Beginner on-ramp");
    expect(planAnswerChips({ trainingStatus: "light" })[0]?.text).toBe("Beginner on-ramp");
    expect(planAnswerChips({ trainingStatus: "moderate" })[0]?.text).toBe(
      "Full loading from Week 1"
    );
    expect(planAnswerChips({ trainingStatus: "serious" })[0]?.text).toBe(
      "Full loading from Week 1"
    );

    expect(planAnswerChips({ timeTier: "efficient" })[0]?.text).toBe("Efficient: 3 sessions");
    expect(planAnswerChips({ timeTier: "optimal" })[0]?.text).toBe("Optimal: 4 sessions");

    expect(planAnswerChips({ equipmentTier: "home_basic" })[0]?.text).toBe("Home version");
    expect(planAnswerChips({ equipmentTier: "bodyweight" })[0]?.text).toBe("Home version");
    expect(planAnswerChips({ equipmentTier: "full_gym" })[0]?.text).toBe("Gym version");
  });

  it("appends in quiz order and omits blanks", () => {
    expect(
      planAnswerChips({
        trainingStatus: "moderate",
        dietaryPreference: "vegan",
        timeTier: "optimal",
        equipmentTier: "full_gym",
      }).map((chip) => chip.text)
    ).toEqual([
      "Full loading from Week 1",
      "Plant-based meal coaching",
      "Optimal: 4 sessions",
      "Gym version",
    ]);
    expect(
      planAnswerChips({
        trainingStatus: "light",
        timeTier: "efficient",
      }).map((chip) => chip.key)
    ).toEqual(["experience", "days"]);
  });

  it("does not invent a line for goal, age, name, or an unknown value", () => {
    expect(planAnswerChips({})).toEqual([]);
    expect(
      planAnswerChips({
        dietaryPreference: "keto",
        trainingStatus: "athlete",
        timeTier: "daily",
        equipmentTier: "pool",
      })
    ).toEqual([]);
    const file = src("./planCard.ts");
    expect(file).not.toContain("primaryGoal");
    expect(file).not.toContain("ageBand");
    expect(file).not.toMatch(/—/);
    for (const text of Object.values(PLAN_CHIP)) {
      expect(text).not.toMatch(/—/);
      expect(text).not.toMatch(/\bAI\b/);
    }
  });

  it("holds the build pause a little longer than two seconds", () => {
    expect(PLAN_BUILD_PAUSE_MS).toBeGreaterThan(2000);
    expect(PLAN_BUILD_PAUSE_MS).toBeLessThanOrEqual(3200);
    expect(BUILDING_HEADLINE).toBe("Building your plan");
    expect(BUILDING_HEADLINE).not.toMatch(/—/);
    expect(PLAN_CARD_TITLE).toBe("Your plan");
  });
});

describe("live plan card", () => {
  it("shows earned lines and no button", () => {
    const html = renderToStaticMarkup(
      createElement(LivePlanCard, {
        known: { trainingStatus: "sedentary", dietaryPreference: "omnivore" },
      })
    );
    expect(html).toContain('data-plan-card="live"');
    expect(html).toContain("Your plan");
    expect(html).toContain("Beginner on-ramp");
    expect(html).toContain("Meal coaching, no macros");
    expect(html).not.toContain("Efficient:");
    expect(html).not.toContain("<button");
    expect(html).not.toContain("<a ");
    expect(html).not.toMatch(/—/);
  });

  it("stays a title until the first mapped answer", () => {
    const html = renderToStaticMarkup(createElement(LivePlanCard, { known: {} }));
    expect(html).toContain("Your plan");
    expect(html).toContain('data-plan-lines="0"');
    expect(html).not.toContain("data-plan-line=");
    expect(html).not.toContain("<button");
  });
});

describe("reveal chips", () => {
  const known = {
    name: "Ada",
    primaryGoal: "physique" as const,
    trainingStatus: "serious" as const,
    ageBand: "45-64" as const,
    dietaryPreference: "mostly_plant" as const,
    timeTier: "efficient" as const,
    equipmentTier: "bodyweight" as const,
  };

  it("prints the four lines and keeps the name in the headline only", () => {
    const html = renderToStaticMarkup(createElement(PlanReveal, { known }));
    const chips = [...html.matchAll(/data-plan-chip="([^"]+)"/g)].map((m) => m[1]);
    expect(chips).toEqual(["experience", "diet", "days", "location"]);
    expect(html).toContain("Your plan is ready, Ada");
    expect(html).toContain("Plant-based meal coaching");
    expect(html).toContain("Full loading from Week 1");
    expect(html).toContain("Efficient: 3 sessions");
    expect(html).toContain("Home version");
    expect(html.match(/Home version/g)).toHaveLength(1);
    expect(html).not.toContain("Bodyweight version");
    expect(html).not.toContain("built for your gear");
    expect(html).not.toContain("physique");
    expect(html).not.toContain("45-64");
    expect(html).not.toContain("45–64");
    const chipList = html.slice(html.indexOf('data-reveal-chips="answers"'), html.indexOf("</div>", html.indexOf('data-reveal-chips="answers"')));
    expect(chipList).not.toContain("Ada");
    expect(html).not.toMatch(/—/);
    expect(html).not.toContain("<a ");
  });
});

describe("B1 wiring", () => {
  const page = src("../app/onboarding/page.tsx");
  const card = src("../components/LivePlanCard.tsx");

  it("pauses after the last answer, then shows the reveal", () => {
    expect(page).toContain("PLAN_BUILD_PAUSE_MS");
    expect(page).toContain("BUILDING_HEADLINE");
    expect(page).toContain("beginReveal");
    expect(page).toContain('data-reveal-build="bar"');
    expect(page).toContain("reveal-build");
    expect(page).toContain("reveal-build ${PLAN_BUILD_PAUSE_MS}ms");
    expect(page.match(/setComplete\(true\)/g)).toHaveLength(1);
    const timerAt = page.indexOf("window.setTimeout");
    const timer = page.slice(timerAt, page.indexOf("PLAN_BUILD_PAUSE_MS", timerAt));
    expect(timer).toContain("setComplete(true)");
    expect(timer).not.toContain("reveal_viewed");
    expect(page).toContain('if (data.complete) beginReveal()');
    expect(page).toContain("if (last) beginReveal()");
    expect(page).toContain('if (complete) fireFunnelEvent("reveal_viewed"');
    expect(page).not.toContain("animate-spin");
    const pause = page.indexOf("PLAN PAUSE");
    const quiz = page.indexOf("QUIZ (fast path)");
    const reveal = page.indexOf("PLAN REVEAL");
    const chat = page.indexOf("CHAT (default)");
    expect(pause).toBeGreaterThan(reveal);
    expect(quiz).toBeGreaterThan(pause);
    expect(page.slice(pause, quiz)).toContain("<LivePlanCard");
    expect(page.slice(pause, quiz)).not.toContain("<button");
    expect(page.slice(quiz, chat)).toContain("<LivePlanCard");
    expect(page.slice(reveal, pause)).not.toContain("<LivePlanCard");
    expect(page.slice(chat)).not.toContain("<LivePlanCard");
  });

  it("keeps the question card free of a second action", () => {
    expect(card).not.toContain("<button");
    expect(card).not.toContain("btn-gold");
    expect(card).not.toContain("href=");
    expect(card).not.toMatch(/—/);
  });
});
