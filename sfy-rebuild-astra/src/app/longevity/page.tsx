"use client";
import { useState,useEffect } from "react";
import { collection,getDocsFromServer,query,orderBy,limit } from "firebase/firestore";
import { localFirebase } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { activityRecorder } from "@/stores/gamification";
import MemberShell from "@/components/MemberShell";
import ReactionGame from "@/components/ReactionGame";
import BalanceTimer from "@/components/BalanceTimer";
import ScoringInputsCard from "@/components/ScoringInputsCard";
import { normalizeUnit } from "@/lib/weightUnits";
import { LONGEVITY_TESTS } from "@/lib/longevityTests";
import { formatStoredSeconds } from "@/lib/balanceTimer";
import { improvementDelta,mergedReadings,validSnapshot,type LongevitySession,type YouthspanResult } from "@/lib/longevity";
import { deviceKeys } from "@/lib/deviceKeys";
import { pruneTodayBriefs } from "@/lib/todayBriefCache";
import { WEEK0_GIFT,week0CardCopy } from "@/lib/postSignup";
import { freshSnapshotBackup,SNAPSHOT_STORAGE_KEY,snapshotScoreFromStorage } from "@/lib/snapshotCarry";
import { dashFreeText } from "@/lib/dashFree";
import { programPositionFor } from "@/lib/program";
import { recommendTier } from "@/lib/tier";

const extra=[
  ["age","Age in years"],["pushups","Max push-ups"],["trainingDays","Training days per week"],
  ["sleepHours","Hours of sleep per night"],["restingHR","Resting heart rate"],
  ["bpSystolic","Blood pressure (top)"],["bpDiastolic","Blood pressure (bottom)"]
];

export default function Page(){
  return <MemberShell title="Youthspan"><Assessment/></MemberShell>;
}

function Assessment(){
  const {user,profile,mergeProgram}=useAuth();
  const uid=user!.uid;
  const [history,setHistory]=useState<LongevitySession[]>();
  const [result,setResult]=useState<YouthspanResult>();
  const [error,fail]=useState("");
  const [busy,setBusy]=useState(false);
  const [notice,tell]=useState("");
  const [version,retry]=useState(0);
  const [fields,setFields]=useState<Record<string,string>>({});
  const [round,reset]=useState(0);
  const [gift]=useState(()=>{
    try{return week0CardCopy(snapshotScoreFromStorage(freshSnapshotBackup(localStorage.getItem(SNAPSHOT_STORAGE_KEY))));}
    catch{return week0CardCopy(null);}
  });
  useEffect(()=>{
    let active=true;
    const ref=collection(localFirebase().db,"longevity_tests",uid,"sessions");
    void getDocsFromServer(query(ref,orderBy("takenAt","desc"),limit(12))).then(snap=>{
      if(!active)return;
      const rows=snap.docs.map(s=>s.data() as LongevitySession);
      setHistory(rows);
      try{
        const cached=JSON.parse(localStorage.getItem(deviceKeys.youthspan(uid))??"null");
        if(validSnapshot(cached)&&cached.score===rows[0]?.score&&cached.label===rows[0].label)setResult(cached);
      }catch{}
    }).catch(()=>{if(active)fail("Couldn’t load your history.");});
    return ()=>{active=false;};
  },[uid,version]);

  async function submit(){
    if(!user||busy)return;
    const inputs=Object.fromEntries(Object.entries(fields).filter(([,text])=>text.trim()).map(([key,text])=>[key,Number(text)]));
    if(!mergedReadings({},inputs)){fail("Check your values. Balance tops out at 60 seconds, the floor test at 10 and the hang at 120 seconds.");return;}
    setBusy(true);fail("");tell("");
    try{
      const response=await fetch("/api/youthspan",{method:"POST",
        headers:{Authorization:"Bearer "+await user.getIdToken(),"Content-Type":"application/json"},
        body:JSON.stringify({inputs})});
      if(response.status===409){fail("Your results changed on another screen. Reload before retrying.");return;}
      if(!response.ok)throw Error();
      const {result,session,patch}=await response.json();
      if(!validSnapshot(result)||localFirebase().auth.currentUser?.uid!==uid)return;
      setResult(result);setHistory(old=>[session,...old??[]].slice(0,12));setFields({});reset(n=>n+1);
      if(patch){
        mergeProgram(uid,patch);
        tell(profile?.tierSource==="manual"?"Your starting numbers are in. Your chosen tier stays the same.":
          "Your starting numbers are in. "+recommendTier(session.values).rationale);
      }
      try{pruneTodayBriefs(localStorage, user.uid);localStorage.setItem(deviceKeys.youthspan(uid),JSON.stringify(result));}catch{}
      void activityRecorder(localFirebase().db,uid,"manual")().catch(()=>tell("Results saved. Streak update unavailable."));
      window.scrollTo(0,0);
    }catch{fail("Couldn’t confirm the save. Reload to check your history.");}
    finally{setBusy(false);}
  }

  if(!history)return error?<p role="alert">{error} <button className="secondary" onClick={()=>{fail("");retry(n=>n+1);}}>Try again</button></p>:<p>Loading your history…</p>;
  const latest=history[0],baseline=history.at(-1);
  function field(key:string,label:string){
    return <label key={key} className="block mt-3">{label}
      <input className="input" type="number" min={0} step="any" inputMode="decimal"
        placeholder={latest?.values[key]==null?"":String(latest.values[key])}
        value={fields[key]??""} onChange={e=>setFields({...fields,[key]:e.target.value})}/>
    </label>;
  }
  return <div className="space-y-4">
    {programPositionFor(profile).week===0 && <section className="card"><p className="eyebrow">{WEEK0_GIFT.eyebrow}</p>
      <h2>{WEEK0_GIFT.title}</h2><p>{gift.body}</p></section>}
    {notice && <p role="status">{notice}</p>}
    {latest && <section className="card program">
      <p className="eyebrow">Youthspan Snapshot · Week {latest.week}</p>
      <h2>{latest.score} · {latest.label}</h2>
      {result && <><p>{dashFreeText(result.summary)}</p>
        {result.drivers.map((d,i)=><p key={i} className="mt-2"><strong>{d.label}</strong> · {dashFreeText(d.note)}</p>)}
        <p className="eyebrow mt-4">This week</p><p>{dashFreeText(result.topLever)}</p>
        <p className="muted mt-2">{dashFreeText(result.encouragement)}</p></>}
    </section>}
    {latest && <section className="card"><h2>Your progress</h2>
      {history.length>1 && <p className="muted">Change since {new Date(baseline!.takenAt).toLocaleDateString()}. Positive means improvement.</p>}
      {LONGEVITY_TESTS.map(t=>{
        const current=latest.values[t.key];
        const delta=improvementDelta(t,baseline?.values[t.key],current);
        return current==null?null:<p key={t.key} className="py-2">{t.name} · {current} {t.unit}
          {delta!=null&&delta!==0&&<strong>{delta>0?" +":" "}{Number(delta.toFixed(2))}</strong>}</p>;
      })}
      <details><summary>Saved results</summary>{history.map(s=><p key={s.takenAt}>{new Date(s.takenAt).toLocaleString()} · Week {s.week} · {s.score}</p>)}</details>
    </section>}
    <h2>{latest?"Retake any test":"Five longevity tests"}</h2>
    {latest && <p className="muted">Leave a field blank to keep your last reading.</p>}
    <fieldset className="space-y-4" disabled={busy} key={round}>
      {LONGEVITY_TESTS.map((t,i)=>{
        const val=fields[t.key]||latest?.values[t.key];
        return <section className="card" key={t.key}>
          <p className="eyebrow">{i+1} / 5 · {t.measures}</p>
          <h2>{t.name} <span className="relative inline-block">
            <span aria-hidden style={{ visibility: "hidden" }}>{`120 ${t.unit}`}</span>
            {val!=null && <span style={{ position: "absolute", inset:0 }}>{val} {t.unit}</span>}
          </span></h2>
          <p>{t.protocol}</p>
          {t.noGearAlt && profile?.equipmentTier!=="full_gym" && <p className="mt-2">{t.noGearAlt.text}</p>}
          <p className="muted my-3">Excellent · {t.excellent}</p>
          {t.widget==="balance" && <BalanceTimer value={fields[t.key]??""}
            onBest={n=>setFields({...fields,[t.key]:formatStoredSeconds(n)})}
            onClear={()=>setFields({...fields,[t.key]:""})} doneNote="Best attempt entered below."/>}
          {t.widget==="reaction"?<ReactionGame onComplete={ms=>setFields(prev=>({...prev,[t.key]:String(ms)}))}/>
            :field(t.key,t.name+" ("+t.unit+")")}
        </section>;
      })}
      <details className="card"><summary>Optional markers</summary>{extra.map(([key,label])=>field(key,label))}</details>
      <button className="btn-primary w-full" onClick={submit}>{busy?"Saving…":latest?"Save retest & recalculate":"Get my Youthspan score"}</button>
    </fieldset>
    {error && <p role="alert">{error}</p>}
    <ScoringInputsCard unit={normalizeUnit(profile?.weightUnit)}/>
  </div>;
}
