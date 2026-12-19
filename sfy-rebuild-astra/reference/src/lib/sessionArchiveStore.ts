// Firestore half of a program jump. The plan is pure (sessionArchive.ts);
// this file reads `sessions`, copies each shelved doc into `sessionHistory`,
// and deletes the live doc. Copy and delete for one doc share a batch, so a
// failed commit cannot lose it. `workouts/{userId}/{document=**}` already
// covers `sessionHistory` — no rules change.

import { collection, doc, getDoc, getDocs, writeBatch } from "firebase/firestore";
import { db } from "./firebase";
import { stripUndefined } from "./firestoreSafe";
import { isOnRamp, type OnRampProfile } from "./onRamp";
import {
  JumpCommitError,
  archiveWrites,
  cycleRestartGate,
  chunkArchiveWrites,
  planSessionArchive,
  programJumpBatches,
  rollbackWrites,
  type ProgramJumpCommitInput,
  type ProgramJumpCommitResult,
  type SessionArchivePlan,
  type SessionMove,
  type StoredSessionDoc,
} from "./sessionArchive";

export async function archiveSessionsForJump(
  uid: string,
  jumpAbsWeek: number,
  supersededAt: string
): Promise<SessionArchivePlan> {
  const snap = await getDocs(collection(db, "workouts", uid, "sessions"));
  const docs: StoredSessionDoc[] = snap.docs.map((d) => ({
    id: d.id,
    data: (d.data() ?? {}) as Record<string, unknown>,
  }));
  const plan = planSessionArchive(docs, jumpAbsWeek, supersededAt);
  for (const chunk of chunkArchiveWrites(archiveWrites(plan.moves))) {
    const batch = writeBatch(db);
    for (const write of chunk) {
      const ref = doc(db, "workouts", uid, write.collection, write.id);
      if (write.op === "set") batch.set(ref, stripUndefined(write.data ?? {}));
      else batch.delete(ref);
    }
    await batch.commit();
  }
  return plan;
}

async function applyChunk(
  uid: string,
  writes: { op: "set" | "delete"; collection: "sessions" | "sessionHistory"; id: string; data?: Record<string, unknown> }[],
  programStartDate: string | null,
  programCursorWeek: number | null = null
): Promise<void> {
  const batch = writeBatch(db);
  for (const write of writes) {
    const ref = doc(db, "workouts", uid, write.collection, write.id);
    if (write.op === "set") batch.set(ref, stripUndefined(write.data ?? {}));
    else batch.delete(ref);
  }
  if (programStartDate) {
    batch.set(
      doc(db, "users", uid),
      // C-progress: the member's place rides with the date, in the same batch.
      {
        programStartDate,
        assessmentCompleted: true,
        ...(programCursorWeek != null ? { programCursorWeek } : {}),
      },
      { merge: true }
    );
  }
  await batch.commit();
}

/**
 * Shelf the jumped range and write `programStartDate` in the same batch when
 * they fit (the whole program does). A larger history is chunked; the date
 * rides on the last chunk. If a later chunk throws, the earlier moves are
 * copied back. `unchanged` is true only when that rollback puts every live
 * doc back and the date batch never committed.
 */
export async function commitProgramJump(input: ProgramJumpCommitInput): Promise<ProgramJumpCommitResult> {
  if (
    typeof input.currentAbsWeek === "number" &&
    Number.isFinite(input.currentAbsWeek) &&
    input.currentAbsWeek === input.absWeek
  ) {
    return { movedIds: [], noop: true };
  }
  const snap = await getDocs(collection(db, "workouts", input.uid, "sessions"));
  const docs: StoredSessionDoc[] = snap.docs.map((d) => ({
    id: d.id,
    data: (d.data() ?? {}) as Record<string, unknown>,
  }));
  if (input.shelveInProgress) {
    // Judge the restart from Firestore, not from this tab: the profile is read
    // once at sign-in, so a tab or phone left open across the restart still
    // thinks it is past Week 22 and would shelve the new cycle's work.
    const user = await getDoc(doc(db, "users", input.uid));
    const storedProfile = user.data() as (OnRampProfile & { programCursorWeek?: number }) | undefined;
    const stored = storedProfile?.programStartDate ?? null;
    const storedCursorWeek =
      typeof storedProfile?.programCursorWeek === "number" ? storedProfile.programCursorWeek : null;
    if (cycleRestartGate({
      storedProgramStartDate: stored,
      storedCursorWeek,
      docs,
      now: new Date(),
      onRamp: isOnRamp(storedProfile),
    }) !== "go") {
      return { movedIds: [], noop: true };
    }
  }
  const plan = planSessionArchive(docs, input.absWeek, input.supersededAt, {
    currentAbsWeek: input.currentAbsWeek,
    includeInProgress: input.shelveInProgress === true,
  });
  const batches = programJumpBatches(archiveWrites(plan.moves));
  const committed: SessionMove[] = [];
  let profileCommitted = false;
  try {
    for (const batch of batches) {
      await applyChunk(
        input.uid,
        batch.writes,
        batch.includeProfile ? input.programStartDate : null,
        batch.includeProfile ? input.absWeek : null,
      );
      if (batch.includeProfile) profileCommitted = true;
      const movedHere = new Set(
        batch.writes.filter((w) => w.op === "delete" && w.collection === "sessions").map((w) => w.id)
      );
      for (const move of plan.moves) {
        if (movedHere.has(move.fromId)) committed.push(move);
      }
    }
  } catch {
    if (profileCommitted || committed.length === 0) {
      // Date already landed: do not unshelf (that brings the skip-ahead back).
      // Nothing landed: the batch is atomic, so the place really is unchanged.
      throw new JumpCommitError(!profileCommitted);
    }
    try {
      for (const chunk of chunkArchiveWrites(rollbackWrites(committed))) {
        await applyChunk(input.uid, chunk, null);
      }
    } catch {
      throw new JumpCommitError(false);
    }
    throw new JumpCommitError(true);
  }
  return { movedIds: plan.moves.map((m) => m.fromId), noop: false };
}
