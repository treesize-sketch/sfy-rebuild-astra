"use client";
import { trainingDaysLabel,isOnRamp } from "@/lib/onRamp";
import { programPositionFor } from "@/lib/program";
import { useAuth } from "@/lib/auth-context";

import Link from "next/link";
import { useEffect,useState } from "react";
import { BLOCKS } from "@/lib/program";
import { workoutRequest } from "@/stores/openWorkout";
import { equipClassic } from "@/stores/equipment";
import { segmentRows } from "./EngineSession";
import { dashFreeText } from "@/lib/dashFree";
import type { Segment } from "@/lib/engineSession";

export function TrainingSchedule() {
  const {profile}=useAuth();
  const onRamp=isOnRamp(profile);
  const pos=programPositionFor(profile);
  const line=trainingDaysLabel(onRamp, pos.block.key);
  return line ? <p className="muted mb-3" data-days-line="onramp">{line}</p> : null;
}

export default function WorkoutBrowser(){
  const {profile,user}=useAuth();
  const pos=programPositionFor(profile);
  const [week,setWeek]=useState(pos.week===13 ? 12 : pos.week);
  const [day,setDay]=useState(0);
  const [retry,setRetry]=useState(0);
  const [preview,setPreview]=useState<{days:{id:number;label:string}[];segments:Segment[]}>();
  const [error,setError]=useState(false);
  const block=BLOCKS.find(b=>week>=b.startWeek && week<=b.endWeek)!;

  useEffect(()=>{
    if(!profile || !user) return;
    let live=true;
    void workoutRequest(profile,week,day).then(({days,session})=>{
      if(!live || !session) return;
      const segments=session.segments ?? equipClassic(user.uid,profile.equipmentTier??"full_gym",session.exercises,null).segments;
      setPreview({days,segments});
    }).catch(()=>{if(live)setError(true);});
    return ()=>{live=false;};
  },[week,day,user,profile,retry]);

  function select(w:number,d=0){
    setError(false);setPreview(undefined);setWeek(w);setDay(d);setRetry(r=>r+1);
  }
  return <>
    <p className="muted mb-3">Browse any phase, any week. Your active session stays highlighted.</p>
    <h2>4-Week Training Phases</h2>
    <Link href="/longevity">Youthspan Snapshot →</Link>
    <TrainingSchedule/>
    <button className="secondary" onClick={()=>select(pos.week===13?12:pos.week)}>All</button>
    <label>Training phase<select value={block.key} onChange={e=>select(BLOCKS.find(b=>b.key===e.target.value)!.startWeek)}>
      {BLOCKS.map(b=><option key={b.key} value={b.key}>{b.name}{b.key===pos.block.key?" (active)":""}</option>)}
    </select></label>
    <div className="flex flex-wrap gap-2 mb-3">
      {Array.from({length:block.endWeek-block.startWeek+1},(_,i)=>block.startWeek+i).map(w=>
        <button className={week===w?"btn-primary":"secondary"} aria-pressed={week===w} key={w}
          onClick={()=>select(w)}>Week {w}{w===pos.week?" •":""}</button>)}
    </div>
    {error ? <div role="alert">Couldn’t load this preview. <button onClick={()=>select(week,day)}>Try again</button></div>
      : !preview ? <p role="status">Loading preview…</p> : <>
      <label>Preview day<select value={day} onChange={e=>select(week,Number(e.target.value))}>
        {preview.days.map(d=><option key={d.id} value={d.id}>{dashFreeText(d.label)}</option>)}
      </select></label>
      <section className="card space-y-4">
        <p className="eyebrow">Week {week} · Preview</p>
        {preview.segments.map(s=><section key={s.id}>
          <h2>{dashFreeText(s.title)}</h2>
          {s.kind==="interval"? <p>{s.totalDurationMin} min · {s.intro}</p> :
            s.kind==="checklist"?<details><summary>{s.items.length} steps</summary>
              {s.items.map((item,i)=><p key={i}>{dashFreeText(item.label)}</p>)}</details> :
              segmentRows(s).map((e,i)=><p key={i}>{e.name!==s.title && e.name+" · "}
                {e.sets.length} sets · {e.sets.map(set=>set.repsLabel||set.targetReps).join(" / ")}</p>)}
        </section>)}
        {week===pos.week && <Link className="btn-primary" href={"/workout?day="+day}>Open this workout</Link>}
      </section>
    </>}
    <Link className="secondary mt-4" href="/dashboard">Back to Today</Link>
  </>;
}
