"use client";
import { useImperativeHandle, useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { applyInjuryAction, injuriesPhrase, injuryNote, MAX_INJURIES, normalizeInjuries } from "@/lib/injuries";
import { injuriesTouchingDay } from "@/lib/injuryDays";
import { detectPainRegion } from "@/lib/adjustFallback";
import { acceptAdjustment, resetAdjustment } from "@/lib/adjustDay";
import { hasCompletedWork } from "@/lib/sessionDone";
import type { SwapDay } from "@/lib/manualSwap";
import type { AdjustMode } from "@/lib/spotterActions";
import type { AdjustedSegments } from "@/lib/adjustSegments";

export type DayChanges = Omit<SwapDay,"segments"> & { injuryCheckedAt?:string };
type Day = SwapDay & DayChanges;
type Notice = {message:string};
type Result = {refer?:Notice; split?:Notice; clarify?:Notice; adjustedSegments?:AdjustedSegments; declined?:string[]};

export default function WorkoutAdjust({id,day:engineSession,revise,askForSwap}:{
  askForSwap: React.RefObject<((name:string)=>void)|null>;
  id:string; day:Day; revise:(next:Day)=>boolean;
}) {
  const { profile,updateProfile } = useAuth();
  const [mode,setMode] = useState<AdjustMode>("time");
  const [note,setNote] = useState("");
  const [message,setMessage] = useState("");
  const [adjInfo,setInfo] = useState<AdjustedSegments>();
  const [adjBusy,setBusy] = useState(false);
  const [lastPainNote,setLastPainNote] = useState<string|null>(null);
  const [injuryChecked,setInjuryChecked] = useState(!!engineSession.injuryCheckedAt);
  const panel=useRef<HTMLDetailsElement>(null);
  useImperativeHandle(askForSwap,()=> (name:string)=>{
      if (!panel.current) return;
      setMode("equipment");
      setNote("For "+name+", I need a substitute because ");
      setMessage("");
      panel.current.open=true;
      panel.current.querySelector("input")?.focus();
  },[]);
  const adjInFlightRef = useRef(false);
  const injuryAutoRan = useRef(false);
  const currentDayRef = useRef<string|null>(id);
  useEffect(()=>{
    currentDayRef.current=id;
    return ()=>{ currentDayRef.current=null; };
  },[id]);

  const savedInjuries = normalizeInjuries(profile?.injuries);
  const injuriesToday = injuriesTouchingDay(engineSession?.segments, savedInjuries);
  const hasOriginal = !!engineSession.originalSegments?.length;
  const injuryFitDue = injuriesToday.length > 0 && !injuryChecked && !hasOriginal &&
    !adjInfo && !hasCompletedWork(engineSession);
  const markInjuryChecked = () => {
    if (revise({...engineSession,injuryCheckedAt: new Date().toISOString()})) setInjuryChecked(true);
  };

  async function runAdjust(mode:AdjustMode,note:string) {
    const segs = engineSession.segments;
    if (!segs || adjBusy || adjInFlightRef.current) return false;
    const day = id;
    adjInFlightRef.current=true;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/adjust",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({segments:segs,mode,note,declined:engineSession.declinedMovements,
          userProfile:{ageBand:profile?.ageBand,equipmentTier:profile?.equipmentTier,
            regressionsOn:profile?.regressionsOn,injuries:savedInjuries}})});
      if (!response.ok) throw Error();
      const result:Result = await response.json();
      if (currentDayRef.current !== day) return false;
      const notice = result.refer ?? result.split ?? result.clarify;
      if (notice) {setMessage(notice.message); return false;}
      const info = result.adjustedSegments;
      if (!info) throw Error();
      const next = acceptAdjustment(engineSession,segs,info.segments,result.declined ?? []);
      if (!next || !revise({...next,...(mode==="pain" ? {injuryCheckedAt:new Date().toISOString()} : {})})) {
        setMessage("Your entries changed. Try adjusting again.");
        return false;
      }
      if (mode==="pain") setInjuryChecked(true);
      setInfo(info);
      setLastPainNote(mode === "pain" ? note : null);
      return true;
    } catch {
      setMessage("Couldn’t adjust this workout. Your current session is unchanged.");
      return false;
    } finally {
      adjInFlightRef.current=false;
      setBusy(false);
    }
  }
  function fit(always:boolean) {
    if (always) void updateProfile({ injuryAutoAdjust: true }).catch(()=>setMessage("Couldn’t save your preference."));
    void runAdjust("pain", injuryNote(injuriesToday));
  }
  const resetToOriginal = () => {
    const reset = resetAdjustment(engineSession);
    if (!reset || !revise({...reset,injuryCheckedAt: new Date().toISOString()})) {
      setMessage(hasOriginal ? "Reset would lose an entry. Your workout is unchanged." : "This workout is already original.");
      return;
    }
    setInjuryChecked(true);
    setInfo(undefined);
    setLastPainNote(null);
    setMessage("Original workout restored.");
  };

  const linkedAction = useRef(false);
  useEffect(()=>{
    let cancelled=false;
    queueMicrotask(()=>{
      if (cancelled || linkedAction.current) return;
      const url = new URL(window.location.href);
      const searchParams = url.searchParams;
      const action = searchParams.get("adjust");
      const reset = searchParams.get("reset")==="1";
      if (reset || action==="time" || action==="equipment" || action==="pain") {
        linkedAction.current=true;
        const text=searchParams.get("note") ?? "";
        for (const key of ["adjust","note","reset"]) searchParams.delete(key);
        window.history.replaceState(null,"",url);
        if (reset) resetToOriginal();
        else if (action==="time" || action==="equipment" || action==="pain") {
          setMode(action); setNote(text);
          void runAdjust(action,text);
        }
        return;
      }
      if (searchParams.get("adjust") || searchParams.get("reset")) return;
      if (!profile?.injuryAutoAdjust || !injuryFitDue || injuryAutoRan.current) return;
      injuryAutoRan.current=true;
      fit(false);
    });
    return ()=>{ cancelled=true; };
  });

  const region = lastPainNote && detectPainRegion(lastPainNote);
  const side = region==="low back" ? undefined : lastPainNote?.match(/\b(both|left|right)\b/i)?.[1].toLowerCase() as "both"|"left"|"right"|undefined;
  async function remember() {
    if (!region) return;
    const injuries = applyInjuryAction(savedInjuries,{name:"save_injury",region,side});
    try {
      await updateProfile({injuries,injuryPromptSeen:true});
      setLastPainNote(null);
      setMessage("Saved. You can change this in Settings.");
    } catch {setMessage("Couldn’t save. Try again in Settings.");}
  }
  return <section className="adjust">
    {injuryFitDue && !adjBusy && <div className="card fit">
      <p>Today loads {injuriesPhrase(injuriesToday)}. Want Derek&apos;s swaps for it today? You can undo with Reset to original.</p>
      <button className="btn-primary mt-2" onClick={()=>fit(false)}>Fit this workout</button>
      <button className="btn-ghost" onClick={()=>fit(true)}>Always fit it, don&apos;t ask</button>
      <button className="btn-ghost" onClick={markInjuryChecked}>Keep today as planned</button>
    </div>}
    <details ref={panel} className="card">
      <summary>Adjust workout</summary>
      <label>What changed?
        <select value={mode} onChange={e=>{setMode(e.target.value as AdjustMode);setNote("");setMessage("");}}>
          <option value="time">Less time</option><option value="equipment">Missing equipment</option>
          <option value="pain">Something hurts</option>
        </select>
      </label>
      {mode === "time" && (
        <p>Spotter&apos;s first suggestion: do what you can now and check off the rest later today or tomorrow. The app saves exactly where you leave off. Trim only if you can&apos;t get back to it within a day.</p>
      )}
      <label>{mode==="time" ? "Minutes available" : mode==="pain" ? "Where does it hurt?" : "What’s missing?"}
        <input value={note} onChange={e=>setNote(e.target.value)} maxLength={500}/>
      </label>
      {mode === "time" ? (
        <>
          <button className="btn-primary" disabled={adjBusy} onClick={() => setMessage(
            "Good call. Train what you can now and leave the rest unchecked. It'll be right here waiting, knock it out later today or tomorrow."
          )}>I&apos;ll finish the rest later, keep today whole</button>
          <button className="btn-ghost" disabled={adjBusy || !note.trim()} onClick={()=>void runAdjust(mode,
            /^\d+$/.test(note.trim()) ? note.trim()+" minutes" : note)}>
            {adjBusy ? "Trimming…" : "I can't get back to it, trim today to fit"}
          </button>
        </>
      ) : (
        <button className="btn-primary" disabled={adjBusy || !note.trim()} onClick={()=>void runAdjust(mode,note)}>Apply changes</button>
      )}
    </details>
    {adjBusy && <p role="status">Checking your workout…</p>}
    {message && <p role="status" className="card">{message}</p>}
    {adjInfo && <div className="card"><p>{adjInfo.reasoning}</p><p>Spotter&apos;s answer is on this card. Check the movement above.</p>
      <ul>{adjInfo.changes.map((change,i)=><li key={i}>{change}</li>)}</ul>
      {region && savedInjuries.length < MAX_INJURIES && !savedInjuries.some(i=>i.region===region && i.side===side) &&
        <button className="btn-ghost" onClick={remember}>Remember this. Fit every session around it</button>}
    </div>}
    {hasOriginal && <button className="btn-ghost" disabled={adjBusy} onClick={resetToOriginal}>Reset to original</button>}
  </section>;
}
