// weightUnitWiring.test.ts — the kilogram path is wired end to end.
//
// The pure rules are pinned in lib/weightUnits.test.ts. These are the joins a
// refactor could silently cut: if any one goes, a kilogram member is back to
// "lbs" boxes, or worse, a 100 kg squat recorded as a 100 lb PR.

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";

const src = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");

// Public Snapshot is scheduled for M50. Guard both the public entry and
// Snapshot as soon as its route exists.
function publicSnapshot() {
  return src("app/page.tsx") + (existsSync(resolve(__dirname,"../app/snapshot/page.tsx")) ? src("app/snapshot/page.tsx") : "");
}

describe("kilogram wiring", () => {
  const page = src("app/workout/page.tsx") + src("stores/openWorkout.ts") + src("components/WorkoutLog.tsx");

  it("stamps every saved day with the unit its numbers are in", () => {
    expect(page).toMatch(/weightUnit: dayUnitRef\.current/);
  });

  it("reads a saved day's unit back through sessionUnit (old days stay pounds)", () => {
    expect(page).toMatch(/sessionUnit\(savedDoc, preferred\)/);
  });

  it("hands the day's unit to the PR check, so kilograms are converted before comparing", () => {
    expect(page).toMatch(/checkAndRecordPR\([\s\S]{0,200}\}, unit\)/);
  });

  it("passes the unit to the session renderer", () => {
    expect(page).toMatch(/weightUnit=\{dayUnit\}/);
  });

  it("the renderer labels the box and sends voice notes in that unit", () => {
    const es = src("components/EngineSession.tsx");
    expect(es).toMatch(/setBoxPlaceholder\("weight", last, unit\)/);
    expect(es).toMatch(/exercise: slot\.ex\.name, unit: weightUnit/);
  });

  it("every bodyweight field is told the member's unit (profile.weight stays pounds)", () => {
    // Without it the field says "Bodyweight, lb" and a kilogram member's 80 is
    // stored as 80 lb, which then rides into every PR's bodyweightLb.
    for (const p of ["app/dashboard/page.tsx", "app/workout/page.tsx", "app/settings/page.tsx"]) {
      const s = src(p);
      const offers = s.match(/<(AgeGroupCompareOffer|ScoringInputsCard)\b[\s\S]*?\/>/g) ?? [];
      expect(offers.length, p).toBeGreaterThan(0);
      for (const o of offers) expect(o, p).toMatch(/unit=\{/);
    }
  });

  it("the PR sheet shows records in the member's unit", () => {
    expect(src("app/dashboard/page.tsx")).toMatch(/displayPRWeight\(r, normalizeUnit\(profile\?\.weightUnit\)\)/);
  });

  it("the Youthspan test bodyweight entry follows the member's unit and stores pounds", () => {
    const page = src("app/longevity/page.tsx") + src("components/ScoringInputsCard.tsx");
    expect(page).toMatch(/Bodyweight, \{unitShort\(unit\)\}/);
    expect(page).toMatch(/formatBodyweightInput\(profile\?\.weight, unit\)/);
    expect(page).toMatch(/bodyweightLbFromInput\(bwText, unit\)/);
    expect(page).toMatch(/normalizeUnit\(profile\?\.weightUnit\)/);
    expect(page).toMatch(/updateProfile\(\{ weight: lb \}\)/);
    // The public Snapshot collects no weight. A weighing question there would
    // sit in front of the plan, which these fields are not allowed to do.
    expect(publicSnapshot()).not.toMatch(/formatBodyweightInput|Bodyweight,/);
  });
});
