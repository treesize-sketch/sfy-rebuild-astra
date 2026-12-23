"use client";

import React, { useState } from "react";
import { shortCue } from "@/lib/cueText";
import { dashFreeText } from "@/lib/dashFree";
import { extraDetailCues } from "./extraDetailCues";
import { VoiceSet } from "./VoiceSet";
import { DemoPlayer } from "./DemoPlayer";
import { watchChipHidesName } from "@/lib/watchChip";
import { findDemoUrl } from "@/lib/exerciseVideos";
import { lookupLastSet, type LastSetMap } from "@/lib/lastSets";
import type { Segment, SegExercise } from "@/lib/engineSession";
import { setBoxPlaceholder } from "./setBoxPlaceholder";
import { convertTyped, type WeightUnit } from "@/lib/weightUnits";
import type { LastSet } from "@/lib/lastSets";
import type { SegSet } from "@/lib/engineSession";

export type SetChange = Partial<Pick<SegSet, "actualReps" | "weight" | "completed">>;

export function LogRow({ set, label, last: prior, unit, onChange }: {
  set: SegSet; label: string; last: LastSet | null; unit: WeightUnit;
  onChange: (patch: SetChange) => void;
}) {
  const last = prior && { weight: convertTyped(prior.weight, prior.unit ?? "lb", unit), reps: prior.reps };
  const style = "input set-box min-w-0 rounded-lg border py-3 text-center text-base tabular-nums";
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <input aria-label={"Weight in " + unit} readOnly={set.completed} inputMode="decimal" autoComplete="off"
        style={{ flex: 1, minWidth: 0, maxWidth: 96 }} className={style} placeholder={setBoxPlaceholder("weight", last, unit)}
        value={set.weight} onChange={event => onChange({ weight: event.target.value })} />
      <input aria-label="Reps" readOnly={set.completed} inputMode="numeric" autoComplete="off" style={{ flex: 1, minWidth: 0, maxWidth: 96 }} className={style}
        placeholder={setBoxPlaceholder("reps", last, unit)}
        value={set.actualReps} onChange={event => onChange({ actualReps: event.target.value })} />
      <button type="button" aria-pressed={set.completed} className="min-h-12 rounded-lg border px-4 aria-pressed:bg-emerald-800 aria-pressed:text-white"
        onClick={() => onChange({ completed: !set.completed })}>{set.completed ? "Undo" : "Done"}</button>
    </div>
  );
}

export function segmentRows(s: Segment): SegExercise[] {
  return s.kind === "exercises" ? s.exercises : s.kind === "superset" ? [s.a,s.b] : [];
}

export function nextSlot(s: Segment) {
  const rows = segmentRows(s);
  const slots = rows.flatMap((ex,index) => ex.logType === "weights" ?
    ex.sets.map((set,i) => ({ ex,index,set,i })) : []);
  if (s.kind === "superset") slots.sort((a,b) => a.i - b.i);
  return slots.find(slot => !slot.set.completed);
}

export type SetEdit = (segment: Segment, index: number, set: number, patch: SetChange) => boolean;
function Demo({ title,path,cues }: { title:string; path?:string; cues:string[] }) {
  const lead = dashFreeText(shortCue(cues[0] || "",{exerciseName:title}));
  const more = extraDetailCues(cues,{exerciseName:title}).map(dashFreeText).filter(Boolean);
  const [show,setShow] = useState(false);
  return <>
    {path && <button className="watch" aria-expanded={show} onClick={() => setShow(!show)}>
      {show ? "Close video" : "▶ Watch video"}</button>}
    {path && show ? <DemoPlayer title={title} path={path} cue={lead}/> :
      lead && <p className="muted text-sm">{lead}</p>}
    {more.length > 0 && <details><summary>More detail</summary>
      {more.map((cue,i) => <p key={i}>{cue}</p>)}</details>}
  </>;
}

export function ExerciseCard({ segment, weightUnit, last, edit, swapMenu }: {
  swapMenu?:(target:import("@/lib/manualSwap").SwapTarget)=>React.ReactNode;
  segment: Segment; weightUnit: WeightUnit; last: LastSetMap; edit: SetEdit;
}) {
  const slot = nextSlot(segment);
  const rows = segmentRows(segment);
  return <>
    {rows.map((ex,index) => {
      const labels = ex.sets.map(set => set.repsLabel || String(set.targetReps));
      const same = new Set(labels).size === 1;
      const prescription = same ? labels.length + " × " + labels[0] : labels.join(" · ");
      return <section key={index} className="movement">
        {!watchChipHidesName(ex.name,segment.title,rows.length) && <h3>{ex.name}</h3>}
        <div className="dose">{prescription}{ex.prTracked && <span>PR</span>}</div>
        {swapMenu?.({segmentId:segment.id,index,name:ex.name})}
        <Demo title={ex.name} path={ex.videoUrl || findDemoUrl(ex.name) || undefined} cues={ex.cues}/>
        {lookupLastSet(last,ex.name) && <p className="muted text-sm">Your reference, not a target.</p>}
        {ex.logType === "weights" && <div className="labels"><span>Weight ({weightUnit})</span><span>Reps</span><span/></div>}
        <div className="space-y-2">
          {ex.sets.map((set,i) => ex.logType === "weights" ?
            <LogRow key={i} label={ex.name+" set "+(i+1)} set={set} last={lookupLastSet(last,ex.name)}
              unit={weightUnit} onChange={patch => edit(segment,index,i,patch)}/> :
            <button className="check" key={i} aria-pressed={set.completed}
              onClick={() => edit(segment,index,i,{completed:!set.completed})}>
              {set.completed ? "✓" : "○"} Set {i+1}</button>)}
        </div>
      </section>;
    })}
    {slot && <VoiceSet parse={async transcript => {
      const response = await fetch("/api/parse-set",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({ transcript, exercise: slot.ex.name, unit: weightUnit })});
      if (!response.ok) throw Error();
      return (await response.json()).set;
    }} apply={parsed => edit(segment,slot.index,slot.i,{ weight:parsed.bodyweight ? "BW" :
      parsed.weight != null ? String(parsed.weight) : slot.set.weight, actualReps:String(parsed.reps), completed:true })}/>}
  </>;
}
