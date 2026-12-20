import { collection, doc, getDocsFromServer, runTransaction, type Firestore } from "firebase/firestore";
import { phaseSessionsPerWeek } from "@/lib/phaseRing";
import { trackForWeek } from "@/lib/sessionPlan";
import { cursorWeekFor, programPositionFor } from "@/lib/program";
import { nextUpFromProgress } from "@/lib/progression";
import { buildProgramMap, mapDaysPerWeek } from "@/lib/programMap";
import { isSessionFinished, isSessionInProgress } from "@/lib/sessionDone";
import { effectiveTimeTier, isOnRamp, type OnRampProfile } from "@/lib/onRamp";
import { owedIntervalWeek, placeWhileOwed, type CardioEntry } from "@/lib/cardioMaintenance";
import { readCardioLog, readIntervalSkips } from "@/lib/cardioLog";

type Member = OnRampProfile & { programCursorWeek?: number | null; assessmentCompleted?: boolean | null };
type Log = { id: string; data: unknown };

export function progressFor(profile: Member, logs: Log[], entries: CardioEntry[], skippedWeeks: number[], now: Date, served?:number) {
  const finishedIds = new Set<string>(), startedIds = new Set<string>();
  for (const { id, data } of logs) {
    if (isSessionFinished(data)) finishedIds.add(id);
    else if (isSessionInProgress(data)) startedIds.add(id);
  }
  const tierForWeek = (week: number) => effectiveTimeTier(profile, week);
  const cursorWeek = cursorWeekFor(profile, now);
  const onRamp = isOnRamp(profile);
  const place = nextUpFromProgress({ cursorWeek, finishedIds,
    daysInWeek: (week, block) => served ?? phaseSessionsPerWeek(block,tierForWeek(week),onRamp) });
  const owed = owedIntervalWeek({
    lastFinishedWeek: place.last?.absWeek ?? null, lastBlock: place.last?.blockKey ?? null,
    pointerWeek: place.pointer ? place.absWeek : null, entries, skippedWeeks,
    onRamp: isOnRamp(profile), programStartDate: profile.programStartDate, now,
  });
  const week = placeWhileOwed(place.absWeek, owed);
  const position = programPositionFor({ ...profile, programCursorWeek: week }, now);
  const map = buildProgramMap({ currentWeek: week, tier: tierForWeek(week), tierForWeek, finishedIds, startedIds,
    daysForWeek:(w,b)=> {
      // Preserve all recorded days when a week predates the beginner schedule.
      const expected = b==="assessment" ? mapDaysPerWeek(b,tierForWeek(w)) : phaseSessionsPerWeek(b,tierForWeek(w),onRamp);
      const third = "week"+w+"_push_d2";
      return b==="push" && onRamp && (finishedIds.has(third) || startedIds.has(third)) ? 3 : expected;
    } });
  return { week, position, place, owed, map, finishedIds, startedIds };
}

export async function refreshProgress(db: Firestore, uid: string, profile: Member, now = new Date(), current = ()=>true) {
  const ref = doc(db, "users", uid);
  const logs = await getDocsFromServer(collection(db, "workouts", uid, "sessions"));
  const rows = logs.docs.map(d => ({ id:d.id,data:d.data() }));
  const calculate = (days?:number)=>progressFor(profile,rows,readCardioLog(uid),readIntervalSkips(uid),now,days);
  const probe = calculate().place;
  let lastWeekDays = 0;
  if (probe.last) {
    const track = trackForWeek(profile,probe.last.absWeek,now);
    if (track.blockKey !== probe.last.blockKey || track.tier !== effectiveTimeTier(profile, probe.last.absWeek))
      throw Error("Schedule mismatch");
    const response = await fetch("/api/session",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(track)});
    if (!response.ok) throw Error("Schedule unavailable");
    const {days}=await response.json();
    if (Array.isArray(days) && days.every((d,i)=>d?.id===i)) lastWeekDays=days.length;
  }
  const countKnown = !probe.last || lastWeekDays > 0;
  if (!countKnown || !current()) throw Error("Refresh schedule");
  const next = calculate(lastWeekDays || undefined);
  if (isOnRamp(profile) && next.week <= 0) throw Error("Invalid on-ramp week");
  if (next.week !== profile.programCursorWeek) {
    await runTransaction(db, async tx => {
      const fresh = (await tx.get(ref)).data();
      if (!current() || !fresh || fresh.programCursorWeek !== profile.programCursorWeek ||
          fresh.programStartDate !== profile.programStartDate)
        throw new Error("Program changed. Refresh progress.");
      const last = next.place.last;
      if (last) {
        const id = "week" + last.absWeek + "_" + last.blockKey + "_d" + last.dayId;
        const saved = await tx.get(doc(db, "workouts", uid, "sessions", id));
        if (!isSessionFinished(saved.data())) throw new Error("Session reopened. Refresh progress.");
      }
      if (!current()) throw Error("Changed during refresh");
      tx.update(ref, { programCursorWeek: next.week });
    });
  }
  return next;
}
