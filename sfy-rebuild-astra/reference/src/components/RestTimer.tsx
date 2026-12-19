"use client";

// RestTimer — slim floating bar that runs automatically after a completed set.
// Same audio language as the interval timer: 3-2-1 ticks, then the boxing
// bell when it's time to work. Positioned ABOVE the bottom tab bar (the tab
// bar is fixed at bottom:0, z-50 — sitting at the same edge hid this bar).

import { useEffect, useRef, useState } from "react";
import { getChimes } from "@/lib/chimes";

interface Props {
  seconds: number;
  /** Still accepted, and still passed by EngineSession, but no longer
   * rendered. Derek's call 2026-08-25: the bar says "Rest" and nothing
   * else. The prop is kept rather than deleted because dropping it means
   * editing the `rest` state type and its three constructions in
   * EngineSession.tsx — a much wider diff on the /workout screen, which is
   * in the XPRIZE submission video, for no user-visible gain. Revisit after
   * September 16. */
  label: string;
  onFinish: () => void;
}

export default function RestTimer({ seconds, onFinish }: Props) {
  const [remaining, setRemaining] = useState(seconds);
  const endAtRef = useRef(Date.now() + seconds * 1000);
  const lastTickRef = useRef(-1);
  const doneRef = useRef(false);

  // A rest of 0 is not a rest. Counting down from an already-expired deadline
  // rings the bell on the first 200ms tick and unmounts the bar immediately —
  // which reads to a member mid-set as "the timer is broken" (Marcella, Drive
  // W1 core, 2026-08-10). Callers are expected to omit the timer entirely
  // (EngineSession.apply); this is the last line of defence so the flicker
  // cannot be reintroduced from any call site.
  const valid = seconds > 0;

  useEffect(() => {
    if (!valid) return;
    const chimes = getChimes();
    chimes.keepAliveStart();
    const id = setInterval(() => {
      const rem = (endAtRef.current - Date.now()) / 1000;
      if (rem <= 0) {
        if (!doneRef.current) {
          doneRef.current = true;
          chimes.bell();
          chimes.vibrate([160, 60, 160]);
          onFinish();
        }
        return;
      }
      setRemaining(rem);
      const whole = Math.ceil(rem);
      if (whole <= 3 && whole >= 1 && lastTickRef.current !== whole) {
        lastTickRef.current = whole;
        chimes.tick();
        chimes.vibrate(40);
      }
    }, 200);
    return () => {
      clearInterval(id);
      chimes.keepAliveStop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!valid) return null;

  const whole = Math.max(0, Math.ceil(remaining));
  const m = Math.floor(whole / 60);
  const s = String(whole % 60).padStart(2, "0");
  const pct = Math.min(100, ((seconds - remaining) / seconds) * 100);

  return (
    <div
      // `sfy-resting` is load-bearing, not cosmetic: globals.css keys the page's
      // extra bottom padding off it so this bar can never cover Finish Workout.
      className="sfy-resting"
      style={{
        position: "fixed",
        left: 12,
        right: 12,
        bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)", // clears the tab bar
        zIndex: 60,
        background: "#0F2015",
        border: "1.5px solid rgba(167,244,50,0.5)",
        borderRadius: 16,
        padding: "12px 16px",
        boxShadow: "0 8px 28px rgba(0,0,0,0.5)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div
          style={{
            fontSize: 34,
            fontWeight: 900,
            fontVariantNumeric: "tabular-nums",
            color: whole <= 3 ? "var(--sfy-lime)" : "#fff",
            minWidth: 86,
          }}
        >
          {m}:{s}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--sfy-lime)" }}>
            Rest
          </div>
        </div>
        <button
          onClick={onFinish}
          style={{
            background: "rgba(255,255,255,0.1)",
            border: "none",
            color: "#fff",
            borderRadius: 10,
            padding: "10px 16px",
            fontSize: 14,
            fontWeight: 800,
            flexShrink: 0,
          }}
        >
          Skip
        </button>
      </div>
      <div style={{ height: 3, background: "rgba(255,255,255,0.12)", borderRadius: 2, marginTop: 10 }}>
        <div style={{ height: 3, width: `${pct}%`, background: "var(--sfy-lime)", borderRadius: 2, transition: "width 300ms linear" }} />
      </div>
    </div>
  );
}
