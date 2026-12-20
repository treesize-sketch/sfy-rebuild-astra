import { describe, it, expect } from "vitest";
import { BLOCKS } from "./program";
import {
  blockIntroEyebrow,
  blockIntroTitle,
  consistencyTip,
  daysLeftLabel,
  glanceNameHits,
  nextUpMeta,
  programLine,
  todayGlanceCopy,
} from "./todayChrome";

const TRAINING = BLOCKS.filter((b) => b.key !== "assessment" && b.key !== "retest");

// Wording sweep PR 2 (2026-10-11): the phase name moved from nowhere into the
// days-left pill ("1 day left in Balance"), so it appears exactly ONCE per
// glance; the plan line lost its week ("Week N of 22" lives on the map only).
describe("todayChrome — phase name once per glance (#66)", () => {
  it("phone tell: Today Balance — name once; week and tier stay clear", () => {
    const glance = todayGlanceCopy({
      blockName: "Balance",
      blockKey: "balance",
      timeTier: "efficient",
      week: 19,
      daysLeft: 18,
      showIntro: false,
      weekInBlock: 2,
      nextBlockName: "Balance",
      nextWeekInBlock: 2,
      weeksTotal: 4,
    });
    expect(glance.program).toBe("Your plan · 3 sessions a week");
    expect(glance.daysLeft).toBe("18 days left in Balance");
    expect(glance.nextUpMeta).toBe("Week 2 of 4");
    expect(glance.introTitle).toBeNull();
    expect(glanceNameHits(glance, "Balance")).toBe(1);
    expect(glance.program).toMatch(/3 sessions a week/);
    expect(glance.nextUpMeta).toMatch(/Week 2 of 4/);
    expect(glance.nextUpMeta).not.toMatch(/Balance/i);
  });

  it("Drive intro: the why + NEXT UP do not restate Drive", () => {
    const glance = todayGlanceCopy({
      blockName: "Drive",
      blockKey: "drive",
      timeTier: "efficient",
      week: 17,
      daysLeft: 6,
      showIntro: true,
      weekInBlock: 4,
      nextBlockName: "Drive",
      nextWeekInBlock: 4,
      weeksTotal: 4,
    });
    expect(glance.introTitle).toBe("The why");
    // "New phase", not "New block · Week 4 of 4": NEXT UP already says the week.
    expect(glance.introEyebrow).toBe("New phase");
    expect(glance.nextUpMeta).toBe("Week 4 of 4");
    expect(glance.program).toBe("Your plan · 3 sessions a week");
    expect(glance.daysLeft).toBe("6 days left in Drive");
    expect(glanceNameHits(glance, "Drive")).toBe(1);
    expect(glance.introTitle).not.toMatch(/Drive/i);
    expect(glance.introEyebrow).not.toMatch(/Drive/i);
    expect(glance.nextUpMeta).not.toMatch(/Drive/i);
  });

  it("same pattern for every training phase — name only in the days-left pill", () => {
    for (const b of TRAINING) {
      const glance = todayGlanceCopy({
        blockName: b.name,
        blockKey: b.key,
        timeTier: "optimal",
        week: b.startWeek,
        daysLeft: 10,
        showIntro: true,
        weekInBlock: 1,
        nextBlockName: b.name,
        nextWeekInBlock: 1,
        weeksTotal: 4,
      });
      expect(glance.program).toBe("Your plan · 4 sessions a week");
      expect(glance.program).not.toContain(b.name);
      expect(glanceNameHits(glance, b.name)).toBe(1);
      expect(glance.daysLeft).toBe(`10 days left in ${b.name}`);
      expect(glance.introEyebrow).toBe("New phase");
      expect(glance.introTitle).toBe("The why");
      expect(glance.nextUpMeta).toBe("Week 1 of 4");
    }
  });

  it("NEXT UP names the next block only when it is a different block", () => {
    expect(
      nextUpMeta({
        currentBlockName: "Drive",
        nextBlockName: "Balance",
        weekInBlock: 1,
        weeksTotal: 4,
      })
    ).toBe("Balance · Week 1 of 4");
    const glance = todayGlanceCopy({
      blockName: "Drive",
      blockKey: "drive",
      timeTier: "efficient",
      week: 17,
      daysLeft: 1,
      showIntro: false,
      weekInBlock: 4,
      nextBlockName: "Balance",
      nextWeekInBlock: 1,
      weeksTotal: 4,
    });
    expect(glance.program).toBe("Your plan · 3 sessions a week");
    expect(glance.daysLeft).toBe("1 day left in Drive");
    expect(glanceNameHits(glance, "Drive")).toBe(1);
    expect(glanceNameHits(glance, "Balance")).toBe(1);
    expect(glance.nextUpMeta).toBe("Balance · Week 1 of 4");
  });

  it("countdown, intro and plan line say 'phase' words, never 'block'", () => {
    const balance = BLOCKS.find((b) => b.key === "balance")!;
    const retest = BLOCKS.find((b) => b.key === "retest")!;
    expect(daysLeftLabel(12, balance)).toBe("12 days left in Balance");
    expect(daysLeftLabel(1, balance)).toBe("1 day left in Balance");
    expect(daysLeftLabel(2, retest)).toBe("2 days left in retest week");
    expect(daysLeftLabel(12, balance)).not.toMatch(/Block/i);
    expect(blockIntroTitle()).toBe("The why");
    expect(blockIntroEyebrow(false)).toBe("New phase");
    expect(blockIntroEyebrow(true)).toBe("Final week");
    expect(programLine("efficient")).toBe("Your plan · 3 sessions a week");
    expect(programLine("optimal")).toBe("Your plan · 4 sessions a week");
    expect(programLine("efficient")).not.toMatch(/—|Week/);
  });

  it("the phase modal derives its session count, and on-ramp Push says both", () => {
    expect(consistencyTip(2)).toBe(
      "Aim for both sessions most weeks. That's the sweet spot for progress without burnout."
    );
    expect(consistencyTip(3)).toBe(
      "Push for at least 3 sessions most weeks. That's the sweet spot for progress without burnout."
    );
    expect(consistencyTip(4)).toBe(
      "Push for at least 4 sessions most weeks. That's the sweet spot for progress without burnout."
    );
    expect(consistencyTip(2)).not.toMatch(/at least 3/);
  });
});
