"use client";
import { TrainingSchedule } from "@/components/WorkoutBrowser";
import AgeGroupCompareOffer from "@/components/AgeGroupCompare";
import ScoringInputsCard from "@/components/ScoringInputsCard";
import { normalizeUnit } from "@/lib/weightUnits";


import { WorkoutLog } from "@/components/WorkoutLog";
import { openWorkout, workoutRequest, type OpenWorkout } from "@/stores/openWorkout";
import type { DayRef } from "@/lib/sessionPlan";
import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import { localFirebase } from "@/lib/firebase";
import MemberShell from "@/components/MemberShell";
import AddToHomeTip, { useAddToHomeDismissed } from "@/components/AddToHomeTip";
import { shouldShowAddToHome } from "@/lib/addToHome";
import { isSessionFinished } from "@/lib/sessionDone";
import { programPositionFor } from "@/lib/program";

function Workout() {
  const { user, profile } = useAuth();
  const uid = user!.uid;
  const tip = useAddToHomeDismissed(uid);
  const [count,setCount] = useState<number>();
  const [isPreview,setPreview] = useState(false);
  const { block,week } = programPositionFor(profile);
  const [days,setDays] = useState<DayRef[]>([]);
  const [dayId,setDayId] = useState<number>();
  const [workout,setWorkout] = useState<OpenWorkout>();
  const [error,setError] = useState(false);
  const [retry,setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    if (profile) void workoutRequest(profile,week).then(({ days }) => {
      if (!active) return;
      setDays(days);
      const params = new URLSearchParams(window.location.search);
      setPreview(params.has("preview"));
      const requested = params.get("day");
      setDayId(id => id ?? days.find(d => requested !== null && d.id === Number(requested))?.id ?? days[0].id);
    }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  },[profile,week,retry]);
  useEffect(() => {
    let active = true;
    if (profile && dayId !== undefined)
      void openWorkout(uid,profile,week,dayId).then(data => { if (active) setWorkout(data); })
        .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  },[uid,profile,week,dayId,retry]);
  useEffect(() => {
    let active = true;
    const { db } = localFirebase();
    void getDocs(collection(db,"workouts",uid,"sessions"))
      .then(lists => {
        const count = lists.docs.filter(d => isSessionFinished(d.data())).length;
        if (active) setCount(count);
      }).catch(() => { if (active) setCount(-1); });
    return () => { active = false; };
  },[uid]);
  return <>
    <TrainingSchedule/>
    <label className="eyebrow">Week {week} · {block.name}
      {days.length > 0 && <select aria-label="Training day" value={dayId} onChange={e => {
        const url = new URL(window.location.href);
        url.searchParams.set("day",e.target.value);
        window.history.replaceState(null,"",url);
        setWorkout(undefined); setError(false); setDayId(Number(e.target.value));
      }}>{days.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select>}
    </label>
    {error ? <div role="alert">Couldn’t load this session.
      <button className="secondary" onClick={() => { setError(false); setRetry(n => n+1); }}>Try again</button>
    </div> : workout && count !== undefined ? <WorkoutLog key={workout.id} workout={workout} isPreview={isPreview}
      priorFinished={{id:workout.id,count}} onFinishChange={delta => setCount(c => c == null || c < 0 ? -1 : Math.max(0,c+delta))}/> : <p role="status">Loading workout…</p>}
    <AgeGroupCompareOffer finishedSessionCount={isPreview?0:count??0} unit={normalizeUnit(profile?.weightUnit)}/>
    <ScoringInputsCard unit={normalizeUnit(profile?.weightUnit)}/>
    {shouldShowAddToHome({ sessionOne: count === 1 && !isPreview, dismissed: tip.dismissed }) && <AddToHomeTip onDismiss={tip.dismiss}/>}
  </>;
}

export default function Page() {
  return <MemberShell title="Workout"><Workout/></MemberShell>;
}
