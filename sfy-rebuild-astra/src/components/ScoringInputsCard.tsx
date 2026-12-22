"use client";
import { useState } from "react";
import { bodyweightLbFromInput, formatBodyweightInput, unitShort, type WeightUnit } from "@/lib/weightUnits";
import { useAuth } from "@/lib/auth-context";
import { localFirebase } from "@/lib/firebase";
import { patchProfile } from "@/stores/profile";

export default function ScoringInputsCard({ unit, chooseUnit=false }: { unit:WeightUnit; chooseUnit?:boolean }) {
  const { user,profile,refresh } = useAuth();
  const [bwText,setWeight] = useState(formatBodyweightInput(profile?.weight, unit));
  const [status,setStatus] = useState("");
  const updateProfile = async (patch:{ weight?:number; weightUnit?:WeightUnit }) => {
    if (!user) return;
    setStatus("Saving…");
    try { await patchProfile(localFirebase().db,user.uid,patch); refresh(); }
    catch { setStatus("Couldn’t save. Try again."); }
  };
  return <details className="card mt-4">
    <summary>{chooseUnit ? "Weight units and bodyweight" : "Bodyweight for comparisons · optional"}</summary>
    {chooseUnit && <label>Unit for new workouts
      <select value={unit} onChange={e => void updateProfile({ weightUnit:e.target.value === "kg" ? "kg" : "lb" })}>
        <option value="lb">Pounds</option><option value="kg">Kilograms</option>
      </select>
    </label>}
    <form onSubmit={e => {
      e.preventDefault();
      if(bwText.trim()===formatBodyweightInput(profile?.weight,unit)){setStatus("No changes.");return;}
      const lb = bodyweightLbFromInput(bwText, unit);
      if (lb == null || lb < 70 || lb > 500) { setStatus("Check your bodyweight and unit."); return; }
      void updateProfile({ weight: lb });
    }}>
      <label>Bodyweight, {unitShort(unit)}
        <input inputMode="decimal" value={bwText} onChange={e => setWeight(e.target.value)}/>
      </label>
      <button className="secondary" disabled={status === "Saving…"}>Save bodyweight</button>
      <p role="status">{status}</p>
    </form>
  </details>;
}
