"use client";
import Link from "next/link";
import {useState} from "react";
import {useAuth} from "@/lib/auth-context";

export default function CoachContact({allowed}:{allowed:boolean}){
  const {user}=useAuth();
  const [message,type]=useState("");
  const [state,set]=useState<"idle"|"pending"|"sent"|"stored"|"denied"|"failed">("idle");
  async function send(){
    if(!user||!allowed||state==="pending")return;
    set("pending");
    try{
      const response=await fetch("/api/contact",{method:"POST",
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+await user.getIdToken()},
        body:JSON.stringify({message})});
      const data=await response.json();
      if(response.status===403&&data.storedInFirestore){set("denied");return;}
      if(!response.ok||!data.ok)throw Error();
      set(data.emailed?"sent":"stored");type("");
    }catch{set("failed");}
  }
  return <section className="card my-4 space-y-3">
    <h2>Message Derek</h2>
    {!allowed||state==="denied"?<>
      <p>Direct messages are included with coaching.</p>
      {state==="denied"&&<p role="status">Your message was saved without sending an email.</p>}
      <Link className="secondary" href="/pricing">See plans</Link>
    </>:state==="sent"||state==="stored"?
      <p role="status">{state==="sent"?"Message sent to Derek.":"Message saved. Email delivery is unavailable."}</p>:
      <form onSubmit={e=>{e.preventDefault();void send();}}>
        <label>Your message<textarea className="input w-full" rows={4} maxLength={2000}
          disabled={state==="pending"} value={message} onChange={e=>type(e.target.value)}/></label>
        {state==="failed"&&<p role="alert">Couldn’t confirm delivery. Your draft is still here.</p>}
        <button className="btn-primary w-full" disabled={state==="pending"||message.trim().length<2}>
          {state==="pending"?"Saving…":"Send to Derek"}
        </button>
      </form>}
  </section>;
}
