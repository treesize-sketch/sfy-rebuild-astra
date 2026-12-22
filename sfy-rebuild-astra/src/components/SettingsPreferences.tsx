"use client";
import {useState} from "react";
import {useAuth} from "@/lib/auth-context";
import {EQUIPMENT_TIERS} from "@/lib/equipmentTier";
import {ageFromBirthYear,WHY_WE_ASK,SEX_DECLINED_NOTE} from "@/lib/scoringProfile";

export default function SettingsPreferences(){
  const {profile,updateProfile}=useAuth();
  const [status,setStatus]=useState("");
  const [year,setYear]=useState(String(profile?.birthYear??""));
  const busy=status==="Saving…";
  async function save(patch:Parameters<typeof updateProfile>[0]){
    setStatus("Saving…");
    try{await updateProfile(patch);setStatus("Preferences saved.");}
    catch{setStatus("Couldn’t save. Try again.");}
  }
  return <>
    <section className="card my-4 space-y-3">
      <h2>Training preferences</h2>
      <p className="muted">Changes apply to new sessions. Saved workouts stay as they are.</p>
      <label>Equipment
        <select disabled={busy} value={profile?.equipmentTier??"full_gym"} onChange={e=>{
          const tier=EQUIPMENT_TIERS.find(t=>t.key===e.target.value);
          if(tier)void save({equipmentTier:tier.key});
        }}>{EQUIPMENT_TIERS.map(t=><option key={t.key} value={t.key}>{t.label}</option>)}</select>
      </label>
      <label>Session length
        <select disabled={busy} value={profile?.timeTier??"efficient"}
          onChange={e=>void save({timeTier:e.target.value==="optimal"?"optimal":"efficient"})}>
          <option value="efficient">Efficient · 45 min</option><option value="optimal">Optimal · 60 min</option>
        </select>
      </label>
    </section>
    <details className="card space-y-3">
      <summary>Age and comparison charts · optional</summary>
      <p className="muted">Birth year, chart choice and bodyweight are optional. {WHY_WE_ASK}</p>
      <label>Birth year<input inputMode="numeric" maxLength={4} value={year}
        onChange={e=>setYear(e.target.value)}/></label>
      <button className="secondary" disabled={busy||!year} onClick={()=>{
        if(!/^\d{4}$/.test(year)||ageFromBirthYear(Number(year))===null)setStatus("Check your birth year.");
        else void save({birthYear:Number(year)});
      }}>Save birth year</button>
      <label>Comparison charts
        <select disabled={busy} value={profile?.sex??""} onChange={e=>{
          const sex=e.target.value;
          if(sex==="male"||sex==="female"||sex==="prefer_not_to_say")void save({sex});
        }}>
          <option disabled value="">Choose charts</option>
          <option value="female">Women’s charts</option><option value="male">Men’s charts</option>
          <option value="prefer_not_to_say">Skip this</option>
        </select>
      </label>
      {profile?.sex==="prefer_not_to_say"&&<p className="muted">{SEX_DECLINED_NOTE}</p>}
    </details>
    <p role="status">{status}</p>
  </>;
}
