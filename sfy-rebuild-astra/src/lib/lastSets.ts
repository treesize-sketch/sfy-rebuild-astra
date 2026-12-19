// lastSets.ts — "what did I use last time?", answered before the first rep.
//
// Derek, 2026-08-09: "I find myself wondering what weight I used last time when
// I start a workout on the app." Until now the only answer was the PR sheet,
// which shows a best-ever estimate for the handful of designated PR lifts and
// says nothing at all about the accessory work — so for most of the session the
// member either remembered, guessed, or went and looked it up mid-set.
//
// The number is shown as the input's PLACEHOLDER, never as a value. A prefilled
// value that looks logged but wasn't is worse than no number: tapping Done
// would record a weight nobody lifted, and it would flow straight into PR
// checks and bracket comparisons (invariant 13). A placeholder is a reference —
// it disappears the moment she types, and an untouched box still saves empty.
//
// This reads the session logs that already exist, including a pass Change
// moved into `sessionHistory` (sessionArchive.ts). There is still no separate
// "last set" collection and no backfill — the previous pass is available the
// first time they open a workout after a jump.
//
// Dependency-free (no Firebase) so pure tests can import it — same split as
// `sessionDone.ts` and `prRules.ts`. The Firestore read lives in
// `lastSetsStore.ts`, which re-exports everything here.

import { sessionUnit, type WeightUnit } from "./weightUnits";

/** The top set of the most recent session that contained this movement. */
export interface LastSet {
  /** As logged — may be "BW". Never parsed into a number for display. */
  weight: string;
  reps: string;
  /** Session doc id it came from, so the day being logged can exclude itself. */
  docId: string;
  /** ISO timestamp of that session, "" when the log predates `updatedAt`. */
  when: string;
  /** From this same day on the previous pass (last cycle), not just the latest session. */
  samePosition?: boolean;
  /** The unit `weight` was logged in: that session's `weightUnit` stamp, pounds
   *  when it has none (weightUnits.ts). The box converts it for display only.
   *  Absent means pounds. */
  unit?: WeightUnit;
}

export type LastSetMap = Record<string, LastSet>;

/** Same normalization the demo library and the adjust engine use, so a lift
 *  logged as "Bench Press" is found from a card titled "Bench (Seedman)" only
 *  when they really are the same string — no fuzzy matching. Getting this wrong
 *  shows a member someone else's movement's weight, which is worse than blank. */
export function lastSetKey(name: string): string {
  return (name || "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Numeric part of a logged weight. "BW" and "" both sort to 0 — a bodyweight
 *  entry is still a valid reference, it just never beats a loaded set. */
function weightNum(w: string): number {
  return parseFloat((w || "").replace(/[^\d.]/g, "")) || 0;
}

/** Session ordering when `updatedAt` is missing (logs predating that field):
 *  fall back to program position parsed out of the doc id, `week{n}_{block}_d{n}`.
 *  An archived id is that same id plus `__` and an ISO stamp. The stamp is not
 *  a position — strip it before parsing, or an undated previous pass sorts as
 *  nothing and loses to whichever row happens to come later in the read. */
function orderOf(docId: string, updatedAt: unknown): string {
  if (typeof updatedAt === "string" && updatedAt) return updatedAt;
  const bare = docId.split("__")[0];
  const m = /^week(\d+)_[a-z]+_d(\d+)$/.exec(bare);
  // Sorts before any ISO timestamp (which starts with a digit-year "2"), so a
  // dated log always wins over an undated one.
  return m ? `0-${m[1].padStart(3, "0")}-${m[2]}` : "0";
}

/** One stored session doc, as the store hands it over. */
export interface SessionRow {
  id: string;
  data: unknown;
}

/** Every completed, weight-bearing set in one stored session, by movement. */
function topSetsIn(data: unknown): Map<string, { weight: string; reps: string }> {
  const out = new Map<string, { weight: string; reps: string }>();
  const segs = (data as { segments?: unknown })?.segments;
  if (!Array.isArray(segs)) return out;

  for (const seg of segs as Record<string, unknown>[]) {
    if (!seg) continue;
    const lifts: unknown[] = [];
    if (Array.isArray(seg.exercises)) lifts.push(...(seg.exercises as unknown[]));
    if (seg.a) lifts.push(seg.a);
    if (seg.b) lifts.push(seg.b);
    for (const lift of lifts as { name?: string; sets?: { weight?: string; actualReps?: string; completed?: boolean }[] }[]) {
      const key = lastSetKey(lift?.name ?? "");
      if (!key || !Array.isArray(lift?.sets)) continue;
      for (const s of lift.sets) {
        // A weight nobody entered is not a reference, and an unfinished set is
        // not a record of anything.
        if (!s?.completed || !s.weight?.trim()) continue;
        const prev = out.get(key);
        // The session's TOP set, not its last: the member is asking "what did I
        // work up to?", and a back-off or a failed final set answers the wrong
        // question.
        if (!prev || weightNum(s.weight) > weightNum(prev.weight)) {
          out.set(key, { weight: s.weight.trim(), reps: (s.actualReps || "").trim() });
        }
      }
    }
  }
  return out;
}

/**
 * Fold every stored session into one movement → last-top-set map.
 *
 * Pure and Firebase-free so it can be tested directly, same split as
 * `sessionDone.ts` and `prRules.ts`.
 *
 * `exclude` is the day currently open. Without it a member who reopens a
 * half-finished session is shown her own in-progress numbers as "last time",
 * which is circular and, on a day she is deliberately going lighter, actively
 * misleading.
 */
export function collectLastSets(rows: SessionRow[], exclude?: string): LastSetMap {
  const out: LastSetMap = {};
  for (const row of rows) {
    if (!row?.id || row.id === exclude) continue;
    const when = orderOf(row.id, (row.data as { updatedAt?: unknown })?.updatedAt);
    for (const [key, set] of topSetsIn(row.data)) {
      const prev = out[key];
      if (!prev || when >= prev.when) out[key] = { ...set, docId: row.id, when, unit: sessionUnit(row.data, "lb") };
    }
  }
  // The same day from the previous pass wins for every movement it holds.
  // Derek, 2026-10-11: after Week 22 the program restarts at Push Week 1
  // "only now all the previous cycle's weights are saved to try and improve
  // upon." The most recent Bench was a Week 22 5RM; the number to beat on
  // Push Week 1 Monday is what was lifted on Push Week 1 Monday. A shelved pass
  // of this day is `${exclude}__${ISO}` (sessionArchive.ts); the newest wins.
  if (exclude) {
    const prefix = `${exclude}__`;
    const passes = rows
      .filter((r) => r?.id?.startsWith(prefix))
      .sort((a, b) => (a.id < b.id ? -1 : 1));
    for (const row of passes) {
      const when = orderOf(row.id, (row.data as { updatedAt?: unknown })?.updatedAt);
      for (const [key, set] of topSetsIn(row.data)) {
        out[key] = { ...set, docId: row.id, when, samePosition: true, unit: sessionUnit(row.data, "lb") };
      }
    }
  }
  return out;
}

/** The reference for one movement, or null when there's no history for it. */
export function lookupLastSet(map: LastSetMap | null, name: string): LastSet | null {
  if (!map) return null;
  return map[lastSetKey(name)] ?? null;
}
