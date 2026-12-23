"use client";
import { readMeals,mealContext } from "@/lib/meal";
import AppTour from "@/components/AppTour";
import FirstVisitNote from "@/components/FirstVisitNote";
import { noteKeysToMarkSeen,noteSeenKey,tourSeenKey,shouldStartTour } from "@/lib/appTour";
import { deviceKeys } from "@/lib/deviceKeys";
import { blockIntroTitle,blockIntroEyebrow,daysLeftLabel,programLine,consistencyTip } from "@/lib/todayChrome";
import { readCardioLog } from "@/lib/cardioLog";
import { briefSessionId,todayBriefKey } from "@/lib/todayBriefCache";
import { safeParseBrief,type CoachBrief } from "@/lib/brief";
import Link from "next/link";
import { collection,getDocs,limit,query } from "firebase/firestore";
import { localFirebase } from "@/lib/firebase";
import { programPositionFor,daysLeftInBlock,CYCLE_RESTART_ABS_WEEK } from "@/lib/program";
import { isOnRamp,effectiveTimeTier,onRampIntroWhy } from "@/lib/onRamp";
import { buildPhaseRing } from "@/lib/phaseRing";
import { dashFreeText, dashFreeTitle, dayTitleForDisplay } from "@/lib/dashFree";
import { homeCoachLines,fallbackFocus } from "@/lib/brief";
import { runProgramJump,markShelvedSessions,clearJumpedSessionCache } from "@/lib/sessionArchive";
import { readCycleRestartDeclined,writeCycleRestartDeclined } from "@/lib/cycleRestartConfirm";
import { commitProgramJump } from "@/lib/sessionArchiveStore";
import { clearLastSetsCache } from "@/lib/lastSetsStore";
import { pruneTodayBriefs } from "@/lib/todayBriefCache";
import { refreshProgress } from "@/stores/progress";
import { workoutRequest } from "@/stores/openWorkout";
import { getGamification } from "@/stores/gamification";
import ProgramMap from "@/components/ProgramMap";
import CardioCard from "@/components/CardioCard";
import InjuryPromptCard, { showInjuryPrompt } from "@/components/InjuryPromptCard";
import {memberComparisons} from "@/lib/memberComparisons";
import AgeGroupCompareOffer from "@/components/AgeGroupCompare";
import ScoringInputsCard from "@/components/ScoringInputsCard";
import { normalizeUnit } from "@/lib/weightUnits";
import { useAuth } from "@/lib/auth-context";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { getPRs, filterTrackedPRs, displayPRWeight, type PRMap } from "@/lib/prs";
import MemberShell from "@/components/MemberShell";

export default function Page() {
  const { profile,updateProfile } = useAuth();
  return <MemberShell title="Today"><Today/><InjuryPromptCard offer={showInjuryPrompt(profile)} injuries={profile?.injuries} onSave={updateProfile}/>
    <ScoringInputsCard unit={normalizeUnit(profile?.weightUnit)}/>
  </MemberShell>;
}

function YouthspanSummary({uid}:{uid:string}) {
  const [tested,setTested]=useState<boolean>();
  useEffect(()=>{
    let active=true;
    const sessions=collection(localFirebase().db,"longevity_tests",uid,"sessions");
    void getDocs(query(sessions,limit(1))).then(rows=>{if(active)setTested(!rows.empty);}).catch(()=>{});
    return ()=>{active=false;};
  },[uid]);
  return <details className="card"><summary>Youthspan Snapshot</summary>
    <p>Take the five Youthspan tests to get your Youthspan score and a per-marker breakdown.</p>
    <Link href="/longevity">{tested ? "Retake the Youthspan tests →" : "Go to Youthspan tests →"}</Link>
  </details>;
}

function Records({finished}:{finished:boolean}) {
  const { user, profile } = useAuth();
  const [records,setRecords] = useState<PRMap>();
  const [failed,setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    if (user) void getPRs(user.uid).then(map => { if (current) setRecords(filterTrackedPRs(map)); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  },[user]);
  const comparisons=finished&&profile&&records?memberComparisons(profile,records):[];
  return <details className="card mt-4"><summary>Personal records</summary>
    {failed ? "Couldn’t load records." : !records ? "Loading…" : !Object.keys(records).length ? "No records yet." :
      Object.entries(records).map(([key,r]) => <p key={key}>{key} · {r.weight > 0 ?
        displayPRWeight(r, normalizeUnit(profile?.weightUnit)) + " × " : ""}{r.reps}</p>)}
    {comparisons.length>0 && <><h2>Age-group comparisons</h2>
      {comparisons.map(({name,result})=><div key={name} className="mb-2">
        <p>{name} · {result.bandLabel} · {result.category}</p>
        {result.populationCaveat && <p className="muted">{result.populationCaveat}</p>}
      </div>)}</>}
  </details>;
}

type Summary = Awaited<ReturnType<typeof refreshProgress>> & {
  shelvedIds:string[];label:string;declined:boolean;streak:number;badges:number
};

function Today(){
  const {user,profile,mergeProgram,refresh}=useAuth();
  const uid=user!.uid;
  const [tourOpen,setTourOpen]=useState(false);
  const [showBlockIntro,setShowIntro]=useState(false);
  const [coach,setCoach]=useState<CoachBrief>();
  const [data,setData]=useState<Summary>();
  const [error,setError]=useState("");
  const [modal,setModal]=useState<"block"|"change"|"restart"|null>(null);
  const [busy,setBusy]=useState(false);
  const [version,setVersion]=useState(0);
  const [target,setTarget]=useState(1);
  const jumpInFlight=useRef(false);
  const jumpGen=useRef(0);
  const pos = programPositionFor(profile);
  const onRamp=isOnRamp(profile);
  function reload(){ setData(undefined);setError("");setVersion(v=>v+1); }

  useEffect(()=>{
    if(!profile) return;
    let active=true;
    const genAtStart=jumpGen.current;
    const current=()=>active && !jumpInFlight.current && jumpGen.current === genAtStart;
    const {db}=localFirebase();
    const load=async()=>{
      const [next,history,game]=await Promise.all([
        refreshProgress(db,uid,profile,new Date(),current),
        getDocs(collection(db,"workouts",uid,"sessionHistory")),
        getGamification(db,uid)
      ]);
      if(!current()) return;
      if(profile.programCursorWeek!==next.week) {
        mergeProgram(uid,{programCursorWeek:next.week});
        return;
      }
      const pointer=next.place.pointer;
      const dayId=next.week===0 ? 0 : pointer?.dayId;
      const label=dayId===undefined || next.owed!=null ? "" :
        (await workoutRequest(profile,next.week)).days.find(d=>d.id===dayId)?.label;
      if (!current()) return;
      if(label===undefined) throw Error("Day unavailable");
      let declined=false;
      try {declined=readCycleRestartDeclined(localStorage,uid,profile.programStartDate);} catch {}
      const replay=new URLSearchParams(window.location.search).get("tour") === "1";
      if(replay) window.history.replaceState(null, "", "/dashboard");
      try {
        if (replay || shouldStartTour({seen:!!localStorage.getItem(tourSeenKey(uid)),
          noteSeenToday:!!localStorage.getItem(noteSeenKey("today",uid)),totalCheckIns:game.totalCheckIns})) setTourOpen(true);
        setShowIntro(next.week>0 && next.week<=22 && !localStorage.getItem(deviceKeys.intro(next.position.block.key,uid)));
      } catch { if(replay) setTourOpen(true); }
      setData({...next,declined,label,shelvedIds:history.docs.map(d=>d.id),
        streak:game.currentStreak,badges:game.badges.length});
    };
    void load().catch(()=>{if(current())setError("Couldn’t verify your next session. Your saved workouts are still available.");});
    return ()=>{active=false;};
  },[uid,profile,version,mergeProgram]);

  useEffect(()=>{
    if(!user || !profile || !data || data.week!==profile.programCursorWeek || data.week>22) return;
    const briefTarget=data.week>0 && data.owed==null && data.place.pointer ? {pointer:data.place.pointer} : null;
    const sessionId=briefTarget ? briefSessionId(briefTarget.pointer,effectiveTimeTier(profile,data.week),profile.equipmentTier??"full_gym") : null;
    const key=todayBriefKey(user.uid,sessionId);
    const controller=new AbortController();
    const {signal}=controller;
    void (async()=>{
      let cached:CoachBrief|null=null;
      try {
        pruneTodayBriefs(localStorage, user.uid, key);
        cached=safeParseBrief(localStorage.getItem(key)??"");
      } catch {}
      await Promise.resolve();
      if(signal.aborted) return;
      setCoach(cached??undefined);
      if(cached) return;
      const token=await user.getIdToken();
      const response=await fetch("/api/today",{method:"POST",signal,
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
        body:JSON.stringify({session: briefTarget ? briefTarget.pointer : null,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,cardioEntries:readCardioLog(user.uid),recentPlates:mealContext(readMeals(user.uid))})});
      if(!response.ok) return;
      const fresh=safeParseBrief(JSON.stringify((await response.json()).brief));
      if(signal.aborted || !fresh) return;
      setCoach(fresh);
      try {localStorage.setItem(key,JSON.stringify(fresh));} catch {}
    })().catch(()=>{ /* Keep the local focus when the coach is offline. */ });
    return ()=>controller.abort();
  },[user,profile,data]);

  const closeTour=()=>{
    setTourOpen(false);
    if(user) try {
      localStorage.setItem(tourSeenKey(user.uid),"1");
      for(const key of noteKeysToMarkSeen(user.uid)) localStorage.setItem(key,"1");
    } catch {}
  };
  const dismissBlockIntro=()=>{
    setShowIntro(false);
    try {localStorage.setItem(deviceKeys.intro(pos.block.key,uid),"1");} catch {}
  };
  if(error) return <section role="alert" className="card">{error}
    <button className="secondary" onClick={refresh}>Reload progress</button></section>;
  if(!data || data.week!==profile?.programCursorWeek) return <p role="status">Loading your progress…</p>;
  const {week,finishedIds,startedIds,shelvedIds,place,owed}=data;
  const block=buildPhaseRing({week:pos.week,blockKey:pos.block.key,onRamp,tier:effectiveTimeTier(profile,week),
    finishedIds,startedIds,shelvedIds});
  const left=daysLeftInBlock(profile.programStartDate,pos,new Date(),onRamp);
  const {focus,note}=homeCoachLines({position:pos,onRamp,note:coach?.note,focus:coach?.focus??fallbackFocus({position:pos,onRamp})});
  const dayId=week===0?0:place.pointer?.dayId ?? 0;
  const partial=startedIds.has("week"+week+"_"+pos.block.key+"_d"+dayId);
  const complete=week===23;
  const canRestart=complete && !Array.from(startedIds).some(id=>id.startsWith("week22_retest_"));

  async function jump(absWeek:number,restart=false) {
    if(jumpInFlight.current) return;
    jumpInFlight.current=true;
    ++jumpGen.current;
    setBusy(true);
    try {
      const result=await runProgramJump({uid,absWeek,currentAbsWeek:week,nowMs:Date.now(),
        supersededAt:new Date().toISOString(),shelveInProgress:restart,commit:commitProgramJump,
        markShelved:(ids,stamp)=>markShelvedSessions(localStorage,uid,ids,stamp),
        clearSessionCache:w=>clearJumpedSessionCache(localStorage,w),
        clearLastSets:clearLastSetsCache,pruneBriefs:()=>pruneTodayBriefs(localStorage,uid),
        mergeProfileLocal:programStartDate=>mergeProgram(uid,{programStartDate,assessmentCompleted:true,
          ...(restart ? {programCursorWeek: CYCLE_RESTART_ABS_WEEK} : {programCursorWeek: absWeek})})
      });
      if(!result.ok || (restart && result.noop)) throw Error();
      setModal(null); reload();
    } catch {setError("Couldn’t confirm the change. Reload your progress before trying again.");}
    finally {jumpInFlight.current=false;setBusy(false);}
  }

  return <div className="space-y-4 mb-4">
    {tourOpen && <AppTour onClose={closeTour} />}
    {!tourOpen && <FirstVisitNote screen="today" uid={uid}/>}
    {showBlockIntro && !tourOpen && (
      <section className="card"><p className="eyebrow">{blockIntroEyebrow(pos.week===22)}</p>
        <h2>{blockIntroTitle()}</h2>
        <p>{(onRamp && onRampIntroWhy(pos.block.key)) || pos.block.why}</p>
        <button className="btn-ghost" onClick={dismissBlockIntro}>Hide introduction</button>
      </section>
    )}
    <div className="flex justify-between items-center">
      <span className="eyebrow" aria-label={"Week "+pos.week+" · "+pos.block.name}>
        {programLine(effectiveTimeTier(profile,week),block.grid[0]?.cells.length)}</span>
      <button className="btn-ghost" onClick={()=>{setTarget(Math.max(1,pos.week));setModal("change");}}>Change</button>
    </div>
    <div data-tour="today">
    {complete ? <section className="card program">
      <h2>{canRestart?"Cycle complete":"Finish your retest"}</h2>
      {canRestart ? <>
        {!data.declined && <p>Your history stays with you when you start again.</p>}
        <button className="btn-ghost" onClick={()=>setModal("restart")}>Start another cycle</button>
        {!data.declined && <button className="btn-ghost" onClick={()=>{
          try {if(profile.programStartDate) writeCycleRestartDeclined(localStorage,uid,profile.programStartDate);} catch {}
          setData({...data,declined:true});
        }}>Stay here</button>}
      </> : <Link className="btn-primary" href="/workout">Review retest</Link>}
    </section> : owed==null && <section className="card program">
      <p className="eyebrow">{partial?"In progress":"Next up"}</p>
      <h2>{dayTitleForDisplay(data.label)}</h2>
      {coach && note && <p className="muted">{dashFreeText(coach.note)}</p>}
      <Link className="btn-primary mt-4" href={"/workout?day="+dayId}>{partial?"Resume workout":"Open workout"} <span aria-hidden>→</span></Link>
      {week===0 && <button className="btn-ghost" onClick={()=>{setTarget(1);setModal("change");}}>Start Push</button>}
    </section>}
    {owed!=null && <CardioCard uid={uid} pos={pos} onRamp={onRamp} owed refresh={reload}/>}
    </div>
    <div className="card flex gap-4 items-center">
      <Ring value={block.value} progress={block.done/Math.max(1,block.total)} onOpen={()=>setModal("block")}/>
      <div><h2>This phase</h2>
        {data.streak>=3 && <p>{data.streak}-day streak</p>}
        {data.badges>0 && <p>{data.badges} {data.badges===1?"badge":"badges"}</p>}
        <p className="muted">View your sessions</p>
        {left!=null && left>0 && <p className="muted text-sm">{daysLeftLabel(left,pos.block)}</p>}
      </div>
    </div>
    {focus && owed==null && !complete && <section className="card"><p className="eyebrow">Today’s focus</p>
      <h2>{dashFreeTitle(focus.title)}</h2><p>{dashFreeText(focus.text)}</p></section>}
    {owed==null && !complete && <CardioCard uid={uid} pos={pos} onRamp={onRamp} owed={false} refresh={reload}/>}
    <YouthspanSummary uid={uid}/>
    <Records finished={finishedIds.size>0}/>
    <AgeGroupCompareOffer finishedSessionCount={finishedIds.size} unit={normalizeUnit(profile?.weightUnit)}/>
    <Link className="secondary w-full" href="/train">Browse training</Link>
    <details className="card"><summary>Your 22-week map</summary><ProgramMap model={data.map}/></details>

    {modal === "block" && block.openable && (
      <Modal title="This phase" close={()=>setModal(null)}>
        {block.grid.map(row=><div key={row.week} className="flex items-center gap-2 py-2">
          <span>Week {row.week}</span>
          {row.cells.map((cell,i)=><span key={i} className={"phase-cell "+cell.status}
            aria-label={cell.label+" "+cell.status}>{cell.label}</span>)}
        </div>)}
        <p className="rounded-xl p-3 mt-3" style={{background: "#0c4a2a",color: "#ffffff"}}>
          Green means finished. Gold means you can pick up where you left off. {consistencyTip(block.grid[0]?.cells.length || 3)}</p>
      </Modal>
    )}
    {modal==="change" && <Modal title="Change week" close={()=>setModal(null)} busy={busy}>
      <label>Move to<select value={target} onChange={e=>setTarget(Number(e.target.value))}>
        {data.map.weeks.filter(w=>w.absWeek>0 && w.blockKey!=="flex").map(w=>
          <option key={w.absWeek} value={w.absWeek}>Week {w.absWeek} · {w.blockKey}</option>)}
      </select></label>
      <p>Completed sessions from that week onward move to history. Unfinished sessions stay available.</p>
      <button className="btn-primary mt-4" disabled={busy || target===week} onClick={()=>jump(target)}>Confirm week {target}</button>
    </Modal>}
    {modal==="restart" && <Modal title="Restart at Week 1?" close={()=>setModal(null)} busy={busy}>
      <p>Current workouts, including unfinished entries, move to history.</p>
      <button className="btn-primary mt-4" disabled={busy} onClick={()=>jump(CYCLE_RESTART_ABS_WEEK,true)}>Start Week 1</button>
    </Modal>}
  </div>;
}

function Ring({value,progress,onOpen}:{value:string;progress:number;onOpen:()=>void}){
  return <button aria-label={"This phase "+value} className="phase-ring" onClick={onOpen}
    style={{background:"conic-gradient(var(--sfy-lime) "+progress*360+"deg, #395446 0)"}}><span>{value}</span></button>;
}

function Modal({title,close,busy,children}:{title:string;close:()=>void;busy?:boolean;children:ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const node=dialog.current!;
    node.showModal();
    return ()=>node.close();
  },[]);
  return <dialog ref={dialog} aria-label={title} onCancel={e=>{e.preventDefault();if(!busy)close();}}
    className="progress-modal" style={{background: "rgba(0,0,0,0.7)",backdropFilter: "none"}}>
    <div style={{background: "#072e1c",padding:20}}>
      <div className="flex items-center justify-between"><h2>{title}</h2>
        <button style={{minHeight: 44}} disabled={busy} onClick={close}>Close</button></div>
      {children}
    </div>
  </dialog>;
}
