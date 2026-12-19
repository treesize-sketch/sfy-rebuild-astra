// On-ramp rules (audit item 23; REVIEW.md C-tier carve-out): every on-ramp day
// is served from Derek's file, both primaries are present, no high-skill
// movement appears, every movement has a demo clip (known gaps named below),
// and the member selection follows Marcella's and Derek's calls.
import { describe, expect, it } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { listDays, sliceDay, sliceWeek, sourceKeyFor } from "./sessionPlan";
import { parseDay } from "./parseSession";
import { findDemoUrl } from "./exerciseVideos";
import { daysLeftInBlock, getProgramPosition, positionFromProfile } from "./program";
import { nextDayInBlock } from "./progression";
import { ONRAMP_RETEST_FOLLOWS_SHIFT } from "./onRamp";
import {
  effectiveTimeTier,
  isOnRamp,
  onRampIntroWhy,
  onRampRegressionFor,
  onRampSessionsPerWeek,
  onRampSourceKey,
  onRampWeek1Note,
  trainingDaysLabel,
} from "./onRamp";

const KEYS = ["push_onramp_gym", "push_onramp_home", "pull_onramp_gym", "pull_onramp_home"] as const;

const PRIMARIES: Record<(typeof KEYS)[number], string[]> = {
  push_onramp_gym: ["Goblet Squat", "DB Bench Press"],
  push_onramp_home: ["Goblet Squat", "DB Bench Press"],
  pull_onramp_gym: ["Hex Bar Deadlift", "Lat Pulldown"],
  pull_onramp_home: ["DB RDL", "DB Pullover"],
};

// Beginner-unsafe movements: never on the on-ramp.
const HIGH_SKILL = /box jump|depth jump|broad jump|clap|plyo|clean|snatch|jerk|push press|jump lunge|skater|bound|barbell back squat|back squat/i;

// Filmed later (Derek): known, named, never silently extended.
const KNOWN_DEMO_GAPS = new Set(["Hex Bar Deadlift"]);

function days(key: string, weeks: number[]) {
  const out: { week: number; label: string; names: string[]; prNames: string[] }[] = [];
  for (const w of weeks) {
    const wt = sliceWeek(BLOCK_SOURCES[key], w);
    listDays(wt).forEach((d, i) => {
      const p = parseDay(sliceDay(wt, i));
      const lifts = p.exercises.filter((e) => !["warmup", "core", "cooldown"].includes(e.role));
      out.push({
        week: w,
        label: d.label,
        names: lifts.map((e) => e.name),
        prNames: lifts.filter((e) => e.prTracked).map((e) => e.name),
      });
    });
  }
  return out;
}

describe("on-ramp blocks", () => {
  for (const key of KEYS) {
    const weeks = key.startsWith("push") ? [1, 2, 3, 4] : [5, 6, 7, 8];
    const all = days(key, weeks);

    it(`${key}: is embedded and has the right day count every week`, () => {
      expect(BLOCK_SOURCES[key]).toBeTruthy();
      const perWeek = onRampSessionsPerWeek(key.startsWith("push") ? "push" : "pull");
      for (const w of weeks) expect(all.filter((d) => d.week === w)).toHaveLength(perWeek);
    });

    it(`${key}: both primaries in every session, PR-tracked`, () => {
      for (const d of all) {
        for (const p of PRIMARIES[key]) {
          expect(d.names, `${d.label}`).toContain(p);
          expect(d.prNames, `${d.label}`).toContain(p);
        }
      }
    });

    it(`${key}: no high-skill movement, ≤5 lifting movements, two fixed session shapes`, () => {
      // Derek, 2026-10-21: power and primaries fixed every session; the middle
      // day (Push Thursday, Pull Wednesday) swaps exactly the two accessories.
      const midday = key.startsWith("push") ? /^Thursday/ : /^Wednesday/;
      const base = all.find((d) => !midday.test(d.label))!;
      const mid = all.find((d) => midday.test(d.label))!;
      const shape = (d: { names: string[] }) => [...d.names].sort().join("|");
      expect(shape(mid)).not.toBe(shape(base));
      const swapped = base.names.filter((n) => !mid.names.includes(n));
      expect(swapped).toHaveLength(2);
      for (const n of swapped) expect(PRIMARIES[key]).not.toContain(n);
      expect(base.names[0]).toBe(mid.names[0]); // the power move
      for (const d of all) {
        for (const n of d.names) expect(n, d.label).not.toMatch(HIGH_SKILL);
        expect(d.names.length, d.label).toBeLessThanOrEqual(5);
        expect(shape(d), d.label).toBe(shape(midday.test(d.label) ? mid : base));
      }
    });

    it(`${key}: rows are never PR-tracked`, () => {
      for (const d of all) for (const n of d.prNames) expect(n).not.toMatch(/\brow\b/i);
    });

    it(`${key}: every movement has a demo clip (named gaps only)`, () => {
      for (const d of all)
        for (const n of d.names) if (!KNOWN_DEMO_GAPS.has(n)) expect(findDemoUrl(n), `${n} (${d.label})`).toBeTruthy();
    });
  }

  it("home Push has a pull movement every session (Oct 20 row; Oct 21 reverse fly on Thursday)", () => {
    for (const d of days("push_onramp_home", [1, 2, 3, 4]))
      expect(d.names.some((n) => n === "1-Arm DB Row" || n === "DB Reverse Fly"), d.label).toBe(true);
  });

  it("Derek's middle-day swaps (2026-10-21)", () => {
    const thu = (k: string) => days(k, [1]).find((d) => /^Thursday/.test(d.label))!.names;
    const wed = (k: string) => days(k, [5]).find((d) => /^Wednesday/.test(d.label))!.names;
    expect(thu("push_onramp_gym")).toEqual(expect.arrayContaining(["Lat Pulldown", "Suitcase Carry"]));
    expect(thu("push_onramp_home")).toEqual(expect.arrayContaining(["DB Reverse Fly", "Suitcase Carry"]));
    expect(wed("pull_onramp_gym")).toEqual(expect.arrayContaining(["Incline DB Press", "Suitcase Carry"]));
    expect(wed("pull_onramp_home")).toEqual(expect.arrayContaining(["Low to High Woodchop", "Push-Up"]));
    // The two woodchop directions play the two different clips.
    expect(findDemoUrl("Low to High Woodchop")).not.toBe(findDemoUrl("Band Woodchop"));
  });

  it("Pogo Hop regresses to Snap-Down only when the Snapshot turned regressions on", () => {
    expect(onRampRegressionFor("Pogo Hop", true)).toBe("Snap-Down");
    expect(onRampRegressionFor("Pogo Hop", false)).toBeNull();
    expect(onRampRegressionFor("Goblet Squat", true)).toBeNull();
    expect(findDemoUrl("Snap-Down")).toBeTruthy();
  });
});

describe("who is on the on-ramp", () => {
  const newStart = "2026-10-20T12:00:00.000Z";
  const oldStart = "2026-09-01T12:00:00.000Z";

  it("new beginners are; new trained members are not", () => {
    expect(isOnRamp({ trainingStatus: "sedentary", programStartDate: newStart })).toBe(true);
    expect(isOnRamp({ trainingStatus: "light", programStartDate: newStart })).toBe(true);
    expect(isOnRamp({ trainingStatus: "moderate", programStartDate: newStart })).toBe(false);
    expect(isOnRamp({ trainingStatus: "serious", programStartDate: newStart })).toBe(false);
  });

  it("a Snapshot-shifted start date (7 days back) still counts as new", () => {
    expect(isOnRamp({ trainingStatus: "light", programStartDate: "2026-10-13T15:00:00.000Z" })).toBe(true);
  });

  it("current members are not switched mid-program (new members only)", () => {
    expect(isOnRamp({ trainingStatus: "sedentary", programStartDate: oldStart })).toBe(false);
  });

  it("an explicit flag always wins", () => {
    expect(isOnRamp({ trainingStatus: "sedentary", programStartDate: oldStart, onRamp: true })).toBe(true);
    expect(isOnRamp({ trainingStatus: "sedentary", programStartDate: newStart, onRamp: false })).toBe(false);
  });

  it("a beginner mid-onboarding (no start date yet) is on it", () => {
    expect(isOnRamp({ trainingStatus: "sedentary" })).toBe(true);
    expect(isOnRamp(null)).toBe(false);
  });

  it("serves the on-ramp file for Push and Pull only, by equipment", () => {
    const o = { onRamp: true };
    expect(sourceKeyFor("push", "efficient", { ...o, equipmentTier: "full_gym" })).toBe("push_onramp_gym");
    expect(sourceKeyFor("push", "optimal", { ...o, equipmentTier: "home_basic" })).toBe("push_onramp_home");
    expect(sourceKeyFor("pull", "efficient", { ...o, equipmentTier: "bodyweight" })).toBe("pull_onramp_home");
    expect(sourceKeyFor("drive", "efficient", o)).toBe("drive_efficient");
    expect(sourceKeyFor("push", "efficient")).toBe("push_efficient");
    expect(onRampSourceKey("pull", undefined)).toBe("pull_onramp_gym");
  });

  it("on-ramp members default to Efficient through Engine, then their saved choice", () => {
    const p = { trainingStatus: "light", programStartDate: newStart, timeTier: "optimal" };
    expect(effectiveTimeTier(p, 3)).toBe("efficient");
    expect(effectiveTimeTier(p, 13)).toBe("efficient");
    expect(effectiveTimeTier(p, 14)).toBe("optimal");
    expect(effectiveTimeTier({ trainingStatus: "serious", programStartDate: newStart, timeTier: "optimal" }, 3)).toBe("optimal");
  });
});

describe("what a new beginner sees before checkout", () => {
  it("the reveal's Day 1 peek is the on-ramp's real Day 1, gym and home", async () => {
    const { week1Day1Peek } = await import("./revealDepth");
    const first3 = (key: string) => {
      const wt = sliceWeek(BLOCK_SOURCES[key], 1);
      const p = parseDay(sliceDay(wt, 0));
      return p.exercises
        .filter((e) => !["warmup", "core", "cooldown"].includes(e.role))
        .slice(0, 3)
        .map((e) => `${e.name}, ${e.sets} x ${e.repsText || e.reps}`);
    };
    expect(week1Day1Peek({ equipmentTier: "full_gym", onRamp: true }).lines).toEqual(first3("push_onramp_gym"));
    expect(week1Day1Peek({ equipmentTier: "home_basic", onRamp: true }).lines).toEqual(first3("push_onramp_home"));
    const peek = week1Day1Peek({ equipmentTier: "full_gym", onRamp: true }).lines.join(" ");
    expect(peek).not.toMatch(HIGH_SKILL);
  });

  it("the chips say beginner on-ramp and 2 sessions, never 3 or 4", async () => {
    const { planAnswerChips } = await import("./planCard");
    const chips = planAnswerChips({ trainingStatus: "sedentary", timeTier: "optimal" }).map((c) => c.text);
    expect(chips).toEqual(["Beginner on-ramp", "2 sessions to start"]);
    expect(chips.join(" ")).not.toMatch(/\d+\s*min/);
    expect(planAnswerChips({ trainingStatus: "sedentary" }).map((c) => c.key)).toEqual(["experience"]);
  });

  it("Week 0 copy for an on-ramp member promises the Snapshot only", async () => {
    const { week0PurposeLine } = await import("./revealDepth");
    expect(week0PurposeLine(null, true)).not.toMatch(/lift baselines|first lifts/i);
    expect(week0PurposeLine(70, true)).not.toMatch(/lift baselines/i);
  });
});

describe("review fixes (fresh-context reviewer, Oct 20)", () => {
  it("membership is saved once, at onboarding and on first Home load", async () => {
    const { readFileSync } = await import("node:fs");
    const onboarding = readFileSync(new URL("../app/onboarding/page.tsx", import.meta.url), "utf8");
    const dash = readFileSync(new URL("../app/dashboard/page.tsx", import.meta.url), "utf8");
    expect(onboarding).toMatch(/onRamp:\s*\n?\s*known\.onRamp \?\?/);
    expect(dash).toContain("void updateProfile({ onRamp: isOnRamp(profile) })");
    // A restart or Change rewrites programStartDate; the saved flag wins.
    expect(isOnRamp({ trainingStatus: "sedentary", programStartDate: "2026-11-01T00:00:00Z", onRamp: false })).toBe(false);
    expect(isOnRamp({ trainingStatus: "sedentary", programStartDate: "2026-09-01T00:00:00Z", onRamp: true })).toBe(true);
  });

  it("Home's next-up uses the on-ramp day count, so Push Week 4 hands off to Pull", async () => {
    const { readFileSync } = await import("node:fs");
    const dash = readFileSync(new URL("../app/dashboard/page.tsx", import.meta.url), "utf8");
    expect(dash).toMatch(/onRampFields\.onRamp && isOnRampBlock\(k\)\s*\n?\s*\? onRampSessionsPerWeek\(k\)/);
  });

  it("Spotter and the brief describe the on-ramp only while it is running", async () => {
    const { onRampScheduleLine } = await import("./onRamp");
    const p = { trainingStatus: "light", programStartDate: "2026-10-20T00:00:00Z" };
    expect(onRampScheduleLine(p, 2)).toMatch(/Push: 2 sessions/);
    expect(onRampScheduleLine(p, 6)).toMatch(/Pull: 3 sessions/);
    expect(onRampScheduleLine(p, 10)).toMatch(/Efficient: 3 sessions/);
    expect(onRampScheduleLine(p, 15)).toBeNull();
    expect(onRampScheduleLine({ trainingStatus: "serious", programStartDate: "2026-10-20T00:00:00Z" }, 2)).toBeNull();
  });

  it("the Training days control is a static line on the on-ramp and the slider otherwise", () => {
    expect(trainingDaysLabel(true, "push")).toBe("On-ramp: 2 sessions a week to start");
    expect(trainingDaysLabel(true, "pull")).toBe("On-ramp: 3 sessions a week");
    expect(trainingDaysLabel(true, "push")).toContain(String(onRampSessionsPerWeek("push")));
    expect(trainingDaysLabel(true, "pull")).toContain(String(onRampSessionsPerWeek("pull")));
    expect(trainingDaysLabel(false, "push")).toBeNull();
    expect(trainingDaysLabel(false, "pull")).toBeNull();
    expect(trainingDaysLabel(true, "drive")).toBeNull();
    expect(trainingDaysLabel(true, "engine")).toBe("3 sessions a week");
  });

  it("the on-ramp phase intro does not sell the barbell Push block", () => {
    expect(onRampIntroWhy("push")).toMatch(/Goblet squat/i);
    expect(onRampIntroWhy("push")).not.toMatch(/barbell|bench press emphasis|heavy work/i);
    expect(onRampIntroWhy("pull")).toMatch(/Three short/);
    expect(onRampIntroWhy("drive")).toBeNull();
    expect(onRampWeek1Note()).not.toMatch(/heavy work|weeks 3 and 4/i);
  });

  it("the Week 1 email sends a new beginner the on-ramp's 2 sessions", async () => {
    const { pushWeek1Sessions } = await import("./week1Email");
    const onramp = pushWeek1Sessions("efficient", null, null, true);
    const standard = pushWeek1Sessions("efficient", null, null, false);
    expect(onramp.split(/^Session /m).length - 1).toBe(2);
    expect(onramp).toMatch(/Goblet Squat/);
    expect(onramp).not.toMatch(HIGH_SKILL);
    expect(standard.split(/^Session /m).length - 1).toBe(3);
  });
});

describe("on-ramp members skip Week 0", () => {
  const now = new Date("2026-10-21T15:00:00.000Z");
  const DAY = 24 * 60 * 60 * 1000;
  const at = (days: number, onRamp: boolean, retestFollowsShift?: boolean) =>
    getProgramPosition(
      new Date(now.getTime() - days * DAY).toISOString(),
      now,
      false,
      onRamp,
      retestFollowsShift,
    );

  it("an on-ramp member starting today, with no assessment, begins at Push Week 1 day 0", () => {
    const profile = {
      onRamp: true,
      programStartDate: now.toISOString(),
      assessmentCompleted: false,
    };
    const pos = positionFromProfile(profile, now);
    expect(pos.week).toBe(1);
    expect(pos.block.key).toBe("push");
    expect(pos.weekInBlock).toBe(1);
    expect(pos.week === 0 && !profile.assessmentCompleted).toBe(false);
    expect(
      nextDayInBlock(new Set(), pos.block.key, pos.weekInBlock, onRampSessionsPerWeek("push")),
    ).toEqual({ blockKey: "push", weekInBlock: 1, dayId: 0 });
  });

  it("a member who is not on the on-ramp still starts on Week 0", () => {
    // Explicit false wins over beginner status, so turning the on-ramp off
    // puts Week 0 back. Nothing is written to the profile.
    const profile = {
      onRamp: false,
      trainingStatus: "sedentary",
      programStartDate: now.toISOString(),
      assessmentCompleted: false,
    };
    expect(isOnRamp(profile)).toBe(false);
    const pos = positionFromProfile(profile, now);
    expect(pos.week).toBe(0);
    expect(pos.block.key).toBe("assessment");
    expect(pos.weekInBlock).toBe(1);
    expect(pos.week === 0 && !profile.assessmentCompleted).toBe(true);
  });

  it("days 7 and 14 are Push Week 2 and Push Week 3, and a non-on-ramp member is unchanged", () => {
    const on7 = at(7, true);
    const on14 = at(14, true);
    expect(on7.week).toBe(2);
    expect(on7.block.key).toBe("push");
    expect(on7.weekInBlock).toBe(2);
    expect(on14.week).toBe(3);
    expect(on14.block.key).toBe("push");
    expect(on14.weekInBlock).toBe(3);
    expect(at(0, false).week).toBe(0);
    expect(at(0, false).block.key).toBe("assessment");
    expect(at(7, false).week).toBe(1);
    expect(at(7, false).block.key).toBe("push");
    expect(at(14, false).week).toBe(2);
    expect(at(14, false).weekInBlock).toBe(2);
  });

  it("every block boundary moves up one week", () => {
    const boundary = (
      days: number,
      onWeek: number,
      onKey: string,
      onWeekInBlock: number,
      offWeek: number,
      offKey: string,
    ) => {
      const on = at(days, true);
      const off = at(days, false);
      expect(on.week, `on-ramp day ${days}`).toBe(onWeek);
      expect(on.block.key, `on-ramp day ${days}`).toBe(onKey);
      expect(on.weekInBlock, `on-ramp day ${days}`).toBe(onWeekInBlock);
      expect(off.week, `standard day ${days}`).toBe(offWeek);
      expect(off.block.key, `standard day ${days}`).toBe(offKey);
    };
    // Calendar day = (program week - 1) * 7. The other member is still a week behind.
    boundary(0, 1, "push", 1, 0, "assessment");
    boundary(4 * 7, 5, "pull", 1, 4, "push");
    boundary(8 * 7, 9, "engine", 1, 8, "pull");
    boundary(12 * 7, 13, "engine", 4, 12, "engine"); // week 13 is the engine tail
    boundary(13 * 7, 14, "drive", 1, 13, "engine");
    boundary(17 * 7, 18, "balance", 1, 17, "drive");
  });

  it("the days-left count ends an on-ramp block one week earlier", () => {
    const startFor = (days: number) => new Date(now.getTime() - days * DAY).toISOString();
    expect(daysLeftInBlock(startFor(0), at(0, true), now, true)).toBe(28);
    expect(daysLeftInBlock(startFor(7), at(7, true), now, true)).toBe(21);
    // A standard member on day 7 of Push still has 28 days, through day 35.
    expect(daysLeftInBlock(startFor(7), at(7, false), now, false)).toBe(28);
    expect(daysLeftInBlock(startFor(0), at(0, false), now, false)).toBeNull();
  });

  it("the on-ramp retest countdown ends when the new-cycle prompt is due", () => {
    const startFor = (days: number) => new Date(now.getTime() - days * DAY).toISOString();
    const retest = at(21 * 7, true);
    expect(retest.block.key).toBe("retest");
    expect(daysLeftInBlock(startFor(21 * 7), retest, now, true)).toBe(7);
    expect(daysLeftInBlock(startFor(22 * 7), at(22 * 7, true), now, true)).toBeNull();
    // An active member's retest still fills calendar week 22.
    expect(daysLeftInBlock(startFor(22 * 7), at(22 * 7, false), now, false)).toBe(7);
    // Flag off: the retest stays on calendar week 22. The week before it is still Balance.
    const held = at(22 * 7, true, false);
    expect(held.block.key).toBe("retest");
    expect(daysLeftInBlock(startFor(22 * 7), held, now, true, false)).toBe(7);
    expect(at(21 * 7, true, false).block.key).toBe("balance");
    expect(daysLeftInBlock(startFor(21 * 7), at(21 * 7, true, false), now, true, false)).toBe(7);
  });

  it("the retest follows the shift while ONRAMP_RETEST_FOLLOWS_SHIFT is true", () => {
    expect(ONRAMP_RETEST_FOLLOWS_SHIFT).toBe(true);
    const early = at(21 * 7, true);
    expect(early.week).toBe(22);
    expect(early.block.key).toBe("retest");
    expect(early.weekInBlock).toBe(1);
    // The day before is still Balance. A non-on-ramp member is on Balance too.
    expect(at(21 * 7 - 1, true).week).toBe(21);
    expect(at(21 * 7 - 1, true).block.key).toBe("balance");
    expect(at(21 * 7, false).week).toBe(21);
    expect(at(21 * 7, false).block.key).toBe("balance");
    expect(at(22 * 7, false).week).toBe(22);
    expect(at(22 * 7, false).block.key).toBe("retest");
  });

  it("with the retest shift off, Week 22 stays on the original calendar day", () => {
    const held = (days: number) => at(days, true, false);
    expect(held(21 * 7).week).toBe(21);
    expect(held(21 * 7).block.key).toBe("balance");
    expect(held(21 * 7 + 6).week).toBe(21);
    expect(held(21 * 7 + 6).block.key).toBe("balance");
    expect(held(22 * 7).week).toBe(22);
    expect(held(22 * 7).block.key).toBe("retest");
    // The rest of the shift still holds: day 0 is Push Week 1, day 28 is Pull.
    expect(held(0).week).toBe(1);
    expect(held(0).block.key).toBe("push");
    expect(held(4 * 7).week).toBe(5);
    expect(held(4 * 7).block.key).toBe("pull");
    // Passing true is the same early retest the constant selects.
    expect(at(21 * 7, true, true).week).toBe(22);
    expect(at(21 * 7, true, true).block.key).toBe("retest");
  });

  it("Home and the Today brief take the position from the profile", async () => {
    const { readFileSync } = await import("node:fs");
    const dash = readFileSync(new URL("../app/dashboard/page.tsx", import.meta.url), "utf8");
    const today = readFileSync(new URL("../app/api/today/route.ts", import.meta.url), "utf8");
    const workout = readFileSync(new URL("../app/workout/page.tsx", import.meta.url), "utf8");
    expect(dash).toContain("const pos = programPositionFor(profile)");
    expect(dash).toContain("pos.week === 0 && !profile?.assessmentCompleted");
    expect(today).toContain("programPositionFor(userProfile, now)");
    expect(workout).toContain("const pos = programPositionFor(profile)");
    const program = readFileSync(new URL("./program.ts", import.meta.url), "utf8");
    expect(program).toContain("if (stored == null) return positionFromProfile(profile, now)");
  });
});
