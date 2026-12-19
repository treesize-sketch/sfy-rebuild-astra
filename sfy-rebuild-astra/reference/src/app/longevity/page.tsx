"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";
import { programPositionFor } from "@/lib/program";
import { recordActivity } from "@/lib/gamification";
import { recommendTier } from "@/lib/tier";
import ReactionGame from "@/components/ReactionGame";
import BalanceTimer from "@/components/BalanceTimer";
import { formatStoredSeconds } from "@/lib/balanceTimer";
import FirstVisitNote from "@/components/FirstVisitNote";
import Icon, { type IconName } from "@/components/Icon";
import {
  LONGEVITY_TESTS,
  saveLongevitySession,
  fetchLongevitySessions,
  improvementDelta,
  type LongevitySession,
} from "@/lib/longevity";
import type { UserProfile } from "@/lib/gemini";
import type { YouthspanInputs, YouthspanResult } from "@/app/api/youthspan/route";
import { SNAPSHOT_STORAGE_KEY, snapshotScoreFromStorage } from "@/lib/snapshotCarry";
import { WEEK0_GIFT, week0CardCopy } from "@/lib/postSignup";
import { plainRevealLine } from "@/lib/revealPolish";
// Score text can be generated, or cached from before the no-dash rule: guard it at render.
import { dashFreeText } from "@/lib/dashFree";
import { pruneTodayBriefs } from "@/lib/todayBriefCache";
import { bodyweightLbFromInput, formatBodyweightInput, normalizeUnit, unitShort } from "@/lib/weightUnits";

// v3-style presentation for each test: pastel icon chip + colored edge.
//
// Line icons, not emoji. The chip used to hold 🦶 🧍 ⏱️ 🪑 ⚡ — five glyphs from
// five different emoji families, each rendered by the OS in its own palette and
// weight, none of them matching the stroked icons in the tab bar six inches
// below. `edge` is the icon's own stroke colour now as well as the card's left
// edge, so the chip picks up the accent instead of whatever Apple picked.
const TEST_STYLE: Record<string, { icon: IconName; tint: string; edge: string }> = {
  balanceSeconds: { icon: "balance", tint: "rgba(52,199,159,0.16)", edge: "#34c79f" },
  floorSitRise: { icon: "sitRise", tint: "rgba(167,139,250,0.16)", edge: "#a78bfa" },
  deadHangSeconds: { icon: "hang", tint: "rgba(255,122,122,0.16)", edge: "#ff7a7a" },
  chairStandSeconds: { icon: "chair", tint: "rgba(79,209,224,0.16)", edge: "#4fd1e0" },
  reactionMs: { icon: "bolt", tint: "rgba(255,216,74,0.2)", edge: "#ffd84a" },
};

const MARKERS: { key: keyof YouthspanInputs; label: string; hint: string }[] = [
  { key: "age", label: "Age", hint: "Years" },
  { key: "pushups", label: "Max push-ups", hint: "In a row, any style" },
  { key: "trainingDays", label: "Training days / week", hint: "Any real exercise" },
  { key: "sleepHours", label: "Sleep / night", hint: "Hours, typical" },
  { key: "restingHR", label: "Resting heart rate", hint: "Bpm, at rest" },
  { key: "bpSystolic", label: "Blood pressure (top)", hint: "Systolic, e.g. 120" },
  { key: "bpDiastolic", label: "Blood pressure (bottom)", hint: "Diastolic, e.g. 80" },
];

export default function Longevity() {
  const { user, profile, loading, updateProfile } = useAuth();
  const router = useRouter();
  const pos = programPositionFor(profile);

  const [inputs, setInputs] = useState<Record<string, number | undefined>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [result, setResult] = useState<YouthspanResult | null>(null);
  const [sessions, setSessions] = useState<LongevitySession[]>([]);
  const [showProtocols, setShowProtocols] = useState(false);
  const [unlockMsg, setUnlockMsg] = useState<string | null>(null);
  const [snapshotScore, setSnapshotScore] = useState<number | null>(null);
  // Bodyweight on this screen follows Settings: typed in the member's unit,
  // stored in pounds. Same helpers as the bodyweight field (weightUnits.ts).
  const unit = normalizeUnit(profile?.weightUnit);
  const shownBw = formatBodyweightInput(profile?.weight, unit);
  const [bwText, setBwText] = useState(shownBw);
  const [bwSeen, setBwSeen] = useState(shownBw);
  const [bwSaving, setBwSaving] = useState(false);
  // Profile can load after the first paint. Sync the box when the stored
  // pounds or the unit change, and leave a half-typed value alone until then.
  if (shownBw !== bwSeen) {
    setBwSeen(shownBw);
    setBwText(shownBw);
  }

  const commitBodyweight = async () => {
    if (bwText.trim() === formatBodyweightInput(profile?.weight, unit)) return;
    const lb = bodyweightLbFromInput(bwText, unit);
    if (lb === null) return;
    setBwSaving(true);
    try {
      await updateProfile({ weight: lb });
    } finally {
      setBwSaving(false);
    }
  };

  useEffect(() => {
    if (!loading && !user) router.push("/onboarding");
  }, [user, loading, router]);

  useEffect(() => {
    try {
      setSnapshotScore(snapshotScoreFromStorage(localStorage.getItem(SNAPSHOT_STORAGE_KEY)));
    } catch {
      setSnapshotScore(null);
    }
  }, [user]);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    const s = await fetchLongevitySessions(user.uid);
    setSessions(s);
    if (s[0]?.score != null) {
      try {
        const raw = localStorage.getItem(`sfy_youthspan_${user.uid}`);
        if (raw) setResult(JSON.parse(raw) as YouthspanResult);
      } catch {}
    }
  }, [user]);

  useEffect(() => {
    // loadHistory awaits Firestore then calls setSessions/setResult; those
    // setState calls run async (after the await), not synchronously in the
    // effect body — but the rule can't statically prove it. See tech-debt
    // note in OVERNIGHT_QC_FIXES for the planned effect-derived refactor.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadHistory();
  }, [loadHistory]);

  const setField = (key: string, value: string) =>
    setInputs((p) => ({ ...p, [key]: value === "" ? undefined : Number(value) }));

  async function run() {
    setBusy(true);
    setError(false);
    try {
      // ONE-OFF RETAKES: whatever they entered today is layered over their most
      // recent session, so redoing a single test (just the reflex game, just the
      // sit-to-stand) recalculates the full score without redoing the battery.
      const entered: Record<string, number> = {};
      Object.entries(inputs).forEach(([k, v]) => {
        if (typeof v === "number" && !Number.isNaN(v)) entered[k] = v;
      });
      const merged: Record<string, number> = { ...(sessions[0]?.values ?? {}), ...entered };
      const res = await fetch("/api/youthspan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userProfile: profile, inputs: merged as YouthspanInputs }),
      });
      if (!res.ok) throw new Error("bad status");
      const data = await res.json();
      const r = data.result as YouthspanResult;
      setResult(r);
      if (user) {
        try {
          localStorage.setItem(`sfy_youthspan_${user.uid}`, JSON.stringify(r));
        } catch {}
        const values: Record<string, number> = merged;
        await saveLongevitySession(user.uid, {
          takenAt: new Date().toISOString(),
          week: pos.week,
          values,
          score: r.score,
          label: r.label,
        });
        void recordActivity(user.uid, "manual");

        // First assessment unlocks Week 1 and auto-sets the training tier (hybrid:
        // the coach sets it; the user can override on the dashboard).
        if (!profile?.assessmentCompleted) {
          const rec = recommendTier(values);
          const update: Partial<UserProfile> = {
            assessmentCompleted: true,
            // shift start back a week so they begin Week 1 now
            programStartDate: new Date(Date.now() - 7 * 86400000).toISOString(),
          };
          if (profile?.tierSource !== "manual") {
            update.skillTier = rec.skillTier;
            update.tierSource = "auto";
            update.regressionsOn = rec.regressionsOn;
          }
          await updateProfile(update);
          // Today brief is cached per day and per session in localStorage; it
          // may still hold the stale "do your baseline checks" note. Clear
          // every entry so it regenerates.
          try {
            pruneTodayBriefs(localStorage, user.uid);
          } catch {}
          setUnlockMsg(plainRevealLine(`Your starting numbers are in. ${rec.rationale}`));
        }
        loadHistory();
      }
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (loading)
    return <div className="flex items-center justify-center min-h-screen"><p>Loading...</p></div>;
  if (!user) return null;

  const scoreColor = !result
    ? "var(--sfy-lime)"
    : result.score >= 70
    ? "var(--sfy-lime)"
    : result.score >= 45
    ? "var(--sfy-gold)"
    : "var(--sfy-red)";

  const baseline = sessions.length > 1 ? sessions[sessions.length - 1] : undefined;
  const latest = sessions[0];
  const week0 = week0CardCopy(snapshotScore);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      {/* longevity.jpg, not .png: the PNG was 10 MB — ~85x the other heroes — on a
          full-bleed background that re-decodes on every route change. The beta
          tester logged repeated renderer freezes right after state changes.
          Same image, 1080w mozjpeg q62, 248 KB; it sits behind a scrim so the
          quality drop isn't visible. Original PNG is in git history. */}
      <div className="page-photo" style={{ backgroundImage: "url(/heroes/longevity.jpg)" }} aria-hidden />
      {profile?.assessmentCompleted ? (
        <>
          <h1 className="page-title">Youthspan</h1>
          <p className="page-sub">Life tests. How your body will serve you in 10, 20, 30 years</p>
          <p className="opacity-60 text-sm mt-2">
            These aren&apos;t gym tests. Set your baselines now, retake them at Week 22, and watch what changes.
          </p>
        </>
      ) : (
        <>
          <h1 className="page-title" style={{ overflowWrap: "break-word" }}>{WEEK0_GIFT.title}</h1>
          <p className="page-sub" data-week0={week0.mode} style={{ overflowWrap: "break-word" }}>
            {week0.body}
          </p>
        </>
      )}

      <div className="mt-5">
        <FirstVisitNote screen="longevity" uid={user?.uid} />
      </div>

      {unlockMsg && (
        <div className="card mt-5" style={{ borderColor: "var(--sfy-lime)", borderWidth: 1.5 }}>
          <div className="text-lg font-extrabold mb-1 flex items-center gap-2" style={{ color: "var(--sfy-lime)" }}>
            <Icon name="spark" size={20} />
            You&apos;re on Week 1
          </div>
          <p className="text-base" style={{ opacity: 0.92 }}>{unlockMsg}</p>
          <button onClick={() => router.push("/workout")} className="btn-primary mt-4">
            Go to today&apos;s workout →
          </button>
        </div>
      )}

      {/* Score */}
      {result && (
        <div className="card mt-5" style={{ textAlign: "center" }}>
          <div style={{ fontSize: 11, letterSpacing: 1, opacity: 0.55 }}>YOUR YOUTHSPAN SCORE</div>
          <div style={{ fontSize: 64, fontWeight: 800, color: scoreColor, lineHeight: 1.1 }}>{result.score}</div>
          <div className="font-bold" style={{ color: scoreColor }}>{result.label}</div>
          <p className="text-sm mt-3" style={{ opacity: 0.9 }}>{dashFreeText(result.summary)}</p>
          <div className="mt-4" style={{ textAlign: "left" }}>
            {result.drivers?.map((d, i) => (
              <div key={i} className="flex items-start gap-2 py-2" style={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                <span style={{ color: d.trend === "strength" ? "var(--sfy-lime)" : "var(--sfy-gold)", fontSize: 13, marginTop: 1 }}>
                  {d.trend === "strength" ? "▲" : "○"}
                </span>
                <div>
                  <div className="text-sm font-bold">{d.label}</div>
                  <div className="text-sm opacity-75">{dashFreeText(d.note)}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4" style={{ background: "rgba(167,244,50,0.1)", border: "1px solid var(--sfy-border)", borderRadius: 12, padding: 14, textAlign: "left" }}>
            <div style={{ fontSize: 11, letterSpacing: 1, color: "var(--sfy-lime)", textTransform: "uppercase" }}>
              This week&apos;s highest-leverage move
            </div>
            <p className="text-sm mt-1">{dashFreeText(result.topLever)}</p>
          </div>
          {result.encouragement && <p className="text-sm mt-3" style={{ color: "var(--sfy-gold)" }}>{dashFreeText(result.encouragement)}</p>}
        </div>
      )}

      {/* Progress vs baseline */}
      {baseline && latest && (
        <div className="card mt-5">
          <h2 className="font-bold mb-1">Your progress</h2>
          <p className="text-xs opacity-55 mb-3">
            Baseline (Week {baseline.week}) → latest (Week {latest.week})
          </p>
          <div className="space-y-1.5">
            {LONGEVITY_TESTS.map((t) => {
              const b = baseline.values[t.key];
              const l = latest.values[t.key];
              const delta = improvementDelta(t, b, l);
              if (b == null && l == null) return null;
              return (
                <div key={t.key} className="flex items-center justify-between text-sm">
                  <span className="opacity-75">{t.name}</span>
                  <span className="flex items-center gap-2">
                    <span className="opacity-50">{b ?? "—"} → {l ?? "—"} {t.unit}</span>
                    {delta != null && delta !== 0 && (
                      <span style={{ color: delta > 0 ? "var(--sfy-lime)" : "var(--sfy-red)", fontWeight: 600 }}>
                        {delta > 0 ? "▲" : "▼"} {Math.abs(delta)}
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* The longevity tests — v3 style list */}
      <div className="mt-7">
        <div className="flex items-center justify-between mb-1">
          <span className="section-label" style={{ marginBottom: 0 }}>Functional tests</span>
          <button onClick={() => setShowProtocols((s) => !s)} className="text-xs" style={{ color: "var(--sfy-lime)" }}>
            {showProtocols ? "Hide how-to" : "How to do each →"}
          </button>
        </div>
        <p className="text-sm opacity-60 mb-4">
          Do what you can today. Even one is enough. Retake any single test whenever you like; your other results carry forward.
        </p>
        <div className="space-y-3">
          {LONGEVITY_TESTS.map((t) => {
            const st = TEST_STYLE[t.key] ?? { icon: "target" as IconName, tint: "rgba(167,244,50,0.16)", edge: "#a7f432" };
            const val = inputs[t.key] ?? latest?.values?.[t.key];
            return (
              <div key={t.key} className="card-edge" style={{ "--edge": st.edge } as React.CSSProperties}>
                <div className="flex items-center gap-3">
                  <div className="icon-chip" style={{ background: st.tint, color: st.edge }}>
                    <Icon name={st.icon} size={24} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="font-extrabold" style={{ lineHeight: 1.2 }}>{t.name}</div>
                    <div className="text-xs muted-ink">{t.measures} · excellent: {t.excellent}</div>
                  </div>
                  <span
                    className="text-sm font-extrabold rounded-full whitespace-nowrap"
                    aria-hidden={val == null}
                    style={{
                      position: "relative",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: val != null ? "var(--sfy-green-deep)" : "transparent",
                      color: val != null ? "var(--sfy-lime)" : "transparent",
                    }}
                  >
                    <span aria-hidden="true" style={{ visibility: "hidden", padding: "6px 12px" }}>
                      {`120 ${t.unit}`}
                    </span>
                    {val != null && (
                      <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {`${val} ${t.unit}`}
                      </span>
                    )}
                  </span>
                </div>
                {showProtocols && (
                  <div className="text-xs mt-2" style={{ background: "rgba(10,51,32,0.05)", borderRadius: 8, padding: 8, color: "rgba(10,51,32,0.75)" }}>
                    {t.protocol}
                  </div>
                )}
                {/* Members with no pull-up bar get the substitute protocol inline,
                    not a dead end on the app's own designated first move. */}
                {t.noGearAlt?.needs === "bar" && profile?.equipmentTier && profile.equipmentTier !== "full_gym" && (
                  <div className="text-xs mt-2" style={{ background: "rgba(167,244,50,0.12)", border: "1px solid rgba(10,51,32,0.15)", borderRadius: 8, padding: 8, color: "rgba(10,51,32,0.85)" }}>
                    <span className="font-bold">No pull-up bar? </span>
                    {t.noGearAlt.text}
                  </div>
                )}
                {t.widget === "reaction" ? (
                  <div className="mt-3">
                    <ReactionGame
                      value={inputs[t.key]}
                      onComplete={(ms) => setInputs((p) => ({ ...p, [t.key]: ms }))}
                    />
                  </div>
                ) : (
                  <>
                    {t.widget === "balance" && (
                      <div className="mt-3">
                        <BalanceTimer
                          tone="on-light"
                          doneNote="Both legs done"
                          value={inputs[t.key] == null ? "" : String(inputs[t.key])}
                          onBest={(seconds) =>
                            setInputs((p) => ({ ...p, [t.key]: Number(formatStoredSeconds(seconds)) }))
                          }
                          onClear={() => setInputs((p) => ({ ...p, [t.key]: undefined }))}
                        />
                      </div>
                    )}
                    <input
                      className="input mt-3"
                      type="number"
                      inputMode="decimal"
                      placeholder={`${t.unit}`}
                      value={inputs[t.key] ?? ""}
                      onChange={(e) => setField(t.key, e.target.value)}
                    />
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Supporting markers */}
      <div className="card mt-5">
        <h2 className="font-bold mb-3">A few more markers</h2>
        <div className="mb-4">
          <label htmlFor="sfy-youthspan-bodyweight" className="text-sm opacity-70">
            Bodyweight, {unitShort(unit)} <span style={{ fontWeight: 400 }}>(optional)</span>
          </label>
          <input
            id="sfy-youthspan-bodyweight"
            className="input mt-1"
            inputMode="decimal"
            placeholder={unit === "kg" ? "80" : "175"}
            aria-label={`Bodyweight, ${unitShort(unit)}`}
            value={bwText}
            onChange={(e) => setBwText(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))}
            onBlur={() => void commitBodyweight()}
            disabled={bwSaving}
          />
          <div className="text-xs opacity-50 mt-1">Only for the strength charts. Nothing to hit.</div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {MARKERS.map((f) => (
            <div key={f.key}>
              <label className="text-sm opacity-70">{f.label}</label>
              <input
                className="input mt-1"
                type="number"
                inputMode="numeric"
                value={inputs[f.key] ?? ""}
                onChange={(e) => setField(f.key, e.target.value)}
              />
              <div className="text-xs opacity-50 mt-1">{f.hint}</div>
            </div>
          ))}
        </div>
        <button className="btn-primary mt-5" style={{ width: "100%" }} onClick={run} disabled={busy}>
          {busy ? "Reading your snapshot…" : sessions.length ? "Save retest & recalculate" : "Get my Youthspan score"}
        </button>
        {error && (
          <p className="text-sm mt-3" style={{ color: "var(--sfy-red)" }}>
            Couldn&apos;t generate that just now. Try again in a moment.
          </p>
        )}
      </div>
    </div>
  );
}
