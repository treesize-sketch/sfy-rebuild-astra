// Critiquito HOLD on #172 (2026-10-04).
//
// B3a (safety): a Dead hang focus swapped on Bodyweight names "Anchored Towel
// Row Hold" in the focus and every Finish line. Every towel move in the app
// leads with the anchor check (TOWEL_FACE: "Test that it won't slip before you
// lean back."), so the email adds one line under the Bodyweight focus line that
// keeps the slip test before the lean.
//
// Soft 1: Home basics gets a bridge line under the "Hang time." headline.
//
// Full gym, no card, the results-card email, and every other focus test print
// exactly as before.

import { describe, expect, it } from "vitest";
import { applyEquipmentTier } from "./equipmentTier";
import { LONGEVITY_TESTS } from "./longevityTests";
import {
  WEEK1_EMAIL_FARMER_HOLD_BRIDGE,
  WEEK1_EMAIL_FOCUS,
  WEEK1_EMAIL_TOWEL_HOLD_LINE,
  buildWeek1Email,
  week1EmailGripFocus,
  week1EmailGripFocusLines,
} from "./week1Email";

const TRIAL = "https://sfy-coach.vercel.app/signup?trial=1";
const DOSE = "3 sets, 15 to 20 s, at the end of every session. Target 45 to 60 s total.";
const TOWEL =
  "No bar needed: loop a towel around a sturdy post, test that it won't slip, then lean back, row up, and hold the top while you squeeze the towel.";
const BRIDGE = "No bar needed: a heavy hold trains the grip your hang test measures.";
const DASH_OR_ARROW = /[\u2014\u2013\u2192]| - |->|=>/;
const TIERS = ["efficient", "optimal"] as const;

function plan(equipment: string | null, tier: "efficient" | "optimal", weakArea: string | null = "Dead hang") {
  return buildWeek1Email({ score: 72, values: {}, planPath: true, weakArea, tier, equipment, trialUrl: TRIAL });
}
const count = (text: string, line: string) => text.split("\n").filter((l) => l === line).length;

describe("the two new lines, word for word", () => {
  it("are pinned", () => {
    expect(WEEK1_EMAIL_TOWEL_HOLD_LINE).toBe(TOWEL);
    expect(WEEK1_EMAIL_FARMER_HOLD_BRIDGE).toBe(BRIDGE);
  });

  it("carry no dash, spaced hyphen or arrow", () => {
    for (const line of [TOWEL, BRIDGE]) expect(line).not.toMatch(DASH_OR_ARROW);
  });
});

describe("Bodyweight Dead hang focus keeps the towel slip test (B3a)", () => {
  for (const tier of TIERS) {
    it(`${tier}: one towel line, right under the focus line`, () => {
      const { text, html } = plan("bodyweight", tier);
      expect(text).toContain(`Your Week 1 focus: Hang time.\nAnchored Towel Row Hold, ${DOSE}\n${TOWEL}`);
      expect(count(text, TOWEL)).toBe(1);
      expect(text).not.toContain(BRIDGE);
      // The Finish lines are unchanged: still the hold and its dose.
      const finishes = text.match(/^Finish: .*$/gm) ?? [];
      expect(finishes.length).toBeGreaterThan(0);
      for (const f of finishes) expect(f).toBe(`Finish: Anchored Towel Row Hold, ${DOSE}`);
      expect(html).toContain(`Anchored Towel Row Hold, ${DOSE}<br/>${TOWEL}`);
    });
  }

  it("tests the anchor before the lean, as the app's towel face does", () => {
    const slip = TOWEL.indexOf("test that it won't slip");
    expect(slip).toBeGreaterThan(TOWEL.indexOf("sturdy post"));
    expect(slip).toBeLessThan(TOWEL.indexOf("lean back"));
    // The app serves the same move with the same check first.
    const row = { name: "Dead hang", role: "accessory", rest: "-", coachingCue: "", prTracked: false, sets: [] };
    const hold = applyEquipmentTier([row], "bodyweight").exercises[0];
    expect(hold.name).toBe("Anchored Towel Row Hold");
    expect(hold.coachingCue).toContain("Towel around a sturdy post. Test that it won't slip before you lean back.");
    expect(hold.coachingCue).toContain("Lean back, row up, and hold the top while you squeeze the towel");
  });
});

describe("Home basics bridge under the Hang time. headline (soft 1)", () => {
  for (const tier of TIERS) {
    it(`${tier}: one bridge line, between the headline and the hold`, () => {
      const { text, html } = plan("home_basic", tier);
      expect(text).toContain(`Your Week 1 focus: Hang time.\n${BRIDGE}\nDB Farmer Hold, ${DOSE}`);
      expect(count(text, BRIDGE)).toBe(1);
      expect(text).not.toContain(TOWEL);
      for (const f of text.match(/^Finish: .*$/gm) ?? []) expect(f).toBe(`Finish: DB Farmer Hold, ${DOSE}`);
      expect(html).toContain(`Your Week 1 focus: Hang time.<br/>${BRIDGE}<br/>DB Farmer Hold`);
    });
  }
});

describe("everything else prints as before", () => {
  it("Full gym and no card keep Dead hang with no new line", () => {
    for (const equipment of ["full_gym", null]) {
      for (const tier of TIERS) {
        const text = plan(equipment, tier).text;
        expect(text).toContain(`Your Week 1 focus: Hang time.\nDead hang, ${DOSE}\n\nBelow is the whole first week.`);
        expect(text).not.toContain("No bar needed:");
      }
    }
  });

  it("the results-card email keeps Dead hang with no new line", () => {
    const text = buildWeek1Email({ score: 72, values: { deadHangSeconds: 10 }, trialUrl: TRIAL }).text;
    expect(text).toContain(`Dead hang, ${DOSE}`);
    expect(text).not.toContain("No bar needed:");
  });

  it("other focus tests and the no-result email get no new line on any card", () => {
    const others = LONGEVITY_TESTS.map((t) => t.name).filter((n) => !/hang/i.test(n));
    expect(others.length).toBeGreaterThan(0);
    for (const equipment of ["home_basic", "bodyweight", "full_gym", null]) {
      for (const tier of TIERS) {
        for (const weak of [...others, null]) expect(plan(equipment, tier, weak).text).not.toContain("No bar needed:");
      }
    }
  });

  it("only a Dead hang focus the swap renamed gets the lines", () => {
    const hang = WEEK1_EMAIL_FOCUS.deadHangSeconds;
    const none = { underHeadline: [], underFocus: [] };
    expect(week1EmailGripFocusLines(hang, week1EmailGripFocus(hang, "bodyweight"), "bodyweight")).toEqual({ underHeadline: [], underFocus: [TOWEL] });
    expect(week1EmailGripFocusLines(hang, week1EmailGripFocus(hang, "home_basic"), "home_basic")).toEqual({ underHeadline: [BRIDGE], underFocus: [] });
    expect(week1EmailGripFocusLines(hang, hang, "full_gym")).toEqual(none);
    expect(week1EmailGripFocusLines(hang, hang, null)).toEqual(none);
    expect(week1EmailGripFocusLines(hang, hang, "bodyweight")).toEqual(none);
    const chair = WEEK1_EMAIL_FOCUS.chairStandSeconds;
    expect(week1EmailGripFocusLines(chair, chair, "bodyweight")).toEqual(none);
    expect(week1EmailGripFocusLines(null, null, "home_basic")).toEqual(none);
  });
});
