"use client";
import InjuryPromptCard, { showInjuryPrompt } from "@/components/InjuryPromptCard";
import ScoringInputsCard from "@/components/ScoringInputsCard";
import { normalizeUnit } from "@/lib/weightUnits";
import { useAuth } from "@/lib/auth-context";
import { useEffect, useState } from "react";
import { getPRs, filterTrackedPRs, displayPRWeight, type PRMap } from "@/lib/prs";
import MemberShell, { ProgramCard } from "@/components/MemberShell";

export default function Page() {
  const { profile,updateProfile } = useAuth();
  return <MemberShell title="Today"><ProgramCard/><InjuryPromptCard offer={showInjuryPrompt(profile)} injuries={profile?.injuries} onSave={updateProfile}/><Records/>
    <ScoringInputsCard unit={normalizeUnit(profile?.weightUnit)}/>
  </MemberShell>;
}

function Records() {
  const { user, profile } = useAuth();
  const [records,setRecords] = useState<PRMap>();
  const [failed,setFailed] = useState(false);
  useEffect(() => {
    let current = true;
    if (user) void getPRs(user.uid).then(map => { if (current) setRecords(filterTrackedPRs(map)); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  },[user]);
  return <details className="card mt-4"><summary>Personal records</summary>
    {failed ? "Couldn’t load records." : !records ? "Loading…" : !Object.keys(records).length ? "No records yet." :
      Object.entries(records).map(([key,r]) => <p key={key}>{key} · {r.weight > 0 ?
        displayPRWeight(r, normalizeUnit(profile?.weightUnit)) + " × " : ""}{r.reps}</p>)}
  </details>;
}
