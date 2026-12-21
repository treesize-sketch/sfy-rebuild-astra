"use client";
import { useState,useEffect,useCallback,useRef } from "react";
import { useAuth } from "@/lib/auth-context";
import { deviceKeys } from "@/lib/deviceKeys";
import { syntheticMember,tribeFilter,REACTIONS,type CommunityMember,type CommunityPost } from "@/lib/community";
import type { CommunityDigest } from "@/server/communityCoach";

type FeedData={introduced:true;posts:CommunityPost[];members:CommunityMember[];self:CommunityMember}|{introduced:false};
type Reactions=Record<string,string[]>;
function readReactions():Reactions{
  try{
    const raw=JSON.parse(localStorage.getItem(deviceKeys.reacted)??"{}");
    if(raw&&typeof raw==="object"&&Object.values(raw).every(Array.isArray))return raw;
  }catch{}
  return {};
}
export default function Feed(){
  const {user}=useAuth();
  const [data,setData]=useState<FeedData>();
  const [digest,setDigest]=useState<CommunityDigest>();
  const [text,edit]=useState("");
  const [kind,choose]=useState("win");
  const [everyone,all]=useState(false);
  const [error,fail]=useState(false);
  const [busy,setBusy]=useState(false);
  const [reactions,react]=useState(readReactions);
  const lock=useRef(false);
  const allowed=syntheticMember(user?.email);
  const call=useCallback(async(path:string,body:object)=>{
    if(!user||!allowed)throw Error();
    const response=await fetch("/api/"+path,{method:"POST",headers:{Authorization:"Bearer "+await user.getIdToken(),
      "Content-Type":"application/json"},body:JSON.stringify(body)});
    if(!response.ok)throw Error();
    return response.json();
  },[user,allowed]);
  const [refresh,reload]=useState(0);
  useEffect(()=>{
    let active=true;
    if(allowed)void call("community-feed",{kind:"read"}).then(response=>{
      if(active){setData(response);fail(false);}
    }).catch(()=>{if(active)fail(true);});
    return ()=>{active=false;};
  },[allowed,call,refresh]);
  useEffect(()=>{
    if(!data?.introduced||!user)return;
    try{localStorage.setItem(deviceKeys.introduced(user.uid),"1");}catch{}
    let active=true;
    void call("community-digest",{}).then(d=>{if(active)setDigest(d);}).catch(()=>{});
    return ()=>{active=false;};
  },[call,data?.introduced,user]);
  if(!allowed)return <p>Use an example.test account in the local emulator.</p>;
  async function send(action:string,id?:string,key?:string){
    if(lock.current)return;
    lock.current=true;setBusy(true);fail(false);
    try{
      if(action==="draft"){edit((await call("intro",{})).intro);return;}
      if(id&&key&&readReactions()[id]?.includes(key))return;
      const result=await call("community-feed",{kind:action,text,id,key});
      setData(result);
      if(id&&key){
        const saved=readReactions();
        saved[id]=[...saved[id]??[],key];react(saved);
        try{localStorage.setItem(deviceKeys.reacted,JSON.stringify(saved));}catch{}
      }else edit("");
    }catch{fail(true);}
    finally{setBusy(false);lock.current=false;}
  }
  const posts=data?.introduced?(everyone?data.posts:tribeFilter(data.posts,data.self)):[],
    people=data?.introduced?(everyone?data.members:tribeFilter(data.members,data.self)):[];
  return <div className="space-y-4">
    <p className="eyebrow">Local review · synthetic accounts</p>
    {error && <p role="alert">Couldn’t complete that request. Please try again.</p>}
    {!data ? error?<button className="secondary" onClick={()=>reload(n=>n+1)}>Try again</button>:<p>Loading…</p>:
      <fieldset disabled={busy} className="card space-y-3">
        {data.introduced?<label>Share a post<select value={kind} onChange={e=>choose(e.target.value)}>
          <option value="win">Win</option><option value="checkin">Check-in</option>
        </select></label>:<>
          <h2>Introduce yourself</h2>
          <p>Posting shares your first name, goal, age band, training block and week with the group.</p>
          <button className="secondary" onClick={()=>send("draft")}>Draft an introduction</button>
        </>}
        <textarea aria-label="Post text" maxLength={500} value={text} onChange={e=>edit(e.target.value)}/>
        <button className="btn-primary" disabled={!text.trim()} onClick={()=>send(data.introduced?kind:"intro")}>
          {data.introduced?"Share with your tribe":"Post introduction"}</button>
      </fieldset>}
    {data?.introduced && <>
      {digest&&<section className="card"><h2>Your tribe</h2><p>{digest.digest}</p>
        {digest.connections.map((c,i)=><p key={i}>{c.firstName} · {c.why}</p>)}<p>{digest.nudge}</p></section>}
      <button className="secondary" onClick={()=>all(!everyone)}>{everyone?"My tribe":"Everyone"}</button>
      <details className="card"><summary>Members</summary>
        {people.map(m=><p key={m.uid}>{m.firstName} · {m.blockName} week {m.week}</p>)}</details>
      {!posts.length&&<p>No posts in this view yet.</p>}
      {posts.map(p=><article className="card" key={p.id}><h2>{p.firstName} · {p.kind}</h2>
        <p className="break-words">{p.text}</p>
        {REACTIONS.map(r=><button key={r.key} aria-label={r.label} disabled={busy||!!reactions[p.id]?.includes(r.key)}
          onClick={()=>send("reaction",p.id,r.key)}>{r.emoji} {p.reactions[r.key]??0}</button>)}
      </article>)}
    </>}
  </div>;
}
