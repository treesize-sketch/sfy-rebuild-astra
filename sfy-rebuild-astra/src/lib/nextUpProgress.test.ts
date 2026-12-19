// C-progress (REVIEW.md): Next Up follows finished work, never the calendar.

import { describe, expect, it } from "vitest";
import { nextUpFromProgress, nextDayInBlock } from "./progression";
import { positionFromProfile, programPositionFor, restartAskDue } from "./program";

const three = () => 3;

describe("C-progress: Next Up follows finished work", () => {
  it("Derek's repro: back on Push Week 1 after a layoff, calendar on Week 3 → Week 1 Day 1", () => {
    // Old pointer: walked from the calendar's week-in-block and skipped Weeks 1–2.
    expect(nextDayInBlock(new Set(), "push", 3, 3)).toEqual({ blockKey: "push", weekInBlock: 3, dayId: 0 });
    const place = nextUpFromProgress({ cursorWeek: 1, finishedIds: [], daysInWeek: three });
    expect(place.pointer).toEqual({ blockKey: "push", weekInBlock: 1, dayId: 0 });
    expect(place.absWeek).toBe(1);
  });

  it("the day after the last finished day, inside the week", () => {
    const place = nextUpFromProgress({ cursorWeek: 1, finishedIds: ["week1_push_d0"], daysInWeek: three });
    expect(place.pointer).toEqual({ blockKey: "push", weekInBlock: 1, dayId: 1 });
  });

  it("finishing a week early moves on at once, without waiting for the calendar", () => {
    const ids = ["week1_push_d0", "week1_push_d1", "week1_push_d2"];
    const place = nextUpFromProgress({ cursorWeek: 1, finishedIds: ids, daysInWeek: three });
    expect(place.pointer).toEqual({ blockKey: "push", weekInBlock: 2, dayId: 0 });
    expect(place.absWeek).toBe(2);
  });

  it("uses the real day count of the last finished week (Optimal has 4)", () => {
    const ids = ["week2_push_d2"];
    expect(nextUpFromProgress({ cursorWeek: 2, finishedIds: ids, daysInWeek: () => 4 }).pointer).toEqual({
      blockKey: "push",
      weekInBlock: 2,
      dayId: 3,
    });
  });

  it("bypass: a later day finished from the Workout tab moves Next Up past it", () => {
    const place = nextUpFromProgress({ cursorWeek: 1, finishedIds: ["week3_push_d1"], daysInWeek: three });
    expect(place.pointer).toEqual({ blockKey: "push", weekInBlock: 3, dayId: 2 });
  });

  it("a finished day before the place (left from before a Change forward) does not count", () => {
    const place = nextUpFromProgress({ cursorWeek: 5, finishedIds: ["week2_push_d2"], daysInWeek: three });
    expect(place.pointer).toEqual({ blockKey: "pull", weekInBlock: 1, dayId: 0 });
  });

  it("crosses blocks and skips the week-13 buffer: Engine Week 4 done → Drive Week 1", () => {
    const place = nextUpFromProgress({ cursorWeek: 12, finishedIds: ["week12_engine_d2"], daysInWeek: three });
    expect(place.pointer).toEqual({ blockKey: "drive", weekInBlock: 1, dayId: 0 });
    expect(place.absWeek).toBe(14);
  });

  it("Week 22 finished → place 23, no pointer (the restart takes over)", () => {
    const ids = ["week22_retest_d0", "week22_retest_d1", "week22_retest_d2", "week22_retest_d3"];
    const place = nextUpFromProgress({ cursorWeek: 22, finishedIds: ids, daysInWeek: () => 4 });
    expect(place.pointer).toBeNull();
    expect(place.absWeek).toBe(23);
    expect(restartAskDue({ programCursorWeek: place.absWeek }, false)).toBe(true);
  });

  it("before the assessment: Week 0, with Push Week 1 Day 1 as the train door; a finished lift moves them in", () => {
    expect(nextUpFromProgress({ cursorWeek: 0, finishedIds: [], daysInWeek: three })).toMatchObject({
      absWeek: 0,
      pointer: { blockKey: "push", weekInBlock: 1, dayId: 0 },
    });
    expect(nextUpFromProgress({ cursorWeek: 0, finishedIds: ["week1_push_d0"], daysInWeek: three }).absWeek).toBe(1);
  });

  it("the position every surface shows is the place, however much time passes", () => {
    const start = new Date(Date.now() - 40 * 86400000).toISOString(); // calendar says week 5 (Pull)
    const pos = programPositionFor({ programStartDate: start, programCursorWeek: 2, assessmentCompleted: true });
    expect(pos.block.key).toBe("push");
    expect(pos.weekInBlock).toBe(2);
    expect(restartAskDue({ programStartDate: new Date(Date.now() - 400 * 86400000).toISOString(), programCursorWeek: 6 }, true)).toBe(false);
  });

  it("without a cursor, programPositionFor is today's position; a Change to Week 1 is not moved back", () => {
    const now = new Date("2026-11-10T12:00:00.000Z");
    const onramp = {
      onRamp: true as const,
      trainingStatus: "sedentary" as const,
      programStartDate: "2026-10-13T12:00:00.000Z",
      assessmentCompleted: false,
    };
    expect(programPositionFor(onramp, now).week).toBe(positionFromProfile(onramp, now).week);
    expect(programPositionFor(onramp, now)).toMatchObject({ week: 5, weekInBlock: 1 });
    expect(programPositionFor(onramp, now).block.key).toBe("pull");
    const changed = programPositionFor({ ...onramp, programCursorWeek: 1 }, now);
    expect(changed.block.key).toBe("push");
    expect(changed.weekInBlock).toBe(1);
  });
});
