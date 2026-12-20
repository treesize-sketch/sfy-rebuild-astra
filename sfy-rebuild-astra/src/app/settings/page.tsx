"use client";
import { useRouter } from "next/navigation";
import { TOUR_REPLAY_HREF } from "@/lib/appTour";
import InjuryEditor from "@/components/InjuryEditor";
import ScoringInputsCard from "@/components/ScoringInputsCard";
import { normalizeUnit } from "@/lib/weightUnits";
import { useAuth } from "@/lib/auth-context";
import MemberShell from "@/components/MemberShell";

export default function Page() {
  const router=useRouter();
  const { profile,updateProfile } = useAuth();
  return <MemberShell title="Settings">
    <ScoringInputsCard unit={normalizeUnit(profile?.weightUnit)} chooseUnit/>
    <section className="card my-4">
      <h2>Injuries</h2>
      <InjuryEditor injuries={profile?.injuries} onSave={injuries=>updateProfile({injuries,injuryPromptSeen:true})}/>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={!!profile?.injuryAutoAdjust}
          onChange={e=>void updateProfile({injuryAutoAdjust:e.target.checked}).catch(()=>window.alert("Couldn’t save preference."))}/>
        Automatically adjust days that load these areas
      </label>
    </section>
    <button className="secondary" onClick={()=>router.push(TOUR_REPLAY_HREF)}>Replay the tour</button>
  </MemberShell>;
}
