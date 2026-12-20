"use client";
// AppTour: the guided first-visit tour on the dashboard. Steps and start
// rules live in lib/appTour.ts. Each step dims the page, cuts a lit hole around
// its `data-tour` element and puts a pop-up beside it. A step whose anchor is
// null or missing renders as a centred card. It never changes route.
//
// Layering: zIndex 80, which sits above the tab bar (50) and the dashboard
// Modal (60) and below DemoPlayer (90), PRCelebration (95) and IntervalTimer (100).

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { TOUR_STEPS } from "@/lib/appTour";

const AVATAR = "/tour/derek.webp";
const PAD = 6;
const GAP = 14;
// Tallest step card at 375px is ~215px; keep a margin above it.
const CARD_ROOM = 240;

type Rect = { top: number; left: number; width: number; height: number };

function anchorEl(anchor: string | null): HTMLElement | null {
  if (!anchor || typeof document === "undefined") return null;
  return document.querySelector<HTMLElement>(`[data-tour="${anchor}"]`);
}

export default function AppTour({ onClose }: { onClose: (finished: boolean) => void }) {
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [minimized, setMinimized] = useState(false);
  const [vh, setVh] = useState(0);
  const [vw, setVw] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const step = TOUR_STEPS[i];
  const last = i === TOUR_STEPS.length - 1;
  const hero = step.anchor === null;

  const measure = useCallback(() => {
    setVh(window.innerHeight);
    setVw(window.innerWidth);
    const el = anchorEl(step.anchor);
    if (!el) return setRect(null);
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return setRect(null);
    // Clamp to the viewport: the tabs sit flush with the bottom edge.
    const top = Math.max(2, r.top - PAD);
    const left = Math.max(2, r.left - PAD);
    const bottom = Math.min(window.innerHeight - 2, r.bottom + PAD);
    const right = Math.min(window.innerWidth - 2, r.right + PAD);
    setRect({ top, left, width: right - left, height: bottom - top });
  }, [step.anchor]);

  // Bring the target on screen, then measure. Tabs are fixed and always visible.
  useLayoutEffect(() => {
    const el = anchorEl(step.anchor);
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: "center" });
    }
    // Measure now, before paint. Waiting for a frame left the previous step's
    // spotlight (and card position) on screen whenever frames were throttled.
    // Reading layout and setting state in a layout effect is what it is for.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    measure();
  }, [step.anchor, measure]);

  useEffect(() => {
    let raf = 0;
    const onMove = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(measure); };
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    // Content inside the target (the coach note in NEXT UP) loads late and
    // changes its height without a resize or scroll.
    const el = anchorEl(step.anchor);
    const ro = typeof ResizeObserver !== "undefined" && el ? new ResizeObserver(onMove) : null;
    if (ro && el) ro.observe(el);
    return () => {
      ro?.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [measure, step.anchor]);

  useEffect(() => {
    // Focus the card, not Next: an auto-focused button wears a focus ring that
    // reads as a second accent on open. Tab still lands on Next.
    if (!minimized) cardRef.current?.focus({ preventScroll: true });
  }, [i, minimized]);

  useEffect(() => {
    // Minimised, the page is the member's again: no shortcuts, and never steal
    // keys from a field they are typing in.
    if (minimized) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.key === "Escape") onClose(false);
      // Clamp inside the updater: quick presses all see the same stale `last`.
      else if (e.key === "ArrowRight") setI((n) => Math.min(n + 1, TOUR_STEPS.length - 1));
      else if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
      else if (e.key === "Tab") {
        // aria-modal: keep Tab inside the card instead of the dimmed page.
        const card = cardRef.current;
        const btns = card ? [...card.querySelectorAll<HTMLButtonElement>("button")] : [];
        if (!btns.length) return;
        const at = btns.indexOf(document.activeElement as HTMLButtonElement);
        e.preventDefault();
        const n = e.shiftKey ? (at <= 0 ? btns.length - 1 : at - 1) : (at + 1) % btns.length;
        btns[n].focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last, onClose, minimized]);

  const next = () => (last ? onClose(true) : setI(i + 1));

  if (minimized) {
    return (
      <button
        onClick={() => setMinimized(false)}
        aria-label="Resume the tour"
        style={{
          position: "fixed", right: 16, bottom: 84, zIndex: 80, width: 56, height: 56, borderRadius: "50%",
          background: "var(--sfy-green-deep)", border: "2px solid var(--sfy-lime)", overflow: "hidden",
          boxShadow: "0 6px 22px rgba(0,0,0,0.45)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={AVATAR} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 8%" }} />
      </button>
    );
  }

  // Pop-up goes on whichever side of the target has more room. If neither
  // side fits the card (a tall target on a short phone), pin it to the bottom
  // over the target: a card pushed off-screen takes its ✕ with it, and the
  // overlay swallows every other tap.
  const roomAbove = rect ? rect.top - GAP : 0;
  const roomBelow = rect ? vh - (rect.top + rect.height) - GAP : 0;
  const place: React.CSSProperties = !rect
    ? { top: "50%", transform: "translateY(-50%)" }
    : Math.max(roomAbove, roomBelow) < CARD_ROOM
      ? { bottom: 16 }
      : roomBelow > roomAbove
        ? { top: rect.top + rect.height + GAP }
        : { bottom: vh - rect.top + GAP };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="sfy-tour-title" style={{ position: "fixed", inset: 0, zIndex: 80 }}>
      {/* Catches taps so the page underneath can't be used mid-tour. */}
      <div style={{ position: "absolute", inset: 0, background: rect ? "transparent" : DIM }} />
      {rect && (
        // One full-screen path with the hole cut out (even-odd fill). A 9999px
        // box-shadow vanished when the target touched the viewport edge, as the
        // tabs do, and four separate panels left stale paint between steps.
        <svg aria-hidden width="100%" height="100%" style={{ position: "fixed", inset: 0, pointerEvents: "none" }}>
          <path fill={DIM} fillRule="evenodd" d={dimPath(rect, vw, vh)} />
          <rect
            x={rect.left + 1} y={rect.top + 1} width={rect.width - 2} height={rect.height - 2}
            rx={12} fill="none" stroke="var(--sfy-lime)" strokeWidth={2}
          />
        </svg>
      )}

      <div
        ref={cardRef}
        tabIndex={-1}
        className="sfy-tour-card"
        style={{
          position: "fixed", left: 16, right: 16, margin: "0 auto", maxWidth: 420, ...place,
          background: "var(--sfy-green-deep)", border: "1.5px solid var(--sfy-lime)", borderRadius: 18, outline: "none",
          padding: hero ? "76px 20px 18px" : "18px 20px", boxShadow: "0 12px 40px rgba(0,0,0,0.5)",
        }}
      >
        {hero && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={AVATAR}
            alt="Derek"
            width={142}
            height={180}
            style={{ position: "absolute", left: 14, top: -104, width: 142, height: 180, objectFit: "contain",
              // The cut-out stops mid-torso; fade it into the card instead of a hard edge.
              maskImage: "linear-gradient(to bottom, #000 62%, transparent 92%)",
              WebkitMaskImage: "linear-gradient(to bottom, #000 62%, transparent 92%)",
            }}
          />
        )}
        <div style={{ position: "absolute", right: 10, top: 8, display: "flex", gap: 2 }}>
          <button onClick={() => setMinimized(true)} aria-label="Minimise the tour" style={iconBtn}>–</button>
          <button onClick={() => onClose(false)} aria-label="Close the tour" style={iconBtn}>✕</button>
        </div>

        <h2 id="sfy-tour-title" className="font-extrabold" style={{ fontSize: hero ? "1.4rem" : "1.15rem", lineHeight: 1.2, paddingRight: 56 }}>
          {step.title}
        </h2>
        <p className="mt-1.5" style={{ fontSize: "0.95rem", lineHeight: 1.45, opacity: 0.9 }}>{step.body}</p>

        <div className="flex items-center justify-between gap-3 mt-4">
          <div className="flex gap-1.5" aria-label={`Step ${i + 1} of ${TOUR_STEPS.length}`}>
            {TOUR_STEPS.map((s, n) => (
              <span
                key={s.id}
                aria-hidden
                style={{ width: n === i ? 16 : 6, height: 6, borderRadius: 3, background: n === i ? "var(--sfy-lime)" : "rgba(255,255,255,0.25)" }}
              />
            ))}
          </div>
          <div className="flex gap-2">
            {i > 0 && (
              <button onClick={() => setI(i - 1)} className="btn-ghost" style={smallBtn}>Back</button>
            )}
            <button onClick={next} className="btn-primary" style={smallBtn}>
              {last ? "Done" : i === 0 ? "Show me" : "Next"}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          .sfy-tour-card { animation: sfy-tour-in .2s ease; }
          @keyframes sfy-tour-in { from { opacity: 0; } to { opacity: 1; } }
        }
      `}</style>
    </div>
  );
}

const DIM = "rgba(0,0,0,0.65)";
const R = 12;
// Viewport rectangle minus a rounded hole; even-odd fill leaves the hole clear.
function dimPath(r: Rect, w: number, h: number): string {
  const { left: x, top: y, width: rw, height: rh } = r;
  const k = Math.min(R, rw / 2, rh / 2);
  return `M0 0H${w}V${h}H0Z` +
    `M${x + k} ${y}H${x + rw - k}A${k} ${k} 0 0 1 ${x + rw} ${y + k}V${y + rh - k}` +
    `A${k} ${k} 0 0 1 ${x + rw - k} ${y + rh}H${x + k}A${k} ${k} 0 0 1 ${x} ${y + rh - k}` +
    `V${y + k}A${k} ${k} 0 0 1 ${x + k} ${y}Z`;
}
const iconBtn: React.CSSProperties = {
  width: 32, height: 32, display: "inline-flex", alignItems: "center", justifyContent: "center",
  fontSize: 15, fontWeight: 700, opacity: 0.6, borderRadius: 8,
};
const smallBtn: React.CSSProperties = { padding: "0.6rem 1.1rem", fontSize: "0.95rem", whiteSpace: "nowrap" };
