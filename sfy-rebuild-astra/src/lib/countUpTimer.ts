// countUpTimer.ts — pure clock for a count-up timer with a hard cap.
//
// Shared by the balance widget (60s) and, later, the dead hang (120s, one
// try). No React and no audio here: the component owns the chime. The clock
// is a pair of timestamps so a phone sleeping in a pocket cannot drift the
// cap — the same rule RestTimer uses.

/** Elapsed time since `startedAtMs`, capped. Tenths are rounded; landing on
 * the cap by that rounding counts as the cap, not as a tenth under it. */
export function readCountUp(
  startedAtMs: number,
  nowMs: number,
  capSec: number
): { seconds: number; capped: boolean } {
  if (!(capSec > 0) || !Number.isFinite(capSec)) return { seconds: 0, capped: true };
  const raw = (nowMs - startedAtMs) / 1000;
  if (!Number.isFinite(raw) || raw <= 0) return { seconds: 0, capped: false };
  if (raw >= capSec) return { seconds: capSec, capped: true };
  const rounded = Math.round(raw * 10) / 10;
  if (rounded >= capSec) return { seconds: capSec, capped: true };
  return { seconds: rounded, capped: false };
}

/** Clock face. Always one decimal so 9.9 → 10.0 does not jump width. */
export function formatClockSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0.0";
  return seconds.toFixed(1);
}

/** The page was actually hidden. */
export const HIDDEN_TRY_NOTE = "That try didn't count — the app was closed. Tap Start to try again.";

/** A visible page whose clock jumped. Don't claim the app was closed. */
export const INTERRUPTED_TRY_NOTE = "That try didn't count. Tap Start to try again.";

/** On a visible page, only a gap this long is a freeze. Normal ticks are 100ms.
 * A 2s hitch on a 60s balance try is not a reason to throw the try away. */
export const SUSPEND_GAP_MS = 5000;

/** How long "Time!" stays up when that cap also finishes the test. Then the
 * done label takes the button. */
export const CAP_FLASH_MS = 1200;

export type DiscardReason = "hidden" | "gap";

/** Hidden always discards. A visible page discards only on a long freeze. */
export function discardReason(opts: { hidden: boolean; gapMs: number }): DiscardReason | null {
  if (opts.hidden) return "hidden";
  if (opts.gapMs >= SUSPEND_GAP_MS) return "gap";
  return null;
}

export function shouldDiscardRunningTry(opts: { hidden: boolean; gapMs: number }): boolean {
  return discardReason(opts) != null;
}

export function discardNote(reason: DiscardReason): string {
  return reason === "hidden" ? HIDDEN_TRY_NOTE : INTERRUPTED_TRY_NOTE;
}

export function settleCountUp(
  reading: { seconds: number; capped: boolean },
  discard: DiscardReason | null
): { record: boolean; seconds: number | null; chime: boolean; note: string | null } {
  if (discard) return { record: false, seconds: null, chime: false, note: discardNote(discard) };
  return {
    record: true,
    seconds: reading.seconds,
    chime: reading.capped,
    note: null,
  };
}

/** True while the cap celebration should cover the done label. */
export function capFlashShowing(opts: { capped: boolean; finished: boolean; flashOver: boolean }): boolean {
  if (!opts.capped) return false;
  if (!opts.finished) return true;
  return !opts.flashOver;
}

export type WakeLockHandle = { released: boolean };

/** A sentinel the browser already released is not a lock we hold. */
export function wakeLockIsActive(lock: WakeLockHandle | null | undefined): boolean {
  return !!lock && lock.released !== true;
}

/** Start, returning to the page, Undo, and Clear all ask again when the
 * sentinel is missing or already released. */
export function shouldRequestWakeLock(
  lock: WakeLockHandle | null | undefined,
  opts: { wanted: boolean; finished: boolean }
): boolean {
  return opts.wanted && !opts.finished && !wakeLockIsActive(lock);
}

/** The browser fires `release` when it drops the lock on hide. Forget it. */
export function wakeLockAfterRelease<T>(current: T | null, released: T): T | null {
  return current === released ? null : current;
}
