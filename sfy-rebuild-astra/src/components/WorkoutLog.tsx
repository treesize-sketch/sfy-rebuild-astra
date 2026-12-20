"use client";
import { useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import type { OpenWorkout } from "@/stores/openWorkout";
import { ageFromBirthYear } from "@/lib/scoringProfile";
import { checkAndRecordPR, revokePRForUnticked } from "@/lib/prs";
import { ExerciseCard, segmentRows, type SetEdit } from "./EngineSession";
import type { Segment } from "@/lib/engineSession";
import { advanceAfterSave } from "@/stores/equipment";
import { isSessionFinished } from "@/lib/sessionDone";

export function WorkoutLog({ workout }: { workout: OpenWorkout }) {
  const { user,profile } = useAuth();
  const uid = user!.uid;
  const { dayUnit,last } = workout;
  const [segments,setSegments] = useState(workout.segments);
  const live = useRef(segments);
  const [open,setOpen] = useState(segments.findIndex(s => !isSessionFinished({ segments:[s] })));
  const [status,setStatus] = useState("");
  const [warning,setWarning] = useState("");
  const dayUnitRef = useRef(dayUnit);
  const queue = useRef(Promise.resolve());

  function persist(next:Segment[], untick:boolean, record?:()=>Promise<void>) {
    live.current = next;
    setSegments(next);
    setStatus("Saving…");
    queue.current = queue.current.then(async () => {
      const saved = await workout.write({ segments:next, weightUnit: dayUnitRef.current },untick);
      if (live.current === next) setStatus(saved.finishedAt ? "Finished and saved" : "Saved");
      try {
        if (record) await record();
      } catch { setWarning("Your set is saved. Couldn’t update your records."); }
      if (record && !untick) {
        await workout.activity().catch(() => setWarning("Your set is saved. Couldn’t update your streak."));
        advanceAfterSave(uid,profile?.equipmentTier ?? "full_gym",next);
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
    const unit = dayUnit;
    const record = async () => {
      if (!row.prTracked) return;
      if (set.completed) {
        const result = await checkAndRecordPR(uid,row.name,set.weight,set.actualReps,undefined,{
          bodyweightLb: profile?.weight, age: ageFromBirthYear(profile?.birthYear) ?? undefined
        }, unit);
        if (result.isPR) setWarning("New personal record · " + row.name);
      } else {
        await revokePRForUnticked(uid,row.name,{weight:set.weight,reps:set.actualReps,unit},
          {id:workout.id,data:{segments:next,weightUnit:unit}});
        setWarning("");
      }
    };
    persist(next,changed && old,changed ? record : undefined);
    return true;
  };

  return <div className="training">
    <p className="eyebrow">{workout.subtitle} · {dayUnit}</p>
    <p className="muted my-2" role="status">{status}</p>
    {warning && <p role="status">{warning}</p>}
    {segments.map((s,n) => {
      const done = isSessionFinished({ segments:[s] });
      return <article key={s.id} className="card">
        <button className="segment-title" aria-expanded={open === n} onClick={() => setOpen(open===n ? -1 : n)}>
          <span>{done ? "✓" : String(n+1).padStart(2,"0")}</span>{s.title}<span>{open===n ? "−" : "+"}</span>
        </button>
        {open===n && (s.kind === "checklist" ? <div>
          <p className="muted">{s.durationMin} min</p>
          {s.items.map((item,i) => <button key={i} className="check" aria-pressed={item.done} onClick={() => {
            const next = [...live.current];
            const copy = structuredClone(s);
            copy.items[i].done = !item.done;
            next[n] = copy;
            persist(next,item.done);
          }}>{item.done ? "✓" : "○"} {item.label}</button>)}
        </div> : s.kind === "interval" ? <p>{s.totalDurationMin} min · {s.intro}</p> :
          <ExerciseCard segment={s} weightUnit={dayUnit} last={last} edit={edit}/>)}
      </article>;
    })}
  </div>;
}
