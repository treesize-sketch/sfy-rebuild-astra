"use client";

// AccessGate — enforces the paywall. The actual rule lives in hasAccess()/access.ts
// and follows NEXT_PUBLIC_PAYWALL_MODE: "signup" = 7-day free week from signup
// (default), "stripe" = card-required (access from Stripe status). Wraps the app's
// <main> in layout.tsx. Public/marketing routes and the pricing page itself are
// never gated. Signed-out users pass through this wrapper and every private
// page redirects them before rendering the program. A brand-new account
// without a trial or pass is gated (signup creation time does not open one).

import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { hasAccess, trialDaysLeft } from "@/lib/access";

const PUBLIC_ROUTES = ["/", "/onboarding", "/train", "/pricing", "/welcome", "/snapshot", "/about", "/faq", "/faqs", "/review/checkout-c3"];
// Prefix-matched public routes (the /vs comparison pages, site audit 2026-08-13).
// /faq is a prefix so /faq/ stays public if a trailing slash ever reaches the gate.
const PUBLIC_PREFIXES = ["/vs/", "/faq"];

export default function AccessGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { user, profile, loading, signOut } = useAuth();

  if (PUBLIC_ROUTES.includes(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p)) || loading || !user)
    return <>{children}</>;

  const input = {
    subscriptionStatus: profile?.subscriptionStatus,
    trialEndsAt: profile?.trialEndsAt,
    creationTime: user.metadata?.creationTime,
  };

  if (hasAccess(input)) {
    const daysLeft = trialDaysLeft(input);
    return (
      <>
        {daysLeft != null && daysLeft <= 3 && (
          <button
            onClick={() => router.push("/pricing")}
            className="w-full text-center text-xs py-2"
            style={{ background: "rgba(255,216,74,0.14)", color: "var(--sfy-gold)", fontWeight: 700 }}
          >
            {daysLeft === 0 ? "Last day of your free trial" : `${daysLeft} day${daysLeft === 1 ? "" : "s"} left in your free trial`} — manage your plan →
          </button>
        )}
        {children}
      </>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16 text-center">
      <div className="card" style={{ borderColor: "var(--sfy-lime)", borderWidth: 1.5, padding: 24 }}>
        <h1 className="text-2xl font-extrabold mb-2">Start your membership</h1>
        <p className="text-sm opacity-80 mb-5" style={{ lineHeight: 1.5 }}>
          Start your 7-day free trial to unlock your 22-week program, Spotter, PR tracking, and meal coaching. Cancel anytime during the trial and you won&apos;t be charged. Everything you&apos;ve logged is saved.
        </p>
        <button onClick={() => router.push("/pricing")} className="btn-primary w-full mb-3">
          Start free trial →
        </button>
        <button onClick={signOut} className="text-xs opacity-40 hover:opacity-80">
          Sign out
        </button>
      </div>
    </div>
  );
}
