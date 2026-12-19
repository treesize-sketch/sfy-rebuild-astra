// C-progress: the member's place is the stored cursor, never the calendar.
// Fixtures are saved profile shapes: Derek before the field existed, a new
// on-ramp member with no Snapshot, and an on-ramp member four weeks in.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cursorWeekFor, CYCLE_DONE_WEEK, positionFromProfile, rawProgramWeek, restartAskDue } from "./program";

const FIXTURES = JSON.parse(
  readFileSync(new URL("./fixtures/c-progress-profile.json", import.meta.url), "utf8"),
) as {
  derek: { programStartDate: string; assessmentCompleted: boolean; trainingStatus: string };
  onrampNew: { programStartDate: string; assessmentCompleted: boolean; onRamp: boolean; trainingStatus: string };
  onrampFourWeeks: { programStartDate: string; assessmentCompleted: boolean; onRamp: boolean; trainingStatus: string };
};

const day = (iso: string) => new Date(iso);

describe("cursorWeekFor", () => {
  it("C-progress: a stored cursor wins over any amount of calendar time", () => {
    const p = { ...FIXTURES.derek, programCursorWeek: 1 };
    expect(cursorWeekFor(p, day("2026-10-20T12:00:00Z"))).toBe(1);
    expect(cursorWeekFor(p, day("2027-06-01T12:00:00Z"))).toBe(1);
  });

  it("Derek: Push Week 1 is the place while the calendar says Week 3 and nothing is finished", () => {
    const now = day("2026-10-20T12:00:00Z");
    expect(rawProgramWeek(FIXTURES.derek.programStartDate, now)).toBe(3);
    const calendar = positionFromProfile(FIXTURES.derek, now);
    expect(calendar.block.key).toBe("push");
    expect(calendar.weekInBlock).toBe(3);
    // Nothing finished, so the seed is the first week of that block, not Week 3.
    expect(cursorWeekFor(FIXTURES.derek, now)).toBe(1);
  });

  it("a new on-ramp member with no Snapshot is seeded at Push Week 1, never Week 0", () => {
    const now = day(FIXTURES.onrampNew.programStartDate);
    expect(cursorWeekFor(FIXTURES.onrampNew, now)).toBe(1);
    const pos = positionFromProfile(FIXTURES.onrampNew, now);
    expect(pos.week).toBe(1);
    expect(pos.block.key).toBe("push");
    expect(pos.weekInBlock).toBe(1);
    expect(cursorWeekFor({ ...FIXTURES.onrampNew, programCursorWeek: 0 }, now)).toBe(1);
  });

  it("an on-ramp member 4 weeks in with nothing done matches today's position, Pull Week 1", () => {
    const now = day("2026-11-10T12:00:00.000Z");
    expect(rawProgramWeek(FIXTURES.onrampFourWeeks.programStartDate, now)).toBe(4);
    const pos = positionFromProfile(FIXTURES.onrampFourWeeks, now);
    expect(pos.block.key).toBe("pull");
    expect(pos.weekInBlock).toBe(1);
    expect(cursorWeekFor(FIXTURES.onrampFourWeeks, now)).toBe(pos.week);
    expect(cursorWeekFor(FIXTURES.onrampFourWeeks, now)).toBe(5);
  });

  it("a legacy profile starts at the first week of the block its calendar week falls in", () => {
    expect(cursorWeekFor(FIXTURES.derek, day("2026-10-20T12:00:00Z"))).toBe(1);
    // Calendar week 6 (Pull): Pull Week 1 = absolute 5.
    expect(cursorWeekFor(FIXTURES.derek, day("2026-11-10T12:00:00Z"))).toBe(5);
    // Buffer week 13 belongs to Engine, which starts at 9.
    expect(cursorWeekFor(FIXTURES.derek, day("2026-12-29T12:00:00Z"))).toBe(9);
  });

  it("past Week 22 by the calendar is the cycle-done week, except on the on-ramp", () => {
    expect(cursorWeekFor(FIXTURES.derek, day("2027-04-01T12:00:00Z"))).toBe(CYCLE_DONE_WEEK);
    const late = { ...FIXTURES.onrampNew, programStartDate: "2026-10-13T12:00:00.000Z" };
    expect(cursorWeekFor(late, day("2027-06-01T12:00:00Z"))).toBe(22);
  });

  it("Week 0 holds until the assessment is done", () => {
    expect(cursorWeekFor({ programStartDate: "2026-10-19T04:00:00Z" }, day("2026-10-20T12:00:00Z"))).toBe(0);
    expect(cursorWeekFor({ programCursorWeek: 0, assessmentCompleted: true })).toBe(1);
    expect(cursorWeekFor(undefined)).toBe(0);
  });

  it("ignores a junk stored value and falls back", () => {
    expect(cursorWeekFor({ ...FIXTURES.derek, programCursorWeek: 99 }, day("2026-10-20T12:00:00Z"))).toBe(1);
    expect(cursorWeekFor({ ...FIXTURES.derek, programCursorWeek: 2.5 }, day("2026-10-20T12:00:00Z"))).toBe(1);
    expect(cursorWeekFor({ ...FIXTURES.onrampNew, programCursorWeek: 99 }, day(FIXTURES.onrampNew.programStartDate))).toBe(1);
  });

  it("the on-ramp new-cycle prompt stays on the calendar until the stored place shows the retest finished", () => {
    const onramp = FIXTURES.onrampFourWeeks;
    expect(restartAskDue(onramp, true)).toBe(true);
    expect(restartAskDue(onramp, false)).toBe(false);
    expect(restartAskDue({ ...onramp, programCursorWeek: 5 }, true)).toBe(false);
    expect(restartAskDue({ ...onramp, programCursorWeek: 22 }, true)).toBe(false);
    expect(restartAskDue({ ...onramp, programCursorWeek: CYCLE_DONE_WEEK }, false)).toBe(true);
  });
});
