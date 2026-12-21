"use client";

import { pruneTodayBriefs } from "@/lib/todayBriefCache";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut as firebaseSignOut, type User } from "firebase/auth";
import { localFirebase } from "./firebase";
import { clearSignedOutPersonalState } from "./guestOnboarding";
import { clearLastSetsCache } from "./lastSetsStore";
import { loadProfile, patchProfile } from "@/stores/profile";
import type { UserProfile } from "./profile";

type Account = {
  user: User | null;
  profile: Partial<UserProfile> | null;
  loading: boolean;
  error: boolean;
  signOutUser: () => Promise<void>;
  refresh: () => void;
  mergeProgram: (uid:string,patch:Pick<Partial<UserProfile>,"programCursorWeek"|"programStartDate"|"assessmentCompleted"|"injuries">)=>void;
  updateProfile: (patch:Pick<Partial<UserProfile>,"injuries"|"injuryPromptSeen"|"injuryAutoAdjust"|"sex"|"birthYear"|"weight"|"interventionLevel">)=>Promise<void>;
};
const Auth = createContext<Account | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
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
      setProfile(null);
      setError(false);
      setLoading(!!next);
      if (!next) return;
      void loadProfile(db,next.uid).then(value => {
        if (!active || request !== revision || auth.currentUser?.uid !== next.uid) return;
        setProfile(value?.stored ?? null);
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
    if ("injuries" in patch||"interventionLevel" in patch) { try { pruneTodayBriefs(localStorage,user.uid); } catch {} }
    if (auth.currentUser?.uid === user.uid) setProfile(p => p && ({...p,...patch}));
  };

  const mergeProgram:Account["mergeProgram"] = (uid,patch) => {
    if (localFirebase().auth.currentUser?.uid===uid) setProfile(p=>p && ({...p,...patch}));
  };
  return <Auth.Provider value={{ user, profile, updateProfile, mergeProgram, loading, error, signOutUser, refresh: () => setVersion(v => v+1) }}>
    <div key={user?.uid ?? "guest"}>{children}</div>
  </Auth.Provider>;
}

export function useAuth() {
  const value = useContext(Auth);
  if (!value) throw Error("AuthProvider missing");
  return value;
}
