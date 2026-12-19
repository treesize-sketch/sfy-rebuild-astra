// sessionDone.ts — "did this saved session actually record work?"
//
// Dependency-free (no Firebase) so pure tests can import it, same reason
// prRules.ts was split out.
//
// WHY THIS EXISTS: a session doc at `workouts/{uid}/sessions/{id}` is created as
// soon as a day is opened or adjusted — the adjust flow persists both the
// modified plan and the pre-adjustment snapshot. Treating a doc's mere existence
// as "session completed" meant that opening a session and tapping Adjust pushed
// a block to "1 / 12 sessions · 8%" without the member performing a single rep
// (found in the 2026-07-26 beta test). That inflates progress and corrupts every
// completion bar in the app.
//
// Deliberately NOT keyed on a `completedAt` field: sessions logged before this
// fix don't have one, and they should still count.

/** True when the stored session contains at least one completed set, ticked
 * checklist item, or finished interval. Shape-tolerant on purpose — it reads
 * Firestore data of several vintages and must never throw.
 *
 * This answers "did they train?", which is the right question for a progress
 * bar and the WRONG question for "what's next" — see `isSessionFinished`. */
export function hasCompletedWork(data: unknown): boolean {
  const segs = (data as { segments?: unknown })?.segments;
  if (!Array.isArray(segs)) return false;

  for (const seg of segs as Record<string, unknown>[]) {
    if (!seg) continue;

    // Interval segments (Engine days) carry a single completed flag.
    if (seg.kind === "interval" && seg.completed) return true;

    // Warmup / cooldown checklists.
    if (Array.isArray(seg.items) && (seg.items as { done?: boolean }[]).some((i) => i?.done)) return true;

    // Straight sets ("exercises") and supersets (paired a/b).
    const lifts: unknown[] = [];
    if (Array.isArray(seg.exercises)) lifts.push(...(seg.exercises as unknown[]));
    if (seg.a) lifts.push(seg.a);
    if (seg.b) lifts.push(seg.b);
    for (const lift of lifts as { sets?: { completed?: boolean }[] }[]) {
      if (Array.isArray(lift?.sets) && lift.sets.some((s) => s?.completed)) return true;
    }
  }
  return false;
}

/**
 * True when the member is DONE with this session — every box ticked, or the
 * "Finish Workout" button pressed.
 *
 * WHY THIS IS A SEPARATE QUESTION (Derek, 2026-08-09): "when I start a workout
 * and don't finish it in one sitting, the app serves up the next workout when I
 * open it again. It should stay on the current workout until all the boxes get
 * checked, or until the 'finish workout' button at the bottom is clicked."
 *
 * Home's NEXT UP pointer walked the block for the first day NOT in the set of
 * sessions with `hasCompletedWork` — so a single logged set was enough to mark
 * the day behind you. Splitting a session across two sittings is not an edge
 * case here; it is the FIRST thing Spotter suggests when a member says they're
 * short on time ("do what you can now and check off the rest later today or
 * tomorrow — the app saves exactly where you leave off"). The app was making
 * that advice a lie: it saved the work and then hid the session.
 *
 * `finishedAt` is written by the Workout tab whenever a session becomes fully
 * complete, and it OUTRANKS the structural check on purpose. Invariant 20 means
 * a content fix rebuilds a saved day from the authored structure, which can add
 * a row to a session the member already closed out — without the stamp, a
 * finished workout would silently reopen weeks later.
 */
export function isSessionFinished(data: unknown): boolean {
  const d = data as { finishedAt?: unknown; segments?: unknown } | null | undefined;
  if (typeof d?.finishedAt === "string" && d.finishedAt) return true;

  const segs = d?.segments;
  if (!Array.isArray(segs)) return false;

  // A segment of a shape we don't recognise neither blocks the member nor
  // counts for them: junk must not wedge someone on a session forever, but it
  // must not declare an empty document finished either.
  let recognised = 0;
  for (const seg of segs as Record<string, unknown>[]) {
    if (!seg) continue;

    if (seg.kind === "interval") {
      recognised++;
      if (!seg.completed) return false;
      continue;
    }

    if (Array.isArray(seg.items)) {
      recognised++;
      if (!(seg.items as { done?: boolean }[]).every((i) => i?.done)) return false;
      continue;
    }

    const lifts: unknown[] = [];
    if (Array.isArray(seg.exercises)) lifts.push(...(seg.exercises as unknown[]));
    if (seg.a) lifts.push(seg.a);
    if (seg.b) lifts.push(seg.b);
    if (!lifts.length) continue;
    recognised++;
    for (const lift of lifts as { sets?: { completed?: boolean }[] }[]) {
      if (!Array.isArray(lift?.sets)) continue;
      if (!lift.sets.every((s) => s?.completed)) return false;
    }
  }
  return recognised > 0;
}

/** Started but not finished — the session the member should be handed back. */
export function isSessionInProgress(data: unknown): boolean {
  return hasCompletedWork(data) && !isSessionFinished(data);
}
