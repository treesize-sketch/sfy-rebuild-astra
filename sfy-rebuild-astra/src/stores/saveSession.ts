import { runTransaction, type Firestore } from "firebase/firestore";
import type { Segment } from "@/lib/engineSession";
import { stripUndefined } from "@/lib/firestoreSafe";
import { isSessionFinished } from "@/lib/sessionDone";
import { clearLastSetsCache } from "@/lib/lastSetsStore";
import type { WeightUnit } from "@/lib/weightUnits";
import { sessionRef, type Coordinates, type SavedSession } from "./history";

type Edit = { segments: Segment[]; weightUnit: WeightUnit } &
  Pick<SavedSession, "declinedMovements" | "originalSegments" | "injuryCheckedAt">;
type Commit = (patch: SavedSession, expected: SavedSession | null) => Promise<void>;

// A corrected prescription may add unchecked rows to a stamped workout.
// Only a loss of completed work (or an explicit undo) should reopen it.
function ticks(segments: Segment[] = []) {
  let n = 0;
  for (const s of segments) {
    if (s.kind === "interval") n += Number(!!s.completed);
    else if (s.kind === "checklist") n += s.items.filter(i => i.done).length;
    else for (const e of s.kind === "superset" ? [s.a, s.b] : s.exercises)
      n += e.sets.filter(set => set.completed).length;
  }
  return n;
}

/** One queue per open day. Only a committed transition changes the stamp. */
export function dayWriter(day: Coordinates, saved: SavedSession | null, commit: Commit, now = () => new Date()) {
  let previous = saved;
  let queue = Promise.resolve();
  return (edit: Edit, unticked = false) => {
    const snapshot = stripUndefined(edit);
    const pending = queue.then(async () => {
      const done = isSessionFinished({ segments: snapshot.segments });
      const prior = previous?.finishedAt || null;
      const lastMs = Date.parse(previous?.updatedAt ?? "");
      const updatedAt = new Date(Math.max(now().getTime(), Number.isFinite(lastMs) ? lastMs + 1 : 0)).toISOString();
      const keepStamp = prior && !unticked && ticks(snapshot.segments) >= ticks(previous?.segments);
      const finishedAt = done ? prior ?? updatedAt : keepStamp ? prior : null;
      const patch = { ...snapshot, week: day.week, block: day.block, dayId: day.dayId, updatedAt, ...(prior !== finishedAt ? { finishedAt } : {}) };
      await commit(patch, previous);
      previous = { ...previous, ...patch };
      return { finishedAt, justFinished: !prior && done, updatedAt };
    });
    queue = pending.then(() => {}, () => {});
    return pending;
  };
}

export function sessionWriter(db: Firestore, uid: string, day: Coordinates, saved: SavedSession | null) {
  const ref = sessionRef(db, uid, day);
  return dayWriter(day, saved, async (patch, prior) => {
    await runTransaction(db, async tx => {
      const latest = await tx.get(ref);
      if (latest.exists() !== !!prior || latest.data()?.updatedAt !== prior?.updatedAt) {
        throw new Error("This workout changed. Reopen it before saving.");
      }
      tx.set(ref, patch, { merge: true });
    });
    clearLastSetsCache(uid);
  });
}
