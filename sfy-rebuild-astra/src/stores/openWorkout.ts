import { getDoc } from "firebase/firestore";
import { localFirebase } from "@/lib/firebase";
import { trackForWeek, type DayRef } from "@/lib/sessionPlan";
import { type ClassicExercise } from "@/lib/classicSegments";
import type { Segment } from "@/lib/engineSession";
import type { UserProfile } from "@/lib/profile";
import { loadLastSets } from "@/lib/lastSetsStore";
import { sessionUnit, normalizeUnit } from "@/lib/weightUnits";
import { equipClassic } from "./equipment";
import { sessionId, sessionRef, reopenDay, type SavedSession } from "./history";
import { sessionSaveBlocked,SHELVED_SAVE_MESSAGE } from "@/lib/sessionArchive";
import { sessionWriter } from "./saveSession";
import { activityRecorder } from "./gamification";

type Session = { title:string; subtitle?:string; exercises:ClassicExercise[]; segments?:Segment[] };
export async function workoutRequest(profile: Partial<UserProfile>, week: number, dayId?: number) {
  const track = trackForWeek(profile,week,new Date());
  const response = await fetch("/api/session",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({ ...track,dayId })});
  const result = await response.json() as { days?:DayRef[]; session?: Session; message?:string };
  if (!response.ok || !result.days?.length) throw Error(result.message || "No workout available.");
  return { days:result.days, session:result.session, block:track.blockKey };
}

export async function openWorkout(uid:string, profile:Partial<UserProfile>, week:number, dayId:number) {
  const opened = Date.now();
  const { db } = localFirebase();
  const { session,block } = await workoutRequest(profile,week,dayId);
  if (!session) throw Error("Session unavailable.");
  const day = { week,block,dayId };
  const id = sessionId(day);
  const [doc,last] = await Promise.all([getDoc(sessionRef(db,uid,day)), loadLastSets(uid,id)]);
  const savedDoc = (doc.data() as SavedSession | undefined) ?? null;
  const preferred = normalizeUnit(profile.weightUnit);
  const dayUnit = sessionUnit(savedDoc, preferred);
  const segments = session.segments ? reopenDay(session.segments,savedDoc) :
    equipClassic(uid,profile.equipmentTier ?? "full_gym",session.exercises,savedDoc).segments;
  const writer = sessionWriter(db,uid,day,savedDoc);
  return { day, id, title:session.title, subtitle:session.subtitle, dayUnit, segments, last, savedDoc,
    write:(...args:Parameters<typeof writer>)=>{
      let blocked=false;
      try { blocked=sessionSaveBlocked(localStorage,uid,id,opened); } catch { /* Transaction still verifies the revision. */ }
      if (blocked) throw Error(SHELVED_SAVE_MESSAGE);
      return writer(...args);
    }, activity:activityRecorder(db,uid,"workout") };
}
export type OpenWorkout = Awaited<ReturnType<typeof openWorkout>>;
