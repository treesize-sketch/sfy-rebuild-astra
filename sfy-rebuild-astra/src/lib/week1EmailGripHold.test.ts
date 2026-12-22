// Critiquito B3 on #172 (Marcella OKed, 2026-10-04). Home basics has no bar to
// hang from (Derek, 2026-10-03), so its Week 1 email gear sentence names only
// the dumbbells plus the band and bench lines its sessions still print. A Dead
// hang focus on a geared card swaps to the grip hold the app serves for "Dead
// hang as grip work": DB Farmer Hold on Home basics, Anchored Towel Row Hold on
// Bodyweight, with the same sets and time. Full gym, no card, the results-card
// email, and every other focus test print as before.

import { describe, expect, it } from "vitest";
import { applyEquipmentTier } from "./equipmentTier";
import { WEEK1_EMAIL_FOCUS, buildWeek1Email, week1EmailGripFocus } from "./week1Email";

const TRIAL = "https://sfy-coach.vercel.app/signup?trial=1";
const DOSE = "3 sets, 15 to 20 s, at the end of every session. Target 45 to 60 s total.";
const HB_GEAR =
  "Below is the whole first week. You'll need a pair of adjustable dumbbells. A few lines use a band or a bench; swap or skip those if you don't have them.";
const HOLDS = [
  ["home_basic", "DB Farmer Hold"],
  ["bodyweight", "Anchored Towel Row Hold"],
] as const;

function plan(equipment: string | null, tier: "efficient" | "optimal", weakArea = "Dead hang") {
  return buildWeek1Email({ score: 72, values: {}, planPath: true, weakArea, tier, equipment, trialUrl: TRIAL });
}

describe("Home basics Week 1 email gear sentence (B3)", () => {
  it("names the dumbbells, then the band and bench lines", () => {
    expect(plan("home_basic", "efficient").text).toContain(`${HB_GEAR} Three sessions, 35 to 45 minutes each.`);
    expect(plan("home_basic", "optimal").text).toContain(`${HB_GEAR} Four sessions, 50 to 55 minutes each.`);
  });

  it("drops the optional-upgrade gear and anything to hang from", () => {
    for (const tier of ["efficient", "optimal"] as const) {
      const text = plan("home_basic", tier).text;
      expect(text).not.toMatch(/optional upgrades|suspension trainer|exercise ball|something to hang from|You can run it from this email/);
    }
  });

  it("the sessions still print the band and bench lines the sentence names", () => {
    const text = plan("home_basic", "optimal").text;
    expect(text).toMatch(/^\d+\. Band Lat Pulldown, /m);
    expect(text).toMatch(/^\d+\. DB Bench Press, /m);
  });

  it("the HTML mirror carries the same sentence", () => {
    expect(plan("home_basic", "efficient").html).toContain(HB_GEAR);
  });

  it("leaves the other cards' sentences alone", () => {
    expect(plan("full_gym", "efficient").text).toContain("Below is the whole first week. You can run it from this email. Three sessions");
    expect(plan(null, "efficient").text).toContain(
      "Below is the whole first week. You can run it from this email with a pair of adjustable dumbbells and something to hang from. Three sessions"
    );
    expect(plan("bodyweight", "efficient").text).toContain(
      "Below is the whole first week. Most of it needs no equipment. Skip any line that needs gear you don't have. Three sessions"
    );
  });
});

describe("Dead hang focus becomes the app's grip hold on geared cards (B3)", () => {
  for (const [equipment, hold] of HOLDS) {
    for (const tier of ["efficient", "optimal"] as const) {
      it(`${equipment}, ${tier}: focus and every Finish line name ${hold}`, () => {
        const text = plan(equipment, tier).text;
        expect(text).toContain(`Your Week 1 focus: Hang time.\n${equipment === "home_basic" ? "No bar needed: a heavy hold trains the grip your hang test measures.\n" : ""}${hold}, ${DOSE}`);
        const sessions = text.match(/^Session \d+: /gm) ?? [];
        const finishes = text.match(/^Finish: .*$/gm) ?? [];
        expect(sessions.length).toBeGreaterThan(0);
        expect(finishes).toEqual(sessions.map(() => `Finish: ${hold}, ${DOSE}`));
        expect(text).not.toMatch(/^(Finish: )?Dead hang, /m);
        // The finish is still there, so the short-session line keeps it.
        expect(text).toContain("and keep the finish");
      });
    }
  }

  it("uses the same names the app serves for a grip hang", () => {
    for (const [equipment, hold] of HOLDS) {
      const row = { name: "Dead hang", role: "accessory", rest: "-", coachingCue: "", prTracked: false, sets: [] };
      expect(applyEquipmentTier([row], equipment).exercises[0].name).toBe(hold);
      expect(week1EmailGripFocus(WEEK1_EMAIL_FOCUS.deadHangSeconds, equipment)).toEqual({
        ...WEEK1_EMAIL_FOCUS.deadHangSeconds,
        exercise: hold,
      });
    }
  });

  it("keeps Dead hang on Full gym and with no card", () => {
    for (const equipment of ["full_gym", null]) {
      const text = plan(equipment, "optimal").text;
      expect(text).toContain(`Your Week 1 focus: Hang time.\nDead hang, ${DOSE}`);
      expect(text).toContain(`Finish: Dead hang, ${DOSE}`);
      expect(text).not.toMatch(/DB Farmer Hold|Anchored Towel Row Hold/);
    }
    expect(week1EmailGripFocus(WEEK1_EMAIL_FOCUS.deadHangSeconds, "full_gym")).toBe(WEEK1_EMAIL_FOCUS.deadHangSeconds);
    expect(week1EmailGripFocus(WEEK1_EMAIL_FOCUS.deadHangSeconds, null)).toBe(WEEK1_EMAIL_FOCUS.deadHangSeconds);
  });

  it("keeps Dead hang on the results-card email", () => {
    const text = buildWeek1Email({ score: 72, values: { deadHangSeconds: 10 }, trialUrl: TRIAL }).text;
    expect(text).toContain(`Finish: Dead hang, ${DOSE}`);
  });

  it("leaves every other focus test as written on geared cards", () => {
    for (const [key, focus] of Object.entries(WEEK1_EMAIL_FOCUS)) {
      if (key === "deadHangSeconds") continue;
      for (const [equipment] of HOLDS) expect(week1EmailGripFocus(focus, equipment)).toBe(focus);
    }
    expect(week1EmailGripFocus(null, "bodyweight")).toBeNull();
  });

  it("the new lines carry no dash or arrow", () => {
    for (const [equipment] of HOLDS) {
      const text = plan(equipment, "optimal").text;
      for (const line of text.split("\n")) {
        if (/^(Finish: |DB Farmer Hold, |Anchored Towel Row Hold, |Below is the whole first week\.)/.test(line)) {
          expect(line).not.toMatch(/[\u2014\u2013\u2192]| - /);
        }
      }
    }
  });
});
