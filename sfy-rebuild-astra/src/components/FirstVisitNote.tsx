"use client";
// FirstVisitNote — the contextual "tour": the first time a user opens a screen,
// Spotter explains what it's for and the one thing to do first, in two sentences.
// Human-facing sibling of the APP_MAP copy in spotterActions.ts (keep in sync).
// One-time per screen per user (localStorage), dismissible, zero network calls.

import { useEffect, useState } from "react";

export type NoteScreen = "today" | "workout" | "nutrition" | "longevity";

// Exported for the wording guard (phaseCopyGuard.test.ts).
export const NOTE_COPY: Record<NoteScreen, { title: string; text: string }> = {
  today: {
    title: "Your home base",
    text: "This screen answers one question: what do I do today? The Next Up card is always your next move. When in doubt, tap Start. The four rings track this phase, your lift records, food and your Youthspan score. Tap any of them.",
  },
  workout: {
    title: "Your 22-week program",
    text: "Browse phases → weeks → days; your current session is highlighted. Inside a session, log sets as you go, and if something hurts, you're short on time, or missing gear, the Adjust button rebuilds today around it.",
  },
  nutrition: {
    title: "No counting here",
    text: "The whole foundation is the Daily Five, anchored by one big salad and a serving of beans a day. Check them off, or snap a photo of a meal and Spotter will coach it. No macros, no weighing.",
  },
  longevity: {
    title: "Life tests, not gym tests",
    text: "Five quick tests (balance, floor sit-to-stand, dead hang, chair stands, reaction time) that predict how your body will serve you for decades. They set your Youthspan score; you'll retest at Week 22 to see it move.",
  },
};

const keyFor = (screen: NoteScreen, uid?: string) => `sfy_note_seen_${screen}_${uid || "anon"}`;

export default function FirstVisitNote({ screen, uid }: { screen: NoteScreen; uid?: string }) {
  // Start hidden; only show after we've confirmed it hasn't been seen (avoids
  // SSR/localStorage mismatch and a flash for returning users).
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(keyFor(screen, uid))) {
        const id = window.requestAnimationFrame(() => setShow(true));
        return () => window.cancelAnimationFrame(id);
      }
    } catch {}
  }, [screen, uid]);

  const dismiss = () => {
    setShow(false);
    try {
      localStorage.setItem(keyFor(screen, uid), "1");
    } catch {}
  };

  if (!show) return null;
  const copy = NOTE_COPY[screen];

  return (
    <div className="card mb-4" style={{ borderColor: "var(--sfy-lime)", borderWidth: 1.5 }}>
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-2">
          <span aria-hidden style={{ fontSize: 15, color: "var(--sfy-gold)" }}>✦</span>
          <span style={{ fontSize: 11, letterSpacing: 1, textTransform: "uppercase", fontWeight: 800, color: "var(--sfy-lime)" }}>
            Spotter · first time here
          </span>
        </div>
        <button onClick={dismiss} aria-label="Dismiss" className="text-xs opacity-50 hover:opacity-100" style={{ fontWeight: 700 }}>
          ✕
        </button>
      </div>
      <div className="font-extrabold" style={{ lineHeight: 1.2 }}>{copy.title}</div>
      <p className="text-sm mt-1" style={{ opacity: 0.85, lineHeight: 1.45 }}>{copy.text}</p>
      <button onClick={dismiss} className="text-xs mt-2" style={{ color: "var(--sfy-lime)", fontWeight: 700 }}>
        Got it
      </button>
    </div>
  );
}
