// progressWiring.test.ts — Home's save of the member's place (C-progress) can
// never undo a Change or save a guess. Reviewer findings on #256.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";

const page = readFileSync(resolve(__dirname, "..", "app/dashboard/page.tsx"), "utf8");

describe("Home saves the place only when it is safe", () => {
  it("skips the save while a Change is in flight or after one started", () => {
    expect(page).toMatch(/!jumpInFlight\.current &&\s*jumpGen\.current === genAtStart/);
  });

  it("re-reads the stored place and writes only if it is still what this run read", () => {
    expect(page).toMatch(/getDoc\(doc\(db, "users", user\.uid\)\)/);
    expect(page).toMatch(/if \(stored !== storedAtStart \|\| jumpInFlight\.current \|\| jumpGen\.current !== genAtStart\) return;/);
  });

  it("never saves a walk built on a guessed day count", () => {
    expect(page).toMatch(/const countKnown = !probe\.last \|\| lastWeekDays > 0;/);
    expect(page).toMatch(/countKnown &&\s*storedAtStart !== place\.absWeek/);
  });

  it("counts the last finished week's days at that week's own time tier", () => {
    expect(page).toMatch(/effectiveTimeTier\(profile, probe\.last\.absWeek\)/);
  });

  it("never writes a Week 0 cursor for an on-ramp member", () => {
    expect(page).toMatch(/!\(onRampFields\.onRamp && place\.absWeek <= 0\)/);
  });

  it("Change and the restart write the place, and Home builds the position from the cursor", () => {
    expect(page).toMatch(/programCursorWeek: absWeek/);
    expect(page).toMatch(/programCursorWeek: CYCLE_RESTART_ABS_WEEK/);
    expect(page).toContain("const pos = programPositionFor(profile)");
    expect(page).toContain("buildPhaseRing(");
    expect(page).toContain("homeCoachLines(");
    expect(page).toContain("daysLeftInBlock(");
    expect(page).not.toContain("workoutsLeft");
  });

  it("holds the place on the owed interval week instead of the next lifting week", () => {
    expect(page).toMatch(/const saveWeek = placeWhileOwed\(place\.absWeek, owed\)/);
    expect(page).toMatch(/programCursorWeek: saveWeek/);
  });
});
