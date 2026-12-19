// sessionArchive.ts — shelve a program jump's old session docs.
//
// Session logs are keyed by position only: `week{abs}_{block}_d{day}`
// (workout/page.tsx). Home's Change rewrote `programStartDate` and left those
// docs where they were, so a jump back to Push week 1 treated the previous
// pass as this one. Home skipped ahead, the block grid marked old days done,
// and the Workout tab overlaid the old numbers.
//
// Before the date moves, every finished session whose absolute week is at or
// after the new week is copied to `workouts/{uid}/sessionHistory/{id}__{ISO}`
// with `supersededAt`, then the live doc is deleted. The date write shares
// that batch. Earlier weeks stay. A half-logged session stays. Confirming the
// week they are already on writes nothing. Nothing is dropped: an id that is
// not a program position stays in `sessions`.
//
// Restarting at week 1 after week 22 is the same cut (absolute week 1).
// Completion readers keep querying `sessions` only. "Last time" reads
// `sessionHistory` as well (lastSetsStore.ts).

import type { BlockKey } from "./program";
import { parseSessionId } from "./progression";
import { isSessionInProgress } from "./sessionDone";
import { absWeekFor } from "./sessionPlan";
import { CYCLE_DONE_WEEK, cursorWeekFor, cycleRestartCalendarWeek, cycleRestartDue, rawProgramWeek } from "./program";

/** A Week 22 day still being logged holds the restart this long past week 22. */
export const RESTART_GRACE_WEEKS = 1;

/**
 * Should the cycle restart go ahead, judged from what is in Firestore now
 * (not from the tab's copy of the profile)?
 *   - "stale": the stored start date is no longer past Week 22. Another tab or
 *     device already restarted; doing it again would shelve the new cycle.
 *   - "retest_in_progress": a Week 22 day is half-logged and the grace week
 *     has not run out. Let them finish the retest first.
 */
export function cycleRestartGate(input: {
  storedProgramStartDate: string | null | undefined;
  /** C-progress: the stored place. When it is a real week it decides, not the calendar. */
  storedCursorWeek?: number | null;
  docs: readonly StoredSessionDoc[];
  now: Date;
  /** Saved on-ramp membership. Absent keeps the standard calendar. */
  onRamp?: boolean;
  retestFollowsShift?: boolean;
}): "go" | "stale" | "retest_in_progress" {
  const start = input.storedProgramStartDate ?? undefined;
  const onRamp = input.onRamp === true;
  const storedCursor = input.storedCursorWeek;
  const cursorKnown =
    typeof storedCursor === "number" &&
    Number.isInteger(storedCursor) &&
    storedCursor >= 0 &&
    storedCursor <= CYCLE_DONE_WEEK;
  if (cursorKnown) {
    const place = cursorWeekFor(
      { programStartDate: start, programCursorWeek: storedCursor, onRamp },
      input.now,
    );
    // A stored place below 23 has not finished the retest. The calendar must
    // not restart them over unfinished weeks.
    if (place < CYCLE_DONE_WEEK) return "stale";
    // Place 23 still waits while any Week 22 day is open.
    const retestOpen = input.docs.some((d) => {
      const p = d?.id ? parseSessionId(d.id) : null;
      return p?.absWeek === 22 && isSessionInProgress(d.data);
    });
    if (retestOpen) return "retest_in_progress";
    return "go";
  }
  if (!cycleRestartDue(start, input.now, onRamp, input.retestFollowsShift)) return "stale";
  const weeks = rawProgramWeek(start, input.now) ?? 0;
  const dueWeek = cycleRestartCalendarWeek(onRamp, input.retestFollowsShift);
  if (weeks < dueWeek + RESTART_GRACE_WEEKS) {
    const retestOpen = input.docs.some((d) => {
      const p = d?.id ? parseSessionId(d.id) : null;
      return p?.absWeek === 22 && isSessionInProgress(d.data);
    });
    if (retestOpen) return "retest_in_progress";
  }
  return "go";
}

export const SESSION_HISTORY_COLLECTION = "sessionHistory";

export interface StoredSessionDoc {
  id: string;
  data: Record<string, unknown>;
}

export interface SessionMove {
  fromId: string;
  toId: string;
  /** Every original field, plus `supersededAt`. */
  data: Record<string, unknown>;
}

export interface SessionArchivePlan {
  keep: StoredSessionDoc[];
  moves: SessionMove[];
}

export interface ArchiveWrite {
  op: "set" | "delete";
  collection: "sessions" | "sessionHistory";
  id: string;
  data?: Record<string, unknown>;
}

export interface ProgramJumpCommitInput {
  uid: string;
  absWeek: number;
  supersededAt: string;
  programStartDate: string;
  /** The week Home is on now. Equal to `absWeek` is a no-op. */
  currentAbsWeek?: number;
  /** Cycle restart: half-logged days move too (see PlanSessionArchiveOptions). */
  shelveInProgress?: boolean;
}

export interface ProgramJumpCommitResult {
  movedIds: string[];
  noop: boolean;
}

export interface ProgramJumpDeps {
  uid: string;
  absWeek: number;
  nowMs: number;
  supersededAt: string;
  /** Absolute week already on the calendar. Matching `absWeek` writes nothing. */
  currentAbsWeek?: number;
  /** Cycle restart only. */
  shelveInProgress?: boolean;
  /** Shelf and `programStartDate` together. Throws `JumpCommitError` on failure. */
  commit: (input: ProgramJumpCommitInput) => Promise<ProgramJumpCommitResult>;
  clearSessionCache: (absWeek: number) => void;
  clearLastSets: (uid: string) => void;
  pruneBriefs: () => void;
  /** React state only. The Firestore write already happened inside `commit`. */
  mergeProfileLocal: (programStartDate: string) => void;
  /** Live session ids that actually moved, so an open Workout tab will not write them back. */
  markShelved?: (ids: readonly string[], supersededAt: string) => void;
}

/**
 * The shelf committed and the date did not, or the other way around.
 * `unchanged` is true only when a reload would still show the same place
 * and the same live sessions.
 */
export class JumpCommitError extends Error {
  readonly unchanged: boolean;
  constructor(unchanged: boolean) {
    super(unchanged ? "program-jump-unchanged" : "program-jump-partial");
    this.name = "JumpCommitError";
    this.unchanged = unchanged;
  }
}

export const JUMP_UNCHANGED_MESSAGE =
  "Couldn't save that change. Your place in the program is unchanged.";
export const JUMP_PARTIAL_MESSAGE =
  "Couldn't finish saving that change. Some sessions were set aside, and your place in the program did not move. Try again.";
export const JUMP_TIMEOUT_MESSAGE =
  "Saving is taking too long. Check your connection. Your place updates only if the save finishes.";
export const JUMP_SAVE_TIMEOUT_MS = 20_000;

export type ProgramJumpResult =
  | { ok: true; programStartDate: string; movedIds: string[]; noop: boolean }
  | { ok: false; unchanged: boolean };

/** The sentence Home shows. "Unchanged" is only for a commit that left the data alone. */
export function jumpOutcomeMessage(result: { ok: false; unchanged: boolean } | "timeout"): string {
  if (result === "timeout") return JUMP_TIMEOUT_MESSAGE;
  return result.unchanged ? JUMP_UNCHANGED_MESSAGE : JUMP_PARTIAL_MESSAGE;
}

/** `week1_push_d0__2026-10-08T15:04:05.123Z`. The stamp is not part of the position. */
export function historyDocId(sessionId: string, supersededAt: string): string {
  return `${sessionId}__${supersededAt}`;
}

export interface PlanSessionArchiveOptions {
  /**
   * Absolute week the member is on now. Confirming that same week shelves
   * nothing — including this week's finished and half-logged days.
   */
  currentAbsWeek?: number;
  /**
   * Cycle restart after Week 22: a half-logged day from last cycle moves to
   * history too. Left live, it would sit at the same position in the new
   * cycle and read as this cycle's workout in progress. Change never sets
   * this, so a backward jump still keeps the workout they are in the middle of.
   */
  includeInProgress?: boolean;
}

/**
 * Which live session docs a jump must shelf.
 * `jumpAbsWeek` is the absolute program week Change is about to land on.
 * Docs before that week stay. Unparseable ids stay (never delete what this
 * does not understand). A non-finite week shelves nothing.
 * A session with logged work that is not finished stays put on every jump:
 * a backward move must not hide the workout they are in the middle of.
 */
export function planSessionArchive(
  docs: readonly StoredSessionDoc[],
  jumpAbsWeek: number,
  supersededAt: string,
  options?: PlanSessionArchiveOptions
): SessionArchivePlan {
  if (!Number.isFinite(jumpAbsWeek)) return { keep: [...docs], moves: [] };
  if (
    options &&
    typeof options.currentAbsWeek === "number" &&
    Number.isFinite(options.currentAbsWeek) &&
    options.currentAbsWeek === jumpAbsWeek
  ) {
    return { keep: [...docs], moves: [] };
  }
  const keep: StoredSessionDoc[] = [];
  const moves: SessionMove[] = [];
  for (const entry of docs) {
    const parsed = entry?.id ? parseSessionId(entry.id) : null;
    if (!parsed || parsed.absWeek < jumpAbsWeek || (!options?.includeInProgress && isSessionInProgress(entry.data))) {
      keep.push(entry);
      continue;
    }
    const data =
      entry.data && typeof entry.data === "object" ? { ...entry.data } : {};
    moves.push({
      fromId: entry.id,
      toId: historyDocId(entry.id, supersededAt),
      data: { ...data, supersededAt },
    });
  }
  return { keep, moves };
}

/** Set the history doc, then delete the live one. Each pair must share a batch. */
export function archiveWrites(moves: readonly SessionMove[]): ArchiveWrite[] {
  const writes: ArchiveWrite[] = [];
  for (const move of moves) {
    writes.push({
      op: "set",
      collection: "sessionHistory",
      id: move.toId,
      data: move.data,
    });
    writes.push({ op: "delete", collection: "sessions", id: move.fromId });
  }
  return writes;
}

/**
 * Firestore batches cap at 500 ops. Round down to an even size so a doc's
 * copy and delete are never split across a commit.
 */
export function chunkArchiveWrites(
  writes: readonly ArchiveWrite[],
  batchOps = 500
): ArchiveWrite[][] {
  const size = Math.max(2, batchOps - (batchOps % 2));
  const chunks: ArchiveWrite[][] = [];
  for (let i = 0; i < writes.length; i += size) chunks.push(writes.slice(i, i + size));
  return chunks;
}

/** Firestore allows 500 ops per batch. One of them is the profile write, on the last chunk only. */
export function programJumpBatches(
  writes: readonly ArchiveWrite[]
): { writes: ArchiveWrite[]; includeProfile: boolean }[] {
  if (writes.length + 1 <= 500) return [{ writes: [...writes], includeProfile: true }];
  const chunks = chunkArchiveWrites(writes, 499);
  return chunks.map((chunk, i) => ({
    writes: chunk,
    includeProfile: i === chunks.length - 1,
  }));
}

/** Undo a shelf that committed before the date write failed. Drops `supersededAt`. */
export function rollbackWrites(moves: readonly SessionMove[]): ArchiveWrite[] {
  const writes: ArchiveWrite[] = [];
  for (const move of moves) {
    const data = { ...move.data };
    delete data.supersededAt;
    writes.push({ op: "set", collection: "sessions", id: move.fromId, data });
    writes.push({ op: "delete", collection: "sessionHistory", id: move.toId });
  }
  return writes;
}

export type BlockDayCellStatus = "complete" | "partial" | "skipped" | "upcoming";

/**
 * Grid paint for one day. A session that was moved to history is not a miss:
 * it shows as not started. A week they actually passed with no log is still
 * skipped. A live finished or in-progress doc wins over a history copy.
 */
export function blockDayStatus(input: {
  complete: boolean;
  started: boolean;
  absWeek: number;
  calendarWeek: number;
  shelved: boolean;
}): BlockDayCellStatus {
  if (input.complete) return "complete";
  if (input.started) return "partial";
  if (input.shelved) return "upcoming";
  if (input.absWeek < input.calendarWeek) return "skipped";
  return "upcoming";
}

/** `week5_pull_d0__2026-10-08T…` covers the live id `week5_pull_d0`. */
export function historyCoversSession(historyIds: readonly string[], sessionId: string): boolean {
  const prefix = `${sessionId}__`;
  return historyIds.some((id) => id === sessionId || id.startsWith(prefix));
}

export interface ChangePick {
  /** `pos.week` when the member made this choice. A pick from an older week is ignored. */
  anchorAbsWeek: number;
  block: BlockKey;
  week: number;
}

/**
 * What the Change panel shows. The first render often has no profile yet
 * (week 0 / Assessment). That guess must not be confirmable, and it must not
 * stick after the profile arrives.
 */
export function displayedChangeTarget(input: {
  profileReady: boolean;
  posBlock: BlockKey;
  posWeekInBlock: number;
  posAbsWeek: number;
  pick: ChangePick | null;
}): { ready: boolean; block: BlockKey; week: number; absWeek: number } {
  const week = input.posWeekInBlock || 1;
  if (!input.profileReady) {
    return { ready: false, block: input.posBlock, week, absWeek: input.posAbsWeek };
  }
  if (!input.pick || input.pick.anchorAbsWeek !== input.posAbsWeek) {
    return { ready: true, block: input.posBlock, week, absWeek: input.posAbsWeek };
  }
  return {
    ready: true,
    block: input.pick.block,
    week: input.pick.week,
    absWeek: absWeekFor(input.pick.block, input.pick.week),
  };
}

const SHELVED_PREFIX = "sfy_shelved_";

export function shelvedSessionKey(uid: string, docId: string): string {
  return `${SHELVED_PREFIX}${uid}_${docId}`;
}

/** Remember the live ids a successful jump actually moved. */
export function markShelvedSessions(
  storage: { setItem(key: string, value: string): void },
  uid: string,
  docIds: readonly string[],
  supersededAt: string
): void {
  for (const id of docIds) storage.setItem(shelvedSessionKey(uid, id), supersededAt);
}

export interface SessionOpen {
  docId: string;
  at: number;
}

/**
 * When this visit of the day started. The same visit keeps its stamp, so a
 * tab that was already showing the day cannot write it back after a jump.
 * Home → Workout is a new visit (`prev` is null) and gets `now`, which is
 * after the shelf, so the new pass saves.
 */
export function noteSessionOpen(prev: SessionOpen | null, docId: string, now: number): SessionOpen {
  if (prev && prev.docId === docId) return prev;
  return { docId, at: now };
}

export const SHELVED_SAVE_MESSAGE =
  "Not saved. This page was open before you changed weeks. Open the workout again to log this one.";

/** Shown when a save is refused. Null when the save may go through. */
export function sessionSaveBlockMessage(blocked: boolean): string | null {
  return blocked ? SHELVED_SAVE_MESSAGE : null;
}

/**
 * An open Workout tab loaded this doc before the jump. A save from that tab
 * would recreate the live session the jump just shelved. A visit that started
 * after the shelf (a new mount, or a reload) has a later stamp and may save
 * the new pass.
 */
export function sessionSaveBlocked(
  storage: { getItem(key: string): string | null },
  uid: string,
  docId: string,
  loadedAtMs: number
): boolean {
  const raw = storage.getItem(shelvedSessionKey(uid, docId));
  if (!raw) return false;
  const shelvedAt = Date.parse(raw);
  if (!Number.isFinite(shelvedAt)) return false;
  return shelvedAt > loadedAtMs;
}

/** `sfy_sess_v14_push_w1_d0_efficient_full_gym` — week is the absolute week. */
const SESSION_CACHE_KEY = /^sfy_sess_v\d+_[a-z]+_w(\d+)_d\d+_/;

/** Cache keys whose absolute week is at or after the jump. Other keys stay. */
export function jumpedSessionCacheKeys(keys: Iterable<string>, jumpAbsWeek: number): string[] {
  const drop: string[] = [];
  for (const key of keys) {
    const m = SESSION_CACHE_KEY.exec(key);
    if (m && Number(m[1]) >= jumpAbsWeek) drop.push(key);
  }
  return drop;
}

export function clearJumpedSessionCache(
  storage: { length: number; key(index: number): string | null; removeItem(key: string): void },
  jumpAbsWeek: number
): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key) keys.push(key);
  }
  const drop = jumpedSessionCacheKeys(keys, jumpAbsWeek);
  for (const key of drop) storage.removeItem(key);
  return drop;
}

/** The start date Change already wrote: `now` minus one week per absolute week. */
export function programStartForAbsWeek(absWeek: number, nowMs: number): string {
  return new Date(nowMs - absWeek * 7 * 86400000).toISOString();
}

/**
 * Shelf and move the calendar in one commit. Confirming the week they are
 * already on writes nothing (no re-anchor). Cache clears run only after that
 * commit, so a failure does not throw away a session the member still has.
 * `unchanged` is true only when the commit (or its rollback) left live
 * sessions and the date where they were.
 */
export async function runProgramJump(deps: ProgramJumpDeps): Promise<ProgramJumpResult> {
  if (
    typeof deps.currentAbsWeek === "number" &&
    Number.isFinite(deps.currentAbsWeek) &&
    deps.currentAbsWeek === deps.absWeek
  ) {
    return { ok: true, programStartDate: "", movedIds: [], noop: true };
  }
  const programStartDate = programStartForAbsWeek(deps.absWeek, deps.nowMs);
  let committed: ProgramJumpCommitResult;
  try {
    committed = await deps.commit({
      uid: deps.uid,
      absWeek: deps.absWeek,
      supersededAt: deps.supersededAt,
      programStartDate,
      currentAbsWeek: deps.currentAbsWeek,
      ...(deps.shelveInProgress ? { shelveInProgress: true } : {}),
    });
  } catch (err) {
    const unchanged = err instanceof JumpCommitError ? err.unchanged : true;
    return { ok: false, unchanged };
  }
  if (committed.noop) {
    return { ok: true, programStartDate: "", movedIds: [], noop: true };
  }
  try {
    deps.markShelved?.(committed.movedIds, deps.supersededAt);
  } catch {
    /* private mode */
  }
  try {
    deps.clearSessionCache(deps.absWeek);
  } catch {
    /* private mode / disabled storage */
  }
  try {
    deps.clearLastSets(deps.uid);
  } catch {
    /* ignore */
  }
  try {
    deps.pruneBriefs();
  } catch {
    /* ignore */
  }
  try {
    deps.mergeProfileLocal(programStartDate);
  } catch {
    /* The date is already in Firestore. A local merge miss heals on reload. */
  }
  return { ok: true, programStartDate, movedIds: committed.movedIds, noop: false };
}
