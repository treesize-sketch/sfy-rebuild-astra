"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {useAuth} from "@/lib/auth-context";
import {useAccessFlags} from "@/lib/accessFlags";
import {SignIn} from "@/components/MemberShell";
import type {AdminStats,Membership} from "@/lib/adminStats";

const tiers:Record<Membership,string>={
  active:"Paid",past_due:"Past due",trialing:"Trial (Stripe)",comped:"Comped",
  free_trial:"No card yet",expired:"Expired"
};
type Feedback={id:string;text:string;path:string|null;name:string|null;email:string|null;createdAt:string|null;status:string};
type Summary={stats:AdminStats;feedback:Feedback[]};

function date(value?:string|null){
  if(!value||!Number.isFinite(Date.parse(value)))return "Unknown date";
  return new Date(value).toLocaleDateString();
}
function Members({rows}:{rows:AdminStats["recent"]}){
  return rows.length?rows.map(row=><div className="py-2 border-b border-white/10" key={row.uid}>
    <p className="break-all">{row.name||row.email||row.uid}</p>
    <p className="muted">{tiers[row.membership]} · {row.subscriptionPlan??"No plan"} · {
      row.membership==="trialing"&&row.trialEndsAt?"Trial ends "+date(row.trialEndsAt):
      row.currentPeriodEnd&&row.subscriptionPlan!=="pass"?"Period ends "+date(row.currentPeriodEnd):
      "Joined "+date(row.creationTime)}</p>
  </div>):<p>No signups yet.</p>;
}
export default function AdminPage(){
  const {user,loading}=useAuth();
  const flags=useAccessFlags(user);
  const isAdmin = flags.admin;
  const [version,reload]=useState(0);
  const [summary,show]=useState<Summary|null>(null);
  const [error,warn]=useState("");
  const [pending,setPending]=useState(false);
  const [all,toggle]=useState(false);
  useEffect(()=>{
    if(!user||!isAdmin)return;
    const controller=new AbortController();
    async function load(){
      const idToken=await user!.getIdToken();
      const response=await fetch("/api/admin",{method:"POST",signal:controller.signal,
        headers:{"Content-Type":"application/json"},body:JSON.stringify({idToken,action:"summary"})});
      if(!response.ok)throw Error();
      const data=await response.json();
      if(!controller.signal.aborted)show(data);
    }
    load().catch(()=>{if(!controller.signal.aborted)warn("Couldn’t load the dashboard. Try refreshing.");});
    return ()=>controller.abort();
  },[user,isAdmin,version]);
  async function resolve(item:Feedback){
    if(!user||pending)return;
    setPending(true);warn("");
    try{
      const idToken=await user.getIdToken();
      const resolved=item.status!=="resolved";
      const response=await fetch("/api/admin",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({idToken,action:"resolveFeedback",feedbackId:item.id,resolved})});
      if(!response.ok||!(await response.json()).ok)throw Error();
      show(s=>s&&({...s,feedback:s.feedback.map(f=>f.id===item.id?{...f,status:resolved?"resolved":"open"}:f)}));
    }catch{warn("Couldn’t update feedback. Refresh to check the current status.");}
    finally{setPending(false);}
  }
  if (loading || !user || !flags.ready) return !loading&&!user?<SignIn/>:<main className="shell" role="status">Checking access…</main>;
  if(!isAdmin)return <main className="shell"><p>This page is for the SFY team only.</p><Link href="/settings">Settings</Link></main>;
  const stats=summary?.stats;
  const open=summary?.feedback.filter(item=>item.status!=="resolved")??[];
  const items=all?summary?.feedback??[]:open;
  return <main className="shell space-y-4">
    <div className="flex justify-between items-center"><Link href="/settings"><span aria-hidden="true">← </span>Settings</Link>
      <button className="secondary" disabled={pending} onClick={()=>{warn("");show(null);reload(v=>v+1);}}>Refresh</button>
    </div>
    <h1>Team dashboard</h1>
    {error&&<p role="alert">{error}</p>}
    {!stats&&!error&&<p role="status">Loading dashboard…</p>}
    {stats&&<>
      <section className="card">
        <h2>Total signups · {stats.total}</h2>
        <p>{stats.signupsLast7Days} this week · {stats.signupsLast30Days} in 30 days</p>
        <p>{stats.activeNow} active in report · {stats.activePaying} paying</p>
        <p>Trial to paid · {Math.round(stats.conversionRate*100)}%</p>
        <p>Estimated MRR · ${stats.mrr}</p>
        <p className="muted">The estimate uses legacy subscription rates. Recent signups without cards count in the activity report even when checkout is required.</p>
      </section>
      <section className="card"><h2>Membership tiers</h2>
        {(Object.keys(tiers) as Membership[]).map(key=><p className="flex justify-between" key={key}>{tiers[key]}<strong>{stats.byMembership[key]}</strong></p>)}
      </section>
      {stats.needsAttention.length>0&&<section className="card"><h2>Needs attention</h2><Members rows={stats.needsAttention}/></section>}
      <section className="card space-y-2">
        <h2>Feedback inbox · {open.length} open</h2>
        <button className="secondary" onClick={()=>toggle(v=>!v)}>{all?"Hide resolved":"Show resolved"}</button>
        {!items.length&&<p>No feedback here yet.</p>}
        {items.map(item=><article className="break-words py-3 border-t border-white/10" key={item.id}>
          <p className="whitespace-pre-wrap">{item.text}</p>
          <p className="muted">{item.name||item.email||"Anonymous"} · {item.path} · {date(item.createdAt)}</p>
          <button className="secondary" disabled={pending} onClick={()=>void resolve(item)}>{item.status==="resolved"?"Reopen":"Mark done"}</button>
        </article>)}
      </section>
      <section className="card"><h2>Recent signups</h2><Members rows={stats.recent}/></section>
    </>}
  </main>;
}
