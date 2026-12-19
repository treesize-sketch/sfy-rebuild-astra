import { describe, it, expect } from "vitest";
import { cooldownItems } from "./cooldownRoutine";
import { BLOCK_SOURCES } from "./blockData";
import { parseDay } from "./parseSession";
import { sliceWeek, listDays, sliceDay, absWeekFor } from "./sessionPlan";
import { exercisesToSegments, type ClassicExercise } from "./classicSegments";

describe("cooldownItems", () => {
  it("gives every movement its own row, with a prescription and a description", () => {
    // Derek's rewrite of push W1 Thursday, 2026-08-06. The line it replaced —
    // "dead hang, dynamic lat/pec flossing, breathing" — shipped as ONE row
    // holding that string: no durations, no explanation, no demo.
    const items = cooldownItems(
      "Dead Hang 60s *(accumulated or continuous)* + Deep Squat Hold 60s *(accumulated or continuous)* + Box Breathing 4 rounds *(in 4, hold 4, out 4, hold 4)*"
    );
    expect(items.map((i) => i.label)).toEqual([
      "Dead Hang — 60s",
      "Deep Squat Hold — 60s",
      "Box Breathing — 4 rounds",
    ]);
    expect(items.every((i) => (i.note ?? "").length > 20)).toBe(true);
  });

  it("splits on commas too — the other three push cooldowns are written that way", () => {
    const items = cooldownItems("dead hang 2×30s, deep squat hold, cat-cow, breathing");
    expect(items.map((i) => i.label)).toEqual([
      "Dead Hang — 2 × 30s", // authored dose wins
      "Deep Squat Hold — 60s", // no dose authored → Derek's standard
      "Cat/Cow — 8 slow reps",
      "Box Breathing — 4 rounds",
    ]);
  });

  it("an authored dose always beats the default — this table is not programming", () => {
    expect(cooldownItems("Deep squat hold 2×45s")[0].label).toBe("Deep Squat Hold — 2 × 45s");
    expect(cooldownItems("Deep squat hold")[0].label).toBe("Deep Squat Hold — 60s");
  });

  it("does not split inside a parenthetical", () => {
    // "in 4, hold 4, out 4, hold 4" is one note, not four movements.
    expect(cooldownItems("Box Breathing 4 rounds (in 4, hold 4, out 4, hold 4)")).toHaveLength(1);
  });

  it("a bare slot label falls back to Derek's standard holds", () => {
    // Nine balance/efficient days are authored "**F. Holds (2 min)**" with
    // nothing under it, which rendered to the member as "Holds () — 2 min".
    const items = cooldownItems("Holds (2 min)");
    expect(items.map((i) => i.label)).toEqual(["Deep Squat Hold — 60s", "Dead Hang — 60s"]);
    expect(items.every((i) => !!i.note)).toBe(true);
  });

  it("does not overwrite a movement it simply doesn't recognise", () => {
    // Silently replacing an unknown movement with the standard holds would be
    // the app editing Derek's programming. It gets its own row and no note.
    const items = cooldownItems("Scapular Wall Slides 2×10");
    expect(items).toHaveLength(1);
    expect(items[0].label).toBe("Scapular Wall Slides — 2 × 10");
    expect(items[0].note).toBeUndefined();
  });

  it("links the demo clip when Derek has filmed the movement", () => {
    expect(cooldownItems("cat-cow")[0].videoUrl).toBe("/demos/mobility/cat-cow.mp4");
  });

  it("never borrows a clip of a DIFFERENT movement", () => {
    // The deep squat hold was pointed at `full-squat` on the theory that it's
    // the same bottom position. It isn't the same movement — that clip is a
    // loaded barbell squat, and a member shown a barbell under a cooldown row
    // called "Deep Squat Hold" learns the wrong thing (Derek, 2026-08-07).
    // The row carried its written description and no video until its own clip
    // was filmed on 2026-08-10.
    //
    // The assertion that USED to live here was `videoUrl` being undefined —
    // correct at the time, and it went red the moment the real clip landed.
    // What the test is actually for is the barbell squat never appearing here,
    // so that is what it checks now, in both directions.
    const item = cooldownItems("Deep squat 60s")[0];
    expect(item.label).toBe("Deep Squat Hold — 60s");
    expect(item.videoUrl).toBe("/demos/deep-squat-hold.mp4");
    expect(item.videoUrl).not.toBe("/demos/full-squat.mp4");
    expect(item.note).toBeTruthy();
  });
});

describe("every authored cooldown, across all four blocks", () => {
  const toClassic = (e: ReturnType<typeof parseDay>["exercises"][number]): ClassicExercise => ({
    name: e.name,
    role: e.role,
    rest: e.rest,
    coachingCue: e.cue,
    prTracked: e.prTracked,
    sets: [{ targetReps: e.reps, repsText: e.repsText, weight: "", actualReps: "", completed: false }],
  });

  const rows: { day: string; label: string; note?: string }[] = [];
  for (const tier of ["optimal", "efficient"] as const) {
    for (const block of ["push", "pull", "drive", "balance"] as const) {
      const src = BLOCK_SOURCES[`${block}_${tier}`];
      if (!src) continue;
      for (let w = 1; w <= 4; w++) {
        const weekText = sliceWeek(src, absWeekFor(block, w));
        for (const d of listDays(weekText)) {
          const parsed = parseDay(sliceDay(weekText, d.id));
          for (const seg of exercisesToSegments(parsed.exercises.map(toClassic))) {
            if (seg.kind === "checklist" && seg.id === "cooldown")
              for (const it of seg.items)
                rows.push({ day: `${block}/${tier} wk${w} d${d.id}`, label: it.label, note: it.note });
          }
        }
      }
    }
  }

  it("walked a real set of days", () => {
    expect(rows.length).toBeGreaterThan(40);
  });

  it("every row states a dose — a bare movement name is not an instruction", () => {
    const doseless = rows.filter((r) => !/\d/.test(r.label));
    expect(doseless.map((r) => `${r.day}: ${r.label}`)).toEqual([]);
  });

  it("every row explains itself — the member may never have heard of it", () => {
    const unexplained = rows.filter((r) => !r.note);
    expect(unexplained.map((r) => `${r.day}: ${r.label}`)).toEqual([]);
  });

  it("no row leaks authoring punctuation", () => {
    const junk = rows.filter((r) => /\(\s*\)|\*|§/.test(r.label));
    expect(junk.map((r) => `${r.day}: ${r.label}`)).toEqual([]);
  });
});

describe("cooldownItems — a dose in rounds is an authored dose", () => {
  it("Box Breathing 8 rounds stays 8, never the table's 4 (invariant 18)", () => {
    // Week 22 v3 Friday authored 8 rounds and the member was shown 4.
    const items = cooldownItems("Easy walk 3 min · Box Breathing 8 rounds · Deep Squat Hold 60s");
    expect(items.map((i) => i.label)).toContain("Box Breathing — 8 rounds");
  });
});
