"use client";
import { useState,useEffect,useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { localFirebase } from "@/lib/firebase";
import { WELCOME,checkedAction,chatReply,nextQuestion,type Conversation } from "@/lib/chat";
import { gatherCoachContext,type CoachContext } from "@/lib/coachContext";
import { starterChips } from "@/lib/starterChips";
import { appendChat,resumeChats } from "@/stores/chat";
import { persistInjuryAction } from "@/stores/injuryAction";
import { pruneTodayBriefs } from "@/lib/todayBriefCache";
import MemberShell from "@/components/MemberShell";

function renderInlineBold(text: string): React.ReactNode {
  const parts = (text || "").split(/(\*\*[^*]+\*\*)/g);
  if (parts.length === 1) return text;
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
      <strong key={i}>{p.slice(2, -2)}</strong>
    ) : (
      p
    )
  );
}


function blank():Conversation{
  return {id:crypto.randomUUID(),title:"New conversation",messages:[WELCOME],updatedAt:""};
}
export default function Page(){
  return <MemberShell title="Spotter"><Chat/></MemberShell>;
}

function Chat(){
  const {user,profile,updateProfile,mergeProgram}=useAuth();
  const member=user!,uid=member.uid;
  const {db,auth}=localFirebase();
  const router=useRouter();
  const [thread,select]=useState<Conversation>();
  const [history,list]=useState<Conversation[]>([]);
  const [recent,context]=useState<CoachContext|null>(null);
  const [text,type]=useState("");
  const [warning,warn]=useState("");
  const [busy,setBusy]=useState(false);
  const [version,reload]=useState(0);
  const [show,toggle]=useState(false);
  const locked=useRef(false);
  const end=useRef<HTMLDivElement>(null);
  const active=useRef(false);
  useEffect(()=>{
    active.current=true;
    return ()=>{active.current=false;};
  },[]);
  useEffect(()=>{
    let current=true;
    void gatherCoachContext(uid,profile).then(c=>{if(current)context(c);}).catch(()=>{});
    return ()=>{current=false;};
  },[uid,profile]);
  useEffect(()=>{
    let current=true;
    void resumeChats(db,uid).then(rows=>{
      if(!current)return;
      list(rows);select(rows[0]??blank());warn("");
    }).catch(()=>{if(current)warn("Couldn’t open your conversations.");});
    return ()=>{current=false;};
  },[db,uid,version]);
  useEffect(()=>{if(thread&&thread.messages.length>1)end.current?.scrollIntoView({block:"nearest"});},[thread]);

  function display(value:Conversation){
    select(value);
    list(rows=>[value,...rows.filter(row=>row.id!==value.id)]);
  }
  async function ask(current:Conversation,raw:string,chip=false,retry=false){
    const question=raw.trim();
    if(locked.current||!question||auth.currentUser?.uid!==uid)return;
    locked.current=true;setBusy(true);warn("");
    try{
      const pending=retry?current:await appendChat(db,uid,current,{role:"user",content:question});
      display(pending);type("");
      const response=await fetch("/api/chat",{method:"POST",signal:AbortSignal.timeout(47000),
        headers:{Authorization:"Bearer "+await member.getIdToken(),"Content-Type":"application/json"},
        body:JSON.stringify({messages:pending.messages.slice(-40),recent})});
      if(!response.ok)throw Error();
      const data=await response.json();
      if(auth.currentUser?.uid!==uid)return;
      if(data.unavailable){warn(data.response);return;}
      const action=checkedAction(data.action?.name,data.action);
      if(action?.name==="set_nutrition_level"){
        await updateProfile({interventionLevel:action.level});
      }else if(action?.name==="save_injury"||action?.name==="clear_injury"){
        const injuries=await persistInjuryAction(db,uid,action.name,action);
        mergeProgram(uid,{injuries});
        try{pruneTodayBriefs(localStorage,uid);}catch{}
      }
      const reply=chatReply(data.response,action,chip);
      const saved=await appendChat(db,uid,pending,{role:"assistant",content:reply.content});
      display(saved);
      if(reply.href&&active.current&&auth.currentUser?.uid===uid)router.push(reply.href);
    }catch{warn("Couldn’t finish that request. Check your history before trying again.");}
    finally{locked.current=false;setBusy(false);}
  }
  useEffect(()=>{
    if(!thread || busy)return;
    const query=nextQuestion(window.location.href);
    if(!query)return;
    window.history.replaceState(window.history.state,"",query.clean);
    queueMicrotask(()=>{if(active.current)void ask(thread,query.question,true);});
  });

  if(!thread)return warning?<p role="alert">{warning} <button className="secondary" onClick={()=>reload(n=>n+1)}>Try again</button></p>:<p>Opening conversations…</p>;
  const last=thread.messages.at(-1);
  function open(row:Conversation){select(row);type("");warn("");toggle(false);}
  return <>
    <div className="flex justify-between gap-2 mb-4">
      <button className="secondary" disabled={busy} aria-expanded={show} onClick={()=>toggle(!show)}>History</button>
      <button className="secondary" disabled={busy} onClick={()=>open(blank())}>New chat</button>
    </div>
    {show&&<section className="card mb-4"><h2>History</h2>
      {!history.length&&<p>No past conversations yet.</p>}
      {history.map(row=><button key={row.id} className="w-full truncate text-left" disabled={busy}
        onClick={()=>open(row)}>{row.title}</button>)}</section>}
    <section aria-label="Conversation" role="log" className="space-y-3 max-h-[48dvh] overflow-auto">
      {thread.messages.map((m,i)=><div key={i} className={"card whitespace-pre-wrap break-words "+(m.role==="user"?"ml-8 bg-emerald-900":"mr-4")}>
        <p className="eyebrow mb-2">{m.role==="user"?"You":"Spotter"}</p><p>{renderInlineBold(m.content)}</p>
      </div>)}
      {busy&&<p role="status">Thinking…</p>}<div ref={end}/>
    </section>
    {warning&&<p role="alert" className="my-2">{warning} <button className="secondary" onClick={()=>reload(n=>n+1)}>Reload history</button></p>}
    {!busy&&last?.role==="user"&&<button className="secondary" onClick={()=>ask(thread,last.content,true,true)}>Retry question</button>}
    {thread.messages.length===1&&<div className="grid gap-2 my-3">
      {starterChips(recent).map(q=><button className="secondary text-left" key={q} disabled={busy} onClick={()=>ask(thread,q,true)}>{q}</button>)}
    </div>}
    <form className="mt-3" onSubmit={e=>{e.preventDefault();void ask(thread,text);}}>
      <label>Ask Spotter<textarea rows={2} maxLength={4000} disabled={busy} value={text} onChange={e=>type(e.target.value)}/></label>
      <button className="btn-primary w-full" disabled={busy||!text.trim()}>Send</button>
    </form>
  </>;
}
