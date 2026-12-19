import { collection, doc, getDocsFromServer, runTransaction, type Firestore } from "firebase/firestore";
import { cursorWeekFor, programPositionFor } from "@/lib/program";
import { nextUpFromProgress } from "@/lib/progression";
import { buildProgramMap, mapDaysPerWeek } from "@/lib/programMap";
import { isSessionFinished, isSessionInProgress } from "@/lib/sessionDone";
import { effectiveTimeTier, isOnRamp, type OnRampProfile } from "@/lib/onRamp";
import { owedIntervalWeek, placeWhileOwed, type CardioEntry } from "@/lib/cardioMaintenance";
import { readCardioLog, readIntervalSkips } from "@/lib/cardioLog";

type Member = OnRampProfile & { programCursorWeek?: number | null; assessmentCompleted?: boolean | null };
type Log = { id: string; data: unknown };

export function progressFor(profile: Member, logs: Log[], entries: CardioEntry[], skippedWeeks: number[], now: Date) {
  const finishedIds = new Set<string>(), startedIds = new Set<string>();
  for (const { id, data } of logs) {
    if (isSessionFinished(data)) finishedIds.add(id);
    else if (isSessionInProgress(data)) startedIds.add(id);
  }
  const tierForWeek = (week: number) => effectiveTimeTier(profile, week);
  const cursorWeek = cursorWeekFor(profile, now);
  const place = nextUpFromProgress({ cursorWeek, finishedIds,
    daysInWeek: (week, block) => mapDaysPerWeek(block, tierForWeek(week)) });
  const owed = owedIntervalWeek({
    lastFinishedWeek: place.last?.absWeek ?? null, lastBlock: place.last?.blockKey ?? null,
    pointerWeek: place.pointer ? place.absWeek : null, entries, skippedWeeks,
    onRamp: isOnRamp(profile), programStartDate: profile.programStartDate, now,
  });
  const week = placeWhileOwed(place.absWeek, owed);
  const position = programPositionFor({ ...profile, programCursorWeek: week }, now);
  const map = buildProgramMap({ currentWeek: week, tier: tierForWeek(week), tierForWeek, finishedIds, startedIds });
  return { week, position, place, owed, map };
}

export async function refreshProgress(db: Firestore, uid: string, profile: Member, now = new Date()) {
  const ref = doc(db, "users", uid);
  const logs = await getDocsFromServer(collection(db, "workouts", uid, "sessions"));
  const next = progressFor(profile, logs.docs.map(d => ({ id: d.id, data: d.data() })),
    readCardioLog(uid), readIntervalSkips(uid), now);
  if (next.week !== profile.programCursorWeek) {
    await runTransaction(db, async tx => {
      const fresh = (await tx.get(ref)).data();
      if (!fresh || fresh.programCursorWeek !== profile.programCursorWeek ||
          fresh.programStartDate !== profile.programStartDate)
        throw new Error("Program changed. Refresh progress.");
      const last = next.place.last;
      if (last) {
        const id = "week" + last.absWeek + "_" + last.blockKey + "_d" + last.dayId;
        const saved = await tx.get(doc(db, "workouts", uid, "sessions", id));
        if (!isSessionFinished(saved.data())) throw new Error("Session reopened. Refresh progress.");
      }
      tx.update(ref, { programCursorWeek: next.week });
    });
  }
  return next;
}
