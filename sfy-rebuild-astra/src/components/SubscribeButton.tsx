"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { pricingTapRoute, writeStoredCheckoutPlan } from "@/lib/checkoutPlan";
import { checkoutFunnelFields, fireFunnelEvent, readPersistedSource, sourceForPricingTap, startLevelForReveal } from "@/lib/funnelEvents";
import { trackMetaEvent } from "@/lib/metaPixel";

function storedSource(){
  try { return readPersistedSource(window.sessionStorage); } catch { return null; }
}

type CheckoutPlan = "monthly" | "annual" | "pass";

export default function SubscribeButton({ plan, variant }: { plan: CheckoutPlan; variant: "ghost" | "primary" }) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subscribe = async () => {
    setError(null);
    // Pricing-card tap. Fires for a signed-out visitor too. Not a Meta event.
    // fb / ig / email stay. Every other landing, including a bare /pricing, is source=pricing.
    const source =
      typeof window === "undefined"
        ? "pricing"
        : sourceForPricingTap(window.location.search, storedSource());
    fireFunnelEvent("trial_click", { plan }, { dedupe: plan, search: `?source=${source}` });
    writeStoredCheckoutPlan(plan);
    if (!user) {
      router.push(pricingTapRoute(false, plan, source).href);
      return;
    }
    setBusy(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, email: user.email, idToken, ...checkoutFunnelFields() }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setError(data.error || "Couldn't start checkout. Try again.");
        setBusy(false);
        return;
      }
      // Stripe URL is in hand. Funnel checkout_started and Meta InitiateCheckout
      // share this gate. Nothing here is StartTrial or Purchase.
      fireFunnelEvent("checkout_started", { plan, start_level: startLevelForReveal(profile) }, { dedupe: plan });
      trackMetaEvent("InitiateCheckout", { content_name: plan });
      window.location.href = data.url;
    } catch {
      setError("Network error starting checkout.");
      setBusy(false);
    }
  };

  const idleLabel = plan === "pass" ? "Get the 22-week pass" : user ? "Continue with " + plan : "Start my free week";

  return <div className="mt-auto">
    <button onClick={subscribe} disabled={busy || loading} className={`${variant === "primary" ? "btn-primary" : "btn-ghost"} w-full`}>
      {busy ? "Starting…" : idleLabel}
    </button>
    {error && <p className="text-sm mt-2 text-center" style={{ color: "var(--sfy-red)" }}>{error}</p>}
  </div>;
}
