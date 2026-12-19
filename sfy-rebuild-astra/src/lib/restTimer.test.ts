// restTimer.test.ts — "a rest timer that appears and vanishes is worse than no
// rest timer."
//
// Marcella, 2026-08-10, Drive block week 1: "when she completes a set of core
// the rest timer pops up, then disappears." RestTimer counts down from
// `Date.now() + seconds * 1000`, so a `seconds` of 0 is already expired when
// its first 200ms tick lands: the bar mounts, rings the finish bell and
// unmounts in the same breath. `coreMovements()` hard-coded `restSec: 0` on
// every movement it produced, so this was true of EVERY core row in EVERY
// classic day — 223 of them across push/pull/drive/balance × both tiers.
// Only the Engine block escaped, because its core carries `rest_sec: 45` in
// the typed data, which is why four beta passes on Engine never saw it.
//
// The fix is data (a real core rest) plus a guard (a 0 means NO timer, never a
// zero-length one). This file is the part that keeps it fixed: it walks every
// authored day of every block and tier through the real pipeline and fails if
// any loggable row could start a degenerate timer. A future block, a new
// authoring format or a parser change that reintroduces a 0 fails here rather
// than in someone's workout.

import { describe, it, expect } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { sourceKeyFor, absWeekFor, sliceWeek, listDays, sliceDay, type Tier } from "./sessionPlan";
import { parseDay } from "./parseSession";
import {
  exercisesToSegments,
  coreMovements,
  healRests,
  restToSec,
  CORE_REST_SEC,
  type ClassicExercise,
} from "./classicSegments";
import { buildEngineSession, listEngineDays, type Segment, type SegExercise } from "./engineSession";

const CLASSIC: ["push" | "pull" | "drive" | "balance", number][] = [
  ["push", 4],
  ["pull", 4],
  ["drive", 4],
  ["balance", 4],
];
const TIERS: Tier[] = ["efficient", "optimal"];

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

/**
 * Every rest value a member can actually start a timer with, as the Workout tab
 * would use it.
 *
 * Mirrors the three call sites in EngineSession that pass `rest` into `apply()`:
 * a weighted LogRow tap and a check-box tap both use `exercise.restSec`, and a
 * completed superset round uses the segment's `restAfterPairSec`. A checklist
 * (warmup/cooldown) has no timer at all and is not represented here.
 *
 * A superset HALF's own `restSec` is deliberately excluded. In a pair it means
 * the rest inside the pair, which the Engine block authors as 0 on purpose —
 * you go straight from upper to lower — and no tap ever turns it into a timer.
 * The one path where it changes meaning (a dropped half becoming straight sets)
 * is pinned by its own test below, in adjustSegments where the conversion is.
 */
function restValues(segs: Segment[]): { label: string; seconds: number }[] {
  const out: { label: string; seconds: number }[] = [];
  for (const s of segs) {
    if (s.kind === "exercises") {
      for (const ex of s.exercises) out.push({ label: `${s.id} · ${ex.name} (${ex.logType})`, seconds: ex.restSec });
    } else if (s.kind === "superset") {
      out.push({ label: `${s.id} · after pair (${s.a.name} + ${s.b.name})`, seconds: s.restAfterPairSec });
    }
  }
  return out;
}

/** A timer shorter than this isn't a rest, it's a flash. */
const MIN_REST_SEC = 10;

describe("no loggable set may start a zero-length rest timer", () => {
  for (const [block, weeks] of CLASSIC) {
    for (const tier of TIERS) {
      it(`${block}/${tier} — every day, every row`, () => {
        const key = sourceKeyFor(block, tier);
        expect(key, `no source key for ${block}/${tier}`).toBeTruthy();
        const src = BLOCK_SOURCES[key!];
        expect(src, `no embedded source for ${key}`).toBeTruthy();

        const bad: string[] = [];
        let checked = 0;
        for (let w = 1; w <= weeks; w++) {
          const wk = sliceWeek(src, absWeekFor(block, w));
          for (const d of listDays(wk)) {
            // parseDay takes ONE argument (parseSession.ts:396). The stray second
            // arg here was a label; every failure message below already builds its
            // own from `block`/`w`/`d.label`, so nothing is lost by dropping it.
            const segs = exercisesToSegments(toClassic(parseDay(sliceDay(wk, d.id))));
            let dayChecked = 0;
            for (const r of restValues(segs)) {
              checked++;
              dayChecked++;
              if (r.seconds < MIN_REST_SEC) bad.push(`W${w} ${d.label} → ${r.label} → restSec=${r.seconds}`);
            }
            // Per-day vacuum: a global count hid a missing day. Balance
            // Efficient v3.0 (#56/#57) authored fewer rows (49 vs the old
            // >50 floor) but every day still has rest values.
            expect(dayChecked, `${block}/${tier} W${w} ${d.label}: walked no rest rows`).toBeGreaterThan(0);
          }
        }
        expect(checked, "walked no rows — the pipeline broke, not the rests").toBeGreaterThan(0);
        expect(bad, `rows whose rest timer would flash and vanish:\n${bad.join("\n")}`).toEqual([]);
      });
    }
  }

  it("engine — every day, every row", () => {
    const bad: string[] = [];
    let checked = 0;
    for (let w = 1; w <= 4; w++) {
      for (const d of listEngineDays(w)) {
        const sess = buildEngineSession(w, d.id);
        expect(sess, `no engine session for W${w} day ${d.id}`).toBeTruthy();
        for (const r of restValues(sess!.segments)) {
          checked++;
          if (r.seconds < MIN_REST_SEC) bad.push(`W${w} ${d.label} → ${r.label} → restSec=${r.seconds}`);
        }
      }
    }
    // 12 authored days × (2 core rows + 2 superset pairs) = 48.
    expect(checked, "walked no rows — the pipeline broke, not the rests").toBeGreaterThan(40);
    expect(bad, `rows whose rest timer would flash and vanish:\n${bad.join("\n")}`).toEqual([]);
  });
});

describe("core rest precedence", () => {
  it("reads a 'rest 45s' chunk written inside the core line", () => {
    // balance/efficient authors every core line this way; the chunk used to be
    // dropped as "not a movement", taking the only stated rest with it.
    const moves = coreMovements("B1: Side Plank 2×30s · B2: Ab Wheel Rollout 2×8 · rest 45s");
    expect(moves.map((m) => m.name)).toEqual(["Side Plank", "Ab Wheel Rollout"]);
    expect(moves.every((m) => m.restSec === 45)).toBe(true);
  });

  it("falls back to the slot's rest column when the line doesn't say", () => {
    const moves = coreMovements("Plank 3×30–45s", restToSec("90s"));
    expect(moves[0].restSec).toBe(90);
  });

  it("falls back to Derek's core default when nothing is authored", () => {
    // Drive W1 — Marcella's day. Authored rest is "-", the line names no rest.
    const moves = coreMovements("Hanging Leg Raise 2×10 · Side Plank 2×30s/side *(frontal)*", 0);
    expect(moves.map((m) => m.name)).toEqual(["Hanging Leg Raise", "Side Plank"]);
    expect(moves.every((m) => m.restSec === CORE_REST_SEC)).toBe(true);
    expect(CORE_REST_SEC).toBeGreaterThan(0);
  });

  it("a rest written in the line still isn't a movement", () => {
    const moves = coreMovements("Kazakhstan Crunch 2×8/side · rest 45s");
    expect(moves.map((m) => m.name)).toEqual(["Kazakhstan Crunch"]);
  });
});

// The members who hit this bug hardest are the ones who adjusted the day —
// and an adjusted day keeps its SAVED segments (invariant 20), which is where
// the stale restSec: 0 lives. Without healing, the fix reaches everyone except
// them.
describe("healRests — a saved 0 is stale data, not a member's choice", () => {
  const core = (restSec: number, extra: Partial<SegExercise> = {}): SegExercise => ({
    name: "Side Plank",
    cues: [],
    logType: "check",
    restSec,
    prTracked: false,
    sets: [{ targetReps: 0, repsLabel: "30s", weight: "", actualReps: "", completed: false }],
    ...extra,
  });
  const seg = (ex: SegExercise[]): Segment => ({
    kind: "exercises",
    id: "core",
    title: "Core",
    subtitle: "",
    durationMin: 0,
    exercises: ex,
  });

  it("fills a saved 0 from the authored counterpart", () => {
    const out = healRests([seg([core(45)])], [seg([core(0)])]);
    expect(out[0].kind === "exercises" && out[0].exercises[0].restSec).toBe(45);
  });

  it("leaves a deliberately shortened rest alone", () => {
    // Spotter's time-trim lowers rest; it can never set it to 0 (restSecOf
    // rejects <= 0), so any positive number is a real decision.
    const out = healRests([seg([core(90)])], [seg([core(45)])]);
    expect(out[0].kind === "exercises" && out[0].exercises[0].restSec).toBe(45);
  });

  it("heals a tap-swapped movement via its authored original", () => {
    const swapped = core(0, { name: "Dead Bug", original: { name: "Side Plank", cues: [], prTracked: false } });
    const out = healRests([seg([core(45)])], [seg([swapped])]);
    expect(out[0].kind === "exercises" && out[0].exercises[0].restSec).toBe(45);
  });

  it("falls back to the core default when the movement has no authored twin", () => {
    const swapped = core(0, { name: "Dead Bug" });
    const out = healRests([seg([])], [seg([swapped])]);
    expect(out[0].kind === "exercises" && out[0].exercises[0].restSec).toBe(CORE_REST_SEC);
  });
});
