// cardioLog.ts — where completed maintenance-cardio sessions are recorded.
//
// Device-local (localStorage), deliberately, and this is a KNOWN LIMITATION:
// same call as the bodyweight progression ladders (`sfy_ladder_rungs_<uid>`),
// for the same two reasons. A new Firestore collection needs a matching security
// rule (CLAUDE.md gotchas), and the Aug 10 freeze is not the week to add one.
// Consequence: a member who logs a hard session on their phone and then opens
// the app on a laptop will be nudged again. Firestore sync is post-Aug-17 work,
// tracked in BRAIN_DUMP_2026-08-03.md.
//
// Storage shape is a flat, capped array of CardioEntry, newest first. Capped
// because the only question anyone asks of it is "what happened this week".

import type { CardioEntry, CardioKind } from "./cardioMaintenance";

const KEY_PREFIX = "sfy_cardio_";
/** ~12 weeks of a maximally diligent member. Enough for any streak question. */
const MAX_ENTRIES = 40;

function key(uid: string): string {
  return `${KEY_PREFIX}${uid}`;
}

function localDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Never throws: a corrupt or unavailable store must not take down the Today screen. */
export function readCardioLog(uid: string): CardioEntry[] {
  if (typeof window === "undefined" || !uid) return [];
  try {
    const raw = window.localStorage.getItem(key(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is CardioEntry =>
        !!e && typeof e === "object" && (e as CardioEntry).kind != null && typeof (e as CardioEntry).date === "string"
    );
  } catch {
    return [];
  }
}

function write(uid: string, entries: CardioEntry[]): void {
  if (typeof window === "undefined" || !uid) return;
  try {
    window.localStorage.setItem(key(uid), JSON.stringify(entries.slice(0, MAX_ENTRIES)));
  } catch {
    // Quota or private-mode failure — the member's session still happened, and
    // the worst outcome is one extra nudge. Never surface this.
  }
}

/**
 * Record a completed session. Idempotent per kind per day: tapping "done" twice
 * on the same Tuesday does not create two hard sessions, which would otherwise
 * corrupt any future "sessions this month" count.
 */
export function logCardio(
  uid: string,
  kind: CardioKind,
  what?: string,
  now: Date = new Date(),
  /** Program week it counts for. Omit for a log that predates the tag. */
  absWeek?: number
): CardioEntry[] {
  const date = localDate(now);
  const existing = readCardioLog(uid);
  if (existing.some((e) => e.kind === kind && e.date === date)) return existing;
  const next = [{ kind, date, ...(what ? { what } : {}), ...(typeof absWeek === "number" ? { absWeek } : {}) }, ...existing];
  write(uid, next);
  return next;
}

/** Undo — for the mis-tap. Removes today's entry of that kind, if any. */
export function unlogCardio(uid: string, kind: CardioKind, now: Date = new Date()): CardioEntry[] {
  const date = localDate(now);
  const next = readCardioLog(uid).filter((e) => !(e.kind === kind && e.date === date));
  write(uid, next);
  return next;
}

// Weeks whose interval session the member chose to skip from Next Up.
// Device-local, same store family as the log.
const SKIP_PREFIX = "sfy_cardio_skip_";

export function readIntervalSkips(uid: string): number[] {
  if (typeof window === "undefined" || !uid) return [];
  try {
    const raw = window.localStorage.getItem(`${SKIP_PREFIX}${uid}`);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((n): n is number => typeof n === "number") : [];
  } catch {
    return [];
  }
}

export function skipIntervalsFor(uid: string, absWeek: number): number[] {
  const next = [absWeek, ...readIntervalSkips(uid).filter((w) => w !== absWeek)].slice(0, 30);
  if (typeof window !== "undefined" && uid) {
    try {
      window.localStorage.setItem(`${SKIP_PREFIX}${uid}`, JSON.stringify(next));
    } catch {
      /* private mode: the card just shows again */
    }
  }
  return next;
}
