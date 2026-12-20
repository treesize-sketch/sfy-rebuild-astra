// prRevoke.ts — undoing a PR the member did not really set (Derek, 2026-10-20:
// "yes clean up bogus records").
//
// A PR is saved the moment Done is tapped (prs.ts checkAndRecordPR). Before
// sets could be unticked, a typo ("1350" for "135") was a permanent PR. Now,
// when a member unticks a set on a PR-tracked lift and the stored record IS
// that set, the record is rebuilt from what is still logged: the best
// completed set of that lift across `sessions` and `sessionHistory`, with the
// open day read from its current, unticked state. Nothing logged → no record.
//
// Three rules:
//   - Only a record that matches the unticked set is touched. A record set on
//     another day, or by a different set, is left alone.
//   - The rebuilt record can only be lower than or equal to the old one; this
//     path never raises a PR.
//   - Pure and Firebase-free (same split as lastSets.ts), so it is tested
//     against a real saved session.

import { e1rmOf } from "./prRules";
import { sessionUnit, toLb, parseLoad, type WeightUnit } from "./weightUnits";
import type { SessionRow } from "./lastSets";

export interface RevokeRecord {
  weight: number; // pounds; 0 = rep-PR
  reps: number;
  e1rm: number;
  date: string;
  entered?: { value: number; unit: WeightUnit };
  bodyweightLb?: number;
  ageAtPR?: number;
}

/** Does the stored record describe this exact set? Weight compared in pounds. */
export function recordIsSet(
  rec: Pick<RevokeRecord, "weight" | "reps"> | undefined,
  set: { weight: string; reps: string; unit: WeightUnit },
  repPR: boolean
): boolean {
  if (!rec) return false;
  const reps = parseLoad(set.reps);
  if (!reps || reps !== rec.reps) return false;
  if (repPR) return rec.weight === 0;
  const lb = Math.round(toLb(parseLoad(set.weight), set.unit) * 100) / 100;
  return Math.abs(lb - rec.weight) < 0.01;
}

/**
 * The best completed set of `exercise` still logged, as a PR record, or null.
 * `repPR`: bodyweight sets (blank weight), best = most reps.
 * Matching is by the exact name the PR sheet keys on.
 */
export function bestLoggedRecord(rows: readonly SessionRow[], exercise: string, repPR: boolean): RevokeRecord | null {
  return bestSet(rows, exercise, repPR, false);
}

// History includes all work. Only record recovery excludes explicitly untracked
// slots, even when their original lift was eligible. Missing flags stay legacy.
function bestSet(rows: readonly SessionRow[], exercise: string, repPR: boolean, recovery: boolean): RevokeRecord | null {
  let best: RevokeRecord | null = null;
  for (const row of rows) {
    const data = row?.data as { segments?: unknown; updatedAt?: unknown; finishedAt?: unknown } | undefined;
    const segs = data?.segments;
    if (!Array.isArray(segs)) continue;
    const unit = sessionUnit(data, "lb");
    const date =
      (typeof data?.finishedAt === "string" && data.finishedAt) ||
      (typeof data?.updatedAt === "string" && data.updatedAt) ||
      "";
    for (const seg of segs as Record<string, unknown>[]) {
      if (!seg) continue;
      const lifts: unknown[] = [];
      if (Array.isArray(seg.exercises)) lifts.push(...(seg.exercises as unknown[]));
      if (seg.a) lifts.push(seg.a);
      if (seg.b) lifts.push(seg.b);
      for (const lift of lifts as { name?: string; prTracked?: boolean; sets?: { weight?: string; actualReps?: string; completed?: boolean }[] }[]) {
        if (lift?.name !== exercise || !Array.isArray(lift.sets)) continue;
        if (recovery && lift.prTracked === false) continue;
        for (const s of lift.sets) {
          if (!s?.completed) continue;
          const reps = parseLoad(s.actualReps ?? "");
          if (!reps) continue;
          const typed = parseLoad(s.weight ?? "");
          if (repPR) {
            if (typed) continue;
            if (!best || reps > best.reps) best = { weight: 0, reps, e1rm: 0, date };
            continue;
          }
          if (!typed) continue;
          const lb = toLb(typed, unit);
          const est = e1rmOf(lb, reps);
          if (!best || est > best.e1rm) {
            best = { weight: Math.round(lb * 100) / 100, reps, e1rm: est, date, entered: { value: typed, unit } };
          }
        }
      }
    }
  }
  return best;
}

/**
 * What the record should become after the set is unticked:
 *   "keep"   — the record is not this set; leave it.
 *   null     — nothing else is logged; remove the record.
 *   a record — the best set still logged (never higher than the old record).
 */
export function revokedRecord(input: {
  current: RevokeRecord | undefined;
  set: { weight: string; reps: string; unit: WeightUnit };
  repPR: boolean;
  rows: readonly SessionRow[];
  exercise: string;
}): "keep" | null | RevokeRecord {
  if (!recordIsSet(input.current, input.set, input.repPR)) return "keep";
  const best = bestSet(input.rows, input.exercise, input.repPR, true);
  if (!best) return null;
  const cur = input.current!;
  if (input.repPR ? best.reps > cur.reps : best.e1rm > cur.e1rm) return "keep";
  return best;
}
