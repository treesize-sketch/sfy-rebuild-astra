import { describe, it, expect } from "vitest";
import { blockForWeek, getProgramPosition, positionLabel, blockCopy, tierBadge, BLOCKS, cycleRestartDue, rawProgramWeek, CYCLE_RESTART_ABS_WEEK } from "./program";

// Fixed reference dates so the tests don't drift with wall-clock time.
const DAY = 24 * 60 * 60 * 1000;
function daysBack(n: number, from = new Date("2026-06-30T12:00:00Z")): string {
  return new Date(from.getTime() - n * DAY).toISOString();
}
const NOW = new Date("2026-06-30T12:00:00Z");

describe("blockForWeek", () => {
  it("maps the canonical week ranges to the correct blocks", () => {
    expect(blockForWeek(0).key).toBe("assessment");
    expect(blockForWeek(1).key).toBe("push");
    expect(blockForWeek(4).key).toBe("push");
    expect(blockForWeek(5).key).toBe("pull");
    expect(blockForWeek(8).key).toBe("pull");
    expect(blockForWeek(9).key).toBe("engine");
    expect(blockForWeek(13).key).toBe("engine");
    expect(blockForWeek(14).key).toBe("drive");
    expect(blockForWeek(17).key).toBe("drive");
    expect(blockForWeek(18).key).toBe("balance");
    expect(blockForWeek(21).key).toBe("balance");
    expect(blockForWeek(22).key).toBe("retest");
  });

  it("clamps out-of-range weeks", () => {
    expect(blockForWeek(-5).key).toBe("assessment");
    expect(blockForWeek(99).key).toBe("retest");
  });

  it("BLOCK order is Push → Pull → Engine → Drive → Balance (non-negotiable)", () => {
    const order = BLOCKS.map((b) => b.key);
    expect(order).toEqual(["assessment", "push", "pull", "engine", "drive", "balance", "retest"]);
  });
});

describe("getProgramPosition", () => {
  it("returns Assessment (week 0) when there is no programStartDate", () => {
    const p = getProgramPosition(undefined, NOW);
    expect(p.week).toBe(0);
    expect(p.block.key).toBe("assessment");
  });

  it("returns Assessment inside the first 7 days after start", () => {
    const p = getProgramPosition(daysBack(3), NOW);
    expect(p.week).toBe(0);
    expect(p.block.key).toBe("assessment");
  });

  it("advances one week per 7-day span", () => {
    // 8 days = week 1 (first push week)
    expect(getProgramPosition(daysBack(8), NOW).week).toBe(1);
    // 35 days = week 5 (first pull week)
    expect(getProgramPosition(daysBack(35), NOW).week).toBe(5);
    // 100 days = week 14 (first drive week)
    expect(getProgramPosition(daysBack(100), NOW).week).toBe(14);
  });

  it("caps the week at 22 (retest)", () => {
    const p = getProgramPosition(daysBack(365), NOW);
    expect(p.week).toBe(22);
    expect(p.block.key).toBe("retest");
    expect(p.isComplete).toBe(true);
  });

  it("assessmentCompleted forces week ≥ 1 even when time math says week 0", () => {
    const p = getProgramPosition(daysBack(3), NOW, true);
    expect(p.week).toBe(1);
    expect(p.block.key).toBe("push");
  });

  it("assessmentCompleted does NOT push past the natural week", () => {
    const p = getProgramPosition(daysBack(50), NOW, true);
    expect(p.week).toBe(7); // 50/7 = 7
    expect(p.block.key).toBe("pull");
  });

  it("computes weekInBlock correctly within a 4-week block", () => {
    // Push block runs weeks 1-4.
    expect(getProgramPosition(daysBack(8), NOW).weekInBlock).toBe(1);  // week 1
    expect(getProgramPosition(daysBack(15), NOW).weekInBlock).toBe(2); // week 2
    expect(getProgramPosition(daysBack(22), NOW).weekInBlock).toBe(3); // week 3
    expect(getProgramPosition(daysBack(29), NOW).weekInBlock).toBe(4); // week 4
  });

  it("labels each week-in-block phase (intro/build/intensity/peak) for lifting blocks", () => {
    expect(getProgramPosition(daysBack(8), NOW).phase).toBe("intro");
    expect(getProgramPosition(daysBack(15), NOW).phase).toBe("build");
    expect(getProgramPosition(daysBack(22), NOW).phase).toBe("intensity");
    expect(getProgramPosition(daysBack(29), NOW).phase).toBe("peak");
  });

  it("does NOT apply lifting phases to engine/assessment/retest", () => {
    expect(getProgramPosition(undefined, NOW).phase).toBe("n/a");           // assessment
    expect(getProgramPosition(daysBack(70), NOW).phase).toBe("n/a");        // engine (wk 10)
    expect(getProgramPosition(daysBack(160), NOW).phase).toBe("n/a");       // retest (wk 22+)
  });

  it("survives an invalid programStartDate string", () => {
    const p = getProgramPosition("not-a-date", NOW);
    expect(p.week).toBe(0);
    expect(p.block.key).toBe("assessment");
  });
});

describe("positionLabel", () => {
  // Week 0 and Week 22 use their own names, never "Week 0 of 22" or
  // "Week 22 of 22" (UI wording sweep, 2026-10-11).
  it("names week 0 'Assessment week'", () => {
    expect(positionLabel(getProgramPosition(undefined, NOW))).toBe("Assessment week");
  });

  it("names week 22 'Retest week'", () => {
    expect(positionLabel(getProgramPosition(daysBack(365), NOW))).toBe("Retest week");
  });

  it("shows the plain phase name and the program week mid-cycle", () => {
    expect(positionLabel(getProgramPosition(daysBack(15), NOW))).toBe("Push · Week 2 of 22");
  });
});

// The 2026-07-26 beta test's worst moment: the Plan Reveal promised "squat and
// bench / deadlift and pull-ups" to a member who had just said he owns dumbbells
// and bands. The sessions were adapted correctly — only the labels lied.
describe("blockCopy — block copy names the lifts the member will ACTUALLY do", () => {
  const named = (tier?: string) =>
    BLOCKS.map((b) => `${blockCopy(b, tier).emphasis} ${blockCopy(b, tier).why}`)
      .join(" ")
      .toLowerCase();

  it("full_gym (and unknown tiers) keep the authored barbell copy", () => {
    for (const b of BLOCKS) {
      expect(blockCopy(b, "full_gym")).toEqual({ emphasis: b.emphasis, why: b.why });
      expect(blockCopy(b, undefined)).toEqual({ emphasis: b.emphasis, why: b.why });
    }
  });

  it("never promises barbell lifts or pull-ups to a home member", () => {
    const copy = named("home_basic");
    expect(copy).not.toMatch(/\bsquat and bench\b|\bdeadlift and pull-ups\b|\bpull-ups\b/);
    expect(copy).toMatch(/goblet squat|dumbbell/);
  });

  it("never promises barbell lifts or pull-ups to a bodyweight member", () => {
    const copy = named("bodyweight");
    expect(copy).not.toMatch(/\bbarbell\b|\bdeadlift and pull-ups\b|\bpull-ups\b/);
    expect(copy).toMatch(/push-up|split squat|inverted row/);
  });

  it("keeps the longevity framing that actually landed with testers", () => {
    for (const tier of ["full_gym", "home_basic", "bodyweight"]) {
      const balance = BLOCKS.find((b) => b.key === "balance")!;
      expect(blockCopy(balance, tier).why).toMatch(/prevents falls/);
    }
  });

  it("tierBadge frames adaptation as a version, not an absence", () => {
    expect(tierBadge("home_basic")).toBe("Home version");
    expect(tierBadge("bodyweight")).toBe("Bodyweight version");
    expect(tierBadge("full_gym")).toBeNull();
    expect(tierBadge(undefined)).toBeNull();
  });
});

describe("cycleRestartDue: after Week 22 the program restarts at Push Week 1", () => {
  const start = new Date("2026-01-05T08:00:00Z");
  const at = (weeks: number, days = 0) => new Date(start.getTime() + (weeks * 7 + days) * 24 * 60 * 60 * 1000);

  it("is false through the last day of Week 22, true from day one of Week 23", () => {
    expect(cycleRestartDue(start.toISOString(), at(22, 6))).toBe(false);
    expect(cycleRestartDue(start.toISOString(), at(23))).toBe(true);
  });

  it("the position engine still caps at 22 until the restart lands", () => {
    expect(getProgramPosition(start.toISOString(), at(30), true).week).toBe(22);
    expect(rawProgramWeek(start.toISOString(), at(30))).toBe(30);
  });

  it("no start date, no restart", () => {
    expect(cycleRestartDue(undefined)).toBe(false);
    expect(cycleRestartDue("not a date")).toBe(false);
    expect(CYCLE_RESTART_ABS_WEEK).toBe(1);
  });

  it("an on-ramp account at calendar week 22, after the retest, sees the prompt; an active account does not until week 23", () => {
    const iso = start.toISOString();
    // On-ramp retest is calendar week 21 (day 147). The prompt waits until that week is over.
    expect(getProgramPosition(iso, at(21), false, true).block.key).toBe("retest");
    expect(getProgramPosition(iso, at(21), false, true).week).toBe(22);
    expect(cycleRestartDue(iso, at(21, 6), true)).toBe(false);
    expect(cycleRestartDue(iso, at(22), true)).toBe(true);
    expect(cycleRestartDue(iso, at(22, 6), true)).toBe(true);
    // Active account: still inside Retest through the last day of calendar week 22.
    expect(getProgramPosition(iso, at(22), false, false).block.key).toBe("retest");
    expect(cycleRestartDue(iso, at(22), false)).toBe(false);
    expect(cycleRestartDue(iso, at(22, 6), false)).toBe(false);
    expect(cycleRestartDue(iso, at(22, 6))).toBe(false);
    expect(cycleRestartDue(iso, at(23), false)).toBe(true);
    expect(cycleRestartDue(iso, at(23))).toBe(true);
    // The retest flag is the switch. Held back, the prompt stays on calendar week 23.
    expect(cycleRestartDue(iso, at(22), true, false)).toBe(false);
    expect(cycleRestartDue(iso, at(23), true, false)).toBe(true);
  });

  it("Home and the jump ask with the on-ramp flag", async () => {
    const { readFileSync } = await import("node:fs");
    const dash = readFileSync(new URL("../app/dashboard/page.tsx", import.meta.url), "utf8");
    const store = readFileSync(new URL("./sessionArchiveStore.ts", import.meta.url), "utf8");
    expect(dash).toContain("cycleRestartDue(start, new Date(), onRampFields.onRamp)");
    expect(dash).toContain("cycleRestartDue(profile?.programStartDate, new Date(), onRampFields.onRamp)");
    expect(store).toContain("onRamp: isOnRamp(");
  });
});
