"use client";

// Age-group comparison. Shown after session one, not on the plan reveal.
// Once this visit offers the card, it stays through field saves so a birth
// year blur doesn't unmount the charts button under the next tap.

import { useState, useSyncExternalStore } from "react";
import { useAuth } from "@/lib/auth-context";
import { ageFromBirthYear } from "@/lib/scoringProfile";
import { bodyweightLbFromInput,unitShort } from "@/lib/weightUnits";
import type { WeightUnit } from "@/lib/weightUnits";
import { REVEAL_COPY, ageCompareDismissKey,showAgeGroupCompare } from "@/lib/revealPolish";
import type { SexAnswer } from "@/lib/scoringProfile";

const DISMISS_EVENT = "sfy-age-compare";

function subscribeDismiss(onChange: () => void) {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener("storage", onChange);
  window.addEventListener(DISMISS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(DISMISS_EVENT, onChange);
  };
}

function readDismissed(uid: string): boolean {
  try {
    return localStorage.getItem(ageCompareDismissKey(uid)) === "1";
  } catch {
    return false;
  }
}

/** Same-tab dismiss plus a storage event, so Home and the workout agree. */
export function useAgeCompareDismissed(uid: string | undefined): { dismissed: boolean; dismiss: () => void } {
  const dismissed = useSyncExternalStore(
    subscribeDismiss,
    () => (uid ? readDismissed(uid) : false),
    () => false
  );
  const dismiss = () => {
    if (!uid || typeof window === "undefined") return;
    try {
      localStorage.setItem(ageCompareDismissKey(uid), "1");
    } catch {
      // Private mode. The button still closes the card for this visit.
    }
    window.dispatchEvent(new Event(DISMISS_EVENT));
  };
  return { dismissed, dismiss };
}


export default function AgeGroupCompareOffer({finishedSessionCount,unit}:{finishedSessionCount:number;unit:WeightUnit}){
  const {user,profile,updateProfile}=useAuth();
  const {dismissed,dismiss}=useAgeCompareDismissed(user?.uid);
  const [closed,close]=useState(false);
  const [status,setStatus]=useState("");
  if(closed||!profile||!showAgeGroupCompare({...profile,finishedSessionCount,dismissed}))return null;
  return <section className="card my-4">
    <h2>{REVEAL_COPY.ageCompareHeadline}</h2><p>{REVEAL_COPY.ageCompareBody}</p>
    <form className="mt-3" onSubmit={async e=>{
      e.preventDefault();
      const fields=new FormData(e.currentTarget);
      const sex=String(fields.get("chart")) as SexAnswer;
      const birthYear=Number(fields.get("year"));
      const text=String(fields.get("weight")??"").trim();
      const weight=bodyweightLbFromInput(text,unit);
      if(sex!=="prefer_not_to_say" && (!Number.isInteger(birthYear)||ageFromBirthYear(birthYear)==null)){
        setStatus("Check your birth year.");return;
      }
      if(sex!=="prefer_not_to_say"&&text&&(weight==null||weight<70||weight>500)){
        setStatus("Check your bodyweight and unit.");return;
      }
      setStatus("Saving…");
      try{
        await updateProfile(sex==="prefer_not_to_say"?{sex}:{birthYear,sex,...(text&&weight?{weight}:{})});
        close(true);
      }catch{setStatus("Couldn’t save. Please try again.");}
    }}>
      <label>Birth year<input name="year" inputMode="numeric" defaultValue={profile.birthYear}/></label>
      <label>Comparison chart<select name="chart" required defaultValue={profile.sex??""}>
        <option value="">Choose a chart</option><option value="female">Women</option><option value="male">Men</option>
        <option value="prefer_not_to_say">Prefer not to say</option>
      </select></label>
      {!profile.weight && <label>Optional weight in {unitShort(unit)}<input name="weight" inputMode="decimal"/></label>}
      <p className="muted my-3">If you skip the charts, we’ll keep showing your own progress.</p>
      <button disabled={status==="Saving…"} className="btn-primary">Save choice</button>
      <button type="button" className="btn-ghost" onClick={()=>{dismiss();close(true);}}>Skip comparison</button>
      <p role="status">{status}</p>
    </form>
  </section>;
}
