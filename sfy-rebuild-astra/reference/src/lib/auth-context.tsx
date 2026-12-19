"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, UserCredential, onAuthStateChanged, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut as firebaseSignOut } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, googleProvider, db } from "./firebase";
import type { UserProfile } from "./gemini";
import { clearSignedOutPersonalState } from "./guestOnboarding";

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  /** False while the signed-in user's Firestore doc is still loading. */
  profileReady: boolean;
  signInWithGoogle: () => Promise<UserCredential>;
  signInWithEmail: (email: string, password: string) => Promise<UserCredential>;
  signUpWithEmail: (email: string, password: string) => Promise<UserCredential>;
  signOut: () => Promise<void>;
  updateProfile: (profile: Partial<UserProfile>) => Promise<void>;
  /**
   * Merge into React state only. Used after a write that already landed in
   * Firestore (the program-jump batch), so a second setDoc cannot fail and
   * leave the screen claiming nothing changed.
   */
  mergeProfileLocal: (profile: Partial<UserProfile>) => void;
  /** Re-read the profile doc from Firestore (used after server-side writes). */
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

// Comp allowlist: listed emails get full premium access for free (beta / friends & family),
// bypassing Stripe entirely. The list is server-only (src/lib/compEmails.ts) and never
// reaches the browser. /api/comp verifies the signed-in user's Firebase ID token and
// answers { comp } for that account; the listener below waits for it alongside the
// profile doc, so comped members never see the paywall while it loads.
let compVerifiedEmail: string | null = null;

export function isComped(email: string | null | undefined): boolean {
  return !!email && compVerifiedEmail !== null && compVerifiedEmail === email.toLowerCase();
}

/** Asks the server whether the signed-in account is comped. Any failure reads as not comped. */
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

/** Applies the comp allowlist to a profile so listed users read as an active subscriber. */
function applyComp(email: string | null | undefined, profile: UserProfile | null): UserProfile | null {
  if (!isComped(email)) return profile;
  const base = (profile ?? {}) as UserProfile;
  return { ...base, subscriptionStatus: "active", subscriptionPlan: base.subscriptionPlan ?? "annual" };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileReady, setProfileReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unsub = () => {};
    let wasSignedIn = false;
    void (async () => {
      try {
        await auth.authStateReady();
      } catch {
        // Subscribe even if the readiness promise rejects.
      }
      if (cancelled) return;
      unsub = onAuthStateChanged(auth, async (next) => {
        if (!next && wasSignedIn) {
          // Signed in to signed out (the button, token expiry, another tab).
          // Clear before user goes null, so the page guard's /onboarding mount
          // finds no guest blob and cannot restore the old reveal.
          try {
            clearSignedOutPersonalState(window.localStorage);
          } catch {
            // Storage blocked. Sign-out still completes.
          }
        }
        wasSignedIn = !!next;
        setUser(next);
        if (next) {
          setProfileReady(false);
          const docRef = doc(db, "users", next.uid);
          const [snap, comp] = await Promise.all([getDoc(docRef), fetchCompStatus(next)]);
          if (cancelled) return;
          compVerifiedEmail = comp && next.email ? next.email.toLowerCase() : null;
          const loaded = snap.exists() ? (snap.data() as UserProfile) : null;
          setProfile(applyComp(next.email, loaded));
        } else {
          compVerifiedEmail = null;
          setProfile(null);
        }
        if (!cancelled) {
          setProfileReady(true);
          setLoading(false);
        }
      });
    })();
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  const signInWithGoogle = async () => {
    return signInWithPopup(auth, googleProvider);
  };

  const signInWithEmail = async (email: string, password: string) => {
    return signInWithEmailAndPassword(auth, email, password);
  };

  const signUpWithEmail = async (email: string, password: string) => {
    return createUserWithEmailAndPassword(auth, email, password);
  };

  const signOutUser = async () => {
    await firebaseSignOut(auth);
    setProfile(null);
    // Hard navigation to the public home. It beats the private pages'
    // router.push("/onboarding") guard, drops in-memory state, and leaves no
    // Back entry into the signed-in screen.
    window.location.replace("/");
  };

  // Fields that must only be written server-side once Firestore rules are
  // hardened. The client can read them but never sends them through
  // updateProfile (which would be denied by rules and break the call).
  const SERVER_ONLY_FIELDS: ReadonlyArray<keyof UserProfile> = [
    "subscriptionStatus",
    "subscriptionPlan",
    "stripeCustomerId",
    "trialEndsAt",
    "currentPeriodEnd",
  ];

  const updateProfile = async (updates: Partial<UserProfile>) => {
    if (!user) return;
    // Strip server-only fields so we only ever ask Firestore to merge the
    // user-editable subset; the doc's existing fields are preserved by merge.
    const safeUpdates: Partial<UserProfile> = { ...updates };
    for (const k of SERVER_ONLY_FIELDS) delete safeUpdates[k];
    const docRef = doc(db, "users", user.uid);
    if (Object.keys(safeUpdates).length > 0) {
      await setDoc(docRef, safeUpdates, { merge: true });
    }
    // Optimistically merge into local state so the UI updates immediately.
    // FUNCTIONAL form on purpose: two patches can legitimately be in flight at
    // once (Settings → Your numbers commits the birth-year field on blur at the
    // same instant a chart button is tapped). Reading `profile` from the render
    // closure meant both merged onto the SAME stale snapshot and the second
    // silently erased the first locally — Firestore had both, the screen showed
    // one, and the difference only surfaced on reload.
    setProfile((prev) => applyComp(user.email, { ...(prev ?? {}), ...updates } as UserProfile));
  };

  const mergeProfileLocal = (updates: Partial<UserProfile>) => {
    if (!user) return;
    setProfile((prev) => applyComp(user.email, { ...(prev ?? {}), ...updates } as UserProfile));
  };

  const refreshProfile = async () => {
    if (!user) return;
    const snap = await getDoc(doc(db, "users", user.uid));
    const loaded = snap.exists() ? (snap.data() as UserProfile) : null;
    setProfile(applyComp(user.email, loaded));
  };

  return (
    <AuthContext.Provider value={{
      user, profile, loading, profileReady,
      signInWithGoogle, signInWithEmail, signUpWithEmail,
      signOut: signOutUser, updateProfile, mergeProfileLocal, refreshProfile,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
