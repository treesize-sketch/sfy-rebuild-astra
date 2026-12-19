// programLabels.ts — the ONE place position strings are built.
//
// UI wording sweep, PR 1 (2026-10-11). Each screen used to build its own
// "where am I" text from `BLOCKS[].name`, which literally said "Balance Block",
// and the fixes stayed local: WorkoutBrowser kept a private SHORT_NAME map and
// Today stripped the word in todayChrome, while the session header still read
// "Balance Block · Week 4" over "Balance Block … Week 4 of 4" (S17). The name
// is now the plain word at the source (program.ts), and every phase name, week
// label and session title goes through here, so a wording rule lands
// everywhere at once.
//
// Vocabulary (Marcella, Oct 11): drop "block" wherever it's extraneous; when a
// noun is needed, it's a "phase". BlockKey, URL params, Firestore ids and cache
// keys are internal and keep the word: this module is display-only.
//
// Two week systems exist and a screen shows ONE of them:
//   - week in phase: "Week 2 of 4" (Training, the session screen, NEXT UP)
//   - program week:  "Week 21 of 22" (the 22-week map)
// Week 0 and Week 22 are one-week phases with their own names, so they never
// read "Week 1 of 1" or "Week 22 of 22".
//
// Type-only import: program.ts imports this module for positionLabel, so a
// runtime import back would be a cycle.

import type { BlockDef, ProgramPosition } from "./program";
import { dayDuration, dayTitleForDisplay } from "./dashFree";

export const PROGRAM_WEEKS = 22;

/** The phase's display name: "Push", "Balance", "Assessment"… */
export function phaseName(block: Pick<BlockDef, "name">): string {
  return block.name;
}

/** Weeks in a phase (4 for the training phases, 1 for Week 0 / Week 22). */
export function phaseLength(block: Pick<BlockDef, "startWeek" | "endWeek">): number {
  return Math.max(1, block.endWeek - block.startWeek + 1);
}

/**
 * "Week 2 of 4". Empty for a one-week phase (Week 0 / Week 22): "Week 1 of 1"
 * says nothing (S2, S4, S7), so the caller shows the phase name alone.
 */
export function weekInPhaseLabel(weekInPhase: number, weeksInPhase: number): string {
  const total = Math.max(1, Math.floor(weeksInPhase) || 1);
  if (total <= 1) return "";
  const n = Math.min(total, Math.max(1, Math.floor(weekInPhase) || 1));
  return `Week ${n} of ${total}`;
}

/** The short form for a screen that already shows the phase length: "Week 2". */
export function weekShortLabel(week: number): string {
  return `Week ${clampWeek(week)}`;
}

/**
 * "Week 21 of 22", the absolute position in the cycle. Week 0 and Week 22
 * use their own names. Belongs on the 22-week map only (plan rule), never on
 * the same screen as a week-in-phase label.
 */
export function programWeekLabel(week: number): string {
  const n = clampWeek(week);
  if (n === 0) return "Assessment week";
  if (n >= PROGRAM_WEEKS) return "Retest week";
  return `Week ${n} of ${PROGRAM_WEEKS}`;
}

/** "Push · Week 2 of 22", or the special week's name on Week 0 / Week 22. */
export function programPositionLabel(pos: Pick<ProgramPosition, "week" | "block">): string {
  const n = clampWeek(pos.week);
  if (n === 0 || n >= PROGRAM_WEEKS) return programWeekLabel(n);
  return `${phaseName(pos.block)} · ${programWeekLabel(n)}`;
}

/**
 * The phase as it reads inside a sentence: "1 day left in Balance". The two
 * one-week phases read as weeks ("in retest week"), because "in Retest &
 * Celebration" is a heading, not something a person says.
 */
export function phaseInSentence(block: Pick<BlockDef, "key" | "name">): string {
  if (block.key === "retest") return "retest week";
  if (block.key === "assessment") return "assessment week";
  return phaseName(block);
}

/** "1 day left in Balance" / "18 days left in Balance". */
export function daysLeftInPhaseLabel(days: number, block: Pick<BlockDef, "key" | "name">): string {
  const n = Math.max(0, Math.floor(days) || 0);
  return `${n} ${n === 1 ? "day" : "days"} left in ${phaseInSentence(block)}`;
}

/**
 * "About 44 min" from a day heading that carries its length ("· 44 min",
 * "(~58 min)"), else from the day's text; empty when neither states it. The
 * length used to ride in the title; now it is the session subtitle and the
 * one line under Today's NEXT UP title.
 */
export function sessionDurationLabel(raw: string | null | undefined, dayText?: string | null): string {
  const d = raw ? dayDuration(raw) : null;
  if (d) return `About ${d.replace(/^~/, "")}`;
  // Some files state it in the day body instead: "**Session ~43 min**"
  // (Balance Efficient, every day).
  const body = dayText?.match(/\bSession\s+~?\s*(\d+)\s*min\b/i);
  return body ? `About ${body[1]} min` : "";
}

const WEEKDAY_NAME = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i;

// Short capitals that are names, not shouting. Everything else written in
// capitals (three letters or more) is sentence-cased.
const ACRONYMS = new Set(["PR", "PRS", "DB", "SA", "SL", "KB", "OHP", "RDL", "RM", "RPE", "HIIT", "LISS", "AMRAP", "EMOM", "TRX", "BANA"]);

/**
 * A day heading as a member reads it: "Day: plain focus". Built on
 * dayTitleForDisplay (#174/#176, which drops the minutes, "Session A" and
 * the authored dashes), then:
 *   - "SESSION 3 (Friday)" on its own reads "Friday"; "WEEK 21 — …" keeps only the day.
 *   - A focus written wholly in brackets moves after the colon:
 *     "Wednesday (Suitcase DL 4RM RETEST)" → "Wednesday: …".
 *   - Test jargon becomes plain words: "4RM RETEST" / "8RM MAX" / "TEST" → "test",
 *     "DL" → "deadlift".
 *   - "Block" is dropped after a phase name and is otherwise a "phase".
 *   - Shouted headings are sentence-cased ("BENCHMARK ASSESSMENT" → "benchmark assessment").
 * Derek's headings stay as authored in BLOCK_SOURCES; only the display changes.
 * Pinned against every authored heading in programLabels.test.ts.
 */
export function sessionDisplayTitle(raw: string): string {
  if (!raw) return raw;
  let t = raw
    .replace(/\*+/g, "")
    .trim()
    .replace(/^session\s+\w+\s*\(\s*([A-Za-z]+)\s*\)\s*$/i, (m, d: string) => (WEEKDAY_NAME.test(d) ? d : m));
  t = dayTitleForDisplay(t);
  t = unwrapBracketedFocus(t);
  t = t
    .replace(/\b\d+RM\s+(?:RETEST|TEST|MAX)\b/gi, "test")
    .replace(/\bRETEST\b/gi, "test")
    .replace(/\bTEST\b/g, "test")
    .replace(/\bDL\b/g, "deadlift")
    .replace(/\b(Push|Pull|Engine|Drive|Balance)\s+block\b/gi, "$1")
    .replace(/\bblock\b/gi, (w) => (w === "BLOCK" ? "PHASE" : w[0] === "B" ? "Phase" : "phase"))
    .replace(/\b[A-Z][A-Z'-]{2,}\b/g, (w) => (ACRONYMS.has(w) ? w : w.toLowerCase()));
  // The focus starts with a capital, after the day's colon or at the start.
  t = t.replace(/^([A-Za-z]+:\s*)?([a-z])/, (_m, day: string | undefined, c: string) => `${day ?? ""}${c.toUpperCase()}`);
  return t.replace(/\s{2,}/g, " ").trim();
}

/** "Monday (A, B)" → "Monday: A, B" when the bracket holds the whole focus. */
function unwrapBracketedFocus(t: string): string {
  const m = t.match(/^([A-Za-z]+)\s*\((.*)\)$/);
  if (!m || !WEEKDAY_NAME.test(m[1])) return t;
  let depth = 0;
  for (const ch of m[2]) {
    if (ch === "(") depth++;
    if (ch === ")" && --depth < 0) return t; // the opening bracket closed early
  }
  return depth === 0 ? `${m[1]}: ${m[2].trim()}` : t;
}

function clampWeek(week: number): number {
  return Number.isFinite(week) ? Math.max(0, Math.min(PROGRAM_WEEKS, Math.floor(week))) : 0;
}
