"use client";

// PRCelebration — the jolt of satisfaction when a set is a NEW PR: a burst of
// brand-colored confetti + a "NEW PR" badge that punches in and fades. Pure
// CSS animations, pointer-events none, self-removes. Derek's rule: celebrate
// pushing heavy where it counts — this fires only for designated PR lifts.

import { useEffect, useMemo, useState } from "react";
import Icon from "@/components/Icon";

const COLORS = ["#A7F432", "#FFD84A", "#4fd1e0", "#FF8B6B", "#ffffff"];
const PIECES = 34;
const LIFE_MS = 2200;

export default function PRCelebration({ onDone }: { onDone: () => void }) {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setGone(true), LIFE_MS - 300);
    const t2 = setTimeout(onDone, LIFE_MS);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [onDone]);

  // Randomize once per mount.
  const pieces = useMemo(
    () =>
      Array.from({ length: PIECES }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 0.25,
        dur: 1.3 + Math.random() * 0.8,
        size: 6 + Math.random() * 7,
        color: COLORS[i % COLORS.length],
        spin: (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 540),
        drift: (Math.random() - 0.5) * 30,
        round: Math.random() > 0.6,
      })),
    []
  );

  return (
    <div
      aria-hidden
      style={{
        position: "fixed", inset: 0, zIndex: 95, pointerEvents: "none",
        opacity: gone ? 0 : 1, transition: "opacity 300ms",
        overflow: "hidden",
      }}
    >
      <style>{`
        @keyframes sfy-confetti-fall {
          0%   { transform: translateY(-8vh) translateX(0) rotate(0deg); opacity: 1; }
          80%  { opacity: 1; }
          100% { transform: translateY(105vh) translateX(var(--drift)) rotate(var(--spin)); opacity: 0; }
        }
        @keyframes sfy-pr-punch {
          0%   { transform: scale(0.3); opacity: 0; }
          45%  { transform: scale(1.12); opacity: 1; }
          60%  { transform: scale(0.97); }
          75%  { transform: scale(1.03); }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>

      {pieces.map((p, i) => (
        <span
          key={i}
          style={{
            position: "absolute",
            top: 0,
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 0.45,
            borderRadius: p.round ? "50%" : 2,
            background: p.color,
            // CSS vars feed the keyframes so every piece flies differently.
            ["--spin" as string]: `${p.spin}deg`,
            ["--drift" as string]: `${p.drift}vw`,
            animation: `sfy-confetti-fall ${p.dur}s cubic-bezier(0.25, 0.4, 0.6, 1) ${p.delay}s forwards`,
          }}
        />
      ))}

      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            animation: "sfy-pr-punch 600ms cubic-bezier(0.2, 1.4, 0.4, 1) forwards",
            background: "rgba(10,36,19,0.92)",
            border: "2px solid var(--sfy-lime)",
            boxShadow: "0 0 40px rgba(167,244,50,0.45)",
            borderRadius: 20,
            padding: "18px 34px",
            textAlign: "center",
          }}
        >
          <div style={{ display: "flex", justifyContent: "center", color: "var(--sfy-gold)" }}>
            <Icon name="trophy" size={34} strokeWidth={1.75} />
          </div>
          <div style={{ color: "var(--sfy-lime)", fontWeight: 900, fontSize: 26, letterSpacing: "0.06em", marginTop: 6 }}>
            NEW PR
          </div>
          <div style={{ color: "rgba(255,255,255,0.85)", fontSize: 13, fontWeight: 600, marginTop: 2 }}>
            Stronger than you&apos;ve ever been.
          </div>
        </div>
      </div>
    </div>
  );
}
