"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { useAuth } from "@/lib/auth-context";
import { auth } from "@/lib/firebase";
import { fireFunnelEvent } from "@/lib/funnelEvents";
import { trackVerifiedMetaCheckout } from "@/lib/metaPixel";
import { welcomeAuthGate } from "@/lib/welcomeAuth";

function WelcomeInner() {
  const { user, loading, updateProfile, refreshProfile } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const sessionId = params.get("session_id");
  // Derive the initial state from the URL so we don't have to setState
  // synchronously inside the effect (see react-hooks/set-state-in-effect).
  const [state, setState] = useState<"verifying" | "done" | "error">(() =>
    sessionId ? "verifying" : "error"
  );
  const [message, setMessage] = useState<string>(() =>
    sessionId ? "Confirming your subscription…" : "No checkout session found."
  );
  // False until persistence has settled AND the auth listener has fired.
  // A null user before that is not a reason to leave /welcome.
  const [authReady, setAuthReady] = useState(false);

  const updateProfileRef = useRef(updateProfile);
  const refreshProfileRef = useRef(refreshProfile);
  useEffect(() => {
    updateProfileRef.current = updateProfile;
    refreshProfileRef.current = refreshProfile;
  }, [updateProfile, refreshProfile]);

  useEffect(() => {
    // Stripe success_url lands here with session_id. Cancel stays on /pricing.
    if (sessionId) fireFunnelEvent("card_entered", {}, { dedupe: sessionId });
  }, [sessionId]);

  useEffect(() => {
    let cancelled = false;
    let unsub = () => {};
    void auth.authStateReady().then(() => {
      if (cancelled) return;
      unsub = onAuthStateChanged(auth, () => {
        if (!cancelled) setAuthReady(true);
      });
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  useEffect(() => {
    const gate = welcomeAuthGate({
      authReady: authReady && !loading,
      hasUser: !!user || !!auth.currentUser,
      hasSessionId: !!sessionId,
    });
    if (gate === "wait") return;
    if (gate === "redirect") {
      router.push("/onboarding");
      return;
    }
    if (!user || !sessionId) return; // context user still catching up, or no session

    let cancelled = false;
    (async () => {
      try {
        const idToken = await user.getIdToken();
        const res = await fetch("/api/verify-session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, idToken }),
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok || !data.ok) {
          setState("error");
          setMessage(data.error || "We couldn't confirm your payment. If you were charged, contact support.");
          return;
        }
        // Before the profile refresh. That refresh re-renders auth; these
        // calls stay in an effect that does not depend on it, and both dedupe
        // on the checkout session id.
        if (data.subscriptionStatus === "trialing") {
          fireFunnelEvent("trial_started", { plan: data.subscriptionPlan }, { dedupe: sessionId });
        }
        trackVerifiedMetaCheckout({
          sessionId,
          subscriptionStatus: data.subscriptionStatus,
          plan: data.subscriptionPlan,
        });
        // When the server already wrote via Firebase Admin we can skip the
        // client write — the hardened Firestore rules will block it anyway.
        if (!data.serverWritten) {
          await updateProfileRef.current({
            subscriptionStatus: data.subscriptionStatus,
            subscriptionPlan: data.subscriptionPlan,
            stripeCustomerId: data.stripeCustomerId || undefined,
            trialEndsAt: data.trialEndsAt || undefined,
            currentPeriodEnd: data.currentPeriodEnd || undefined,
          });
        } else {
          // Refresh the cached profile so the dashboard sees the new state immediately.
          await refreshProfileRef.current();
        }
        if (cancelled) return;
        setState("done");
        setMessage(
          data.subscriptionStatus === "trialing"
            ? "Your 7-day free trial is active. Let's get to work."
            : "You're all set. Welcome to SFY Coach."
        );
      } catch {
        if (!cancelled) {
          setState("error");
          setMessage("Something went wrong confirming your subscription.");
        }
      }
    })();
    return () => { cancelled = true; };
  }, [authReady, loading, user, sessionId, router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 text-center">
      <div className="card max-w-md w-full">
        {state === "verifying" && (
          <div className="text-5xl mb-4">⏳</div>
        )}
        {state === "done" && (
          <div className="text-5xl mb-4" style={{ color: "var(--sfy-lime)" }}>✓</div>
        )}
        {state === "error" && (
          <div className="text-5xl mb-4" style={{ color: "var(--sfy-red)" }}>!</div>
        )}
        <h1 className="text-2xl font-bold mb-2">
          {state === "done" ? "You're in." : state === "error" ? "Hmm." : "One sec…"}
        </h1>
        <p className="opacity-75 mb-6">{message}</p>
        {state === "done" && (
          <button onClick={() => router.push("/dashboard")} className="btn-primary w-full">
            Go to Dashboard →
          </button>
        )}
        {state === "error" && (
          <button onClick={() => router.push("/pricing")} className="btn-ghost w-full">
            Back to pricing
          </button>
        )}
      </div>
    </div>
  );
}

export default function WelcomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><p>Loading…</p></div>}>
      <WelcomeInner />
    </Suspense>
  );
}
