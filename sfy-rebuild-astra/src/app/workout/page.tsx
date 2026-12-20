"use client";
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
  const [first,setFirst] = useState(false);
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
      const requested = new URLSearchParams(window.location.search).get("day");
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
    void Promise.all(["sessions","sessionHistory"].map(key => getDocs(collection(db,"workouts",uid,key))))
      .then(lists => {
        const count = lists.flatMap(l => l.docs).filter(d => isSessionFinished(d.data())).length;
        if (active) setFirst(count === 1);
      }).catch(() => { /* An unavailable optional tip must never block training. */ });
    return () => { active = false; };
  },[uid]);
  return <>
    <label className="eyebrow">Week {week} · {block.name}
      {days.length > 0 && <select aria-label="Training day" value={dayId} onChange={e => {
        setWorkout(undefined); setError(false); setDayId(Number(e.target.value));
      }}>{days.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}</select>}
    </label>
    {error ? <div role="alert">Couldn’t load this session.
      <button className="secondary" onClick={() => { setError(false); setRetry(n => n+1); }}>Try again</button>
    </div> : workout ? <WorkoutLog key={workout.id} workout={workout}/> : <p role="status">Loading workout…</p>}
    <ScoringInputsCard unit={normalizeUnit(profile?.weightUnit)}/>
    {shouldShowAddToHome({ sessionOne: first, dismissed: tip.dismissed }) && <AddToHomeTip onDismiss={tip.dismiss}/>}
  </>;
}

export default function Page() {
  return <MemberShell title="Workout"><Workout/></MemberShell>;
}
