// extraDetailCues.test.ts — Marcella contract for More detail (#62).
//
// 390px repro (issue #62): SA DB Snatch with Hide detail open showed
//   "• SA DB Snatch — 3×6/arm @ leave 2 reps in the tank — Explosive, catch locked out."
// Title, 6/arm, and the face cue were already on the card. That bullet adds
// nothing. Hide the toggle, or show only leftover that is not on the face.

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { extraDetailCues } from "./extraDetailCues";
import { shortCue } from "@/lib/cueText";
import { BLOCK_SOURCES } from "@/lib/blockData";
import { absWeekFor, listDays, sliceDay, sliceWeek } from "@/lib/sessionPlan";
import { parseDay } from "@/lib/parseSession";
import { exercisesToSegments, type ClassicExercise } from "@/lib/classicSegments";

const SNATCH_W2_MON =
  "SA DB Snatch — 3×6/arm @ RPE 7, rest 90s — HEAVY BALLISTIC, PR: SNATCH 8RM/arm (first PR). Explosive, catch locked out.";

const BENCH_W2 =
  "Bench (Seedman) — 4×8 @ ~78%, RPE 7–8 — 8RM PR; optional 10–12RM high-rep PR on final back-off set";

describe("extraDetailCues — More detail must not restate the card face (#62)", () => {
  it("hides More detail when fullCue is only name + 3×6/arm + the face cue", () => {
    const extra = extraDetailCues([SNATCH_W2_MON], { exerciseName: "SA DB Snatch" });
    expect(extra).toEqual([]);
    const joined = extra.join(" ");
    expect(joined).not.toMatch(/SA DB Snatch/i);
    expect(joined).not.toMatch(/3\s*[×x]\s*6\s*\/\s*arm/);
    // The screenshot bullet must not return.
    expect(joined).not.toMatch(/leave 2 reps in the tank/i);
  });

  it("keeps a true extra (optional high-rep PR) that the face dropped", () => {
    const face = shortCue(BENCH_W2, { exerciseName: "Bench" });
    expect(face).not.toMatch(/high-rep/i);
    const extra = extraDetailCues([BENCH_W2], { exerciseName: "Bench" });
    expect(extra.join(" ")).toMatch(/high-rep/i);
    expect(extra.join(" ")).not.toMatch(/Bench/i);
    expect(extra.join(" ")).not.toMatch(/4\s*[×x]\s*8/);
  });

  it("keeps week-over-week author notes that the face dropped", () => {
    const cue = "Rep increase (15 → 18)";
    expect(shortCue(cue, { exerciseName: "Reverse Crunch" })).toBe("");
    const extra = extraDetailCues([cue], { exerciseName: "Reverse Crunch" });
    expect(extra.join(" ")).toMatch(/rep increase/i);
  });

  it("reproduces from live Balance Efficient W2 Monday SA DB Snatch", () => {
    const wk = sliceWeek(BLOCK_SOURCES.balance_efficient, absWeekFor("balance", 2));
    const monday = listDays(wk).find((d) => /monday/i.test(d.label));
    expect(monday, "Balance Efficient week 2 must have a Monday").toBeTruthy();
    const parsed = parseDay(sliceDay(wk, monday!.id));
    const snatch = parsed.exercises.find((e) => /snatch/i.test(e.name));
    expect(snatch, "Monday must still carry SA DB Snatch").toBeTruthy();
    const classic: ClassicExercise[] = parsed.exercises.map((e) => ({
      name: e.name,
      role: e.role,
      rest: e.rest,
      coachingCue: e.cue,
      prTracked: e.prTracked,
      sets: [{ targetReps: e.reps, weight: "", actualReps: "", completed: false }],
    }));
    const card = exercisesToSegments(classic).find(
      (s) => s.kind === "exercises" && s.exercises.some((e) => /snatch/i.test(e.name))
    );
    expect(card?.kind).toBe("exercises");
    if (card?.kind !== "exercises") return;
    const ex = card.exercises.find((e) => /snatch/i.test(e.name))!;
    const extra = extraDetailCues(ex.cues, { exerciseName: ex.name });
    expect(extra).toEqual([]);
    expect(extra.join(" ")).not.toMatch(/3\s*[×x]\s*6/i);
    expect(extra.join(" ")).not.toMatch(/SA DB Snatch/i);
  });
});

describe("EngineSession CueToggle — More detail uses extraDetailCues (#62)", () => {
  it("does not list raw fullCue on the More detail bullets", () => {
    const src = readFileSync(resolve(__dirname, "EngineSession.tsx"), "utf8");
    expect(src).toMatch(/extraDetailCues\(/);
    expect(src).not.toMatch(/const details = ex\.cues\.map\(\(c\) => fullCue\(c\)\)/);
  });

  it("keeps Swap visible when More detail is hidden, as a small link under the set rows", () => {
    const src = readFileSync(resolve(__dirname, "EngineSession.tsx"), "utf8");
    // Wording sweep PR 3 (UI rule 4): swap moved from under the cue to a small
    // link under the set rows, beside "Log by voice".
    const cue = src.indexOf("!groupedCues(seg.exercises) && <CueToggle ex={ex} />");
    const rows = src.indexOf("<LogRow", cue);
    const swap = src.indexOf("{swap}", cue);
    expect(cue).toBeGreaterThan(-1);
    expect(rows).toBeGreaterThan(cue);
    expect(swap).toBeGreaterThan(rows);
    expect(src).toMatch(/"Swap this exercise"/);
    expect(src).toMatch(/"Log by voice"/);
    expect(src).not.toMatch(/Log next set by voice/);
    // Swap must not live inside the leftover-only More detail gate.
    expect(src).not.toMatch(/details\.length > 0 &&[\s\S]{0,400}<SwapPanel/);
  });
});
