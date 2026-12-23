"use client";
import { pruneTodayBriefs } from "@/lib/todayBriefCache";
import { useRef, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import type { OpenWorkout } from "@/stores/openWorkout";
import { ageFromBirthYear } from "@/lib/scoringProfile";
import { checkAndRecordPR, revokePRForUnticked } from "@/lib/prs";
import { ExerciseCard, segmentRows, type SetEdit } from "./EngineSession";
import type { Segment } from "@/lib/engineSession";
import { unitShort, displayLoad } from "@/lib/weightUnits";
import { advanceAfterSave } from "@/stores/equipment";
import { isSessionFinished } from "@/lib/sessionDone";

import { fireFirstSessionComplete, isFirstSessionJustFinished } from "@/lib/funnelEvents";
import { trackFirstSessionComplete } from "@/lib/metaPixel";
import { getChimes } from "@/lib/chimes";
import { restAfterCompletion } from "@/lib/restTimer";
import { browseSwap, chooseSwap, type SwapTarget, type SwapDay } from "@/lib/manualSwap";
import { SwapMenu } from "./SwapMenu";
import WorkoutAdjust, {type DayChanges} from "./WorkoutAdjust";
import { checklistMinutes } from "@/lib/warmupMinutes";
import { finishAll } from "@/lib/finishAll";
import SessionOneWin from "./SessionOneWin";
import IntervalTimer from "./IntervalTimer";
import RestTimer from "./RestTimer";

export function WorkoutLog({ workout, isPreview, priorFinished, onFinishChange }: {
  workout: OpenWorkout; isPreview:boolean; priorFinished:{id:string;count:number}; onFinishChange:(delta:number)=>void
}) {
  const { user,profile } = useAuth();
  const router = useRouter();
  const uid = user!.uid;
  const { dayUnit,last } = workout;
  const [segments,setSegments] = useState(workout.segments);
  const live = useRef(segments);
  const [changes,setChanges] = useState<DayChanges>(()=>({
    originalSegments:workout.savedDoc?.originalSegments, declinedMovements:workout.savedDoc?.declinedMovements,
    injuryCheckedAt:workout.savedDoc?.injuryCheckedAt
  }));
  const day = {...changes,segments};
  const [open,setOpen] = useState(segments.findIndex(s => !isSessionFinished({ segments:[s] })));
  const askForSwap = useRef<((name:string)=>void) | null>(null);
  const [status,setStatus] = useState("");
  const [recordMessage,setRecordMessage] = useState("");
  const [promotion,setPromotion] = useState("");
  const [warning,setWarning] = useState("");
  const dayUnitRef = useRef(dayUnit);
  const queue = useRef(Promise.resolve());

  const logDocId = workout.id;
  const sessionOneRef = useRef(false);
  const finishedRef = useRef(isSessionFinished(workout.savedDoc));
  const [win,setWin] = useState(() => !isPreview && priorFinished.count === 1 && isSessionFinished(workout.savedDoc));
  const [interval,setIntervalIndex] = useState<number>();
  const timer = interval === undefined ? undefined : segments[interval];
  const [rest,setRest] = useState<{seconds:number; key:number}>();
  const stopRest = useCallback(() => setRest(undefined),[]);
  const restId = useRef(0);
  useEffect(() => {
    sessionOneRef.current = priorFinished?.id === logDocId && priorFinished.count === 0 && !isPreview;
  }, [priorFinished, logDocId, isPreview]);

  function persist(next:Segment[], untick:boolean, record?:()=>Promise<void>, performed=!!record, metadata=changes) {
    if (!user || isPreview) return;
    live.current = next;
    setSegments(next);
    setStatus("Saving…");
    queue.current = queue.current.then(async () => {
      const saved = await workout.write({ ...metadata, segments:next, weightUnit: dayUnitRef.current },untick);
      if (metadata !== changes) { try { pruneTodayBriefs(localStorage,uid); } catch {} }
      const finished = !!saved.finishedAt;
      const flipped = finished !== finishedRef.current;
      finishedRef.current = finished;
      const firstSessionDone = isFirstSessionJustFinished({ finished, flipped, sessionOne: sessionOneRef.current });
      if (flipped) {
        onFinishChange(finished ? 1 : -1);
        setWin(firstSessionDone);
      }
      if (firstSessionDone) {
        fireFirstSessionComplete(user.uid);
        trackFirstSessionComplete(user.uid);
      }
      if (live.current === next) setStatus(saved.finishedAt ? "Finished and saved" : "Saved");
      try {
        if (record) await record();
      } catch { setWarning("Your set is saved. Couldn’t update your records."); }
      if (performed && !untick) {
        await workout.activity().catch(() => setWarning("Your set is saved. Couldn’t update your streak."));
        const promotions = advanceAfterSave(uid,profile?.equipmentTier ?? "full_gym",next);
        setPromotion(promotions.map(({ from, to }) => `Leveled up! Next session, ${from} becomes ${to}.`).join(" "));
      }
    }).catch(() => setStatus("Not saved. Check your connection or reopen this workout."));
  }

  const edit:SetEdit = (segment,index,i,patch) => {
    const which = live.current.indexOf(segment);
    if (which < 0) return false;
    const next = [...live.current];
    next[which] = structuredClone(segment);
    const row = segmentRows(next[which])[index];
    const set = row?.sets[i];
    if (!set || (set.completed && patch.completed !== false)) return false;
    const old = set.completed;
    Object.assign(set,patch);
    const changed = old !== set.completed;
    if (changed) {
      const paired = segment.kind === "superset";
      const waiting = paired && segmentRows(next[which]).some(r => r.sets[i]?.completed === false);
      const seconds = restAfterCompletion(paired ? segment.restAfterPairSec : row.restSec, set.completed, waiting);
      if (seconds && !isSessionFinished({segments:next})) {
        getChimes().unlock();
        setRest({seconds,key:++restId.current});
      } else stopRest();
    }
    const unit = dayUnit;
    const record = async () => {
      if (!row.prTracked) return;
      if (set.completed) {
        const result = await checkAndRecordPR(uid,row.name,set.weight,set.actualReps,undefined,{
          bodyweightLb: profile?.weight, age: ageFromBirthYear(profile?.birthYear) ?? undefined
        }, unit);
        if (result.isPR) {
          setWarning("New personal record · " + row.name);
          setRecordMessage(result.repPR
            ? `New rep PR! ${row.name}: ${result.reps} reps${result.prevReps ? ` (previous best ${result.prevReps})` : ""}`
            : `New PR! ${row.name}: ${set.weight ? set.weight + " " + unitShort(unit) : "BW"} × ${set.actualReps} (est. 1RM ${displayLoad(result.e1rm, unit)})`);
        }
      } else {
        setPromotion("");
        setRecordMessage("");
        await revokePRForUnticked(uid,row.name,{weight:set.weight,reps:set.actualReps,unit},
          {id:workout.id,data:{segments:next,weightUnit:unit}});
        setWarning("");
      }
    };
    persist(next,changed && old,changed ? record : undefined);
    return true;
  };

  function revise(result:SwapDay & DayChanges) {
    if (live.current !== segments || isPreview) return false;
    const {segments:next,...metadata} = result;
    const patch = {...changes,...metadata};
    setChanges(patch);
    persist(next,false,undefined,false,patch);
    return true;
  }

  function swapMenu(target:SwapTarget) {
    const menu = browseSwap(day,target,profile?.equipmentTier);
    if (!menu?.options.length) return null;
    if (menu.locked) return <p className="muted text-sm">Swap unavailable after entry</p>;
    return <SwapMenu key={target.name} day={day} target={target} tier={profile?.equipmentTier??"full_gym"}
      onAsk={()=>askForSwap.current?.(target.name)}
      onChoose={name=>{
        try {
          if (!revise(chooseSwap(day,target,name,profile?.equipmentTier))) throw Error();
          setWarning("");
        } catch { setWarning("Workout changed. Reopen the exercise to swap."); }
      }}/>;
  }

  function toggleInterval(index:number) {
    const s = live.current[index];
    if (s.kind !== "interval") return;
    const next = [...live.current];
    next[index] = {...s,completed:!s.completed};
    persist(next,s.completed,undefined,true);
  }
  const rows = segments.flatMap(segmentRows);
  const sets = rows.reduce((n,r)=>n+r.sets.filter(set=>set.completed).length,0);
  const movements = new Set(rows.filter(r=>r.sets.some(s=>s.completed)).map(r=>r.name)).size;
  return <div className="training">
    {isPreview && <p>Preview only. Your progress will stay unchanged.</p>}
    {!isPreview && <WorkoutAdjust askForSwap={askForSwap} id={logDocId} day={day} revise={revise}/>}
    <fieldset disabled={isPreview} className="min-w-0">
    <p className="eyebrow">{workout.subtitle} · {dayUnit}</p>
    <p className="muted my-2" role="status">{status}</p>
    {warning && <p role="status" className={recordMessage && warning.startsWith("New personal record") ? "sr-only" : ""}>{warning}</p>}
    {recordMessage && <p className="card">{recordMessage}</p>}
    {promotion && <p className="card" role="status">{promotion}</p>}
    {segments.map((s,n) => {
      const done = isSessionFinished({ segments:[s] });
      return <article key={s.id} className="card">
        <button className="segment-title" aria-expanded={open === n} onClick={() => setOpen(open===n ? -1 : n)}>
          <span>{done ? "✓" : String(n+1).padStart(2,"0")}</span>{s.title}<span>{open===n ? "−" : "+"}</span>
        </button>
        {open===n && (s.kind === "checklist" ? <div>
          {checklistMinutes(s)>0 && <p className="muted">{checklistMinutes(s)} min</p>}
          {s.items.map((item,i) => <button key={i} className="check" aria-pressed={item.done} onClick={() => {
            const next = [...live.current];
            const copy = structuredClone(s);
            copy.items[i].done = !item.done;
            next[n] = copy;
            persist(next,item.done,undefined,true);
          }}>{item.done ? "✓" : "○"} {item.label}</button>)}
        </div> : s.kind === "interval" ? <>
          <p>{s.totalDurationMin} min · {s.intro}</p>
          <p className="muted my-2">{s.modalities.join(" · ")}</p>
          {!s.completed && <button className="btn-primary" onClick={() => {stopRest(); setIntervalIndex(n);}}>Open interval timer</button>}
          <button className="check" aria-pressed={s.completed} onClick={() => toggleInterval(n)}>
            {s.completed ? "Undo interval" : "Mark intervals done"}</button>
        </> :
          <ExerciseCard segment={s} weightUnit={dayUnit} last={last} edit={edit} swapMenu={swapMenu}/>)}
      </article>;
    })}
    {isSessionFinished({segments}) ? <div className="card"><p>Workout complete</p>
      {!win && <p>{sets} {sets === 1 ? "set" : "sets"} logged
        {movements > 0 && <> · {movements} {movements === 1 ? "movement" : "movements"}</>}</p>}</div> : <>
      <p className="muted my-3">Finish marks every remaining set complete. To split this workout, leave and return after your changes save.</p>
      <button className="btn-primary w-full" onClick={() => {
        stopRest(); setOpen(-1);
        persist(finishAll(live.current),false,undefined,true);
      }}>Finish Workout</button>
    </>}
    </fieldset>
    {win && <SessionOneWin sets={sets} movements={movements}
      ctaLabel="Back to Today" onCta={() => router.push("/dashboard")}/>}
    {rest && <RestTimer key={rest.key} seconds={rest.seconds} label="Rest" onFinish={stopRest}/>}
    {timer?.kind === "interval" && <IntervalTimer {...timer} onClose={completed => {
      setIntervalIndex(undefined);
      if (completed && interval !== undefined && !timer.completed) toggleInterval(interval);
    }}/>}
  </div>;
}
