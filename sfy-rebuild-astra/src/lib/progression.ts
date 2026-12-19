// progression.ts — pure logic for the Workout tab hierarchy (blocks → weeks → days).
//
// Unlocking is completion-based with date as the initial placement:
//   • Where the calendar has already carried you (getProgramPosition) is unlocked.
//   • Finishing a block (added to completedBlocks) unlocks the NEXT block early.
//   • Anything past that is locked — but a locked tap can always be overridden
//     explicitly in the UI (this module just reports the lock; it never blocks).
//
// Kept free of React / Firestore so it can be unit-tested in isolation.

import { BLOCKS, type BlockDef, type BlockKey, type ProgramPosition } from "./program";

export type BlockState = "complete" | "current" | "unlocked" | "locked";
export type WeekState = "complete" | "current" | "unlocked" | "locked";

/** Number of programmed weeks a block contains (training + engine = 4, book-ends = 1). */
export function weeksInBlock(block: BlockDef): number {
  if (block.key === "assessment" || block.key === "retest") return 1;
  return Math.max(1, block.endWeek - block.startWeek + 1);
}

function idxOf(key: BlockKey): number {
  return BLOCKS.findIndex((b) => b.key === key);
}

/**
 * Where does a block sit for this user right now?
 *  - complete: explicitly finished (in completedBlocks)
 *  - current:  the block the calendar has them in
 *  - unlocked: reachable — a past block, or a future block whose predecessor is complete
 *  - locked:   still ahead, predecessor not finished
 */
export function blockState(
  block: BlockDef,
  pos: ProgramPosition,
  completedBlocks: readonly BlockKey[] = []
): BlockState {
  if (completedBlocks.includes(block.key)) return "complete";

  const idx = idxOf(block.key);
  const curIdx = idxOf(pos.block.key);

  if (idx === curIdx) return "current";
  if (idx < curIdx) return "unlocked"; // calendar already carried them past it

  // Future block: unlocked only if the immediately preceding block is finished.
  const prevKey = idx > 0 ? BLOCKS[idx - 1].key : null;
  if (prevKey && completedBlocks.includes(prevKey)) return "unlocked";
  return "locked";
}

/** State of one week (1-based) inside a block. */
export function weekState(
  block: BlockDef,
  weekInBlock: number,
  pos: ProgramPosition,
  completedBlocks: readonly BlockKey[] = []
): WeekState {
  const bs = blockState(block, pos, completedBlocks);
  if (bs === "complete") return "complete";
  if (bs === "locked") return "locked";
  if (bs === "unlocked") return "unlocked"; // a reachable (past/early-unlocked) block → all weeks open

  // Current block: gate week-by-week off the calendar position.
  if (weekInBlock < pos.weekInBlock) return "unlocked";
  if (weekInBlock === pos.weekInBlock) return "current";
  return "locked";
}

/** Convenience: is this state one the user can enter without an override prompt? */
export function isEnterable(state: BlockState | WeekState): boolean {
  return state !== "locked";
}

/** The phase descriptor shown on a week card (intensity / focus). */
const WEEK_PHASE: Record<number, string> = {
  // Short enough that "Intro · light · 3×" stays one line on a phone, like
  // its sibling weeks (CLAUDE.md UI rule 10; wrapped in S13).
  1: "Intro · light",
  2: "Build · weights climb",
  3: "Intensity · heavy",
  4: "Peak · test & PRs",
};

/** Derek's on-ramp week headers (programs/v2-timed/*_onramp_*.md). The main
 * program's "Intensity · heavy" and "Peak · test & PRs" describe barbell
 * testing weeks these files do not have. */
const ONRAMP_WEEK_PHASE: Record<number, string> = {
  1: "Learn",
  2: "75% effort",
  3: "90% effort",
  4: "Best set",
};

export function weekPhaseLabel(block: BlockDef, weekInBlock: number, onRamp = false): string {
  if (block.key === "assessment") return "Baselines";
  if (block.key === "retest") return "Re-test";
  if (onRamp && (block.key === "push" || block.key === "pull")) {
    return ONRAMP_WEEK_PHASE[weekInBlock] || "";
  }
  if (block.key === "engine") return ["Base", "Build", "Threshold", "Peak"][weekInBlock - 1] || "";
  return WEEK_PHASE[weekInBlock] || "";
}

/**
 * The next block after `key` in canonical order, or null at the end.
 * Used by the "mark block complete → unlock next" affordance.
 */
export function nextBlockKey(key: BlockKey): BlockKey | null {
  const idx = idxOf(key);
  if (idx < 0 || idx >= BLOCKS.length - 1) return null;
  return BLOCKS[idx + 1].key;
}

// ---------------------------------------------------------------------------
// Completion-based "Next up" pointer (Home card).
//
// The calendar (getProgramPosition) says where the START DATE has carried the
// user; it knows nothing about what they've actually logged. Derek's rule:
// the next listed training day is whichever immediately follows the LAST
// COMPLETED workout day. So the Home card derives its target from saved
// session docs and only falls back to the calendar when nothing is logged yet.
// ---------------------------------------------------------------------------

export interface NextDayPointer {
  blockKey: BlockKey;
  weekInBlock: number; // 1-based
  dayId: number;       // 0-based
}

/** Parse a session doc id (`week{abs}_{block}_d{day}`) → program coordinates. */
export function parseSessionId(
  id: string
): { absWeek: number; blockKey: BlockKey; dayId: number } | null {
  const m = /^week(\d+)_([a-z]+)_d(\d+)$/.exec(id);
  if (!m) return null;
  const blockKey = m[2] as BlockKey;
  if (!BLOCKS.some((b) => b.key === blockKey)) return null;
  return { absWeek: Number(m[1]), blockKey, dayId: Number(m[3]) };
}

/**
 * The day immediately after the last completed session, skipping any days
 * that are ALSO already complete (out-of-order logging). Returns null when
 * nothing is completed (caller falls back to the calendar) or when the
 * program is exhausted.
 *
 * `daysPerWeekOf` lets the caller supply the real days-per-week for a block
 * (tier-dependent); it defaults to 3.
 */
/**
 * The next session INSIDE the block the calendar has the member in.
 *
 * Derek's rule — "next up is the day after the last completed one" — is scoped
 * to the block the member is actually training. `nextUncompletedDay` below
 * walks the whole 22-week program from the last logged day and never consults
 * the calendar at all, so a member who moved blocks kept being handed sessions
 * from the block they left: Home said "Push Block · Week 1 · Friday" to someone
 * the Switch panel had just put in Pull (beta pass 3, 2026-07-31). Worse, the
 * pointer was unreachable from the UI — Switch rewrites `programStartDate`,
 * which that path doesn't read.
 *
 * The split that fixes it: **the calendar owns the BLOCK, completion owns the
 * DAY within it.** Walks from (fromWeekInBlock, day 0) to the end of the block
 * and returns the first day with no completed work. Returns null when the rest
 * of the block is already done — the caller decides whether to roll onward.
 */
export function nextDayInBlock(
  completedIds: ReadonlySet<string>,
  blockKey: BlockKey,
  fromWeekInBlock: number,
  daysPerWeek: number
): NextDayPointer | null {
  const block = BLOCKS.find((b) => b.key === blockKey);
  if (!block) return null;
  const lastWeek = weeksInBlock(block);
  const start = Math.min(Math.max(1, fromWeekInBlock), lastWeek);
  const dpw = Math.max(1, daysPerWeek);
  for (let w = start; w <= lastWeek; w++) {
    const absWeek = block.startWeek + w - 1;
    for (let d = 0; d < dpw; d++) {
      if (!completedIds.has(`week${absWeek}_${blockKey}_d${d}`)) {
        return { blockKey, weekInBlock: w, dayId: d };
      }
    }
  }
  return null;
}

export function nextUncompletedDay(
  completedIds: ReadonlySet<string>,
  daysPerWeekOf: (blockKey: BlockKey) => number = () => 3
): NextDayPointer | null {
  // Locate the LAST completed day in program order.
  let last: { blockIdx: number; weekInBlock: number; dayId: number } | null = null;
  for (const id of completedIds) {
    const p = parseSessionId(id);
    if (!p) continue;
    const blockIdx = idxOf(p.blockKey);
    if (blockIdx < 0) continue;
    const block = BLOCKS[blockIdx];
    const weekInBlock = Math.max(1, Math.min(weeksInBlock(block), p.absWeek - block.startWeek + 1));
    const cand = { blockIdx, weekInBlock, dayId: p.dayId };
    if (
      !last ||
      cand.blockIdx > last.blockIdx ||
      (cand.blockIdx === last.blockIdx &&
        (cand.weekInBlock > last.weekInBlock ||
          (cand.weekInBlock === last.weekInBlock && cand.dayId > last.dayId)))
    ) {
      last = cand;
    }
  }
  if (!last) return null;

  // Walk forward one day at a time until we hit a day that isn't logged.
  let { blockIdx, weekInBlock, dayId } = last;
  for (let guard = 0; guard < 200; guard++) {
    dayId++;
    let block = BLOCKS[blockIdx];
    if (dayId >= daysPerWeekOf(block.key)) {
      dayId = 0;
      weekInBlock++;
      if (weekInBlock > weeksInBlock(block)) {
        weekInBlock = 1;
        blockIdx++;
        if (blockIdx >= BLOCKS.length) return null; // program done
        block = BLOCKS[blockIdx];
      }
    }
    const b = BLOCKS[blockIdx];
    const absWeek = b.startWeek + weekInBlock - 1;
    const id = `week${absWeek}_${b.key}_d${dayId}`;
    if (!completedIds.has(id)) return { blockKey: b.key, weekInBlock, dayId };
  }
  return null;
}

// ---------------------------------------------------------------------------
// C-progress (REVIEW.md, Derek 2026-10-20): the program moves only when the
// member finishes work. The calendar never skips an unfinished week.
//
// The member's place is the stored cursor (program.ts `cursorWeekFor`). Next Up
// is the day after the last finished day AT OR AFTER that place; a finished day
// before it (left over from before a Change) does not count. With nothing
// finished there, it is Day 1 of the place's week. The calendar is never read.
// ---------------------------------------------------------------------------

/** Absolute weeks a member trains in, in order. Week 0 lives on /longevity and
 * week 13 belongs to no block, so neither is ever Next Up. */
const TRAINING_WEEKS: readonly number[] = (() => {
  const out: number[] = [];
  for (let w = 1; w <= 22; w++) {
    if (BLOCKS.some((b) => b.key !== "assessment" && w >= b.startWeek && w <= b.endWeek)) out.push(w);
  }
  return out;
})();

function pointerAt(absWeek: number, dayId: number): NextDayPointer {
  const block = BLOCKS.find((b) => b.key !== "assessment" && absWeek >= b.startWeek && absWeek <= b.endWeek)!;
  return { blockKey: block.key, weekInBlock: absWeek - block.startWeek + 1, dayId };
}

export interface ProgressPlace {
  /** The week the member is on: the pointer's week, 0 before any work, 23 when Week 22 is done. */
  absWeek: number;
  /** Next Up. Null once Week 22 is finished (the cycle restart takes over). */
  pointer: NextDayPointer | null;
  /** The last finished day that counted, if any (callers fetch its real day count). */
  last: { absWeek: number; blockKey: BlockKey; dayId: number } | null;
}

export function nextUpFromProgress(input: {
  cursorWeek: number;
  finishedIds: Iterable<string>;
  /** Days in a given absolute week. Only the last finished day's week matters. */
  daysInWeek: (absWeek: number, blockKey: BlockKey) => number;
}): ProgressPlace {
  const floor = Math.max(1, input.cursorWeek);
  let last: ProgressPlace["last"] = null;
  for (const id of input.finishedIds) {
    const p = parseSessionId(id);
    if (!p || p.blockKey === "assessment" || p.absWeek < floor || !TRAINING_WEEKS.includes(p.absWeek)) continue;
    if (!last || p.absWeek > last.absWeek || (p.absWeek === last.absWeek && p.dayId > last.dayId)) last = p;
  }

  const firstWeekFrom = (w: number): number | null => TRAINING_WEEKS.find((t) => t >= w) ?? null;

  if (!last) {
    if (input.cursorWeek <= 0) return { absWeek: 0, pointer: pointerAt(1, 0), last: null };
    const w = firstWeekFrom(input.cursorWeek);
    return w == null ? { absWeek: 23, pointer: null, last: null } : { absWeek: w, pointer: pointerAt(w, 0), last: null };
  }

  const days = Math.max(1, input.daysInWeek(last.absWeek, last.blockKey));
  if (last.dayId + 1 < days) {
    return { absWeek: last.absWeek, pointer: pointerAt(last.absWeek, last.dayId + 1), last };
  }
  const w = firstWeekFrom(last.absWeek + 1);
  return w == null ? { absWeek: 23, pointer: null, last } : { absWeek: w, pointer: pointerAt(w, 0), last };
}
