"use client";
import { useEffect,useState,useRef } from "react";
import MemberShell from "@/components/MemberShell";
import BarcodeScanner from "@/components/BarcodeScanner";
import { useAuth } from "@/lib/auth-context";
import { localFirebase } from "@/lib/firebase";
import { deviceKeys } from "@/lib/deviceKeys";
import { buildChecklist,dayKey,fileToScaledBase64,mealAnalysis,mealContext,readMeals,prependMeal,type LoggedMeal,type MealAnalysis } from "@/lib/meal";
import { activityRecorder,getGamification } from "@/stores/gamification";
import { dailyFiveStreakCopy } from "@/lib/streakVoice";
import { shouldGenerateWeeklyNote } from "@/lib/nutritionWeek";
import { foodVoice } from "@/lib/foodVoice";
import { pruneTodayBriefs } from "@/lib/todayBriefCache";

export default function Page(){
  const [day,setDay]=useState(()=>dayKey());
  useEffect(()=>{
    const tick=()=>setDay(dayKey());
    const timer=setInterval(tick,15000);
    window.addEventListener("focus",tick);
    return ()=>{clearInterval(timer);window.removeEventListener("focus",tick);};
  },[]);
  return <MemberShell title="Nutrition"><Nutrition day={day} key={day}/></MemberShell>;
}

function Nutrition({day}:{day:string}){
  const {user,profile}=useAuth();
  const member=user!,uid=member.uid;
  const [log,setLog]=useState(()=>readMeals(uid));
  const [selected,select]=useState<LoggedMeal>();
  const [all,showAll]=useState(false);
  const [busy,setBusy]=useState(false);
  const [scanning,scan]=useState(false);
  const [message,say]=useState("");
  const [streak,setStreak]=useState<number|null>(null);
  const [note,setNote]=useState("");
  const [storageError,warn]=useState(false);
  const fired=useRef(false);
  const checklist=buildChecklist(profile);
  const key=deviceKeys.checklist(uid,day);
  const [checks,check]=useState<Record<string,boolean>>(()=>{
    try{return JSON.parse(localStorage.getItem(key)??"{}")??{};}catch{return {};}
  });
  const auto=log.some(m=>dayKey(new Date(m.at))===day);
  const checked=(id:string)=>(auto&&id==="log")||checks[id]===true;
  const done=checklist.filter(i=>checked(i.key)).length;
  const copy=dailyFiveStreakCopy(streak,done===5);
  const db=localFirebase().db;

  useEffect(()=>{
    let active=true;
    void getGamification(db,uid).then(g=>{if(active)setStreak(g.currentStreak);}).catch(()=>{});
    return ()=>{active=false;};
  },[db,uid]);
  useEffect(()=>{
    try{localStorage.setItem(key,JSON.stringify(auto?{...checks,log:true}:checks));}
    catch{queueMicrotask(()=>warn(true));}
  },[auto,checks,key]);
  useEffect(()=>{
    if(done!==5 || fired.current || day!==dayKey()) return;
    const id=deviceKeys.streak(uid,day);
    try{if(localStorage.getItem(id))return;}catch{}
    fired.current=true;
    void activityRecorder(db,uid,"nutrition")().then(({state})=>{
      setStreak(state.currentStreak);
      try{localStorage.setItem(id,"1");}catch{warn(true);}
    }).catch(()=>{fired.current=false;say("Streak update unavailable. Reload to retry.");});
  },[day,db,done,uid]);
  useEffect(()=>{
    if(!shouldGenerateWeeklyNote(log))return;
    const cache=deviceKeys.nutritionWeek(uid,day);
    const controller=new AbortController();
    const {signal}=controller;
    void (async()=>{
      let result:unknown;
      try{result=localStorage.getItem(cache);}catch{}
      if(!foodVoice(result)){
        const token=await member.getIdToken();
        const response=await fetch("/api/nutrition-week",{method:"POST",signal,
          headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
          body:JSON.stringify({meals:mealContext(log)})});
        if(!response.ok)return;
        result=(await response.json()).note;
      }
      if(!signal.aborted && foodVoice(result)){
        setNote(result);
        try{localStorage.setItem(cache,result);}catch{}
      }
    })().catch(()=>{});
    return ()=>controller.abort();
  },[day,log,member,uid]);

  function add(a:MealAnalysis,thumb:string){
    if(localFirebase().auth.currentUser?.uid!==uid || dayKey()!==day)return;
    const entry={...a,thumb,at:new Date().toISOString()};
    const next=[entry,...log].slice(0,12);
    setLog(next);select(entry);say("");
    try{prependMeal(localStorage,uid,entry);pruneTodayBriefs(localStorage,uid);}catch{warn(true);}
    void activityRecorder(db,uid,"nutrition")().then(({state})=>setStreak(state.currentStreak))
      .catch(()=>say("Meal logged here. Streak update unavailable."));
  }
  async function lookup(code:string){
    scan(false);
    setBusy(true);
    try{
      const token=await member.getIdToken();
      const response=await fetch("/api/barcode",{method:"POST",signal:AbortSignal.timeout(10000),
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
        body:JSON.stringify({code:code.trim()})});
      if(!response.ok)throw Error();
      const a=mealAnalysis((await response.json()).analysis);
      if(a)add(a,"");
      else say("Item missing from the demo catalog. Try a photo.");
    }catch{say("Lookup failed. Try a photo instead.");}
    finally{setBusy(false);}
  }
  async function photo(file?:File){
    if(!file||busy)return;
    say("");setBusy(true);
    try{
      const image=await fileToScaledBase64(file).catch(()=>null);
      if(!image){say("Couldn’t open that photo. Try a JPEG or take another picture.");return;}
      const token=await member.getIdToken();
      const response=await fetch("/api/meal",{method:"POST",signal:AbortSignal.timeout(30000),
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
        body:JSON.stringify({imageBase64:image.base64,mimeType:"image/jpeg",recentPlates:mealContext(log)})});
      const a=response.ok?mealAnalysis((await response.json()).analysis):null;
      if(!a)throw Error();
      add(a,image.thumb);
    }catch{say("Couldn’t upload your plate. Check your connection and try again.");}
    finally{setBusy(false);}
  }
  return <div className="space-y-4">
    <section className="card program">
      <div className="flex justify-between items-center"><h2>Daily Five</h2><strong className="eyebrow">{done} of 5</strong></div>
      <div className="flex gap-1 mb-4" aria-hidden>{checklist.map((i,n)=><span key={i.key}
        className={"h-1.5 rounded-full flex-1 "+(n<done?"bg-lime-300":"bg-white/15")}/>)}</div>
      {checklist.map(({key:id,label})=><label key={id} className="flex gap-3 items-center min-h-12 py-2 border-b border-white/10">
        <input className="size-5 shrink-0 accent-lime-300" type="checkbox" checked={checked(id)} disabled={id==="log"&&auto}
          onChange={()=>check(prev=>({...prev,[id]:!prev[id]}))}/>{label}</label>)}
      {copy.badge && <p className="mt-4 text-amber-200">{copy.badge}</p>}
      {copy.note && <p className="mt-2 muted">{copy.note}</p>}
    </section>
    {storageError && <p role="alert">Device storage is full or unavailable. Changes may disappear on reload.</p>}
    {note && <section className="card"><p className="eyebrow">Your week</p><p>{note}</p></section>}
    <section className="card">
      <p className="eyebrow">Spotter</p><h2>Show me your plate</h2>
      <p className="muted mb-4">Get one idea for your next meal. Your meal history stays on this device.</p>
      <fieldset disabled={busy}>
        {["Take a photo","Choose a photo"].map((label,i)=><label key={label}
          className={(i?"secondary":"btn-primary")+" w-full mb-2 cursor-pointer focus-within:ring"}>
          {label}<input className="sr-only" type="file" accept="image/*" capture={i?undefined:"environment"}
            onChange={e=>{void photo(e.target.files?.[0]);e.target.value="";}}/></label>)}
        <button className="btn-ghost w-full" onClick={()=>scan(true)}>Scan a barcode</button>
        <form onSubmit={e=>{e.preventDefault();lookup(String(new FormData(e.currentTarget).get("code")));}}>
          <label>Barcode number<input inputMode="numeric" name="code" required placeholder="Demo 00000017"/></label>
          <button className="secondary w-full">Look up item</button>
        </form>
      </fieldset>
      {scanning && <BarcodeScanner onDetected={lookup} onClose={()=>scan(false)}/>}
      <p role="status">{busy?"Reading your plate…":message}</p>
      {selected && <div className="mt-5 break-words" aria-live="polite"><h2>{selected.meal}</h2>
        <p className="muted">{selected.observations.join(" · ")}</p>
        <p>{selected.plantStrength}</p><p className="mt-2 font-semibold">{selected.coachTip}</p></div>}
    </section>
    {!!log.length && <section className="card"><h2>Recent meals</h2>
      {log.slice(0,all?12:4).map((m,i)=><button key={m.at+i} onClick={()=>select(m)}
        className="flex w-full text-left gap-3 items-center py-2 border-b border-white/10">
        <span className="size-12 rounded-xl bg-cover bg-black/20 grid place-items-center shrink-0"
          style={m.thumb?{backgroundImage:'url("'+m.thumb+'")'}:{}} aria-hidden>{!m.thumb&&"▥"}</span>
        <span className="break-words min-w-0">{m.meal}<br/><small className="muted">{new Date(m.at).toLocaleDateString()}</small></span>
      </button>)}
      {log.length>4 && <button className="btn-ghost" onClick={()=>showAll(!all)}>{all?"Show fewer":"Show all meals"}</button>}
    </section>}
  </div>;
}
