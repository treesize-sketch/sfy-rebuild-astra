"use client";
import { cardioStatus,hiitSteps,LISS_SESSION } from "@/lib/cardioMaintenance";
import { logCardio,readCardioLog,skipIntervalsFor,unlogCardio } from "@/lib/cardioLog";
import type { ProgramPosition } from "@/lib/program";

export default function CardioCard({uid,pos,onRamp,owed,refresh}:{
  uid:string;pos:ProgramPosition;onRamp:boolean;owed:boolean;refresh:()=>void
}) {
  const status=cardioStatus({block:pos.block.key,weekInBlock:pos.weekInBlock,entries:readCardioLog(uid),onRamp});
  if (!status.applies) return null;
  const {protocol,lissOnly}=status;
  return <section className={"card "+(owed?"program":"")}>
    <p className="eyebrow">{owed?"Next up · Standalone intervals":"Cardio this week"}</p>
    {!lissOnly && <details open={owed}>
      <summary>{protocol.name} · {protocol.minutes} min {status.hiitDone && !owed && "✓"}</summary>
      <p>Do this as a separate session from lifting.</p>
      <ol className="list-decimal pl-5 my-3">{hiitSteps(protocol).map((line,i)=><li key={i}>{line}</li>)}</ol>
      {protocol.modalityNote && <p className="muted">{protocol.modalityNote}</p>}
      {(!status.hiitDone || owed) && <button className="btn-primary" onClick={()=>{
        logCardio(uid,"hiit",protocol.id,new Date(),pos.week);refresh();
      }}>Log intervals</button>}
      {owed && <button className="btn-ghost" onClick={()=>{skipIntervalsFor(uid,pos.week);refresh();}}>Skip this week</button>}
    </details>}
    {!owed && <details open={lissOnly}>
      <summary>{LISS_SESSION.name} {status.lissDone && "✓"}</summary>
      <p>{LISS_SESSION.prescription}</p>
      {!status.lissDone && <button className="secondary my-2" onClick={()=>{
        logCardio(uid,"liss",undefined,new Date(),pos.week);refresh();
      }}>Log easy movement</button>}
    </details>}
    {(["hiit","liss"] as const).map(kind=>readCardioLog(uid).some(e=>e.kind===kind && e.date===localDay()) &&
      <button key={kind} className="btn-ghost" onClick={()=>{unlogCardio(uid,kind);refresh();}}>
        Undo today’s {kind==="hiit"?"intervals":"easy movement"}</button>)}
  </section>;
}

function localDay() {
  const d=new Date();
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
