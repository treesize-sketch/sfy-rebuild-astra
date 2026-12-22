"use client";

import { usePathname } from "next/navigation";
import type {PaywallMode} from "./access";
import { pruneTodayBriefs } from "@/lib/todayBriefCache";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut as firebaseSignOut, type User } from "firebase/auth";
import { localFirebase } from "./firebase";
import { clearSignedOutPersonalState } from "./guestOnboarding";
import { clearLastSetsCache } from "./lastSetsStore";
import { loadProfile, patchProfile } from "@/stores/profile";
import type { UserProfile } from "./profile";

type Account = {
  mode:PaywallMode;
  user: User | null;
  profile: Partial<UserProfile> | null;
  loading: boolean;
  comp:boolean;
  error: boolean;
  signOutUser: () => Promise<void>;
  refresh: () => void;
  mergeProgram: (uid:string,patch:Pick<Partial<UserProfile>,"programCursorWeek"|"programStartDate"|"assessmentCompleted"|"injuries">)=>void;
  updateProfile: (patch:Pick<Partial<UserProfile>,"injuries"|"injuryPromptSeen"|"injuryAutoAdjust"|"sex"|"birthYear"|"weight"|"interventionLevel"|"equipmentTier"|"timeTier">)=>Promise<void>;
};
const Auth = createContext<Account | null>(null);

async function fetchCompStatus(user: User): Promise<boolean> {
  try {
    const idToken = await user.getIdToken();
    const res = await fetch("/api/comp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      cache: "no-store",
    });
    if (!res.ok) return false;
    const data = (await res.json().catch(() => null)) as { comp?: unknown } | null;
    return data?.comp === true;
  } catch {
    return false;
  }
}

export function AuthProvider({ children,mode }: { children: ReactNode;mode:PaywallMode }) {
  const path=usePathname();
  const [comp,setComp]=useState(false);
  const [user,setUser] = useState<User | null>(null);
  const [profile,setProfile] = useState<Partial<UserProfile> | null>(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState(false);
  const [version,setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    let wasSignedIn = false;
    let previous = "";
    let revision = 0;
    const { auth, db } = localFirebase();
    const stop = onAuthStateChanged(auth, next => {
      if (!active) return;
      const request = ++revision;
      if (!next && wasSignedIn) {
        try { clearSignedOutPersonalState(window.localStorage); } catch {}
        clearLastSetsCache();
      } else if (next && previous && next.uid !== previous) {
        try { clearSignedOutPersonalState(window.localStorage); } catch {}
        clearLastSetsCache();
      }
      wasSignedIn = !!next;
      previous = next?.uid ?? "";
      setUser(next);
      setComp(false);
      setProfile(null);
      setError(false);
      setLoading(!!next);
      if (!next) return;
      void Promise.all([loadProfile(db,next.uid),fetchCompStatus(next)]).then(([value,verified]) => {
        if (!active || request !== revision || auth.currentUser?.uid !== next.uid) return;
        setComp(verified);
        setProfile(verified ? {...value?.stored,subscriptionStatus: "active",subscriptionPlan:value?.stored.subscriptionPlan??"annual"} : value?.stored??null);
        setLoading(false);
      }).catch(() => {
        if (!active || request !== revision) return;
        setError(true);
        setLoading(false);
      });
    });
    return () => { active = false; stop(); };
  },[version]);

  const signOutUser = async () => {
    const { auth } = localFirebase();
    await firebaseSignOut(auth);
    try { clearSignedOutPersonalState(window.localStorage); } catch {}
    clearLastSetsCache();
    window.location.replace("/");
  };

  const updateProfile:Account["updateProfile"] = async patch => {
    const { db,auth } = localFirebase();
    if (!user || auth.currentUser?.uid !== user.uid) throw Error("Sign in again.");
    await patchProfile(db,user.uid,patch);
    if ("injuries" in patch||"interventionLevel" in patch||"equipmentTier" in patch||"timeTier" in patch) { try { pruneTodayBriefs(localStorage,user.uid); } catch {} }
    if (auth.currentUser?.uid === user.uid) setProfile(p => p && ({...p,...patch}));
  };

  const mergeProgram:Account["mergeProgram"] = (uid,patch) => {
    if (localFirebase().auth.currentUser?.uid===uid) setProfile(p=>p && ({...p,...patch}));
  };
  return <Auth.Provider value={{ mode,user, comp, profile, updateProfile, mergeProgram, loading, error, signOutUser, refresh: () => setVersion(v => v+1) }}>
    <div key={path==="/onboarding"?"onboarding":user?.uid ?? "guest"}>{children}</div>
  </Auth.Provider>;
}

export function useAuth() {
  const value = useContext(Auth);
  if (!value) throw Error("AuthProvider missing");
  return value;
}
