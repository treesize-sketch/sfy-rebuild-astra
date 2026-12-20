import { describe, it, expect } from "vitest";
import { flattenSegments, applyResultToSegments } from "./adjustSegments";
import { fallbackTimeTrim, type AdjustResult } from "./adjust";
import type { Segment, SegExercise } from "./engineSession";

// ---------- fixtures ----------

function segEx(name: string, sets = 3, restSec = 90, completed = 0): SegExercise {
  return {
    name,
    cues: [`${name} cue`],
    logType: "weights",
    restSec,
    sets: Array.from({ length: sets }, (_, i) => ({
      targetReps: 8,
      repsLabel: "6-8",
      weight: "",
      actualReps: "",
      completed: i < completed,
    })),
  };
}

function engineDay(): Segment[] {
  return [
    {
      kind: "checklist",
      id: "warmup",
      title: "Warmup",
      subtitle: "Get moving",
      durationMin: 8,
      items: [{ label: "Bike easy", done: false }],
    },
    {
      kind: "superset",
      id: "strength",
      title: "Strength pair",
      subtitle: "A/B",
      a: segEx("Goblet Squat"),
      b: segEx("Overhead Press (dumbbell)"),
      rounds: 3,
      restAfterPairSec: 120,
    },
    {
      kind: "interval",
      id: "vo2",
      title: "30-20-10",
      subtitle: "Bike or run",
      protocolType: "30_20_10",
      totalDurationMin: 20,
      intro: "Classic 30-20-10s",
      modalities: ["bike", "run"],
      cues: [],
      phases: [],
      continuous: false,
      completed: false,
    },
    {
      kind: "exercises",
      id: "finisher",
      title: "Finisher",
      subtitle: "Optional",
      durationMin: 8,
      exercises: [segEx("Farmer Carry", 3, 60), segEx("Pallof Press", 3, 60)],
    },
  ];
}

// ---------- flatten ----------

describe("flattenSegments", () => {
  it("excludes intervals (protected) and counts their minutes", () => {
    const { flat, refs, intervalMinutes } = flattenSegments(engineDay());
    expect(intervalMinutes).toBe(20);
    expect(flat.map((e) => e.name)).toEqual([
      "Warmup",
      "Goblet Squat",
      "Overhead Press (dumbbell)",
      "Farmer Carry",
      "Pallof Press",
    ]);
    expect(refs).toHaveLength(flat.length);
  });

  it("maps the warmup checklist with a parsable '<N> min' cue and warmup role", () => {
    const { flat } = flattenSegments(engineDay());
    expect(flat[0].role).toBe("warmup");
    expect(flat[0].coachingCue).toMatch(/8 min/);
  });

  it("maps superset halves with superset role and their rest", () => {
    const { flat } = flattenSegments(engineDay());
    expect(flat[1].role).toBe("superset");
    expect(flat[2].role).toBe("superset");
    expect(flat[1].rest).toBe("90s");
  });
});

// ---------- time-trim round trip (the deterministic fallback path) ----------

describe("time trim on segments", () => {
  it("cuts trimmables, never the interval, and reports honest total minutes", () => {
    const original = engineDay();
    const { flat, refs, intervalMinutes } = flattenSegments(original);
    // 25-minute ask on a day whose interval alone is 20 → 5 min budget for the rest.
    const result = fallbackTimeTrim(flat, 5, 3);
    const mapped = applyResultToSegments(original, refs, result, intervalMinutes);
    expect(mapped).not.toBeNull();
    const segs = mapped!.segments;

    // Interval survives untouched.
    const interval = segs.find((s) => s.kind === "interval");
    expect(interval).toBeDefined();
    expect((interval as { totalDurationMin: number }).totalDurationMin).toBe(20);

    // Total estimate includes the interval minutes.
    expect(mapped!.estimatedMinutes).toBeGreaterThanOrEqual(intervalMinutes);
    // Something was actually cut and reported.
    expect(mapped!.changes.length).toBeGreaterThan(0);
  });

  it("keeps superset rounds in lockstep after set trims", () => {
    const original = engineDay();
    const { flat, refs, intervalMinutes } = flattenSegments(original);
    const result = fallbackTimeTrim(flat, 5, 3);
    const mapped = applyResultToSegments(original, refs, result, intervalMinutes)!;
    const ss = mapped.segments.find((s) => s.kind === "superset");
    if (ss && ss.kind === "superset") {
      expect(ss.a.sets.length).toBe(ss.b.sets.length);
      expect(ss.rounds).toBe(ss.a.sets.length);
    }
  });

  it("never drops completed work", () => {
    const original = engineDay();
    // one logged round on the superset
    if (original[1].kind === "superset") {
      original[1].a.sets[0].completed = true;
      original[1].b.sets[0].completed = true;
    }
    const { flat, refs, intervalMinutes } = flattenSegments(original);
    const result = fallbackTimeTrim(flat, 5, 3);
    const mapped = applyResultToSegments(original, refs, result, intervalMinutes)!;
    const ss = mapped.segments.find((s) => s.kind === "superset");
    if (ss && ss.kind === "superset") {
      expect(ss.a.sets.some((x) => x.completed)).toBe(true);
      expect(ss.b.sets.some((x) => x.completed)).toBe(true);
    }
  });
});

// ---------- targeted map-back behaviours ----------

/** Build an AdjustResult by hand: copy flat, apply a mutator to finalByIndex. */
function handResult(
  flat: ReturnType<typeof flattenSegments>["flat"],
  mutate: (final: (typeof flat[number] | null)[]) => void
): AdjustResult {
  const final: (typeof flat[number] | null)[] = flat.map((e) => ({
    ...e,
    sets: e.sets.map((s) => ({ ...s })),
  }));
  mutate(final);
  const exercises = final.filter((e): e is (typeof flat)[number] => e != null);
  return {
    exercises,
    reasoning: "test",
    changes: ["test change"],
    estimatedMinutes: 30,
    finalByIndex: final,
  };
}

describe("applyResultToSegments map-back", () => {
  it("applies a swap to a superset half: new name, fresh sets, cue, no stale video", () => {
    const original = engineDay();
    if (original[1].kind === "superset") original[1].a.videoUrl = "https://old.mp4";
    const { flat, refs, intervalMinutes } = flattenSegments(original);
    const result = handResult(flat, (final) => {
      final[1] = {
        ...flat[1],
        name: "Split Squat",
        coachingCue: "Start light, pain-free only.",
        sets: Array.from({ length: 3 }, () => ({ targetReps: 10, weight: "", actualReps: "", completed: false })),
      };
    });
    const mapped = applyResultToSegments(original, refs, result, intervalMinutes)!;
    const ss = mapped.segments.find((s) => s.kind === "superset");
    expect(ss && ss.kind === "superset" && ss.a.name).toBe("Split Squat");
    if (ss && ss.kind === "superset") {
      expect(ss.a.videoUrl).toBeUndefined();
      expect(ss.a.cues[0]).toMatch(/pain-free/);
      expect(ss.a.sets.every((x) => !x.completed)).toBe(true);
    }
  });

  it("converts a superset with one dropped half into straight sets", () => {
    const original = engineDay();
    const { flat, refs, intervalMinutes } = flattenSegments(original);
    const result = handResult(flat, (final) => {
      final[2] = null; // drop the B half
    });
    const mapped = applyResultToSegments(original, refs, result, intervalMinutes)!;
    const converted = mapped.segments.find((s) => s.id === "strength");
    expect(converted?.kind).toBe("exercises");
    if (converted?.kind === "exercises") {
      expect(converted.exercises).toHaveLength(1);
      expect(converted.exercises[0].name).toBe("Goblet Squat");
    }
  });

  it("drops the whole segment when both superset halves are dropped", () => {
    const original = engineDay();
    const { flat, refs, intervalMinutes } = flattenSegments(original);
    const result = handResult(flat, (final) => {
      final[1] = null;
      final[2] = null;
    });
    const mapped = applyResultToSegments(original, refs, result, intervalMinutes)!;
    expect(mapped.segments.find((s) => s.id === "strength")).toBeUndefined();
  });

  it("compresses the warmup checklist from the cue minutes", () => {
    const original = engineDay();
    const { flat, refs, intervalMinutes } = flattenSegments(original);
    const result = handResult(flat, (final) => {
      final[0] = { ...flat[0], coachingCue: "3 min quick warmup: arm circles, hip sways." };
    });
    const mapped = applyResultToSegments(original, refs, result, intervalMinutes)!;
    const warm = mapped.segments.find((s) => s.id === "warmup");
    expect(warm?.kind).toBe("checklist");
    if (warm?.kind === "checklist") expect(warm.durationMin).toBe(3);
  });

  it("removes a dropped exercise and the segment itself when emptied", () => {
    const original = engineDay();
    const { flat, refs, intervalMinutes } = flattenSegments(original);
    const one = applyResultToSegments(
      original,
      refs,
      handResult(flat, (final) => {
        final[4] = null; // Pallof Press
      }),
      intervalMinutes
    )!;
    const fin = one.segments.find((s) => s.id === "finisher");
    expect(fin?.kind).toBe("exercises");
    if (fin?.kind === "exercises") expect(fin.exercises.map((e) => e.name)).toEqual(["Farmer Carry"]);

    const both = applyResultToSegments(
      original,
      refs,
      handResult(flat, (final) => {
        final[3] = null;
        final[4] = null;
      }),
      intervalMinutes
    )!;
    expect(both.segments.find((s) => s.id === "finisher")).toBeUndefined();
  });

  it("a dropped superset half becomes straight sets with a REAL rest, never 0", () => {
    // A pair's halves carry the rest INSIDE the pair, which the Engine block
    // authors as 0 on purpose — upper straight into lower. As straight sets
    // that 0 means something else entirely: no rest between this movement's
    // own sets, i.e. no timer. The pair's restAfterPairSec carries over.
    // (Sibling of the core bug: a rest of 0 is never a rest — restTimer.test.ts.)
    const original = engineDay();
    const ss = original.find((s) => s.id === "strength");
    if (ss?.kind === "superset") {
      ss.a.restSec = 0; // as authored in data/engineBlock.ts
      ss.b.restSec = 0;
    }
    const { flat, refs, intervalMinutes } = flattenSegments(original);
    const mapped = applyResultToSegments(
      original,
      refs,
      handResult(flat, (final) => {
        final[1] = null; // drop Goblet Squat, Overhead Press survives
      }),
      intervalMinutes
    )!;
    const seg = mapped.segments.find((s) => s.id === "strength");
    expect(seg?.kind).toBe("exercises");
    if (seg?.kind === "exercises") {
      expect(seg.exercises.map((e) => e.name)).toEqual(["Overhead Press (dumbbell)"]);
      expect(seg.exercises[0].restSec).toBe(120); // the pair's rest, not 0
    }
  });

  it("returns null when finalByIndex is missing or misaligned", () => {
    const original = engineDay();
    const { flat, refs, intervalMinutes } = flattenSegments(original);
    const bad = handResult(flat, () => {});
    delete bad.finalByIndex;
    expect(applyResultToSegments(original, refs, bad, intervalMinutes)).toBeNull();
  });
});
