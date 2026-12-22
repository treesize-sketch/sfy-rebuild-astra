"use client";
import Link from "next/link";
import {useAccessFlags} from "@/lib/accessFlags";
import {canContactCoach} from "@/lib/access";
import { useRouter } from "next/navigation";
import { TOUR_REPLAY_HREF } from "@/lib/appTour";
import InjuryEditor from "@/components/InjuryEditor";
import ScoringInputsCard from "@/components/ScoringInputsCard";
import { normalizeUnit } from "@/lib/weightUnits";
import { useAuth } from "@/lib/auth-context";
import SettingsPreferences from "@/components/SettingsPreferences";
import CoachContact from "@/components/CoachContact";
import MemberShell from "@/components/MemberShell";

export default function Page() {
  const router=useRouter();
  const { user,profile,updateProfile } = useAuth();
  const flags=useAccessFlags(user);
  const coaching=canContactCoach({subscriptionStatus:profile?.subscriptionStatus,onCoachingList: flags.coaching});
  return <MemberShell title="Settings">
    {flags.ready&&<section className="card"><p className="eyebrow">Account access</p>
      <p>{coaching?"Direct coaching included":"Program access"}</p>
      {flags.admin&&<Link className="secondary" href="/admin">Team dashboard</Link>}</section>}
    <SettingsPreferences/>
    <ScoringInputsCard key={profile?.weightUnit??"lb"} unit={normalizeUnit(profile?.weightUnit)} chooseUnit/>
    <section className="card my-4">
      <h2>Injuries</h2>
      <InjuryEditor injuries={profile?.injuries} onSave={injuries=>updateProfile({injuries,injuryPromptSeen:true})}/>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={!!profile?.injuryAutoAdjust}
          onChange={e=>void updateProfile({injuryAutoAdjust:e.target.checked}).catch(()=>window.alert("Couldn’t save preference."))}/>
        Automatically adjust days that load these areas
      </label>
    </section>
    {flags.ready&&<CoachContact allowed={coaching}/>}
    <button className="secondary" onClick={()=>router.push(TOUR_REPLAY_HREF)}>Replay the tour</button>
  </MemberShell>;
}
