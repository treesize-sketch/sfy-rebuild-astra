"use client";

import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import { localFirebase } from "@/lib/firebase";
import MemberShell from "@/components/MemberShell";
import AddToHomeTip, { useAddToHomeDismissed } from "@/components/AddToHomeTip";
import { shouldShowAddToHome } from "@/lib/addToHome";
import { isSessionFinished } from "@/lib/sessionDone";
import { programPositionFor } from "@/lib/program";

function Workout() {
  const { user, profile } = useAuth();
  const uid = user!.uid;
  const tip = useAddToHomeDismissed(uid);
  const [first,setFirst] = useState(false);
  const { block,week } = programPositionFor(profile);
  useEffect(() => {
    let active = true;
    const { db } = localFirebase();
    void Promise.all(["sessions","sessionHistory"].map(key => getDocs(collection(db,"workouts",uid,key))))
      .then(lists => {
        const count = lists.flatMap(l => l.docs).filter(d => isSessionFinished(d.data())).length;
        if (active) setFirst(count === 1);
      }).catch(() => { /* An unavailable optional tip must never block training. */ });
    return () => { active = false; };
  },[uid]);
  return <>
    <section className="card"><p className="eyebrow">Week {week}</p><h2>{block.name}</h2><p>{block.why}</p></section>
    {shouldShowAddToHome({ sessionOne: first, dismissed: tip.dismissed }) && <AddToHomeTip onDismiss={tip.dismiss}/>}
  </>;
}

export default function Page() {
  return <MemberShell title="Workout"><Workout/></MemberShell>;
}
