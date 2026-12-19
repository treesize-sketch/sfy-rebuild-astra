"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";
import { canContactCoach } from "@/lib/access";
import { useAccessFlags } from "@/lib/accessFlags";
import { EQUIPMENT_TIERS, type EquipmentTier } from "@/lib/equipmentTier";
import ScoringInputsCard from "@/components/ScoringInputsCard";
import InjuryEditor from "@/components/InjuryEditor";
import { normalizeInjuries } from "@/lib/injuries";
import { normalizeUnit, type WeightUnit } from "@/lib/weightUnits";
import { TOUR_REPLAY_HREF } from "@/lib/appTour";

export default function Settings() {
  const { user, profile, loading, updateProfile } = useAuth();
  const router = useRouter();

  const [savingEquip, setSavingEquip] = useState(false);
  const [savingUnit, setSavingUnit] = useState(false);
  const [msg, setMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendErr, setSendErr] = useState("");
  const [billingBusy, setBillingBusy] = useState(false);
  const flags = useAccessFlags(user);

  useEffect(() => {
    if (!loading && !user) router.push("/onboarding");
  }, [user, loading, router]);

  if (loading || !user) {
    return <div className="flex items-center justify-center min-h-screen"><p>Loading…</p></div>;
  }

  const currentEquip: EquipmentTier = profile?.equipmentTier ?? "full_gym";
  const entitled = canContactCoach({ subscriptionStatus: profile?.subscriptionStatus, onCoachingList: flags.coaching });

  const pickEquip = async (key: EquipmentTier) => {
    if (key === currentEquip || savingEquip) return;
    setSavingEquip(true);
    try {
      await updateProfile({ equipmentTier: key });
    } finally {
      setSavingEquip(false);
    }
  };

  const currentUnit: WeightUnit = normalizeUnit(profile?.weightUnit);
  const pickUnit = async (key: WeightUnit) => {
    if (key === currentUnit || savingUnit) return;
    setSavingUnit(true);
    try {
      await updateProfile({ weightUnit: key });
    } finally {
      setSavingUnit(false);
    }
  };

  const send = async () => {
    const body = msg.trim();
    if (body.length < 2 || sending) return;
    setSending(true);
    setSendErr("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profile?.name || "",
          email: user.email,
          uid: user.uid,
          message: body,
          subscriptionStatus: profile?.subscriptionStatus,
          page: "settings",
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setSent(true);
        setMsg("");
      } else {
        setSendErr("That didn't go through — please try again in a moment.");
      }
    } catch {
      setSendErr("Connection hiccup — try again.");
    } finally {
      setSending(false);
    }
  };

  const openBilling = async () => {
    if (billingBusy) return;
    setBillingBusy(true);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/billing-portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      });
      const data = await res.json();
      if (data.url) window.location.href = data.url as string;
      else setBillingBusy(false);
    } catch {
      setBillingBusy(false);
    }
  };

  const subStatus = profile?.subscriptionStatus;
  const statusLabel =
    subStatus === "active"
      ? "Active"
      : subStatus === "trialing"
      ? "Free trial"
      : subStatus === "past_due"
      ? "Payment past due"
      : subStatus === "canceled"
      ? "Canceled"
      : "No active plan";

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <h1 className="page-title mb-1" style={{ fontSize: "1.9rem" }}>Settings</h1>
      <p className="page-sub text-sm mb-6">Your gear and a direct line to Derek.</p>

      {/* ---- Equipment ---- */}
      <div className="card mb-6">
        <h2 className="font-bold mb-1">Equipment</h2>
        <p className="text-sm mb-3" style={{ opacity: 0.75, lineHeight: 1.4 }}>
          Your sessions adapt to this automatically. Change it whenever your setup changes — new gear, or joining a gym.
        </p>
        <div className="space-y-2">
          {EQUIPMENT_TIERS.map((t) => {
            const active = t.key === currentEquip;
            return (
              <button
                key={t.key}
                onClick={() => pickEquip(t.key)}
                disabled={savingEquip}
                className="w-full text-left p-3 rounded-xl"
                style={{
                  border: "1.5px solid",
                  borderColor: active ? "var(--sfy-lime)" : "rgba(10,51,32,0.18)",
                  background: active ? "rgba(167,244,50,0.12)" : "rgba(10,51,32,0.03)",
                }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-sm">{t.label}</div>
                    <div className="text-xs opacity-60">{t.blurb}</div>
                  </div>
                  {active && <span style={{ color: "var(--sfy-green-deep)", fontWeight: 900 }}>✓</span>}
                </div>
              </button>
            );
          })}
        </div>
        {currentEquip === "bodyweight" && (
          <div className="mt-3 p-3 rounded-xl text-sm" style={{ background: "rgba(255,216,74,0.08)", border: "1px solid rgba(255,216,74,0.3)", lineHeight: 1.5 }}>
            <span className="font-bold" style={{ color: "var(--sfy-gold)" }}>The one purchase worth making:</span>{" "}
            a set of resistance bands (~$25, and a doorway pull-up bar if you can) unlocks real pulling work —
            the one pattern bodyweight can&apos;t fully cover. Once you&apos;ve got bands and a couple of dumbbells,
            switch to Home above and your sessions upgrade automatically.
          </div>
        )}
      </div>

      {/* ---- Saved injuries (injuries.ts) ---- */}
      <div className="card mb-6" id="injuries">
        <h2 className="font-bold mb-1">Injuries to train around</h2>
        <p className="text-sm mb-3" style={{ opacity: 0.75, lineHeight: 1.4 }}>
          Tell us once. Any day that loads it offers to fit the session around it, using Derek&apos;s pain playbook,
          and Spotter keeps it in mind. If something is actually injured, see a professional first.
        </p>
        <InjuryEditor
          injuries={profile?.injuries}
          onSave={async (next) => {
            await updateProfile({ injuries: next, injuryPromptSeen: true });
          }}
        />
        {normalizeInjuries(profile?.injuries).length > 0 && (
          <label className="flex items-start gap-3 mt-4 text-sm" style={{ lineHeight: 1.4 }}>
            <input
              type="checkbox"
              checked={!!profile?.injuryAutoAdjust}
              onChange={(e) => void updateProfile({ injuryAutoAdjust: e.target.checked })}
              style={{ marginTop: 3 }}
            />
            <span>
              <span className="font-bold">Adjust automatically</span>
              <span className="block text-xs" style={{ opacity: 0.65 }}>
                Fit every day that loads it without asking. You can always put a day back with Reset to original.
              </span>
            </span>
          </label>
        )}
      </div>

      {/* ---- Weight unit (weightUnits.ts) ---- */}
      <div className="card mb-6">
        <h2 className="font-bold mb-1">Weights</h2>
        <p className="text-sm mb-3" style={{ opacity: 0.75, lineHeight: 1.4 }}>
          Log your sets in pounds or kilograms. Days you&apos;ve already logged keep the unit you used.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {([
            { key: "lb" as const, label: "Pounds (lb)" },
            { key: "kg" as const, label: "Kilograms (kg)" },
          ]).map((u) => {
            const active = u.key === currentUnit;
            return (
              <button
                key={u.key}
                onClick={() => pickUnit(u.key)}
                disabled={savingUnit}
                aria-pressed={active}
                className="p-3 rounded-xl text-sm font-bold"
                style={{
                  border: "1.5px solid",
                  borderColor: active ? "var(--sfy-lime)" : "rgba(10,51,32,0.18)",
                  background: active ? "rgba(167,244,50,0.12)" : "rgba(10,51,32,0.03)",
                }}
              >
                {u.label} {active && <span style={{ color: "var(--sfy-green-deep)", fontWeight: 900 }}>✓</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* ---- Performance scoring inputs (optional; see scoringProfile.ts) ---- */}
      <ScoringInputsCard
        birthYear={profile?.birthYear}
        sex={profile?.sex}
        weight={profile?.weight}
        unit={currentUnit}
        onSave={async (patch) => {
          await updateProfile(patch);
        }}
      />

      {/* ---- Membership / billing ---- */}
      <div className="card mb-6">
        <h2 className="font-bold mb-1">Membership</h2>
        <div className="flex items-center justify-between gap-3 mb-3">
          <p className="text-sm" style={{ opacity: 0.75 }}>Current plan</p>
          <span className="chip-dark">{statusLabel}</span>
        </div>
        <p className="text-sm mb-3" style={{ opacity: 0.75, lineHeight: 1.4 }}>
          Update your card, switch plans, or cancel — all handled securely by Stripe.
        </p>
        <button onClick={openBilling} disabled={billingBusy} className="btn-dark w-full">
          {billingBusy ? "Opening…" : "Manage billing"}
        </button>
      </div>

      {/* ---- App tour ---- */}
      <div className="card mb-6">
        <h2 className="font-bold mb-1">App tour</h2>
        <p className="text-sm mb-3" style={{ opacity: 0.75, lineHeight: 1.4 }}>
          A one-minute look at what each tab is for.
        </p>
        <button onClick={() => router.push(TOUR_REPLAY_HREF)} className="btn-ghost w-full">
          Replay the tour
        </button>
      </div>

      {/* ---- Contact Derek ---- */}
      <div className="card">
        <h2 className="font-bold mb-1">Message Derek</h2>
        {entitled ? (
          sent ? (
            <p className="text-sm" style={{ opacity: 0.85, lineHeight: 1.45 }}>
              Got it — your message is on its way to Derek. He&apos;ll get back to you directly.
            </p>
          ) : (
            <>
              <p className="text-sm mb-3" style={{ opacity: 0.75, lineHeight: 1.4 }}>
                Questions, form checks, life stuff that affects training — send it straight to Derek.
              </p>
              <textarea
                value={msg}
                onChange={(e) => setMsg(e.target.value)}
                placeholder="What's on your mind?"
                rows={5}
                className="input w-full text-sm"
                style={{ resize: "vertical" }}
              />
              {sendErr && <p className="text-xs mt-2" style={{ color: "var(--sfy-red)" }}>{sendErr}</p>}
              <button
                onClick={send}
                disabled={sending || msg.trim().length < 2}
                className="btn-primary w-full text-sm mt-3"
              >
                {sending ? "Sending…" : "Send to Derek"}
              </button>
            </>
          )
        ) : (
          <>
            <p className="text-sm mb-3" style={{ opacity: 0.8, lineHeight: 1.45 }}>
              Direct access to Derek is part of a coaching plan. Upgrade and you can message him
              anytime, right from here.
            </p>
            <button onClick={() => router.push("/pricing")} className="btn-primary w-full text-sm">
              See plans
            </button>
          </>
        )}
      </div>
    </div>
  );
}
