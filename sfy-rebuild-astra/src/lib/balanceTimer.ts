// balanceTimer.ts — what the single-leg balance widget records.
//
// Protocol (longevityTests.ts + Training KB §13.2): eyes open, hands on hips,
// 3 attempts a leg, each attempt capped at 60s, keep the best of those 3
// for that leg. Scoring still has one field, `balanceSeconds`, and a higher
// number is better (excellent 45–60s; under 10s is the fail). The snapshot
// line says "your best". So the value that fills the field is the better of
// the two legs' bests — not the weaker leg. The KB would also flag a >10s
// left/right gap, but that gap is not a stored field; the widget shows both
// bests so the choice is on screen.
//
// A typed number is the fallback when nobody ran the timer. It is not put
// through the 60s cap: the number box was already uncapped, and this change
// does not touch what a typed value is allowed to store.

export const BALANCE_TRIES_PER_LEG = 3;
export const BALANCE_CAP_SEC = 60;

export type BalanceLeg = "left" | "right";

export type BalanceAttempt = number | null;

export type BalanceReading = {
  leftBest: number | null;
  rightBest: number | null;
  /** The number that fills `balanceSeconds`, or null when nothing counts. */
  seconds: number | null;
  source: "best" | "typed" | "none";
};

export function triesUsed(attempts: readonly BalanceAttempt[]): number {
  return attempts.slice(0, BALANCE_TRIES_PER_LEG).filter((v) => v != null).length;
}

/** Best of up to 3 tries. Each try is capped. A 4th entry is ignored. */
export function legBest(attempts: readonly (number | null | undefined)[], capSec = BALANCE_CAP_SEC): number | null {
  const scored: number[] = [];
  for (const n of attempts.slice(0, BALANCE_TRIES_PER_LEG)) {
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0) continue;
    scored.push(Math.min(capSec, n));
  }
  if (!scored.length) return null;
  return Math.max(...scored);
}

function clampTry(seconds: number, capSec: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  if (seconds >= capSec) return capSec;
  const rounded = Math.round(seconds * 10) / 10;
  return rounded >= capSec ? capSec : rounded;
}

/** Write one capped try into the first open slot. Does not mutate `attempts`. */
export function recordAttempt(
  attempts: readonly BalanceAttempt[],
  seconds: number,
  capSec = BALANCE_CAP_SEC
): BalanceAttempt[] {
  const next: BalanceAttempt[] = Array.from({ length: BALANCE_TRIES_PER_LEG }, (_, i) =>
    attempts[i] == null ? null : attempts[i]
  );
  const open = next.findIndex((v) => v == null);
  if (open < 0) return next;
  next[open] = clampTry(seconds, capSec);
  return next;
}

export function balanceReading(
  left: readonly (number | null | undefined)[],
  right: readonly (number | null | undefined)[],
  typed?: number | null,
  capSec = BALANCE_CAP_SEC
): BalanceReading {
  const leftBest = legBest(left, capSec);
  const rightBest = legBest(right, capSec);
  const bests = [leftBest, rightBest].filter((n): n is number => n != null);
  if (bests.length) {
    return { leftBest, rightBest, seconds: Math.max(...bests), source: "best" };
  }
  if (typeof typed === "number" && Number.isFinite(typed) && typed >= 0) {
    return { leftBest: null, rightBest: null, seconds: typed, source: "typed" };
  }
  return { leftBest: null, rightBest: null, seconds: null, source: "none" };
}

/** Number-box text. Whole seconds stay whole (`60`, not `60.0`). */
export function formatStoredSeconds(seconds: number): string {
  if (!Number.isFinite(seconds)) return "";
  const rounded = Math.round(seconds * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** Leg chips and the Left/Right line. Always one decimal: `1.0`, not `1`. */
export function formatAttemptSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0.0";
  return (Math.round(seconds * 10) / 10).toFixed(1);
}

/** Drop the most recent filled slot on one leg. Earlier tries stay. */
export function undoLast(attempts: readonly BalanceAttempt[]): BalanceAttempt[] {
  const next: BalanceAttempt[] = Array.from({ length: BALANCE_TRIES_PER_LEG }, (_, i) =>
    attempts[i] == null ? null : attempts[i]
  );
  for (let i = next.length - 1; i >= 0; i--) {
    if (next[i] != null) {
      next[i] = null;
      return next;
    }
  }
  return next;
}

/** The Best line shows the number box, written to one decimal so "60" and
 * "Left 60.0s" don't disagree. A timed best is only the stand-in when the
 * box is empty. */
export function displayBest(typed: string, timed: number | null): string | null {
  const text = typed.trim();
  if (text) {
    const numeric = text.endsWith("s") ? text.slice(0, -1) : text;
    const n = Number(numeric);
    if (numeric.trim() !== "" && Number.isFinite(n)) return `${formatAttemptSeconds(n)}s`;
    return text.endsWith("s") ? text : `${text}s`;
  }
  if (timed == null) return null;
  return `${formatAttemptSeconds(timed)}s`;
}

/** Undo the current leg. If this leg has no tries — the auto-switch just
 * moved here — undo the other leg instead. */
export function undoLeg(
  current: BalanceLeg,
  left: readonly BalanceAttempt[],
  right: readonly BalanceAttempt[]
): BalanceLeg | null {
  if (triesUsed(current === "left" ? left : right) > 0) return current;
  const other: BalanceLeg = current === "left" ? "right" : "left";
  if (triesUsed(other === "left" ? left : right) > 0) return other;
  return null;
}

/** True when the box still holds this timed result, so undo may replace it.
 * `60` and `60.0` are the same result. */
export function sameSeconds(text: string, seconds: number | null): boolean {
  if (seconds == null) return text.trim() === "";
  const n = Number(text);
  return Number.isFinite(n) && Math.abs(n - seconds) < 0.051;
}

export const BOTH_LEGS_DONE = "Both legs done — tap Next";

export function doneButtonLabel(best: string): string {
  const shown = best.endsWith("s") ? best : `${best}s`;
  return `Done · Best ${shown}`;
}
