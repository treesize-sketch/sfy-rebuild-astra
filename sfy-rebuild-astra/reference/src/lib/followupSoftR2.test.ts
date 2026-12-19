import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { BLOCKS } from "./program";
import { exercisesToSegments, type ClassicExercise } from "./classicSegments";
import { shortCue } from "./cueText";
import { extraDetailCues } from "@/components/extraDetailCues";
import { dashFreeText } from "./dashFree";
import { parseDay } from "./parseSession";
import { listDays, sliceDay, sliceWeek, sourceKeyFor } from "./sessionPlan";
import type { SegExercise } from "./engineSession";

// PR #176 round 2 (Critiquito HOLD on head 37d3ab58): B1, the range rule only
// takes a real range; soft items 1 to 5, 8 and 10.

const src = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const EM = "\u2014";
const EN = "\u2013";

describe("B1. a spaced em dash between numbers is never a range", () => {
  // Round 3 (B1b): a spaced dash between numbers now stays exactly as written.
  it.each([
    [`You scored 62 ${EM} 8 points up on last time.`],
    [`Week 1 of 4 ${EM} 3 sessions this week.`],
    [`Your Youthspan Snapshot is 71 ${EM} 4 higher than your baseline.`],
    [`You're at 62 ${EM} 70 is next.`],
  ])("%s", (input) => {
    const out = dashFreeText(input);
    expect(out).toBe(input);
    expect(out).not.toMatch(/\d to \d/);
  });

  it("only an unspaced em dash is a range; a spaced dash stays as written", () => {
    expect(dashFreeText(`Aim for 8${EM}10 reps.`)).toBe("Aim for 8 to 10 reps.");
    for (const dash of [` ${EN} `, `${EN} `, ` ${EN}`, ` ${EM} `]) {
      expect(dashFreeText(`Aim for 8${dash}10 reps.`)).toBe(`Aim for 8${dash}10 reps.`);
    }
  });

  it("an unspaced en dash range keeps its en dash", () => {
    expect(dashFreeText(`pause 1${EN}2s`)).toBe(`pause 1${EN}2s`);
    expect(dashFreeText(`3${EN}5 reps`)).toBe(`3${EN}5 reps`);
  });
});

describe("2. only a short aside between two dashes becomes commas", () => {
  it("a capitalised or long run between dashes falls back to sentence breaks", () => {
    expect(
      dashFreeText(`3\u00d710/arm @ leave 2 reps in the tank ${EM} Core screaming to keep you on the bench ${EM} that's the point.`)
    ).toBe("3\u00d710/arm @ leave 2 reps in the tank. Core screaming to keep you on the bench. That's the point.");
    expect(dashFreeText(`Your plan ${EM} Derek wrote it for this exact week ${EM} carries on.`)).toBe(
      "Your plan. Derek wrote it for this exact week. Carries on."
    );
  });

  it("short lower-case or number asides still become commas", () => {
    expect(dashFreeText(`Your score ${EM} 62 ${EM} puts you ahead`)).toBe("Your score, 62, puts you ahead");
    expect(dashFreeText(`Your grip ${EM} the weakest marker ${EM} is the lever.`)).toBe("Your grip, the weakest marker, is the lever.");
    expect(dashFreeText(`Weighted Pull-Up ${EM} 3\u00d7AMRAP ${EM} rep PR`)).toBe("Weighted Pull-Up, 3\u00d7AMRAP, rep PR");
  });

  it("no card face or More detail line gains a comma before a capitalised word", () => {
    const days: ClassicExercise[][] = [];
    for (const b of BLOCKS) {
      if (!["push", "pull", "drive", "balance"].includes(b.key)) continue;
      for (const tier of ["efficient", "optimal"] as const) {
        const text = BLOCK_SOURCES[sourceKeyFor(b.key, tier)!];
        for (let w = b.startWeek; w <= b.endWeek; w++) {
          const week = sliceWeek(text, w);
          for (const d of listDays(week)) {
            days.push(
              parseDay(sliceDay(week, d.id)).exercises.map((e) => ({
                name: e.name, role: e.role, rest: e.rest, coachingCue: e.cue, prTracked: e.prTracked,
                sets: [{ targetReps: Math.max(1, e.reps), repsText: e.repsText || "", weight: "", actualReps: "", completed: false }],
              }))
            );
          }
        }
      }
    }
    const lines = new Set<string>();
    for (const day of days) {
      for (const s of exercisesToSegments(day)) {
        const cards: SegExercise[] = s.kind === "exercises" ? s.exercises : s.kind === "superset" ? [s.a, s.b] : [];
        for (const c of cards) {
          if (c.cues.length) lines.add(shortCue(c.cues[0], { exerciseName: c.name }));
          for (const d of extraDetailCues(c.cues, { exerciseName: c.name })) lines.add(d);
        }
      }
    }
    expect(lines.size).toBeGreaterThan(300);
    const capAfterComma = (t: string) => (t.match(/, [A-Z][a-z]/g) ?? []).length;
    const gained = [...lines].filter((l) => capAfterComma(dashFreeText(l)) > capAfterComma(l));
    expect(gained).toEqual([]);
  });
});

describe("3. two dashes around a clause are sentence breaks, not a comma splice", () => {
  it("reads as three sentences", () => {
    expect(dashFreeText(`Strength is solid ${EM} balance is the gap ${EM} focus there.`)).toBe(
      "Strength is solid. Balance is the gap. Focus there."
    );
    expect(dashFreeText(`Good week ${EM} you hit every session ${EM} keep it going.`)).toBe("Good week. You hit every session. Keep it going.");
  });
});

describe("4. an aside with a bracketed note stays one aside", () => {
  it("keeps the brackets inside the commas", () => {
    expect(dashFreeText(`Your score ${EM} 62 (top 20%) ${EM} puts you ahead`)).toBe("Your score, 62 (top 20%), puts you ahead");
    expect(dashFreeText(`Your score ${EM} 62 (top 20%) ${EM} puts you ahead of most people your age.`)).toBe(
      "Your score, 62 (top 20%), puts you ahead of most people your age."
    );
  });
});

describe("soft 1. the bodyweight rep PR banner matches the weight banner", () => {
  it("reads New rep PR! with no dash", () => {
    const workout = src("../app/workout/page.tsx");
    expect(workout).toContain("`New rep PR! ${exercise}: ${r} reps");
    expect(workout).not.toContain(`New rep PR ${EM}`);
  });
});

describe("soft 5. the set-row box gives 142.5 room without changing the box", () => {
  it("trims only the side padding to 0.375rem", () => {
    const css = src("../app/globals.css");
    expect(css).toMatch(/\.input\.set-box \{\s*padding-left: 0\.375rem;\s*padding-right: 0\.375rem;\s*\}/);
    const session = src("../components/EngineSession.tsx");
    // Wording sweep PR 3: the per-row "×4/side" column is gone, so a nameless
    // row's boxes share the freed width (up to 96px) instead of a fixed 64px.
    expect((session.match(/style=\{\{ flex: 1, minWidth: 0, maxWidth: hasName \? undefined : 96 \}\}/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});

describe("soft 8 and 10. stale notes", () => {
  it("the holdFixes nav test is named for what it checks", () => {
    const hold = src("./holdFixes.test.ts");
    expect(hold).not.toContain("375px is untouched");
    expect(hold).toContain("the 374px nav rule sizes tabs to their labels at 0.62rem");
  });

  it("the dashboard comment no longer mentions the deleted workout header", () => {
    expect(src("../app/dashboard/page.tsx")).not.toContain("the workout header");
  });
});
