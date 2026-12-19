import { describe, expect, it } from "vitest";
import { BLOCK_SOURCES } from "@/lib/blockData";
import { listEngineDays } from "@/lib/engineSession";
import { programPositionFor } from "@/lib/program";
import { absWeekFor, listDays, sliceDay, sliceWeek, trackForWeek } from "@/lib/sessionPlan";
import { firstWeek } from "./classicWeeks";

const now = new Date("2026-12-19T12:00:00Z");
const three = ["monday", "wednesday", "friday"];
const four = ["monday", "tuesday", "thursday", "saturday"];
const weekdays = (key: string, week: number) =>
  listDays(sliceWeek(BLOCK_SOURCES[key], week)).map(d => d.label.match(/\b\w+day\b/i)?.[0].toLowerCase());

for (const timeTier of ["efficient", "optimal"]) {
  for (const equipmentTier of ["full_gym", "home_basic", "bodyweight"]) {
    describe(timeTier + " / " + equipmentTier, () => {
      it("preserves equipment and uses the same standard source at each recorded skill level", () => {
        for (const skillTier of ["foundation", "intermediate", "advanced"]) {
          const profile = Object.freeze({ timeTier, equipmentTier, trainingStatus: "light", onRamp: false, skillTier });
          for (const [block, start] of Object.entries(firstWeek)) {
            for (let i = 0; i < 4; i++) {
              const track = trackForWeek(profile, start + i, now);
              expect(track).toMatchObject({
                blockKey: block, sourceKey: block + "_" + timeTier, sourceWeek: start + i,
                weekInBlock: i + 1, equipmentTier, tier: timeTier, onRamp: false,
              });
              expect(weekdays(track.sourceKey!, track.sourceWeek)).toEqual(timeTier === "optimal" ? four : three);
            }
          }
          expect(profile.skillTier).toBe(skillTier);
        }
      });

      it("honors saved beginner membership across Push, Pull and the return to standard programming", () => {
        const profile = Object.freeze({ timeTier, equipmentTier, onRamp: true, trainingStatus: "trained", regressionsOn: true });
        const kit = equipmentTier === "full_gym" ? "gym" : "home";
        for (let w = 1; w <= 8; w++) {
          const track = trackForWeek(profile, w, now);
          expect(track).toMatchObject({
            onRamp: true, equipmentTier, regressionsOn: true, tier: "efficient", sourceWeek: w,
            sourceKey: (w <= 4 ? "push" : "pull") + "_onramp_" + kit,
          });
          expect(weekdays(track.sourceKey!, w)).toEqual(w <= 4 ? ["monday", "thursday"] : three);
        }
        for (let w = 9; w <= 13; w++) {
          expect(trackForWeek(profile, w, now)).toMatchObject({ tier: "efficient", sourceKey: "engine_efficient" });
        }
        expect(trackForWeek(profile, 14, now)).toMatchObject({ tier: timeTier, sourceKey: "drive_" + timeTier });
        expect(trackForWeek(profile, 18, now).sourceKey).toBe("balance_" + timeTier);
        expect(trackForWeek(profile, 22, now).sourceKey).toBe("retest");
      });
    });
  }
}

it("routes both bookends independently of time tier", () => {
  for (const timeTier of ["efficient", "optimal"]) {
    expect(trackForWeek({ timeTier }, 0, now)).toMatchObject({ sourceKey: "assessment", sourceWeek: 0 });
    expect(trackForWeek({ timeTier }, 22, now)).toMatchObject({ sourceKey: "retest", sourceWeek: 22 });
  }
  expect(weekdays("assessment", 0)).toEqual(three);
  expect(weekdays("retest", 22)).toEqual(["monday", "wednesday", "thursday", "saturday"]);
});

it("R18 keeps Week 13 visible but direct lookup returns only the final Engine sessions", () => {
  const profile = { programCursorWeek: 13, timeTier: "optimal" };
  const pos = programPositionFor(profile, now);
  expect(pos).toMatchObject({ week: 13, weekInBlock: 4, block: { key: "engine" } });
  expect(trackForWeek(profile, pos.week, now)).toMatchObject({
    week: 13, weekInBlock: 4, sourceKey: "engine_efficient", sourceWeek: 12,
  });
  expect(absWeekFor("engine", 5)).toBe(12);
  const source = BLOCK_SOURCES.engine_efficient;
  const tail = sliceWeek(source, 13);
  expect(tail).toMatch(/^# WEEK 12\b/);
  expect(tail).toEqual(sliceWeek(source, 12));
  expect(listDays(tail)).toHaveLength(3);
  expect(listEngineDays(5)).toEqual(listEngineDays(4));
  expect(listEngineDays(4)).toHaveLength(3);
  expect(sliceDay(tail, 1)).toContain("BENCHMARK ASSESSMENT");
  expect(trackForWeek(profile, 14, now).sourceWeek).toBe(14);
  expect(sliceWeek("# WEEK 12\nA\n# WEEK 13\nB", 13)).toBe("# WEEK 13\nB");
});

it("falls back to the saved profile for an absent or invalid cursor", () => {
  for (const programCursorWeek of [undefined, -1, 1.5, 24]) {
    const profile = { programStartDate: now.toISOString(), programCursorWeek };
    expect(programPositionFor({ ...profile, trainingStatus: "light", onRamp: false }, now).week).toBe(0);
    expect(programPositionFor({ ...profile, trainingStatus: "serious", onRamp: true }, now).week).toBe(1);
  }
});
