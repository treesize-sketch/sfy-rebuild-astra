// On-ramp members skip Week 0. Home's Next up card is already Week 1, but the
// first-visit brief was still telling them to find starting numbers.
import { describe, expect, it } from "vitest";
import { FIRST_VISIT_FOCUS, buildTodayBriefPrompt, fallbackBrief, homeCoachLines, withFirstVisitFocus } from "./brief";
import type { UserProfile } from "./gemini";
import { isOnRamp } from "./onRamp";
import { positionFromProfile } from "./program";

const NOW = new Date("2026-10-21T15:00:00.000Z");
const RECENT = { totalCheckIns: 0 };

const WEEK0_LINES = /find your starting numbers|find my numbers|start week 0/i;

function profile(overrides: Partial<UserProfile>): UserProfile {
  return {
    name: "Ada",
    primaryGoal: "balanced",
    trainingStatus: "moderate",
    ageBand: "45-64",
    dietaryPreference: "mostly_plant",
    mealPreference: "moderate",
    schedule: "standard",
    timeTier: "efficient",
    skillTier: "foundation",
    interventionLevel: 0,
    programStartDate: NOW.toISOString(),
    assessmentCompleted: false,
    ...overrides,
  };
}

/** The copy Home's coach is given, plus the deterministic brief it falls back to. */
function homeCopy(p: UserProfile) {
  const position = positionFromProfile(p, NOW);
  const prompt = buildTodayBriefPrompt({ profile: p, position, dayName: "Monday", recent: RECENT });
  const brief = withFirstVisitFocus(fallbackBrief({ profile: p, position, recent: RECENT }), {
    recent: RECENT,
    week: position.week,
  });
  return { position, prompt, brief };
}

describe("Home Week 0 copy", () => {
  it("an on-ramp profile at program day 0 does not get the Week 0 starting-number lines", () => {
    const p = profile({ onRamp: true, trainingStatus: "sedentary" });
    expect(isOnRamp(p)).toBe(true);
    const { position, prompt, brief } = homeCopy(p);
    expect(position.week).toBe(1);
    expect(position.block.key).toBe("push");
    expect(position.weekInBlock).toBe(1);

    const blob = [prompt, brief.note, brief.focus?.title, brief.focus?.text].join("\n");
    expect(blob).not.toMatch(WEEK0_LINES);
    expect(prompt).not.toContain(FIRST_VISIT_FOCUS.text);

    // The focus that replaces the Week 0 prompt points at this Week 1 session.
    expect(brief.focus?.title).toBe("Week 1 of Push");
    expect(brief.focus?.text).toBe(
      "Warm up fully, then keep the first set easy enough that the last reps still look like the first.",
    );

    // The line Home actually prints, including a brief that already says Week 0.
    const shown = homeCoachLines({
      onRamp: true,
      position,
      note: "Your first assignment is to find your starting numbers. This sets the baseline for your progress over the next 22 weeks.",
      focus: FIRST_VISIT_FOCUS,
    });
    const visible = [shown.note, shown.focus?.title, shown.focus?.text].filter(Boolean).join("\n");
    expect(visible).not.toMatch(WEEK0_LINES);
    expect(visible).not.toMatch(/baseline for your progress/i);
    expect(shown.focus).toEqual(brief.focus);

    const kept = homeCoachLines({
      onRamp: true,
      position,
      note: "Monday is full body, squat first. Tap the NEXT UP card below, then hit Start and I'll walk you through it.",
      focus: brief.focus,
    });
    expect(kept.note).toMatch(/squat first/);
    expect(kept.focus).toEqual(brief.focus);
  });

  it("an active Week 0 profile still shows the starting-number lines", () => {
    const p = profile({ onRamp: false, trainingStatus: "moderate" });
    expect(isOnRamp(p)).toBe(false);
    const { position, prompt, brief } = homeCopy(p);
    expect(position.week).toBe(0);
    expect(position.block.key).toBe("assessment");
    expect(prompt).toContain(FIRST_VISIT_FOCUS.text);
    expect(prompt).toMatch(/Find my numbers/);
    expect(brief.focus).toEqual(FIRST_VISIT_FOCUS);
    expect(brief.focus?.text).toMatch(/start Week 0/);

    const shown = homeCoachLines({
      onRamp: false,
      position,
      note: "Your first assignment is to find your starting numbers. This sets the baseline for your progress over the next 22 weeks.",
      focus: FIRST_VISIT_FOCUS,
    });
    expect(shown.note).toMatch(/find your starting numbers/i);
    expect(shown.note).toMatch(/baseline for your progress/i);
    expect(shown.focus).toEqual(FIRST_VISIT_FOCUS);
  });
});
