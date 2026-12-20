"use client";
import { pruneTodayBriefs } from "@/lib/todayBriefCache";
import { useState,useEffect,useRef } from "react";
import BalanceTimer from "@/components/BalanceTimer";
import { LONGEVITY_TESTS } from "@/lib/longevityTests";
import ScoringInputsCard from "@/components/ScoringInputsCard";
import { normalizeUnit } from "@/lib/weightUnits";
import { useAuth } from "@/lib/auth-context";
import MemberShell from "@/components/MemberShell";

export default function Page() {
  const { profile,user } = useAuth();
  const previous=useRef<{uid:string;unlocked:boolean} | null>(null);
  useEffect(()=>{
    if (!user || !profile) return;
    if (profile.assessmentCompleted && previous.current?.uid===user.uid && !previous.current.unlocked) {
      try { pruneTodayBriefs(localStorage, user.uid); } catch {}
    }
    previous.current={uid:user.uid,unlocked:!!profile.assessmentCompleted};
  },[profile,user]);
  const [val,setVal] = useState<number>();
  const t = LONGEVITY_TESTS.find(test => test.widget === "balance")!;
  return <MemberShell title="Youthspan"><section className="card">
    <h2>{t.name} <span className="relative inline-block">
      <span aria-hidden style={{ visibility: "hidden" }}>{`120 ${t.unit}`}</span>
      {val != null && <span style={{ position: "absolute", inset:0 }}>{val} {t.unit}</span>}
    </span></h2>
    <p className="muted my-2">{t.protocol}</p>
    <BalanceTimer value={val?.toString()} onBest={setVal} onClear={()=>setVal(undefined)} doneNote="Practice complete. This reading is temporary."/>
    </section>
    <ScoringInputsCard unit={normalizeUnit(profile?.weightUnit)}/>
  </MemberShell>;
}
