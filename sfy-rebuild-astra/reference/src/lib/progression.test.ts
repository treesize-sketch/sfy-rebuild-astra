import { describe, it, expect } from "vitest";
import { BLOCKS } from "./program";
import {
  blockState,
  weekState,
  weeksInBlock,
  weekPhaseLabel,
  nextBlockKey,
  nextUncompletedDay,
  nextDayInBlock,
} from "./progression";
import type { ProgramPosition } from "./program";

const B = (key: string) => BLOCKS.find((b) => b.key === key)!;

// Minimal ProgramPosition fixture — only the fields progression.ts reads.
function posAt(blockKey: string, weekInBlock = 1): ProgramPosition {
  const block = B(blockKey);
  return {
    week: block.startWeek + (weekInBlock - 1),
    block,
    weekInBlock,
    phase: "n/a",
    phaseLabel: "",
    dayOfWeek: 1,
    isComplete: false,
  };
}

describe("weeksInBlock", () => {
  it("training/engine blocks are 4 weeks, book-ends are 1", () => {
    expect(weeksInBlock(B("push"))).toBe(4);
    expect(weeksInBlock(B("engine"))).toBe(4);
    expect(weeksInBlock(B("assessment"))).toBe(1);
    expect(weeksInBlock(B("retest"))).toBe(1);
  });
});

describe("blockState", () => {
  const pos = posAt("engine", 2); // user is mid-Engine

  it("marks the calendar's current block as current", () => {
    expect(blockState(B("engine"), pos)).toBe("current");
  });

  it("past blocks are unlocked", () => {
    expect(blockState(B("push"), pos)).toBe("unlocked");
    expect(blockState(B("pull"), pos)).toBe("unlocked");
  });

  it("future blocks are locked until predecessor completes", () => {
    expect(blockState(B("drive"), pos)).toBe("locked");
    expect(blockState(B("balance"), pos)).toBe("locked");
  });

  it("completing a block unlocks the next one early", () => {
    // User still date-placed in Engine, but has explicitly finished Engine.
    expect(blockState(B("engine"), pos, ["engine"])).toBe("complete");
    expect(blockState(B("drive"), pos, ["engine"])).toBe("unlocked");
    // Balance still locked — Drive not done.
    expect(blockState(B("balance"), pos, ["engine"])).toBe("locked");
  });

  it("explicitly completed block reads complete even if it's the current one", () => {
    expect(blockState(B("engine"), pos, ["push", "pull", "engine"])).toBe("complete");
  });
});

describe("weekState", () => {
  const pos = posAt("push", 3); // Push block, week 3

  it("current block gates week-by-week off the calendar", () => {
    expect(weekState(B("push"), 1, pos)).toBe("unlocked");
    expect(weekState(B("push"), 2, pos)).toBe("unlocked");
    expect(weekState(B("push"), 3, pos)).toBe("current");
    expect(weekState(B("push"), 4, pos)).toBe("locked");
  });

  it("a past block opens all its weeks", () => {
    const later = posAt("engine", 1);
    expect(weekState(B("push"), 4, later)).toBe("unlocked");
  });

  it("a locked future block locks all its weeks", () => {
    expect(weekState(B("balance"), 1, pos)).toBe("locked");
  });

  it("completing a block opens all its weeks and its successor's", () => {
    const posEngine = posAt("engine", 1);
    expect(weekState(B("engine"), 4, posEngine, ["engine"])).toBe("complete");
    expect(weekState(B("drive"), 4, posEngine, ["engine"])).toBe("unlocked");
  });
});

describe("weekPhaseLabel", () => {
  it("uses standard 4-week phasing for training blocks", () => {
    expect(weekPhaseLabel(B("push"), 1)).toBe("Intro · light"); // one line on a phone (UI rule 10)
    expect(weekPhaseLabel(B("push"), 4)).toMatch(/peak|test/i);
  });
  it("on-ramp Push and Pull use Derek's week headers, not Intensity / Peak", () => {
    expect(weekPhaseLabel(B("push"), 1, true)).toBe("Learn");
    expect(weekPhaseLabel(B("push"), 3, true)).toBe("90% effort");
    expect(weekPhaseLabel(B("push"), 4, true)).toBe("Best set");
    expect(weekPhaseLabel(B("pull"), 2, true)).toBe("75% effort");
    expect(weekPhaseLabel(B("push"), 3, true)).not.toMatch(/heavy|Intensity/);
    expect(weekPhaseLabel(B("push"), 4, true)).not.toMatch(/peak|test/i);
    // Later phases, and regular members, keep the main-program labels.
    expect(weekPhaseLabel(B("drive"), 4, true)).toMatch(/peak|test/i);
    expect(weekPhaseLabel(B("push"), 4, false)).toMatch(/peak|test/i);
  });
  it("book-ends get their own labels", () => {
    expect(weekPhaseLabel(B("assessment"), 1)).toBe("Baselines");
    expect(weekPhaseLabel(B("retest"), 1)).toBe("Re-test");
  });
});

describe("nextBlockKey", () => {
  it("returns the following block in canonical order", () => {
    expect(nextBlockKey("push")).toBe("pull");
    expect(nextBlockKey("engine")).toBe("drive");
  });
  it("returns null at the end", () => {
    expect(nextBlockKey("retest")).toBeNull();
  });
});

describe("nextUncompletedDay (Home Next-up pointer)", () => {
  const perWeek = () => 3; // efficient tier

  it("returns null with no completions (caller falls back to calendar)", () => {
    expect(nextUncompletedDay(new Set(), perWeek)).toBeNull();
  });

  it("Marcella's case: mid-week-1 engine logs point at the NEXT week-1 day, not week 2", () => {
    // Engine startWeek = 9 → week 1 ids are week9_engine_d*
    const ids = new Set(["week9_engine_d0", "week9_engine_d1"]);
    expect(nextUncompletedDay(ids, perWeek)).toEqual({ blockKey: "engine", weekInBlock: 1, dayId: 2 });
  });

  it("finishing a week rolls to the next week's first day", () => {
    const ids = new Set(["week9_engine_d0", "week9_engine_d1", "week9_engine_d2"]);
    expect(nextUncompletedDay(ids, perWeek)).toEqual({ blockKey: "engine", weekInBlock: 2, dayId: 0 });
  });

  it("finishing a block rolls into the next block", () => {
    const ids = new Set<string>();
    for (let w = 1; w <= 4; w++) for (let d = 0; d < 3; d++) ids.add(`week${w}_push_d${d}`);
    expect(nextUncompletedDay(ids, perWeek)).toEqual({ blockKey: "pull", weekInBlock: 1, dayId: 0 });
  });

  it("out-of-order logging: follows the LAST completed day and skips already-done days", () => {
    // Did wk1 d0-d2, then jumped ahead and did wk2 d0 → next is wk2 d1.
    const ids = new Set(["week9_engine_d0", "week9_engine_d1", "week9_engine_d2", "week10_engine_d0"]);
    expect(nextUncompletedDay(ids, perWeek)).toEqual({ blockKey: "engine", weekInBlock: 2, dayId: 1 });
  });

  it("ignores malformed ids", () => {
    const ids = new Set(["garbage", "week9_engine_d0"]);
    expect(nextUncompletedDay(ids, perWeek)).toEqual({ blockKey: "engine", weekInBlock: 1, dayId: 1 });
  });

  it("optimal tier (4 days) rolls weeks at day 4", () => {
    const ids = new Set(["week1_push_d0", "week1_push_d1", "week1_push_d2", "week1_push_d3"]);
    expect(nextUncompletedDay(ids, () => 4)).toEqual({ blockKey: "push", weekInBlock: 2, dayId: 0 });
  });
});

describe("nextDayInBlock — the calendar owns the block, completion owns the day", () => {
  it("nothing logged: starts the member's own week at day 0", () => {
    expect(nextDayInBlock(new Set(), "pull", 1, 3)).toEqual({ blockKey: "pull", weekInBlock: 1, dayId: 0 });
  });

  it("advances ONE day, not a week (the reported bug)", () => {
    // Pull startWeek = 5 → week 1 ids are week5_pull_d*
    const ids = new Set(["week5_pull_d0"]);
    expect(nextDayInBlock(ids, "pull", 1, 3)).toEqual({ blockKey: "pull", weekInBlock: 1, dayId: 1 });
  });

  it("only a FULLY completed week rolls to the next one", () => {
    const ids = new Set(["week5_pull_d0", "week5_pull_d1", "week5_pull_d2"]);
    expect(nextDayInBlock(ids, "pull", 1, 3)).toEqual({ blockKey: "pull", weekInBlock: 2, dayId: 0 });
  });

  it("NEVER leaves the block the member is in, whatever else is logged", () => {
    // The whole of Push is done and Pull is untouched. The unscoped walker
    // followed the Push log into Pull; scoped to Pull, week 1 day 0 is correct —
    // and scoped to Push it must NOT hand back a Pull session.
    const ids = new Set<string>();
    for (let w = 1; w <= 4; w++) for (let d = 0; d < 3; d++) ids.add(`week${w}_push_d${d}`);
    expect(nextDayInBlock(ids, "pull", 1, 3)).toEqual({ blockKey: "pull", weekInBlock: 1, dayId: 0 });
    expect(nextDayInBlock(ids, "push", 1, 3)).toBeNull(); // exhausted → caller rolls onward
  });

  it("does not drag the member backwards to unfinished earlier weeks", () => {
    // Calendar says week 3; weeks 1-2 were skipped and stay skipped.
    expect(nextDayInBlock(new Set(), "push", 3, 3)).toEqual({ blockKey: "push", weekInBlock: 3, dayId: 0 });
  });

  it("clamps an out-of-range week instead of inventing one", () => {
    expect(nextDayInBlock(new Set(), "push", 99, 3)).toEqual({ blockKey: "push", weekInBlock: 4, dayId: 0 });
    expect(nextDayInBlock(new Set(), "push", 0, 3)).toEqual({ blockKey: "push", weekInBlock: 1, dayId: 0 });
  });

  it("book-end blocks are one week long", () => {
    expect(nextDayInBlock(new Set(), "assessment", 1, 3)).toEqual({ blockKey: "assessment", weekInBlock: 1, dayId: 0 });
    expect(nextDayInBlock(new Set(["week22_retest_d0"]), "retest", 1, 1)).toBeNull();
  });
});
