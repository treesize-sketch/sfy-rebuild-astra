"use client";

import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";
import { recordActivity, getGamification } from "@/lib/gamification";
import { shouldGenerateWeeklyNote } from "@/lib/nutritionWeek";
import type { MealAnalysis } from "@/app/api/meal/route";
import type { UserProfile } from "@/lib/gemini";
import BarcodeScanner from "@/components/BarcodeScanner";
import DailyFiveCard from "@/components/DailyFiveCard";
import FirstVisitNote from "@/components/FirstVisitNote";
import Icon from "@/components/Icon";

// How many logged meals stay on screen before the rest fold away. Four fills
// exactly two rows of the 2-up grid — enough to see the last day or two at a
// glance without the page turning into a scroll of every plate ever eaten.
const RECENT_MEALS_SHOWN = 4;

// Small on-brand barcode glyph used as the thumbnail for scanned (photo-less) items.
const BARCODE_THUMB =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64'><rect width='64' height='64' fill='%230c4a2a'/><g stroke='%23a7f432' stroke-width='3'><line x1='14' y1='16' x2='14' y2='48'/><line x1='22' y1='16' x2='22' y2='48'/><line x1='31' y1='16' x2='31' y2='48'/><line x1='42' y1='16' x2='42' y2='48'/><line x1='50' y1='16' x2='50' y2='48'/></g></svg>";

interface LoggedMeal extends MealAnalysis {
  at: string;
  thumb: string;
}

// Today's actionable nutrition checklist — the SFY Level-0 baseline, food-first
// and plant-positive (no grams, no calorie math). A couple of items flex to goal.
function buildChecklist(profile: UserProfile | null): { key: string; label: string }[] {
  const items: { key: string; label: string }[] = [
    // NOT "log every meal — even snacks": the screen's own headline promise is
    // "No counting here. No macros, no weighing," and an instruction to record
    // everything you eat is exactly the tracking burden that promise disowns —
    // sitting first in the list, as the highest-friction of the five (beta pass
    // 3, 2026-07-31). Noticing is the Level-0 behaviour; logging is optional.
    { key: "log", label: "Notice what you ate today" },
    { key: "salad", label: "Eat one big salad" },
    { key: "beans", label: "Have a serving of beans, lentils, or tofu" },
    { key: "plants", label: "Add a serving of plants to every meal" },
  ];
  switch (profile?.primaryGoal) {
    case "physique":
    case "performance":
      items.push({ key: "protein", label: "Build two plates around a hearty plant protein" });
      break;
    case "fat_loss":
      items.push({ key: "half", label: "Make half of each plate vegetables" });
      break;
    default: // longevity / balanced
      items.push({ key: "walk", label: "Take a 10-minute walk after one meal" });
  }
  return items;
}

function dayKey(d = new Date()): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

// Downscale a photo client-side so uploads stay small/fast. Returns base64 (no prefix).
// Also returns a ~200px `thumb` — the ONLY version we persist. Storing the full
// 1024px data URL for 12 meals blew past the ~5 MB origin quota the app shares with
// Youthspan, ladder rungs and checklists, and the failure was silent.
function fileToScaledBase64(
  file: File,
  maxDim = 1024,
  thumbDim = 200
): Promise<{ base64: string; dataUrl: string; thumb: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("no canvas"));
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.8);

        // Second, much smaller render for the "Recent meals" grid.
        const tScale = Math.min(1, thumbDim / Math.max(w, h));
        const tw = Math.max(1, Math.round(w * tScale));
        const th = Math.max(1, Math.round(h * tScale));
        const tCanvas = document.createElement("canvas");
        tCanvas.width = tw;
        tCanvas.height = th;
        const tCtx = tCanvas.getContext("2d");
        const thumb = tCtx
          ? (tCtx.drawImage(canvas, 0, 0, tw, th), tCanvas.toDataURL("image/jpeg", 0.6))
          : dataUrl;

        resolve({ base64: dataUrl.split(",")[1], dataUrl, thumb });
      };
      img.onerror = reject;
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function Nutrition() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const cameraRef = useRef<HTMLInputElement>(null); // capture → opens camera
  const libraryRef = useRef<HTMLInputElement>(null); // no capture → camera roll / files

  const [preview, setPreview] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<MealAnalysis | null>(null);
  const [error, setError] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [log, setLog] = useState<LoggedMeal[]>([]);
  // Meal history is collapsed to RECENT_MEALS_SHOWN by default. Deliberately
  // NOT persisted: expanded is a "let me look back through these" gesture for
  // right now, not a preference, and reopening the tab tomorrow to a wall of
  // thumbnails is the thing being fixed.
  const [showAllMeals, setShowAllMeals] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<string | null>(null);
  const [weekNote, setWeekNote] = useState<string | null>(null);
  const weekNoteInFlight = useRef(false);
  const [storageWarn, setStorageWarn] = useState(false);
  const [streak, setStreak] = useState<number | null>(null);
  const streakFired = useRef(false);

  const checklist = buildChecklist(profile ?? null);
  const [checks, setChecks] = useState<Record<string, boolean>>({});

  // Persist the meal log, and TELL the user if the browser refused the write.
  // Previously this was `catch {}` — the member believed their food was saved.
  const saveMeals = (next: LoggedMeal[], uid: string) => {
    try {
      localStorage.setItem(`sfy_meals_${uid}`, JSON.stringify(next));
      setStorageWarn(false);
    } catch {
      // Drop the oldest half and try once more before admitting defeat.
      try {
        const trimmed = next.slice(0, Math.max(1, Math.floor(next.length / 2)));
        localStorage.setItem(`sfy_meals_${uid}`, JSON.stringify(trimmed));
        setStorageWarn(true);
      } catch {
        setStorageWarn(true);
      }
    }
  };

  // Load today's checklist state (resets each day).
  useEffect(() => {
    if (!user) return;
    try {
      const raw = localStorage.getItem(`sfy_nutri_checklist_${user.uid}_${dayKey()}`);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setChecks(JSON.parse(raw) as Record<string, boolean>);
    } catch {}
  }, [user]);

  const toggleCheck = (key: string) => {
    setChecks((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (user) {
        try {
          localStorage.setItem(`sfy_nutri_checklist_${user.uid}_${dayKey()}`, JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  };

  // Auto-tick the "log a meal" item once a meal is logged today.
  const loggedToday = log.some((m) => dayKey(new Date(m.at)) === dayKey());
  const isChecked = (key: string) => (key === "log" ? loggedToday || !!checks[key] : !!checks[key]);
  const doneCount = checklist.filter((i) => isChecked(i.key)).length;
  const allDone = doneCount === checklist.length;

  // B1 — the auto-tick used to live only in memory, so the dashboard "Nourish"
  // ring (which counts STORED keys) said 0/5 while this screen said 1/5.
  // Persist it the moment a meal is logged today.
  useEffect(() => {
    if (!user || !loggedToday || checks.log) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChecks((prev) => {
      const next = { ...prev, log: true };
      try {
        localStorage.setItem(`sfy_nutri_checklist_${user.uid}_${dayKey()}`, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, [user, loggedToday, checks.log]);

  // Current streak, so the feedback is visible where the action happens.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getGamification(user.uid)
      .then((g) => !cancelled && setStreak(g.currentStreak))
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user]);

  // Completing the daily five counts toward the streak, the same way logging a
  // photo does. Once per local day.
  useEffect(() => {
    if (!user || !allDone || streakFired.current) return;
    const firedKey = `sfy_nutri_streak_${user.uid}_${dayKey()}`;
    try {
      if (localStorage.getItem(firedKey)) { streakFired.current = true; return; }
    } catch {}
    streakFired.current = true;
    try { localStorage.setItem(firedKey, "1"); } catch {}
    recordActivity(user.uid, "nutrition")
      .then(({ state }) => setStreak(state.currentStreak))
      .catch(() => {});
  }, [user, allDone]);

  useEffect(() => {
    if (!loading && !user) router.push("/onboarding");
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    try {
      const raw = localStorage.getItem(`sfy_meals_${user.uid}`);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setLog(JSON.parse(raw) as LoggedMeal[]);
    } catch {}
  }, [user]);

  // Weekly pattern note — Spotter's synthesis over the last 7 days of meals.
  // Cached per day; only generated when there's real signal (≥3 meals / ≥2 days).
  // B10: the guard is now "already have one / one in flight" rather than "once per
  // mount", so the member who logs the qualifying meal sees the note in that same
  // session instead of on some later page load.
  useEffect(() => {
    if (!user || weekNote || weekNoteInFlight.current || log.length === 0) return;
    const cacheKey = `sfy_nutriweek_${user.uid}_${dayKey()}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (cached) { setWeekNote(cached); return; }
    } catch {}
    if (!shouldGenerateWeeklyNote(log)) return;
    weekNoteInFlight.current = true;
    (async () => {
      try {
        const res = await fetch("/api/nutrition-week", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ meals: log.map((m) => ({ meal: m.meal, observations: m.observations, proteinFeel: m.proteinFeel, at: m.at })), userProfile: profile }),
        });
        const data = await res.json();
        if (data.note) {
          setWeekNote(data.note as string);
          try { localStorage.setItem(cacheKey, data.note as string); } catch {}
        }
      } catch {
      } finally {
        weekNoteInFlight.current = false;
      }
    })();
  }, [user, log, profile, weekNote]);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(false);
    setErrorMsg(null);
    setAnalysis(null);

    // Stage 1: decode + downscale. HEIC/unusual formats fail HERE, not at the API —
    // tell the user something actionable instead of a generic "better lighting".
    let base64: string, dataUrl: string, thumb: string;
    try {
      ({ base64, dataUrl, thumb } = await fileToScaledBase64(file));
    } catch {
      setError(true);
      setErrorMsg("Couldn't open that photo — your phone may have saved it in a format I can't read. Use the 'Take a photo' button instead of the camera roll.");
      return;
    }

    try {
      setPreview(dataUrl);
      setAnalyzing(true);
      const res = await fetch("/api/meal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType: "image/jpeg", userProfile: profile }),
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const data = await res.json();
      const a = data.analysis as MealAnalysis;
      setAnalysis(a);
      if (user) {
        const entry: LoggedMeal = { ...a, at: new Date().toISOString(), thumb };
        const next = [entry, ...log].slice(0, 12);
        setLog(next);
        saveMeals(next, user.uid);
        void recordActivity(user.uid, "nutrition").then(({ state }) =>
          setStreak(state.currentStreak)
        ); // count toward streak
      }
    } catch {
      setError(true);
      setErrorMsg("Upload hiccup — check your connection and give it one more try.");
    } finally {
      setAnalyzing(false);
    }
  }

  // Barcode → Open Food Facts lookup → log it as a (qualitative, SFY-style) meal.
  async function logProduct(code: string) {
    setScanning(false);
    setScanMsg("Looking that up…");
    try {
      const res = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,nutriments,ingredients_analysis_tags`
      );
      const data = await res.json();
      if (data.status !== 1 || !data.product) {
        setScanMsg(`Couldn't find ${code}. Try a photo instead.`);
        return;
      }
      const p = data.product;
      const name: string = p.product_name || "Scanned item";
      const brand: string = String(p.brands || "").split(",")[0].trim();
      const protein = Number(p.nutriments?.proteins_100g) || 0;
      const proteinFeel: MealAnalysis["proteinFeel"] = protein >= 15 ? "hearty" : protein >= 7 ? "solid" : "light";
      const tags: string[] = p.ingredients_analysis_tags || [];
      const vegan = tags.includes("en:vegan");
      const plantStrength = vegan ? "Plant-based" : tags.includes("en:vegetarian") ? "Vegetarian" : "—";
      const observations = [
        brand || null,
        proteinFeel === "hearty" ? "hearty protein" : proteinFeel === "solid" ? "solid protein" : "light on protein",
        vegan ? "plant-based" : null,
      ].filter(Boolean).slice(0, 4) as string[];
      const a: MealAnalysis = {
        meal: name,
        observations,
        plantStrength,
        proteinFeel,
        coachTip:
          proteinFeel === "light"
            ? "Pair it with beans, lentils, or tofu for staying power."
            : "Solid pick — build the rest of the plate around plants.",
      };
      setAnalysis(a);
      if (user) {
        const entry: LoggedMeal = { ...a, at: new Date().toISOString(), thumb: BARCODE_THUMB };
        const next = [entry, ...log].slice(0, 12);
        setLog(next);
        saveMeals(next, user.uid);
        void recordActivity(user.uid, "nutrition").then(({ state }) =>
          setStreak(state.currentStreak)
        );
      }
      setScanMsg(null);
    } catch {
      setScanMsg("Lookup failed — check your connection and try again.");
    }
  }

  if (loading)
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Loading...</p>
      </div>
    );
  if (!user) return null;

  const feelColor =
    analysis?.proteinFeel === "hearty"
      ? "var(--sfy-lime)"
      : analysis?.proteinFeel === "solid"
      ? "var(--sfy-gold)"
      : "rgba(255,255,255,0.6)";

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="page-photo" style={{ backgroundImage: "url(/heroes/today.jpg)" }} aria-hidden />
      <h1 className="page-title">Nutrition</h1>
      <p className="page-sub">Plant-forward, food-first, no calorie counting</p>

      <div className="mt-5">
        <FirstVisitNote screen="nutrition" uid={user?.uid} />
      </div>

      <DailyFiveCard
        items={checklist}
        streak={streak}
        isChecked={isChecked}
        onToggle={toggleCheck}
        autoLog={loggedToday}
      />

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={onPick}
        style={{ display: "none" }}
      />
      <input
        ref={libraryRef}
        type="file"
        accept="image/*"
        onChange={onPick}
        style={{ display: "none" }}
      />

      <div className="card mt-5">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt="Your meal"
            style={{ width: "100%", borderRadius: 12, maxHeight: 280, objectFit: "cover" }}
          />
        ) : (
          // One job, ONE control. This used to be a dashed drop zone reading
          // "Snap a meal / Photograph your plate" sitting directly above a lime
          // button reading "Snap a meal" — two primaries, same words, same
          // target. The four-controls-to-one cleanup got to two; this finishes
          // it (beta pass 3, 2026-07-31). The promise line moves under the
          // button so the coaching hook survives the deletion.
          <p className="text-sm text-center" style={{ opacity: 0.6 }}>
            Photograph your plate — I&apos;ll tell you what I see.
          </p>
        )}

        <button
          className="btn-primary w-full mt-4"
          onClick={() => cameraRef.current?.click()}
          disabled={analyzing}
        >
          {analyzing ? (
            "Looking…"
          ) : (
            <span className="inline-flex items-center justify-center gap-2">
              <Icon name="camera" size={18} />
              Snap a meal
            </span>
          )}
        </button>

        <div className="flex items-center justify-center gap-4 mt-3">
          <button
            onClick={() => libraryRef.current?.click()}
            disabled={analyzing}
            className="text-sm"
            style={{ opacity: 0.65, textDecoration: "underline", background: "none", border: "none", cursor: "pointer", color: "inherit" }}
          >
            choose from camera roll
          </button>
          <span style={{ opacity: 0.3 }}>·</span>
          <button
            onClick={() => { setScanMsg(null); setScanning(true); }}
            disabled={analyzing}
            className="text-sm"
            style={{ opacity: 0.65, textDecoration: "underline", background: "none", border: "none", cursor: "pointer", color: "inherit" }}
          >
            scan a barcode
          </button>
        </div>
        {scanMsg && <p className="text-xs mt-2 text-center" style={{ color: "var(--sfy-lime)" }}>{scanMsg}</p>}
        {scanning && <BarcodeScanner onDetected={logProduct} onClose={() => setScanning(false)} />}

        {error && (
          <p className="text-sm mt-3" style={{ color: "var(--sfy-red)" }}>
            {errorMsg || "Couldn't read that one — try another photo with better light."}
          </p>
        )}

        {storageWarn && (
          <p className="text-sm mt-3" style={{ color: "var(--sfy-gold)" }}>
            Your phone&apos;s storage for this app is full, so I trimmed the oldest meals to make
            room. Coaching still works — only the older photos are gone.
          </p>
        )}

        {analysis && (
          <div
            className="mt-4"
            style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: 14,
              padding: 16,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold">{analysis.meal}</span>
              <span style={{ fontSize: 12, color: feelColor, textTransform: "uppercase", letterSpacing: 1 }}>
                {analysis.proteinFeel} protein
              </span>
            </div>
            <ul className="mt-2" style={{ listStyle: "disc", paddingLeft: 18 }}>
              {analysis.observations?.map((o, i) => (
                <li key={i} className="text-sm" style={{ opacity: 0.85, marginBottom: 2 }}>
                  {o}
                </li>
              ))}
            </ul>
            <p className="text-sm mt-2" style={{ color: "var(--sfy-lime)" }}>
              {analysis.plantStrength}
            </p>
            <div
              className="mt-3"
              style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 10 }}
            >
              <div style={{ fontSize: 11, letterSpacing: 1, color: "var(--sfy-gold)", textTransform: "uppercase" }}>
                Spotter tip
              </div>
              <p className="text-sm mt-1" style={{ opacity: 0.92 }}>
                {analysis.coachTip}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* This week on your plate — Spotter's pattern note (only shows with real signal) */}
      {weekNote && (
        <div className="card mt-5" style={{ borderColor: "var(--sfy-lime)", borderWidth: 1.5 }}>
          <div style={{ fontSize: 11, letterSpacing: 1, color: "var(--sfy-lime)", textTransform: "uppercase", fontWeight: 800 }}>
            This week on your plate
          </div>
          <p className="text-sm mt-2" style={{ opacity: 0.92, lineHeight: 1.45 }}>{weekNote}</p>
        </div>
      )}

      {/* Recent meals — the last four, with the rest folded away.
          Every meal ever photographed used to render here, so by week two the
          screen was a wall of thumbnails below the fold and the two things that
          actually coach you — the daily five and the weekly plate note — sat
          above a scroll nobody reached the end of. The history is worth keeping
          and worth having to ask for. */}
      {log.length > 0 && (
        <div className="mt-7">
          <div className="flex items-baseline justify-between mb-3 gap-3">
            <h2 className="font-bold opacity-80">Recent meals</h2>
            {log.length > RECENT_MEALS_SHOWN && (
              <button
                onClick={() => setShowAllMeals((s) => !s)}
                className="text-xs font-bold"
                style={{ color: "var(--sfy-lime)", background: "none", border: "none", cursor: "pointer" }}
                aria-expanded={showAllMeals}
              >
                {showAllMeals
                  ? "Show less"
                  : `Show all ${log.length} →`}
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {(showAllMeals ? log : log.slice(0, RECENT_MEALS_SHOWN)).map((m, i) => (
              <div key={i} className="card" style={{ padding: 10 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={m.thumb}
                  alt={m.meal}
                  style={{ width: "100%", height: 90, objectFit: "cover", borderRadius: 8 }}
                />
                <div className="text-sm font-bold mt-2" style={{ lineHeight: 1.2 }}>
                  {m.meal}
                </div>
                <div className="text-xs opacity-60 mt-1">{m.coachTip}</div>
              </div>
            ))}
          </div>
          {log.length > RECENT_MEALS_SHOWN && (
            <button
              onClick={() => setShowAllMeals((s) => !s)}
              className="w-full text-sm font-bold mt-3 py-2.5 rounded-xl"
              style={{
                color: "var(--sfy-lime)",
                background: "rgba(167,244,50,0.08)",
                border: "1px solid var(--sfy-border)",
                cursor: "pointer",
              }}
              aria-expanded={showAllMeals}
            >
              {showAllMeals
                ? "Show less"
                : `Show all ${log.length} meals (${log.length - RECENT_MEALS_SHOWN} more)`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
