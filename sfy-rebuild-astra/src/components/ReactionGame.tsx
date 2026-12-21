"use client";

import { useState, useEffect, useRef, useCallback } from "react";

// Ported from the v3 app's ReactionTimeScreen: wait for green, tap fast, 5 rounds,
// record the average (ms). Replaces the clunky ruler-drop with something gamified.

type Phase = "ready" | "waiting" | "tap" | "done";
const ROUNDS = 5;

export default function ReactionGame({
  value,
  onComplete,
}: {
  value?: number;
  onComplete: (avgMs: number) => void;
}) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [times, setTimes] = useState<number[]>([]);
  const [last, setLast] = useState<number | null>(null);
  const startRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(()=>()=>{if(timerRef.current)clearTimeout(timerRef.current);},[]);
  const beginRound = useCallback(() => {
    setLast(null);
    setPhase("waiting");
    const delay = 1000 + Math.random() * 3000;
    timerRef.current = setTimeout(() => {
      startRef.current = Date.now();
      setPhase("tap");
    }, delay);
  }, []);

  const start = () => {
    setTimes([]);
    beginRound();
  };

  const handleTap = () => {
    if (phase === "waiting") {
      // too early — cancel and restart this round
      if (timerRef.current) clearTimeout(timerRef.current);
      setLast(-1);
      setPhase("ready");
      return;
    }
    if (phase === "tap") {
      const rt = Date.now() - startRef.current;
      const next = [...times, rt];
      setTimes(next);
      setLast(rt);
      if (next.length >= ROUNDS) {
        const avg = Math.round(next.reduce((a, b) => a + b, 0) / next.length);
        setPhase("done");
        onComplete(avg);
      } else {
        setPhase("ready");
      }
    }
  };

  // Two-event split:
  // - STARTING a round uses onClick — a scroll-drag that merely lands on the
  //   button never fires click, so scrolling the page can't start the test
  //   (it used to, constantly, on phones).
  // - REACTION taps mid-game use onPointerDown — instant (no 300ms click
  //   delay, not swallowed by scroll/zoom), which is what timing needs.
  const suppressClick=useRef(false);
  const onPress = (e: React.PointerEvent) => {
    suppressClick.current=phase!=="ready";
    if (phase === "ready") return; // starting is click-only
    e.preventDefault();
    handleTap();
  };

  const onClickStart = () => {
    if (phase !== "ready") return; // mid-game taps already handled on pointerdown
    if (times.length === 0) start();
    else beginRound();
  };

  const bg =
    phase === "waiting" ? "#b3261e" : phase === "tap" ? "var(--sfy-lime)" : "rgba(255,255,255,0.06)";
  const fg = phase === "tap" ? "#062417" : "white";

  const label =
    phase === "ready"
      ? times.length === 0
        ? "Tap to start"
        : `Round ${times.length + 1} of ${ROUNDS} — tap when ready`
      : phase === "waiting"
      ? "Wait for green…"
      : phase === "tap"
      ? "TAP!"
      : "Done";

  const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null;

  return (
    <div>
      <button
        onPointerDown={onPress}
        onClick={e=>{
          if(e.detail===0 && phase!=="ready")handleTap();
          else if(!suppressClick.current || e.detail===0)onClickStart();
        }}
        style={{
          width: "100%",
          minHeight: 140,
          borderRadius: 14,
          border: "none",
          background: bg,
          color: fg,
          fontWeight: 800,
          fontSize: 22,
          cursor: "pointer",
          transition: "background 0.05s",
          touchAction: "manipulation",
          userSelect: "none",
          WebkitUserSelect: "none",
          WebkitTapHighlightColor: "transparent",
        }}
      >
        {label}
        {last != null && last > 0 && phase === "ready" && (
          <div style={{ fontSize: 14, fontWeight: 600, marginTop: 6, opacity: 0.8 }}>{last} ms</div>
        )}
        {last === -1 && phase === "ready" && (
          <div style={{ fontSize: 14, fontWeight: 600, marginTop: 6, color: "var(--sfy-gold)" }}>
            Too early! Tap to retry.
          </div>
        )}
      </button>
      <div className="flex items-center justify-between mt-2 text-xs opacity-60">
        <span>{times.length}/{ROUNDS} rounds</span>
        {(avg ?? value) != null && (
          <span>
            {phase === "done" ? "Average: " : value != null ? "Saved: " : "So far: "}
            <span style={{ color: "var(--sfy-lime)", fontWeight: 700 }}>{avg ?? value} ms</span>
          </span>
        )}
      </div>
    </div>
  );
}
