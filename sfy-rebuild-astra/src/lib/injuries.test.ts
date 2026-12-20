// injuries.test.ts — an injury told once is remembered, and only shows up on
// the days that actually load it.

import { describe, it, expect } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { sourceKeyFor, absWeekFor, sliceWeek, listDays, sliceDay } from "./sessionPlan";
import { parseDay } from "./parseSession";
import { exercisesToSegments, type ClassicExercise } from "./classicSegments";
import type { Segment } from "./engineSession";
import { minWarmupFor } from "./adjustPlaybook";
import {
  injuriesPhrase,
  injuryAgeDays,
  injuryLabel,
  injuryNote,
  normalizeInjuries,
  type InjuryRegion,
  type SavedInjury,
} from "./injuries";
import { detectPainRegion } from "./adjustFallback";
import { injuriesTouchingDay } from "./injuryDays";

function toClassic(parsed: ReturnType<typeof parseDay>): ClassicExercise[] {
  return parsed.exercises.map((e) => ({
    name: e.name,
    role: e.role,
    rest: e.rest,
    coachingCue: e.cue,
    prTracked: e.prTracked,
    sets: Array.from({ length: Math.max(1, Math.min(e.sets, 10)) }, () => ({
      targetReps: e.reps,
      weight: "",
      actualReps: "",
      completed: false,
    })),
  }));
}

/** Every authored lifting day, both tiers, as the Workout tab renders it. */
function allDays(): { label: string; segs: Segment[] }[] {
  const out: { label: string; segs: Segment[] }[] = [];
  for (const block of ["push", "pull", "drive", "balance"] as const) {
    for (const tier of ["optimal", "efficient"] as const) {
      const src = BLOCK_SOURCES[sourceKeyFor(block, tier)!];
      for (let w = 1; w <= 4; w++) {
        const wk = sliceWeek(src, absWeekFor(block, w));
        for (const d of listDays(wk)) {
          out.push({
            label: `${block}/${tier} W${w} ${d.label}`,
            segs: exercisesToSegments(toClassic(parseDay(sliceDay(wk, d.id)))),
          });
        }
      }
    }
  }
  return out;
}

const inj = (region: InjuryRegion, side?: SavedInjury["side"], note?: string): SavedInjury => ({
  region,
  ...(side ? { side } : {}),
  ...(note ? { note } : {}),
  since: "2026-10-12T00:00:00.000Z",
});

describe("which days load a saved injury (Derek's pain rules decide)", () => {
  const days = allDays();

  it("walks the real program", () => {
    expect(days.length).toBeGreaterThan(80);
  });

  for (const region of ["knee", "low back", "shoulder", "hip"] as const) {
    it(`${region}: some days load it and some don't, so the card is not on every day`, () => {
      const touched = days.filter((d) => injuriesTouchingDay(d.segs, [inj(region)]).length > 0);
      expect(touched.length, `${region} never loaded`).toBeGreaterThan(0);
      expect(touched.length, `${region} loaded on every single day`).toBeLessThan(days.length);
    });
  }

  it("somewhere else never puts a card on a day: there's no table to check it against", () => {
    // Counting it everywhere meant a card, or an automatic fit, on every session.
    for (const d of days) expect(injuriesTouchingDay(d.segs, [inj("other", undefined, "old rib fracture")])).toEqual([]);
  });

  it("an empty or missing day touches nothing", () => {
    expect(injuriesTouchingDay([], [inj("knee")])).toEqual([]);
    expect(injuriesTouchingDay(null, [inj("knee")])).toEqual([]);
    expect(injuriesTouchingDay(days[0].segs, [])).toEqual([]);
  });

  it("returns only the injuries the day loads", () => {
    const kneeDay = days.find((d) => injuriesTouchingDay(d.segs, [inj("knee")]).length > 0)!;
    const elbowFree = injuriesTouchingDay(kneeDay.segs, [inj("knee", "left"), inj("elbow/wrist")]);
    expect(elbowFree.map((i) => i.region)).toContain("knee");
  });
});

describe("labels and the note handed to the pain adjustment", () => {
  it("reads like a person said it", () => {
    expect(injuryLabel(inj("knee", "left"))).toBe("left knee");
    expect(injuryLabel(inj("low back"))).toBe("low back");
    expect(injuryLabel(inj("knee", "both"))).toBe("both knees");
    expect(injuryLabel(inj("ankle", "both"))).toBe("both ankles or feet");
    expect(injuryLabel(inj("other", undefined, "old rib fracture"))).toBe("old rib fracture");
    expect(injuriesPhrase([inj("knee", "left"), inj("low back")])).toBe("your left knee and low back");
  });

  it("puts each region where the deterministic fallback will find it", () => {
    for (const region of ["knee", "low back", "shoulder", "elbow/wrist", "hip", "ankle"] as const) {
      expect(detectPainRegion(injuryNote([inj(region, "left", "achy")]))).toBe(region);
    }
    expect(injuryNote([inj("knee", "left", "achy on stairs")])).toBe(
      "left knee (achy on stairs). Saved injury: train around it."
    );
    expect(injuryNote([])).toBe("");
  });
});

describe("normalizeInjuries", () => {
  it("keeps valid entries, drops junk, one per region and side, at most four", () => {
    const out = normalizeInjuries([
      { region: "knee", side: "left", since: "2026-10-01" },
      { region: "knee", side: "left", note: "worse on stairs", since: "2026-10-05" },
      { region: "spleen" },
      { region: "low back", side: "left" }, // low back has no side
      "nonsense",
      { region: "shoulder" },
      { region: "hip" },
      { region: "ankle" },
    ]);
    expect(out).toHaveLength(4);
    expect(out[0]).toMatchObject({ region: "knee", side: "left", note: "worse on stairs" });
    expect(out[1]).toEqual({ region: "low back", since: new Date(0).toISOString() });
  });

  it("caps her note so a pasted essay can't ride into every prompt", () => {
    expect(normalizeInjuries([{ region: "knee", note: "x".repeat(500) }])[0].note).toHaveLength(80);
  });

  it("is empty for anything that isn't a list", () => {
    expect(normalizeInjuries(undefined)).toEqual([]);
    expect(normalizeInjuries({ region: "knee" })).toEqual([]);
  });
});

describe("a saved injury keeps the longer warm-up", () => {
  it("5 minutes with an injury on file, 3 without", () => {
    expect(minWarmupFor({ ageBand: "30-44", regressionsOn: false, injuries: [inj("knee")] })).toBe(5);
    expect(minWarmupFor({ ageBand: "30-44", regressionsOn: false, injuries: [] })).toBe(3);
    expect(minWarmupFor({ ageBand: "30-44", regressionsOn: false })).toBe(3);
  });
});

describe("injuryAgeDays", () => {
  it("counts whole days since it was saved", () => {
    expect(injuryAgeDays(inj("knee"), new Date("2026-10-26T12:00:00Z"))).toBe(14);
    expect(injuryAgeDays({ region: "knee", since: "" })).toBe(0);
  });
});
