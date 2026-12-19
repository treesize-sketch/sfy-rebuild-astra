import { describe, it, expect } from "vitest";
import { listEngineDays, buildEngineSession, expandPhases } from "./engineSession";
import { VO2_MAX_BUILDING_BLOCK } from "@/data/engineBlock";

describe("engine data integrity", () => {
  it("has 4 weeks × 3 days of authored sessions", () => {
    expect(VO2_MAX_BUILDING_BLOCK.workouts).toHaveLength(12);
    for (let wk = 1; wk <= 4; wk++) {
      expect(VO2_MAX_BUILDING_BLOCK.workouts.filter((w) => w.week === wk)).toHaveLength(3);
    }
  });
});

describe("listEngineDays", () => {
  it("returns Mon/Wed/Fri for every week, clamping out-of-range weeks", () => {
    for (const wk of [1, 2, 3, 4]) {
      const days = listEngineDays(wk);
      expect(days).toHaveLength(3);
      expect(days[0].label).toMatch(/Monday/);
      expect(days[2].label).toMatch(/Friday/);
    }
    expect(listEngineDays(0)).toHaveLength(3); // clamps to week 1
    expect(listEngineDays(9)).toHaveLength(3); // clamps to week 4
  });
});

describe("buildEngineSession", () => {
  it("builds the full 6-segment guided session in order", () => {
    const s = buildEngineSession(1, 0)!;
    expect(s).toBeTruthy();
    expect(s.segments.map((x) => x.kind)).toEqual([
      "checklist", "exercises", "superset", "superset", "interval", "checklist",
    ]);
    expect(s.segments.map((x) => x.id)).toEqual(["warmup", "core", "ss1", "ss2", "interval", "cooldown"]);
    // Length only (wording sweep PR 2): the Workout header owns phase + week.
    expect(s.subtitle).toBe(`About ${s.totalDurationMin} min`);
    expect(s.subtitle).not.toMatch(/Week|Engine/);
  });

  it("returns null for an out-of-range day", () => {
    expect(buildEngineSession(1, 5)).toBeNull();
  });

  it("supersets carry both exercises with correct set counts and rest", () => {
    const s = buildEngineSession(1, 0)!;
    const ss1 = s.segments[2];
    if (ss1.kind !== "superset") throw new Error("expected superset");
    expect(ss1.a.name).toBe("Push Press");
    expect(ss1.b.name).toBe("Barbell Back Squat");
    expect(ss1.a.sets).toHaveLength(3);
    expect(ss1.rounds).toBe(3);
    expect(ss1.restAfterPairSec).toBe(75);
  });

  it("mid-range reps like 6-8 map to a sane target with the label preserved", () => {
    const s = buildEngineSession(1, 0)!;
    const ss2 = s.segments[3];
    if (ss2.kind !== "superset") throw new Error("expected superset");
    expect(ss2.a.sets[0].repsLabel).toBe("6-8");
    expect(ss2.a.sets[0].targetReps).toBe(7);
  });

  it("every authored day builds without throwing and always includes an interval", () => {
    for (let wk = 1; wk <= 4; wk++) {
      for (let d = 0; d < 3; d++) {
        const s = buildEngineSession(wk, d)!;
        expect(s).toBeTruthy();
        const interval = s.segments.find((x) => x.kind === "interval");
        expect(interval).toBeTruthy();
        if (interval?.kind === "interval") {
          expect(interval.phases.length).toBeGreaterThan(0);
          expect(interval.phases.every((p) => p.durationSec > 0)).toBe(true);
        }
      }
    }
  });
});

describe("expandPhases", () => {
  const lib = VO2_MAX_BUILDING_BLOCK.interval_protocol_library;
  const byType = (t: string) => lib.find((p) => p.protocol_type === t);

  it("tempo: work/rest alternation, no trailing rest", () => {
    const p = byType("tempo")!;
    const phases = expandPhases(p);
    const rounds = typeof p.rounds === "number" ? p.rounds : 1;
    expect(phases.filter((x) => x.kind === "work")).toHaveLength(rounds);
    expect(phases.filter((x) => x.kind === "rest")).toHaveLength(rounds - 1);
    expect(phases[phases.length - 1].kind).toBe("work");
  });

  it("norwegian 4x4: 4-min work phases at the right durations", () => {
    const p = byType("norwegian_4x4")!;
    const phases = expandPhases(p);
    for (const w of phases.filter((x) => x.kind === "work")) expect(w.durationSec).toBe(240);
    for (const r of phases.filter((x) => x.kind === "rest")) expect(r.durationSec).toBe(180);
  });

  it("30-20-10: easy/moderate/sprint triplets × rounds × sets with set breaks", () => {
    const p = byType("30_20_10")!;
    const phases = expandPhases(p);
    const rounds = p.rounds as number;
    const sets = p.sets!;
    expect(phases.filter((x) => x.kind === "sprint")).toHaveLength(rounds * sets);
    expect(phases.filter((x) => x.kind === "easy")).toHaveLength(rounds * sets);
    expect(phases.filter((x) => x.label === "Set break")).toHaveLength(sets - 1);
    // triplet ordering inside a round
    expect(phases[0].kind).toBe("easy");
    expect(phases[1].kind).toBe("moderate");
    expect(phases[2].kind).toBe("sprint");
    expect(phases[0].durationSec + phases[1].durationSec + phases[2].durationSec).toBe(60);
  });

  it("tabata: 20/10 × 8 rounds × 3 sets with 180s set breaks", () => {
    const p = byType("tabata_variant")!;
    const phases = expandPhases(p);
    expect(phases.filter((x) => x.kind === "work")).toHaveLength(8 * 3);
    const breaks = phases.filter((x) => x.label === "Set break");
    expect(breaks).toHaveLength(2);
    for (const b of breaks) expect(b.durationSec).toBe(180);
  });

  it("fartlek: one continuous phase covering the whole duration", () => {
    const p = byType("fartlek")!;
    const phases = expandPhases(p);
    expect(phases).toHaveLength(1);
    expect(phases[0].kind).toBe("continuous");
    expect(phases[0].durationSec).toBe(p.total_duration_min * 60);
  });

  it("benchmark: one continuous test phase", () => {
    const p = byType("benchmark")!;
    const phases = expandPhases(p);
    expect(phases).toHaveLength(1);
    expect(phases[0].durationSec).toBe(720);
  });
});
