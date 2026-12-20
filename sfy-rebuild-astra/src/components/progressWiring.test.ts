// progressWiring.test.ts — Home's save of the member's place (C-progress) can
// never undo a Change or save a guess. Reviewer findings on #256.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";

const store = readFileSync(resolve(__dirname, "..", "stores/progress.ts"), "utf8");
const page = readFileSync(resolve(__dirname, "..", "app/dashboard/page.tsx"), "utf8");

describe("Home saves the place only when it is safe", () => {
  it("skips the save while a Change is in flight or after one started", () => {
    expect(page).toMatch(/!jumpInFlight\.current &&\s*jumpGen\.current === genAtStart/);
  });

  it("re-reads the stored place and writes only if it is still what this run read", () => {
    expect(store).toContain('const ref = doc(db, "users", uid)');
    expect(store).toContain("const fresh = (await tx.get(ref)).data()");
    expect(store).toContain("if (!current() || !fresh || fresh.programCursorWeek !== profile.programCursorWeek");
    expect(store).toContain("fresh.programStartDate !== profile.programStartDate");
    expect(page).toContain("refreshProgress(db,uid,profile,new Date(),current)");
  });

  it("never saves a walk built on a guessed day count", () => {
    expect(store).toMatch(/const countKnown = !probe\.last \|\| lastWeekDays > 0;/);
    expect(store).toContain("if (!countKnown || !current()) throw");
    expect(store).toContain("if (next.week !== profile.programCursorWeek)");
    expect(store.indexOf("if (!countKnown")).toBeLessThan(store.indexOf("tx.update(ref"));
  });

  it("counts the last finished week's days at that week's own time tier", () => {
    expect(store).toMatch(/effectiveTimeTier\(profile, probe\.last\.absWeek\)/);
  });

  it("never writes a Week 0 cursor for an on-ramp member", () => {
    expect(store).toContain("if (isOnRamp(profile) && next.week <= 0) throw");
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
    expect(store).toContain("const week = placeWhileOwed(place.absWeek, owed)");
    expect(store).toContain("tx.update(ref, { programCursorWeek: next.week })");
  });
});
