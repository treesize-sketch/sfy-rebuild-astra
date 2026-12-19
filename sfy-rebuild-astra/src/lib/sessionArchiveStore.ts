// Firestore half of a program jump. The plan is pure (sessionArchive.ts);
// this file reads `sessions`, copies each shelved doc into `sessionHistory`,
// and deletes the live doc. Copy and delete for one doc share a batch, so a
// failed commit cannot lose it. `workouts/{userId}/{document=**}` already
// covers `sessionHistory` — no rules change.

import { collection, doc, getDoc, getDocs, runTransaction, type Firestore } from "firebase/firestore";
import { localFirebase } from "./firebase";
import { clearLastSetsCache } from "./lastSetsStore";
import { isOnRamp, type OnRampProfile } from "./onRamp";
import {
  JumpCommitError,
  archiveWrites,
  cycleRestartGate,
  chunkArchiveWrites,
  planSessionArchive,
  programJumpBatches,
  rollbackWrites,
  type ArchiveWrite, type ProgramJumpCommitInput,
  type ProgramJumpCommitResult,
  type SessionArchivePlan,
  type SessionMove,
  type StoredSessionDoc,
} from "./sessionArchive";

export async function archiveSessionsForJump(
  uid: string,
  jumpAbsWeek: number,
  supersededAt: string, db = localFirebase().db
): Promise<SessionArchivePlan> {
  const snap = await getDocs(collection(db, "workouts", uid, "sessions"));
  const docs: StoredSessionDoc[] = snap.docs.map((d) => ({
    id: d.id,
    data: (d.data() ?? {}) as Record<string, unknown>,
  }));
  const plan = planSessionArchive(docs, jumpAbsWeek, supersededAt);
  for (const chunk of chunkArchiveWrites(archiveWrites(plan.moves))) {
    await applyChunk(db, uid, chunk, null, null);
  }
  clearLastSetsCache(uid);
  return plan;
}

async function applyChunk(
  db: Firestore, uid: string, writes: ArchiveWrite[],
  programStartDate: string | null, programCursorWeek: number | null,
  expected?: { programStartDate?: string; programCursorWeek?: number }
) {
  const user = doc(db, "users", uid);
  await runTransaction(db, async tx => {
    if (expected) {
      const fresh = (await tx.get(user)).data();
      if (fresh?.programStartDate !== expected.programStartDate ||
          fresh?.programCursorWeek !== expected.programCursorWeek) throw new Error("Program changed");
    }
    const refs = writes.map(w => doc(db, "workouts", uid, w.collection, w.id));
    const current = await Promise.all(refs.map(ref => tx.get(ref)));
    // Pairs are always destination then source. Never overwrite a new pass.
    for (let i = 0; i < writes.length; i += 2) {
      const source = current[i+1].data();
      if (current[i].exists() || !source) throw new Error("Session changed");
      const rollback = writes[i].collection === "sessions";
      const data = { ...source };
      if (rollback) delete data.supersededAt;
      else data.supersededAt = writes[i].data?.supersededAt;
      if (JSON.stringify(data) !== JSON.stringify(writes[i].data)) throw new Error("Session changed");
      tx.set(refs[i], data);
      tx.delete(refs[i+1]);
    }
    if (programStartDate) tx.set(user, {
      programStartDate, assessmentCompleted: true, programCursorWeek,
    }, { merge: true });
  });
}

/**
 * Shelf the jumped range and write `programStartDate` in the same batch when
 * they fit (the whole program does). A larger history is chunked; the date
 * rides on the last chunk. If a later chunk throws, the earlier moves are
 * copied back. `unchanged` is true only when that rollback puts every live
 * doc back and the date batch never committed.
 */
export async function commitProgramJump(input: ProgramJumpCommitInput, db = localFirebase().db): Promise<ProgramJumpCommitResult> {
  if (
    typeof input.currentAbsWeek === "number" &&
    Number.isFinite(input.currentAbsWeek) &&
    input.currentAbsWeek === input.absWeek
  ) {
    return { movedIds: [], noop: true };
  }
  const user = await getDoc(doc(db, "users", input.uid));
  const expected = user.data() ?? {};
  const snap = await getDocs(collection(db, "workouts", input.uid, "sessions"));
  const docs: StoredSessionDoc[] = snap.docs.map((d) => ({
    id: d.id,
    data: (d.data() ?? {}) as Record<string, unknown>,
  }));
  if (input.shelveInProgress) {
    // Judge the restart from Firestore, not from this tab: the profile is read
    // once at sign-in, so a tab or phone left open across the restart still
    // thinks it is past Week 22 and would shelve the new cycle's work.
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
        db, input.uid,
        batch.writes,
        batch.includeProfile ? input.programStartDate : null,
        batch.includeProfile ? input.absWeek : null, expected,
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
      for (const chunk of chunkArchiveWrites(rollbackWrites(committed), 20)) {
        await applyChunk(db, input.uid, chunk, null, null, expected);
      }
    } catch {
      throw new JumpCommitError(false);
    }
    throw new JumpCommitError(true);
  }
  clearLastSetsCache(input.uid);
  return { movedIds: plan.moves.map((m) => m.fromId), noop: false };
}
