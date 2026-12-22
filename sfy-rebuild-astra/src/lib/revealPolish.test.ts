import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import PlanReveal from "../components/PlanReveal";
import AgeGroupCompareOffer from "../components/AgeGroupCompare";
import { blockCopy, BLOCKS } from "./program";
import {
  REVEAL_COPY,
  REVEAL_OPEN_BLOCK,
  hasAgeGroupAnswers,
  plainRevealLine,
  revealBlockStartsOpen,
  revealGoalLine,
  revealHeadline,
  revealShapeLine,
  revealWhy,
  showAgeGroupCompare,
} from "./revealPolish";

vi.mock("./auth-context",()=>({useAuth:()=>({user:{uid:"demo"},profile:{}})}));
const src = (rel: string) => readFileSync(resolve(__dirname, rel), "utf8");

describe("reveal map", () => {
  it("opens Block 1 and leaves later blocks collapsed", () => {
    expect(REVEAL_OPEN_BLOCK).toBe("push");
    expect(revealBlockStartsOpen("push")).toBe(true);
    for (const key of ["assessment", "pull", "engine", "drive", "balance", "retest"]) {
      expect(revealBlockStartsOpen(key)).toBe(false);
    }
  });

  it("prints a name in the headline and still has one without a name", () => {
    expect(revealHeadline("Ada")).toBe("Your plan is ready, Ada");
    expect(revealHeadline("  Ada  ")).toBe("Your plan is ready, Ada");
    expect(revealHeadline()).toBe("Your plan is ready");
    expect(revealHeadline("   ")).toBe("Your plan is ready");
  });

  it("strips em dashes from program lines shown on the reveal", () => {
    const push = BLOCKS.find((b) => b.key === "push")!;
    const line = plainRevealLine(blockCopy(push, "full_gym").why);
    expect(line).not.toMatch(/—/);
    expect(line).toMatch(/squat and bench/);
    expect(plainRevealLine("Flex week — unprogrammed on purpose.")).toBe(
      "Flex week, unprogrammed on purpose."
    );
  });

  it("overrides only the Push line on the reveal", () => {
    const push = BLOCKS.find((b) => b.key === "push")!;
    const pull = BLOCKS.find((b) => b.key === "pull")!;
    const override = "Four weeks building the leg and pressing strength behind almost everything you do.";
    expect(revealWhy("push", blockCopy(push, "full_gym").why)).toBe(override);
    expect(revealWhy("push", blockCopy(push, "home_basic").why)).toBe(override);
    expect(revealWhy("push", blockCopy(push, "bodyweight").why)).toBe(override);
    expect(revealWhy("pull", blockCopy(pull, "full_gym").why)).toBe(plainRevealLine(blockCopy(pull, "full_gym").why));
    expect(revealWhy("engine", "Flex week — unprogrammed on purpose.")).toBe(
      "Flex week, unprogrammed on purpose."
    );
  });
});

describe("goal and shape lines", () => {
  it("maps each quiz goal, and a missing goal, to one line", () => {
    expect(revealGoalLine("longevity")).toBe("Built to keep you strong and independent for the long haul.");
    expect(revealGoalLine("physique")).toBe("Built to add lean size and shape.");
    expect(revealGoalLine("performance")).toBe("Built for athletic power and conditioning.");
    expect(revealGoalLine("fat_loss")).toBe("Built to lean out and keep your strength.");
    expect(revealGoalLine("balanced")).toBe("Built to look good, feel good and live long.");
    expect(revealGoalLine(undefined)).toBe("Built from what you just told us.");
    expect(revealGoalLine(null)).toBe("Built from what you just told us.");
    expect(revealGoalLine("")).toBe("Built from what you just told us.");
    expect(revealGoalLine("strength")).toBe("Built from what you just told us.");
    const blob = Object.values({
      longevity: revealGoalLine("longevity"),
      physique: revealGoalLine("physique"),
      performance: revealGoalLine("performance"),
      fat_loss: revealGoalLine("fat_loss"),
      balanced: revealGoalLine("balanced"),
      missing: revealGoalLine(undefined),
    }).join("\n");
    expect(blob).not.toMatch(/—/);
    expect(blob).not.toMatch(/\bAI\b/);
    expect(blob).not.toMatch(/\bblocks?\b/i);
  });

  it("states sessions per week without a 22-week or five-test claim", () => {
    const onRamp = "Two sessions a week, about 25 minutes. Four weeks to learn the moves, then you build.";
    const efficient = "Three sessions a week. Four weeks per phase, long enough to get good at the lifts.";
    const optimal = "Four sessions a week. Four weeks per phase, long enough to get good at the lifts.";
    expect(revealShapeLine({ onRamp: true, timeTier: "optimal" })).toBe(onRamp);
    expect(revealShapeLine({ onRamp: true })).toBe(onRamp);
    expect(revealShapeLine({ timeTier: "efficient" })).toBe(efficient);
    expect(revealShapeLine({ timeTier: "optimal" })).toBe(optimal);
    expect(revealShapeLine({})).toBe(efficient);
    for (const line of [onRamp, efficient, optimal]) {
      expect(line).not.toMatch(/22 weeks|five tests/i);
      expect(line).not.toMatch(/—/);
      expect(line).not.toMatch(/\bblocks?\b/i);
    }
  });
});

describe("reveal copy", () => {
  it("uses the plan headline, gain framing, and no em dashes", () => {
    expect(REVEAL_COPY.ageCompareHeadline).toBe("Track where you stand");
    expect(REVEAL_COPY.firstMoveLead).toBe("Find your starting numbers.");
    const blob = [revealHeadline("Ada"), ...Object.values(REVEAL_COPY)].join("\n");
    expect(blob).not.toMatch(/—/);
    expect(blob).not.toMatch(/Assessment Week/);
    expect(blob).not.toMatch(/shame|behind|fail|prove/i);
  });
});

describe("age comparison after session one", () => {
  const ready = { finishedSessionCount: 1, dismissed: false };

  it("stays off the early path", () => {
    expect(showAgeGroupCompare({ ...ready, finishedSessionCount: 0 })).toBe(false);
  });

  it("shows after the first finished session", () => {
    expect(showAgeGroupCompare(ready)).toBe(true);
    expect(showAgeGroupCompare({ ...ready, finishedSessionCount: 3 })).toBe(true);
  });

  it("hides once dismissed, declined, or chart-ready", () => {
    expect(showAgeGroupCompare({ ...ready, dismissed: true })).toBe(false);
    expect(showAgeGroupCompare({ ...ready, sex: "prefer_not_to_say" })).toBe(false);
    expect(showAgeGroupCompare({ ...ready, birthYear: 1974, sex: "female" })).toBe(false);
    expect(hasAgeGroupAnswers({ birthYear: 1974 })).toBe(false);
    expect(showAgeGroupCompare({ ...ready, birthYear: 1974 })).toBe(true);
  });
});

describe("rendered reveal", () => {
  it("opens only Block 1 and leaves the age comparison off the screen", () => {
    const html = renderToStaticMarkup(
      createElement(PlanReveal, {
        known: { name: "Ada", equipmentTier: "home_basic", primaryGoal: "longevity" },
      })
    );
    expect(html).toContain("Your plan is ready, Ada");
    expect(html).toContain("Find your starting numbers.");
    expect(html).toContain("Home version");
    expect(html).not.toContain("Track where you stand");
    expect(html).not.toContain("—");
    expect(html).not.toContain("Assessment Week");

    // Campaign A walk (2026-10-07), fix 2: Block 1 alone, then one toggle.
    const blocks = [...html.matchAll(/data-block="([^"]+)"/g)].map((m) => m[1]);
    const expanded = [...html.matchAll(/aria-expanded="(true|false)"/g)].map((m) => m[1]);
    expect(blocks).toEqual(["push"]);
    expect(expanded).toEqual(["true", "false"]);
    expect(html).toContain('data-reveal-toggle="blocks"');
    expect(html).toContain(REVEAL_COPY.showAllBlocks);
    expect(html).not.toContain('data-flex-week="13"');
    expect(html).toContain("Four weeks building the leg and pressing strength behind almost everything you do.");
    expect(html).not.toContain("squat and bench");
    expect(html).not.toContain("goblet squat");
  });

  it("lists all six blocks in order, with Block 1 open, once the toggle is open", () => {
    const html = renderToStaticMarkup(
      createElement(PlanReveal, {
        known: { name: "Ada", equipmentTier: "home_basic", primaryGoal: "longevity" },
        defaultShowAll: true,
      })
    );
    const blocks = [...html.matchAll(/data-block="([^"]+)"/g)].map((m) => m[1]);
    const expanded = [...html.matchAll(/aria-expanded="(true|false)"/g)].map((m) => m[1]);
    expect(blocks).toEqual(["push", "pull", "engine", "drive", "balance", "retest"]);
    expect(expanded).toEqual(["true", "false", "false", "false", "false", "false", "true"]);
    expect(html).toContain(REVEAL_COPY.hideBlocks);
    const flex = html.indexOf('data-flex-week="13"');
    expect(flex).toBeGreaterThan(html.indexOf('data-block="engine"'));
    expect(flex).toBeLessThan(html.indexOf('data-block="drive"'));
    const flexRow = html.slice(flex, html.indexOf('data-block="drive"'));
    expect(flexRow).toContain("Week 13");
    expect(flexRow).toContain("Flex week:</span> catch up on missed days, travel, or rest");
  });

  it("puts goal and shape under the chips, then the peek, proof, phase card, and starting numbers", () => {
    const html = renderToStaticMarkup(
      createElement(PlanReveal, {
        known: { name: "Ada", primaryGoal: "longevity", timeTier: "efficient", equipmentTier: "full_gym" },
      })
    );
    const at = (marker: string) => html.indexOf(marker);
    const order = [
      "Your plan is ready, Ada",
      'data-reveal-progress="plan"',
      'data-reveal-chips="answers"',
      'data-reveal-body="goal"',
      'data-reveal-body="shape"',
      'data-reveal-peek="day1"',
      'data-reveal-proof="quote"',
      'data-block="push"',
      'data-reveal-toggle="blocks"',
      'data-reveal-body="first"',
    ];
    let prev = -1;
    for (const marker of order) {
      const i = at(marker);
      expect(i, marker).toBeGreaterThan(prev);
      prev = i;
    }
    const between = html.slice(at('data-reveal-proof="quote"'), at('data-block="push"'));
    expect(between).not.toContain("data-reveal-peek");
    expect(between).not.toContain("data-reveal-body");
    expect(html).not.toContain('data-reveal-body="subtitle"');
    expect(html).not.toContain('data-reveal-body="block"');
    expect(html).toContain("Built to keep you strong and independent for the long haul.");
    expect(html).toContain("Three sessions a week. Four weeks per phase, long enough to get good at the lifts.");
    const openTags = [...html.matchAll(/<p\b[^>]*>/g)].map((m) => m[0]);
    const bodies = openTags.filter((tag) => /data-reveal-body="(goal|shape|first)"/.test(tag));
    expect(bodies).toHaveLength(3);
    for (const tag of bodies) {
      expect(tag).toContain('class="text-sm opacity-75"');
      expect(tag).not.toContain("text-xs");
      expect(tag).not.toMatch(/opacity:\s*0\.55/);
    }
    expect(html).not.toMatch(/opacity:\s*0\.55/);
    const first = html.slice(html.indexOf('data-reveal-body="first"'));
    expect(first).toContain("Find your starting numbers.");
    expect(first).toContain("var(--sfy-gold)");
    for (const key of ["goal", "shape"]) {
      const start = html.indexOf(`data-reveal-body="${key}"`);
      const chunk = html.slice(start, html.indexOf("</p>", start));
      expect(chunk).not.toContain("--sfy-gold");
    }
  });

  it("renders the age comparison only when it is offered", () => {
    const hidden = renderToStaticMarkup(
      createElement(AgeGroupCompareOffer, {
        finishedSessionCount: 0, unit:"lb",
      })
    );
    expect(hidden).toBe("");
    const shown = renderToStaticMarkup(
      createElement(AgeGroupCompareOffer, {
        finishedSessionCount: 1, unit:"lb",
      })
    );
    expect(shown).toContain("Track where you stand");
    expect(shown).toContain("Skip comparison");
    expect(shown).not.toContain("—");
  });
});

describe("A2 surfaces", () => {
  it("keeps the age comparison off the reveal and on the post-session screens", () => {
    const reveal = src("../components/PlanReveal.tsx");
    expect(reveal).toContain("revealHeadline");
    expect(reveal).toContain("revealBlockStartsOpen");
    expect(reveal).toContain("revealGoalLine");
    expect(reveal).toContain("revealShapeLine");
    expect(reveal).toContain("revealWhy");
    expect(reveal).not.toContain("plainRevealLine");
    expect(reveal).not.toContain("ScoringInputsCard");
    expect(reveal).not.toContain("compare yourself to your age group");
    expect(reveal).not.toContain("—");

    const onboarding = src("../app/onboarding/page.tsx");
    expect(onboarding).toContain("PlanReveal");
    expect(onboarding).not.toContain("ScoringInputsCard");
    expect(onboarding).toContain("REVEAL_COPY.ageWhy");
    expect(onboarding).toContain("REVEAL_COPY.signupLead");
    expect(onboarding).toContain("revealAuthTitle");
    expect(onboarding).toContain("Use email instead");
    expect(onboarding).toContain("One moment…");
    expect(onboarding).not.toContain("Save your plan");
    expect(onboarding).not.toContain("Save and continue");
    expect(onboarding).not.toContain("Create your account");

    const dashboard = src("../app/dashboard/page.tsx");
    const workout = src("../app/workout/page.tsx");
    const session = src("../components/WorkoutLog.tsx");
    expect(dashboard).toContain("AgeGroupCompareOffer");
    expect(dashboard).toContain("finishedSessionCount={finishedIds.size}");
    expect(src("../components/AgeGroupCompare.tsx")).toContain("showAgeGroupCompare");
    expect(workout).toContain("AgeGroupCompareOffer");
    expect(workout).toContain("onFinishChange");
    expect(workout).toContain("finishedSessionCount={isPreview?0:count??0}");
    expect(session).toContain("onFinishChange(finished ? 1 : -1)");
  });
});
