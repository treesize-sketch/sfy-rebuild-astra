// C-progress, item 4 (Derek 2026-10-20): the interval session moves into Next
// Up once the week's lifts are done, until it is logged or skipped.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { cardioNudge, cardioStatus, owedIntervalWeek, placeWhileOwed, type CardioEntry } from "./cardioMaintenance";

const base = { lastFinishedWeek: 2, pointerWeek: 3, lastBlock: "push" as const, entries: [] as CardioEntry[], skippedWeeks: [] as number[] };
const now = new Date("2026-10-21T12:00:00");

describe("owedIntervalWeek", () => {
  it("week's lifts done, no intervals logged → the intervals for that week", () => {
    expect(owedIntervalWeek({ ...base, now })).toBe(2);
  });

  it("not while the week still has a lifting day left", () => {
    expect(owedIntervalWeek({ ...base, pointerWeek: 2, now })).toBeNull();
  });

  it("logged for that program week → back to lifting", () => {
    expect(owedIntervalWeek({ ...base, entries: [{ kind: "hiit", date: "2026-10-14", absWeek: 2 }], now })).toBeNull();
  });

  it("logged for a different program week does not count", () => {
    expect(owedIntervalWeek({ ...base, entries: [{ kind: "hiit", date: "2026-10-21", absWeek: 1 }], now })).toBe(2);
  });

  it("an untagged entry from before this shipped counts for its calendar week", () => {
    expect(owedIntervalWeek({ ...base, entries: [{ kind: "hiit", date: "2026-10-20" }], now })).toBeNull();
    expect(owedIntervalWeek({ ...base, entries: [{ kind: "hiit", date: "2026-10-01" }], now })).toBe(2);
  });

  it("an untagged on-ramp log maps to the shifted program week, not the raw calendar week", () => {
    // Start Tuesday Oct 13. A log dated Oct 20 is raw calendar week 1 and
    // program week 2. Drive still owes intervals on the on-ramp, so the
    // Push/Pull walk-only exception does not hide the mapping.
    const start = "2026-10-13T12:00:00.000Z";
    const entry: CardioEntry = { kind: "hiit", date: "2026-10-20" };
    const drive = { entries: [entry], skippedWeeks: [] as number[], onRamp: true, programStartDate: start, lastBlock: "drive" as const, now };
    expect(owedIntervalWeek({ ...drive, lastFinishedWeek: 1, pointerWeek: 2 })).toBe(1);
    expect(owedIntervalWeek({ ...drive, lastFinishedWeek: 2, pointerWeek: 3 })).toBeNull();
  });

  it("an easy walk never satisfies it and never takes Next Up itself", () => {
    expect(owedIntervalWeek({ ...base, entries: [{ kind: "liss", date: "2026-10-21", absWeek: 2 }], now })).toBe(2);
  });

  it("skipped → back to lifting (the explicit bypass)", () => {
    expect(owedIntervalWeek({ ...base, skippedWeeks: [2], now })).toBeNull();
  });

  it("Engine (cardio is the program) and the on-ramp's walk-only Push/Pull owe nothing", () => {
    expect(owedIntervalWeek({ ...base, lastFinishedWeek: 10, pointerWeek: 11, lastBlock: "engine", now })).toBeNull();
    expect(owedIntervalWeek({ ...base, onRamp: true, now })).toBeNull();
    expect(owedIntervalWeek({ ...base, onRamp: true, lastFinishedWeek: 15, pointerWeek: 16, lastBlock: "drive", now })).toBe(15);
  });

  it("crossing into the next block: Push Week 4 done → Push Week 4's benchmark, before Pull", () => {
    expect(owedIntervalWeek({ ...base, lastFinishedWeek: 4, pointerWeek: 5, now })).toBe(4);
  });
});

describe("the place stays on the owed interval week", () => {
  it("saves the owed week, then the next lifting week once it is logged or skipped", () => {
    expect(placeWhileOwed(2, 1)).toBe(1);
    expect(placeWhileOwed(5, 4)).toBe(4);
    expect(placeWhileOwed(2, null)).toBe(2);
  });
});

describe("the cardio card under an interval Next Up", () => {
  it("hides for a regular member, so the on-ramp walk line is not shown", () => {
    const s = cardioStatus({ block: "push", weekInBlock: 1, entries: [], now, walkOnly: true });
    const n = cardioNudge(s, "push");
    expect(s.applies).toBe(false);
    expect(s.hiitDone).toBe(false);
    expect(n).toBeNull();
    expect(`${n?.title ?? ""} ${n?.text ?? ""}`).not.toContain("That's the cardio for these weeks");
  });

  it("keeps the on-ramp walk card, including its own line", () => {
    const open = cardioStatus({ block: "push", weekInBlock: 1, entries: [], now, onRamp: true });
    const n = cardioNudge(open, "push")!;
    expect(n.title).toBe("Easy walk this week");
    expect(n.text).toContain("That's the cardio for these weeks");
    const underIntervals = cardioNudge(
      cardioStatus({ block: "drive", weekInBlock: 1, entries: [], now, onRamp: true, walkOnly: true }),
      "drive"
    )!;
    expect(underIntervals.text).toContain("That's the cardio for these weeks");
  });

  it("leaves a mid-week regular member on the tempo card", () => {
    const s = cardioStatus({ block: "push", weekInBlock: 1, entries: [], now });
    const n = cardioNudge(s, "push")!;
    expect(n.title).toBe("Tempo intervals this week");
    expect(n.text).not.toContain("That's the cardio for these weeks");
  });
});

describe("Skip this week's intervals", () => {
  it("is a 44px-tall tap target", () => {
    const src = readFileSync(resolve(__dirname, "../components/IntervalNextUp.tsx"), "utf8");
    const labelAt = src.indexOf("Skip this week");
    const button = src.slice(src.lastIndexOf("<button", labelAt), labelAt);
    expect(button).toMatch(/minHeight:\s*44/);
    expect(button).toMatch(/height:\s*44/);
  });
});
