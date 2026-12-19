"use client";

// IntervalTimer — fullscreen guided interval experience for Engine days.
// The whole screen is the countdown. 3-2-1 tick chimes, then a boxing-bell
// DING-DING on every phase change (triple on finish) — you never have to
// watch the screen. Audio is synthesized (src/lib/chimes.ts) so it plays OVER
// the user's music, with a Bluetooth keep-alive so headphones never miss a
// chime. Screen wake-lock; timestamp-based so backgrounding can't drift.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getChimes } from "@/lib/chimes";
import type { TimerPhase } from "@/lib/engineSession";

// Phase colors (v3 palette; work = push, rest = breathe).
const PHASE_STYLE: Record<TimerPhase["kind"], { bg: string; accent: string; sub: string }> = {
  work: { bg: "#0A3D22", accent: "#A7F432", sub: "#E5FFD1" },
  sprint: { bg: "#4A1010", accent: "#FF8B6B", sub: "#FFE3D6" },
  moderate: { bg: "#3D2E0A", accent: "#FFD84A", sub: "#FFF3C9" },
  easy: { bg: "#0F2015", accent: "#7BD88F", sub: "#DFF5E4" },
  rest: { bg: "#0F2015", accent: "#4ECDC4", sub: "#D9F7F4" },
  continuous: { bg: "#0A3D22", accent: "#A7F432", sub: "#E5FFD1" },
};

function fmt(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

interface Props {
  title: string;
  phases: TimerPhase[];
  continuous: boolean;
  cues: string[];
  onClose: (completed: boolean) => void;
}

export default function IntervalTimer({ title, phases, continuous, cues, onClose }: Props) {
  const chimes = useMemo(() => getChimes(), []);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [remaining, setRemaining] = useState(phases[0]?.durationSec ?? 0);

  // Timestamp-based clock: endAt survives render churn & backgrounding.
  const endAtRef = useRef(0); // epoch ms when the current phase ends
  const pausedRemainingRef = useRef(0);
  const lastTickBeepRef = useRef(-1);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const phase = phases[phaseIdx];
  const style = PHASE_STYLE[phase?.kind ?? "work"];
  const totalSec = useMemo(() => phases.reduce((a, p) => a + p.durationSec, 0), [phases]);
  const elapsedBefore = useMemo(
    () => phases.slice(0, phaseIdx).reduce((a, p) => a + p.durationSec, 0),
    [phases, phaseIdx]
  );

  // ---- wake lock: keep the screen on; re-acquire when returning to the tab ----
  const acquireWakeLock = useCallback(async () => {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
      if (nav.wakeLock) wakeLockRef.current = await nav.wakeLock.request("screen");
    } catch {}
  }, []);

  useEffect(() => {
    if (started && !finished) void acquireWakeLock();
    const onVis = () => {
      if (document.visibilityState === "visible" && started && !finished) void acquireWakeLock();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      void wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
    };
  }, [started, finished, acquireWakeLock]);

  // ---- Bluetooth keep-alive for the whole run ----
  useEffect(() => {
    if (!started || finished) return;
    chimes.keepAliveStart();
    return () => chimes.keepAliveStop();
  }, [started, finished, chimes]);

  const advance = useCallback(
    (idx: number) => {
      if (idx >= phases.length) {
        setFinished(true);
        setPaused(false);
        chimes.victory();
        chimes.vibrate([120, 60, 120, 60, 240]);
        return;
      }
      chimes.bell();
      chimes.vibrate(180);
      setPhaseIdx(idx);
      const dur = phases[idx].durationSec;
      endAtRef.current = Date.now() + dur * 1000;
      lastTickBeepRef.current = -1;
      setRemaining(dur);
    },
    [phases, chimes]
  );

  // ---- the clock ----
  useEffect(() => {
    if (!started || paused || finished) return;
    const id = setInterval(() => {
      const rem = (endAtRef.current - Date.now()) / 1000;
      if (rem <= 0) {
        advance(phaseIdx + 1);
        return;
      }
      const whole = Math.ceil(rem);
      setRemaining(rem);
      // 3-2-1 tick chimes (once per displayed second).
      if (whole <= 3 && whole >= 1 && lastTickBeepRef.current !== whole) {
        lastTickBeepRef.current = whole;
        chimes.tick();
        chimes.vibrate(40);
      }
    }, 200);
    return () => clearInterval(id);
  }, [started, paused, finished, phaseIdx, advance, chimes]);

  const start = () => {
    chimes.unlock(); // user gesture → audio allowed from here on
    endAtRef.current = Date.now() + (phases[0]?.durationSec ?? 0) * 1000;
    lastTickBeepRef.current = -1;
    setStarted(true);
  };

  const togglePause = () => {
    if (finished) return;
    if (!paused) {
      pausedRemainingRef.current = Math.max(0, endAtRef.current - Date.now());
      setPaused(true);
    } else {
      endAtRef.current = Date.now() + pausedRemainingRef.current;
      setPaused(false);
    }
  };

  const skipPhase = () => {
    if (finished) return;
    advance(phaseIdx + 1);
  };

  const next = phases[phaseIdx + 1];
  const whole = Math.ceil(remaining);
  const overallPct = totalSec ? Math.min(100, ((elapsedBefore + (phase ? phase.durationSec - remaining : 0)) / totalSec) * 100) : 0;

  // ---------- render ----------

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: finished ? "#0A3D22" : style.bg,
        transition: "background 400ms ease",
        display: "flex",
        flexDirection: "column",
        color: "#fff",
        padding: "max(env(safe-area-inset-top), 16px) 20px max(env(safe-area-inset-bottom), 20px)",
      }}
    >
      {/* header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", opacity: 0.8 }}>
          {title}
        </div>
        <button
          onClick={() => onClose(finished)}
          style={{ background: "rgba(255,255,255,0.12)", border: "none", color: "#fff", borderRadius: 999, padding: "6px 14px", fontSize: 13, fontWeight: 700 }}
        >
          {finished ? "Done" : "Exit"}
        </button>
      </div>

      {/* overall progress */}
      <div style={{ height: 4, background: "rgba(255,255,255,0.15)", borderRadius: 2, marginTop: 12 }}>
        <div style={{ height: 4, width: `${finished ? 100 : overallPct}%`, background: style.accent, borderRadius: 2, transition: "width 300ms linear" }} />
      </div>

      {/* main stage */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
        {!started ? (
          <>
            <div style={{ fontSize: 16, opacity: 0.85, maxWidth: 420, lineHeight: 1.5, marginBottom: 26 }}>
              {cues[0]}
            </div>
            <button
              onClick={start}
              style={{ background: style.accent, color: "#0A2413", border: "none", borderRadius: 999, padding: "18px 56px", fontSize: 20, fontWeight: 900, letterSpacing: "0.06em" }}
            >
              START
            </button>
            <div style={{ fontSize: 13, opacity: 0.5, marginTop: 18 }}>
              The bell guides you — no need to watch the screen.
            </div>
          </>
        ) : finished ? (
          <>
            <div style={{ fontSize: 30, fontWeight: 900, color: "#A7F432", margin: "10px 0 6px" }}>Intervals done.</div>
            <div style={{ fontSize: 15, opacity: 0.8, marginBottom: 30 }}>That was the hard part — cooldown&apos;s all that&apos;s left.</div>
            <button
              onClick={() => onClose(true)}
              style={{ background: "#A7F432", color: "#0A2413", border: "none", borderRadius: 999, padding: "16px 48px", fontSize: 18, fontWeight: 900 }}
            >
              CONTINUE
            </button>
          </>
        ) : (
          <>
            {/* phase label */}
            <div style={{ fontSize: 22, fontWeight: 900, letterSpacing: "0.14em", textTransform: "uppercase", color: style.accent }}>
              {phase.label}
            </div>
            {phase.totalRounds > 1 && (
              <div style={{ fontSize: 14, opacity: 0.75, marginTop: 4 }}>
                Round {phase.round} of {phase.totalRounds}
                {phase.totalSets ? ` · Set ${phase.set} of ${phase.totalSets}` : ""}
              </div>
            )}

            {/* THE countdown */}
            <div
              style={{
                fontSize: "min(34vw, 168px)",
                fontWeight: 900,
                fontVariantNumeric: "tabular-nums",
                lineHeight: 1,
                margin: "8px 0",
                color: whole <= 3 ? style.accent : "#fff",
                transform: whole <= 3 ? "scale(1.06)" : "scale(1)",
                transition: "transform 200ms ease, color 200ms ease",
              }}
            >
              {fmt(remaining)}
            </div>

            {/* intensity guidance */}
            <div style={{ fontSize: 16, fontWeight: 600, color: style.sub, maxWidth: 440, lineHeight: 1.45 }}>
              {phase.intensity}
            </div>
            {phase.hrTarget && (
              <div style={{ fontSize: 13, opacity: 0.65, marginTop: 6 }}>HR {phase.hrTarget}</div>
            )}

            {/* what's next */}
            <div style={{ fontSize: 13, opacity: 0.55, marginTop: 22 }}>
              {next ? `Next: ${next.label} · ${fmt(next.durationSec)}` : "Last one — finish strong"}
            </div>

            {/* round dots */}
            {!continuous && phase.totalRounds > 1 && (
              <div style={{ display: "flex", gap: 7, marginTop: 14 }}>
                {Array.from({ length: phase.totalRounds }, (_, i) => (
                  <span
                    key={i}
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: "50%",
                      background: i < phase.round ? style.accent : "rgba(255,255,255,0.25)",
                    }}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* controls */}
      {started && !finished && (
        <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
          <button
            onClick={togglePause}
            style={{ flex: 1, maxWidth: 220, background: "rgba(255,255,255,0.14)", border: "none", color: "#fff", borderRadius: 14, padding: "16px 0", fontSize: 16, fontWeight: 800 }}
          >
            {paused ? "Resume" : "Pause"}
          </button>
          <button
            onClick={skipPhase}
            style={{ flex: 1, maxWidth: 220, background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.2)", color: "#fff", borderRadius: 14, padding: "16px 0", fontSize: 16, fontWeight: 800 }}
          >
            Skip
          </button>
        </div>
      )}
    </div>
  );
}
