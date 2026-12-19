"use client";

// DemoPlayer — in-app modal player for Derek's demo clips. Opens from a tap on
// an exercise name (no separate "Watch demo" links). Clips carry Derek's spoken
// form cues; the same cues also rotate as SUBTITLES so the coaching still works
// with the sound off (many people train with music on). Starts muted; a tap on
// the speaker unmutes, and that choice is remembered for the rest of the session.
//
// CAPTIONS (2026-09-27): a clip listed in CAPTIONED ships a .vtt of Derek's
// actual speech. For those, the overlay shows the caption that is live at the
// current playback time instead of the rotating authored cues — the authored
// cues stay one tap away under "Form cues ▾" on the exercise card. Every other
// clip behaves exactly as before. The caption is looked up from the clip that is
// PLAYING (src), never from the display name, so it can't belong to another clip.
//
// URL BASE (2026-09-29): `src` and the caption path stay logical ("/demos/...").
// demoAssetUrl() turns them into the URL the browser fetches, so where the files
// live (this deployment or Firebase Storage) is decided in lib/demoAssets.ts only.

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { CAPTIONED } from "@/lib/exerciseVideos";
import { demoAssetUrl, demoAssetsCrossOrigin } from "@/lib/demoAssets";

function captionsFor(src: string): string | null {
  // one optional folder level: the warm-up clips live at /demos/mobility/<slug>.mp4
  const m = /^\/demos\/((?:[a-z0-9-]+\/)?[a-z0-9-]+)\.mp4$/.exec(src);
  return m && CAPTIONED.has(m[1]) ? `/demos/${m[1]}.vtt` : null;
}

interface Props {
  name: string;
  src: string;
  cues: string[];
  onClose: () => void;
}

const CUE_SECONDS = 4;

// Remembers the user's sound choice across demos within a session. Defaults to
// muted on first open (autoplay-safe); once they unmute, later demos open unmuted.
let sessionUnmuted = false;

export default function DemoPlayer({ name, src, cues, onClose }: Props) {
  const [cueIdx, setCueIdx] = useState(0);
  const [muted, setMuted] = useState(!sessionUnmuted);
  const [caption, setCaption] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<HTMLTrackElement>(null);
  const captionsSrc = captionsFor(src);
  // Speech captions replace the rotating cues entirely for a captioned clip.
  const rotating = captionsSrc ? [] : cues;

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    sessionUnmuted = !next;
    const v = videoRef.current;
    if (v) {
      v.muted = next;
      // Unmuting happens inside a user tap, so playing with sound is allowed.
      if (!next) v.play().catch(() => {});
    }
  }

  // Rotate cues subtitle-style; single cue just stays up.
  useEffect(() => {
    if (rotating.length < 2) return;
    const t = setInterval(() => setCueIdx((i) => (i + 1) % rotating.length), CUE_SECONDS * 1000);
    return () => clearInterval(t);
  }, [rotating.length]);

  // Speech captions: the track is "hidden" (never drawn by the browser — iOS
  // would take it fullscreen), and we paint the live cue in our own overlay so
  // it looks like every other demo. `cuechange` fires on seek and loop too.
  useEffect(() => {
    const track = trackRef.current?.track;
    if (!captionsSrc || !track) return;
    track.mode = "hidden";
    const onChange = () => {
      const live = track.activeCues;
      setCaption(live && live.length ? (live[live.length - 1] as VTTCue).text : "");
    };
    track.addEventListener("cuechange", onChange);
    return () => track.removeEventListener("cuechange", onChange);
  }, [captionsSrc]);

  // Escape closes; lock body scroll while open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 90,
        background: "rgba(0,0,0,0.82)", backdropFilter: "blur(4px)",
        display: "flex", alignItems: "center", justifyContent: "center", padding: 16,
      }}
    >
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 420 }}>
        <div className="flex items-center justify-between mb-2">
          <span className="font-extrabold" style={{ color: "#fff", lineHeight: 1.2 }}>{name}</span>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleMute}
              aria-label={muted ? "Unmute form cues" : "Mute"}
              aria-pressed={!muted}
              className="text-sm font-bold px-3 py-1.5 rounded-lg"
              style={{ background: muted ? "rgba(255,255,255,0.12)" : "var(--sfy-lime)", color: muted ? "#fff" : "#0b3d2e" }}
            >
              <span className="inline-flex items-center gap-1.5">
                <Icon name={muted ? "soundOff" : "soundOn"} size={16} />
                {muted ? "Sound" : "Sound on"}
              </span>
            </button>
            <button onClick={onClose} aria-label="Close" className="text-sm font-bold px-3 py-1.5 rounded-lg" style={{ background: "rgba(255,255,255,0.12)", color: "#fff" }}>
              ✕
            </button>
          </div>
        </div>

        <div style={{ position: "relative", borderRadius: 16, overflow: "hidden", background: "#000" }}>
          <video
            ref={videoRef}
            src={demoAssetUrl(src)}
            crossOrigin={demoAssetsCrossOrigin() ? "anonymous" : undefined}
            autoPlay
            loop
            muted={muted}
            playsInline
            controls
            style={{ width: "100%", display: "block", maxHeight: "62vh", objectFit: "contain" }}
          >
            {captionsSrc && <track ref={trackRef} kind="captions" src={demoAssetUrl(captionsSrc)} srcLang="en" label="English" default />}
          </video>
          {/* Cue subtitles — lower third, readable over any footage. A captioned
              clip shows Derek's live words here; others rotate the authored cues. */}
          {(captionsSrc ? caption : rotating.length > 0) && (
            <div
              key={captionsSrc ? caption : cueIdx}
              style={{
                position: "absolute", left: 10, right: 10, bottom: 44,
                textAlign: "center", pointerEvents: "none",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  background: "rgba(0,0,0,0.68)",
                  color: "#fff",
                  fontSize: 14,
                  fontWeight: 700,
                  lineHeight: 1.35,
                  padding: "6px 12px",
                  borderRadius: 10,
                  boxShadow: "0 0 0 1.5px rgba(167,244,50,0.35)",
                }}
              >
                {captionsSrc ? caption : rotating[cueIdx]}
              </span>
            </div>
          )}
        </div>

        {rotating.length > 1 && (
          <div className="flex justify-center gap-1.5 mt-2">
            {rotating.map((_, i) => (
              <span key={i} style={{ width: 6, height: 6, borderRadius: "50%", background: i === cueIdx ? "var(--sfy-lime)" : "rgba(255,255,255,0.3)" }} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
