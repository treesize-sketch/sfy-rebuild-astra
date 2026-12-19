// programAudit.test.ts — walks EVERY authored classic day (block × tier × week
// × day) through the real pipeline (sliceWeek → parseDay → exercisesToSegments)
// and enforces the invariants that keep the Workout tab trustworthy. Born from
// Derek's Jul 17 QC ("Intensity Technique" ghost exercise, broken Core card):
// 26 days were silently falling back to AI-generated sessions because three
// authoring formats didn't parse. This test makes that class of bug loud.

import { describe, it, expect } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { listDays, sliceDay, sliceWeek } from "./sessionPlan";
import { sourceKeyFor, absWeekFor, type Tier } from "../../tests/classicWeeks";
import { parseDay, liftCount } from "./parseSession";
import { exercisesToSegments, type ClassicExercise } from "./classicSegments";
import { MOBILITY_SECTIONS } from "./mobilityRoutine";
import { classicSegmentsFor } from "./classicDay";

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
    pairSlot: e.pairSlot,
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

// ---------------------------------------------------------------------------
// "Did any lift Derek wrote go missing?"
//
// This has now bitten four times, each time a DIFFERENT parser detail, each time
// found by a member mid-workout rather than by us:
//   2026-08-05  drive block — a shared-prescription pair ("Hammer Curl + Cable
//               Pushdown — 3×12 / 3×12") dropped the first lift.
//   2026-08-06  push W1 Thu — "Single-Leg Lateral Raise ★ 3×12–15 + DB Biceps
//               Curl 3×12–15" collapsed into one card; the curl (which carried
//               the week's high-rep PR) survived only as cue text.
//   2026-08-07  push W1 Sat — an em dash inside a NOTE cut the line, and the
//               half holding Single-Leg Hyperextension was thrown away.
//   2026-08-07  pull/efficient W2–W4 — same em-dash bug, three more Pull-Ups.
//
// So this stops being a per-bug patch and becomes a standing invariant. The
// extraction below is written from the raw markdown WITHOUT calling any of the
// parser's own helpers — if it shared splitLifts() it would share its bugs.
// A member can only log what became a row, so the comparison is against the
// rendered SEGMENTS, not the intermediate parse.

/** Split on " + " that sits outside any parenthetical. */
function topLevelPlus(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (depth === 0 && c === "+" && s[k - 1] === " " && s[k + 1] === " ") {
      out.push(s.slice(start, k));
      start = k + 1;
    }
  }
  out.push(s.slice(start));
  return out;
}

/** A prescription token: "3×12", "3×30s", "3×AMRAP", "3×max reps". */
const PRICED = /\d+\s*[×x]\s*\(?(?:\d|max|amrap)/i;

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Names a SLOT, not a movement — either a bare slot word, or anything ending
 * in "Superset" ("Vertical Superset", "Isolation Superset", "Superset 2"). */
const SLOT_WORD =
  /^(?:ss\s*\d*|closing|finisher|primer|light primer|power|heavy power|light power|primary|strength|secondary|accessory|isolation|vertical|horizontal|carry|core|holds|resistance|power\+core)$|superset\s*\d*$/i;

const LABEL_PREFIX =
  /^(?:[A-Z]\d?|primary|secondary|power|core|carry|holds|primer|accessory|isolation|finisher|closing|resistance|vertical|horizontal|superset\s*\d*|ss\s*\d*)\s*[.:]\s*/i;

const tidySeg = (s: string) =>
  s
    .replace(/^\s*[-*]\s*/, "")
    .replace(/^\s*\d+[a-z]?[.)]\s*/i, "")
    .replace(LABEL_PREFIX, "")
    .replace(/[★☆✦✓✔✗🎯]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Does this fragment read like a movement name rather than a note, a target,
 * or a sentence? Movement names are Title Case, short, and never contain "the"
 * — decision-log bullets ("Hinge added to the single-leg slot") do. */
function isMovementShaped(s: string): boolean {
  return (
    s.length >= 3 &&
    // Title Case. A fragment that OPENS with a number is a dose continuation
    // ("… 2×35s + 10/side · Ab Wheel"), never a movement name.
    /^[A-Z]/.test(s) &&
    s.split(" ").length <= 6 &&
    !SLOT_WORD.test(s) &&
    !/\bthe\b/i.test(s) &&
    !/^\d+\s*RM\b|\b(?:TEST|RETEST|PR|BONUS|deload)\b/i.test(s) &&
    (s.match(/\(/g) || []).length === (s.match(/\)/g) || []).length
  );
}

/** The movement name in one authored chunk, or "" when the chunk is prose.
 *
 * Derek BOLDS the movement, so the bold span wins when it holds one. When it
 * holds only a slot ("**D. Superset**", "**F. Carry (3 min)**", or the bare
 * "**F.**"), fall back to reading the segments: a chunk is "<label> — <Movement>
 * <prescription> <note>", and both labels AND trailing qualifiers ("Box Jump —
 * light, 2×4") are separated by " — ", so take the LAST movement-shaped one. */
function movementIn(chunk: string): string {
  // Only a bold BEFORE the prescription can be the name — one after it is a
  // target tag ("— **PR baseline**", "— **8RM RETEST 🔥**"), the same rule the
  // parser itself follows.
  const boldHead = chunk.split(PRICED)[0];
  const bold = boldHead.match(/\*\*(.+?)\*\*/);
  if (bold && !/:\s*$/.test(bold[1])) {
    const inner = tidySeg(bold[1].replace(/\([^)]*\)/g, " ")).replace(/\s*[—–:]\s*$/, "");
    // "**Bench — 5RM TEST**", "**Deadlift — 8RM RETEST 🔥**": the tail is the
    // week's target, not the movement. Take the last part that isn't one.
    const named = inner.split(/\s[—–]\s/).map(tidySeg).filter(isMovementShaped);
    if (named.length) return named[named.length - 1];
  }
  const head = boldHead.replace(/\*\*/g, "").replace(/\([^)]*\)/g, " ");
  const named = head.split(/\s[—–]\s|:\s/).map(tidySeg).filter(isMovementShaped);
  return named.length ? named[named.length - 1] : "";
}

/** Every movement an authored SLOT line puts in front of the member.
 *
 * Top-level lines only. The detailed week-1 format writes the real names on the
 * numbered slot and repeats them ABBREVIATED on indented sub-bullets ("SL Hyper
 * 3×12/leg" under "SS1: Single-Leg Hyperextension + Leg Extension"), so an
 * indented line is a detail of its parent, not a movement in its own right. */
function authoredLifts(dayText: string): string[] {
  const names: string[] = [];
  for (const raw of dayText.split("\n")) {
    if (/^\s/.test(raw)) continue;
    if (!/^(?:[-*]\s|\d+\.\s|\*\*)/.test(raw)) continue;
    if (/^[>|]/.test(raw)) continue;
    if (/^\*\*(warm|cool)/i.test(raw)) continue;
    // Footer / changelog headings ride on the last day's sliceWeek tail
    // (no next day header). #83's pull_optimal footer bolds
    // "Open question for Derek:" and then mentions "2×10" as volume prose.
    // Bold + a later N×M is the priced-line trigger; the heading is Title
    // Case and movement-shaped. Same class as the italics-are-notes rule —
    // a document heading is not a lift. Do not exception-list the name.
    if (/^\*\*(?:Document status|Open question|Open follow-ups|v\d|Base:)/i.test(raw)) continue;
    // Bold marks NAMES (keep it, markers and all); italic marks NOTES (drop
    // them whole). Derek's notes are full of movement-shaped capitals —
    // "*HEAVY BALLISTIC PRIMARY, PR: SNATCH 8RM/arm*" — and of "+" separators,
    // so reading them as programming is how an audit like this drowns in noise.
    const BOLD = "\u0001";
    const line = raw.replace(/\*\*/g, BOLD).replace(/\*[^*]*\*/g, " ").split(BOLD).join("**");
    const chunks = topLevelPlus(line);
    // Only a line that prices something is a lift line at all. Once it does,
    // EVERY movement-shaped chunk on it counts — a pair may share one trailing
    // prescription ("Hammer Curl + Cable Pushdown — 3×12 / 3×12"), and the
    // unpriced half is exactly the one that went missing in the drive block.
    if (!chunks.some((c) => PRICED.test(c))) continue;
    for (const chunk of chunks) {
      const name = movementIn(chunk);
      if (name) names.push(name);
    }
  }
  return names;
}

/** Everything the member can actually see and log on the finished session. */
function loggableNames(segs: ReturnType<typeof exercisesToSegments>): string[] {
  const out: string[] = [];
  for (const s of segs) {
    if (s.kind === "exercises") out.push(...s.exercises.map((e) => e.name));
    else if (s.kind === "superset") out.push(s.a.name, s.b.name);
    else if (s.kind === "checklist") out.push(...s.items.map((i) => i.label));
    else if (s.kind === "interval") out.push(s.title);
  }
  return out;
}

it.each([
  ["1. **SS2:** Hammer Curl + Cable Pushdown — 3×12 / 3×12", ["Hammer Curl", "Cable Pushdown"]],
  ["2. **Superset 1** (coil + mobile): Rotational Cable Row 3×12/side (*coil lead + back*) · Step-Up 3×10/leg. 60s.", ["Rotational Cable Row", "Step-Up"]],
  ["- **D. Superset** *(hip + adductor, lower/lower — saves time)* — Single-Leg Hyperextension 3×12/leg @ RPE 6–7 **(PR baseline)** *(hip-dominant — the missing hinge)* + Lateral Lunge Plate Slide 3×10/side", ["Single-Leg Hyperextension", "Lateral Lunge Plate Slide"]],
  ["- **F.** Rolling DB French Press — 3×10–12 @ RPE 7 *(triceps)*", ["Rolling DB French Press"]],
] as const)("preserves each authored movement through segment assembly: %s", (line, expected) => {
  const segments = classicSegmentsFor(parseDay("## Monday\n" + line));
  expect(segments[0].id).toBe("warmup");
  expect(loggableNames(segments)).toEqual([
    "Easy cardio — 3–5 min (bike, row, or jog)",
    ...MOBILITY_SECTIONS.map(section => section.label),
    ...expected,
  ]);
});

describe("no authored lift may go missing", () => {
  for (const [blockKey, weeks] of CLASSIC) {
    for (const tier of TIERS) {
      it(`${blockKey}/${tier}: every priced movement reaches the member`, () => {
        const src = BLOCK_SOURCES[sourceKeyFor(blockKey, tier)!];
        const missing: string[] = [];
        for (let w = 1; w <= weeks; w++) {
          const weekText = sliceWeek(src, absWeekFor(blockKey, w));
          for (const d of listDays(weekText)) {
            const dayText = sliceDay(weekText, d.id);
            const shown = loggableNames(exercisesToSegments(toClassic(parseDay(dayText)))).map(norm);
            for (const want of authoredLifts(dayText)) {
              const k = norm(want);
              if (shown.some((s) => s === k || s.startsWith(k) || k.startsWith(s))) continue;
              missing.push(`wk${w} d${d.id}: "${want}"  [shown: ${shown.join(" | ")}]`);
            }
          }
        }
        expect(
          missing,
          `${blockKey}/${tier}: authored movements that never reached the member`
        ).toEqual([]);
      });
    }
  }
});

describe("program audit — every authored day, real pipeline", () => {
  for (const [blockKey, weeks] of CLASSIC) {
    for (const tier of TIERS) {
      it(`${blockKey}/${tier}: all weeks parse and convert cleanly`, () => {
        const src = BLOCK_SOURCES[sourceKeyFor(blockKey, tier)!];
        expect(src, `${blockKey}/${tier} source`).toBeTruthy();

        for (let w = 1; w <= weeks; w++) {
          const weekText = sliceWeek(src, absWeekFor(blockKey, w));
          const days = listDays(weekText);
          expect(days.length, `${blockKey}/${tier} wk${w} day count`).toBeGreaterThan(0);

          for (const d of days) {
            const tag = `${blockKey}/${tier} wk${w} d${d.id} "${d.label.slice(0, 30)}"`;
            const parsed = parseDay(sliceDay(weekText, d.id));

            // 1) NEVER fall back to AI-generated sessions — Derek's programming
            // is the product. (Was true for 26 days before Jul 17.)
            expect(liftCount(parsed), `${tag}: enough lifts parsed`).toBeGreaterThanOrEqual(3);

            // 2) No junk pseudo-exercises.
            for (const e of parsed.exercises) {
              expect(e.name.length, `${tag}: name "${e.name}"`).toBeGreaterThanOrEqual(3);
              expect(e.name, `${tag}: junk leaked`).not.toMatch(/intensity|technique|item \d|optional|deload/i);
              // 2b) No SECTION-LABEL fragment may survive as an exercise name.
              // "**Superset 1** (coil + mobile): A · B" used to split on the "+"
              // inside the label and render the exercise "mobile): Cable
              // Woodchop" to live members (2026-07-26). An exercise name is a
              // movement — it never contains ":" or an unbalanced ")".
              expect(e.name, `${tag}: label fragment leaked as an exercise`).not.toMatch(
                /:|^\s*(mobile|stationary|coil)\b/i
              );
              const opens = (e.name.match(/\(/g) || []).length;
              const closes = (e.name.match(/\)/g) || []).length;
              expect(opens, `${tag}: unbalanced parens in "${e.name}"`).toBe(closes);
            }

            // 3) Converted segments are renderable and safe.
            const segs = exercisesToSegments(toClassic(parsed));
            expect(loggableNames(classicSegmentsFor(parsed)), tag).toEqual(loggableNames(segs));
            const warmup = segs.find((s) => s.id === "warmup");
            expect(warmup?.kind, `${tag}: warmup present`).toBe("checklist");
            if (warmup?.kind === "checklist") {
              // The standard mobility routine is on EVERY day.
              for (const m of MOBILITY_SECTIONS) {
                expect(warmup.items.some((i) => i.label === m.label), `${tag}: mobility "${m.label}"`).toBe(true);
              }
            }
            for (const s of segs) {
              if (s.kind === "exercises") {
                expect(s.exercises.length, `${tag}: empty segment`).toBeGreaterThan(0);
                for (const ex of s.exercises) {
                  if (ex.logType === "weights") {
                    expect(ex.restSec, `${tag}: rest for "${ex.name}"`).toBeGreaterThan(0);
                  }
                  // Banded work is never PR-tracked (HIGH_REP_PR_SPEC).
                  if (/\bband(ed)?\b/i.test(ex.name)) expect(ex.prTracked, `${tag}: band PR "${ex.name}"`).toBeFalsy();
                }
              }
              if (s.kind === "superset") {
                expect(s.a.sets.length, tag).toBe(s.b.sets.length);
                expect(s.rounds, tag).toBe(s.a.sets.length);
                expect(s.a.sets.length, `${tag}: superset A sets`).toBeGreaterThan(0);
                expect(s.b.sets.length, `${tag}: superset B sets`).toBeGreaterThan(0);
              }
            }

            // 4) PR tracking stays focused (baseline weeks legitimately run 5).
            const prCount = parsed.exercises.filter((e) => e.prTracked).length;
            expect(prCount, `${tag}: PR-tracked count`).toBeLessThanOrEqual(6);
          }
        }
      });
    }
  }
});

// A bold lift line whose name is simply long must still become a row. The
// 42-character ceiling dropped "VO2 Benchmark: Cooper 12-Minute Run or Walk"
// (43 characters) and the priced-movement walk above never saw it: that line
// is not in the embedded blocks, and a name of seven words with a colon in
// the middle is not what isMovementShaped keeps. This check is the ceiling
// itself. A sentence (clause punctuation, or the word "the") is still not a
// lift — that is the glossary the ceiling used to catch, and widening the
// check to every bold would fail on slot labels the parser correctly renames.
function boldName(span: string): string {
  return span
    .replace(/^[A-Z]\d?\s*[.:]\s*/, "")
    .replace(/^(?:Light Power|Heavy Power|Power|Primary|Primer|Light Primer)\s*[—-]\s*/i, "")
    .replace(/[★☆✦✓✔✗🎯]/g, " ")
    .replace(/\s+[—–]\s+.*$/, "")
    .replace(/\(.*$/, "")
    .replace(/\s+/g, " ")
    .replace(/[\s—–·:,]+$/, "")
    .trim();
}

function longBoldLifts(dayText: string): string[] {
  const names: string[] = [];
  for (const raw of dayText.split("\n")) {
    if (/^\s/.test(raw)) continue;
    if (!PRICED.test(raw)) continue;
    const head = raw.split(PRICED)[0];
    for (const m of head.matchAll(/\*\*([^*]+)\*\*/g)) {
      const name = boldName(m[1]);
      if (name.length <= 42) continue;
      if (/[,=;?.!]/.test(name) || /\bthe\b/i.test(name)) continue;
      names.push(name);
    }
  }
  return names;
}

describe("a long bold lift name still reaches the member", () => {
  const COOPER = "**B. VO2 Benchmark: Cooper 12-Minute Run or Walk** — 1×12 min";
  const COOPER_NAME = "VO2 Benchmark: Cooper 12-Minute Run or Walk";

  it("the Cooper 12-minute line parses to a loggable row with one 12-minute set", () => {
    const day = `### Friday — VO2 Benchmark\n${COOPER}\n`;
    expect(longBoldLifts(day)).toEqual([COOPER_NAME]);
    const parsed = parseDay(day);
    const ex = parsed.exercises.find((e) => e.name === COOPER_NAME);
    expect(ex, "parser dropped the long name").toBeDefined();
    expect(ex!.sets).toBe(1);
    expect(ex!.repsText).toBe("12min");
    const shown = loggableNames(exercisesToSegments(toClassic(parsed))).map(norm);
    const k = norm(COOPER_NAME);
    expect(shown.some((s) => s === k)).toBe(true);
  });

  it("every embedded bold lift longer than 42 characters becomes a row", () => {
    const missing: string[] = [];
    for (const [blockKey, weeks] of CLASSIC) {
      for (const tier of TIERS) {
        const src = BLOCK_SOURCES[sourceKeyFor(blockKey, tier)!];
        for (let w = 1; w <= weeks; w++) {
          const weekText = sliceWeek(src, absWeekFor(blockKey, w));
          for (const d of listDays(weekText)) {
            const dayText = sliceDay(weekText, d.id);
            const want = longBoldLifts(dayText);
            if (!want.length) continue;
            const shown = loggableNames(exercisesToSegments(toClassic(parseDay(dayText)))).map(norm);
            for (const name of want) {
              const k = norm(name);
              if (shown.some((s) => s === k || s.startsWith(k) || k.startsWith(s))) continue;
              missing.push(`${blockKey}/${tier} wk${w} d${d.id}: "${name}"`);
            }
          }
        }
      }
    }
    expect(missing, "authored bold lifts longer than 42 characters that never became a row").toEqual([]);
  });
});
