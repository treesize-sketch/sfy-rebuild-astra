"use client";

// Count-up with a hard cap and a foot-sized Start/Stop. Balance uses it at
// 60s; a later dead-hang pass can use the same component at 120s for one try.
//
// Elapsed time is performance.now(), not the wall clock, so a clock change
// cannot stretch a try. Hiding the app mid-try throws that try away: no
// score, no cap, no bell. The wake lock is held from the first Start until
// the attempt is finished (or the screen unmounts), including the gaps
// between tries. The cap chime goes through chimes.ts and mixes over music.
// A "Time!" flash is the backup, because a silent phone will not vibrate
// and will not play the chime.

import { useCallback, useEffect, useRef, useState } from "react";
import { getChimes } from "@/lib/chimes";
import {
  CAP_FLASH_MS,
  capFlashShowing,
  discardReason,
  formatClockSeconds,
  readCountUp,
  settleCountUp,
  shouldRequestWakeLock,
  wakeLockIsActive,
  type DiscardReason,
  type WakeLockHandle,
} from "@/lib/countUpTimer";

export type CountUpStopReason = "manual" | "cap";

type Phase = "idle" | "running" | "held";

export default function CountUpTimer({
  capSec,
  onStop,
  disabled = false,
  finished = false,
  doneLabel = "Done",
  onRunningChange,
  idleLabel = "Start",
  hint,
  holdWake = false,
}: {
  capSec: number;
  onStop: (seconds: number, reason: CountUpStopReason) => void;
  /** True once this try cannot be started (the leg is full). */
  disabled?: boolean;
  /** Every try is in. The button shows the done label and dims. */
  finished?: boolean;
  doneLabel?: string;
  onRunningChange?: (running: boolean) => void;
  /** Keep the screen awake across Undo, Clear, and the gaps between tries. */
  holdWake?: boolean;
  idleLabel?: string;
  /** Quiet line under the action. Hidden while a capped run is on screen. */
  hint?: string;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [display, setDisplay] = useState(0);
  const [capped, setCapped] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [flashOver, setFlashOver] = useState(false);
  const [flashArmed, setFlashArmed] = useState(false);
  const startedAtRef = useRef(0);
  const lastTickRef = useRef(0);
  const stopGuard = useRef(false);
  const swallowClick = useRef(false);
  const wakeWanted = useRef(false);
  const wakePending = useRef(false);
  const wakeLock = useRef<(WakeLockHandle & { release: () => Promise<void> }) | null>(null);
  const onStopRef = useRef(onStop);
  const onRunningRef = useRef(onRunningChange);
  const finishedRef = useRef(finished);

  useEffect(() => {
    onStopRef.current = onStop;
    onRunningRef.current = onRunningChange;
    finishedRef.current = finished;
  }, [onStop, onRunningChange, finished]);

  const releaseWake = useCallback(() => {
    const lock = wakeLock.current;
    wakeLock.current = null;
    void lock?.release().catch(() => {});
  }, []);

  const acquireWake = useCallback(() => {
    if (wakeLock.current && !wakeLockIsActive(wakeLock.current)) wakeLock.current = null;
    if (wakePending.current) return;
    if (!shouldRequestWakeLock(wakeLock.current, { wanted: wakeWanted.current, finished: finishedRef.current })) return;
    wakePending.current = true;
    const nav = navigator as Navigator & {
      wakeLock?: {
        request: (
          t: "screen"
        ) => Promise<WakeLockHandle & { release: () => Promise<void>; addEventListener?: (type: "release", cb: () => void) => void }>;
      };
    };
    void nav.wakeLock
      ?.request("screen")
      .then((lock) => {
        wakePending.current = false;
        lock.addEventListener?.("release", () => {
          if (wakeLock.current === lock) wakeLock.current = null;
        });
        if (!shouldRequestWakeLock(null, { wanted: wakeWanted.current, finished: finishedRef.current })) {
          void lock.release().catch(() => {});
          return;
        }
        wakeLock.current = lock;
      })
      .catch(() => {
        wakePending.current = false;
      });
  }, []);

  const finish = useCallback(
    (now: number, discard: DiscardReason | null) => {
      if (stopGuard.current) return;
      stopGuard.current = true;
      const reading = readCountUp(startedAtRef.current, now, capSec);
      const settled = settleCountUp(reading, discard);
      onRunningRef.current?.(false);
      if (!settled.record || settled.seconds == null) {
        setNote(settled.note);
        setCapped(false);
        setDisplay(0);
        setPhase("idle");
        return;
      }
      setNote(null);
      setDisplay(settled.seconds);
      setCapped(settled.chime);
      setPhase("held");
      if (settled.chime) {
        const chimes = getChimes();
        chimes.bell();
        chimes.vibrate([160, 60, 160]);
      }
      onStopRef.current(settled.seconds, settled.chime ? "cap" : "manual");
    },
    [capSec]
  );

  const discardRunning = useCallback((reason: DiscardReason) => {
    finish(performance.now(), reason);
  }, [finish]);

  useEffect(() => {
    if (holdWake && !finished) {
      wakeWanted.current = true;
      acquireWake();
      return;
    }
    if (finished) releaseWake();
  }, [holdWake, finished, acquireWake, releaseWake]);

  useEffect(() => {
    return () => {
      wakeWanted.current = false;
      const lock = wakeLock.current;
      wakeLock.current = null;
      void lock?.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        if (phase === "running") discardRunning("hidden");
        return;
      }
      if (wakeWanted.current && !finishedRef.current) acquireWake();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [phase, discardRunning, acquireWake]);

  useEffect(() => {
    if (phase !== "running") return;
    const chimes = getChimes();
    chimes.keepAliveStart();
    lastTickRef.current = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const gap = now - lastTickRef.current;
      lastTickRef.current = now;
      const reason = discardReason({ hidden: document.visibilityState === "hidden", gapMs: gap });
      if (reason) {
        discardRunning(reason);
        return;
      }
      const reading = readCountUp(startedAtRef.current, now, capSec);
      if (reading.capped) {
        finish(now, null);
        return;
      }
      setDisplay(reading.seconds);
    }, 100);
    return () => {
      clearInterval(id);
      chimes.keepAliveStop();
    };
  }, [phase, capSec, finish, discardRunning]);

  const start = () => {
    if (disabled || finished || phase === "running") return;
    getChimes().unlock();
    wakeWanted.current = true;
    acquireWake();
    startedAtRef.current = performance.now();
    lastTickRef.current = startedAtRef.current;
    stopGuard.current = false;
    setNote(null);
    setCapped(false);
    setDisplay(0);
    setPhase("running");
    onRunningRef.current?.(true);
  };

  // Stop on pointerdown so a foot landing on the phone ends the try at the
  // contact, not after the click delay. Start stays on click so a scroll
  // that merely crosses the button cannot begin a try.
  const onPointerDown = (e: React.PointerEvent) => {
    if (phase !== "running") return;
    e.preventDefault();
    swallowClick.current = true;
    finish(performance.now(), document.visibilityState === "hidden" ? "hidden" : null);
  };

  const onClick = () => {
    if (swallowClick.current) {
      swallowClick.current = false;
      return;
    }
    if (phase === "running" || disabled || finished) return;
    start();
  };

  const finishingCap = phase === "held" && capped && finished;
  if (finishingCap !== flashArmed) {
    setFlashArmed(finishingCap);
    setFlashOver(false);
  }

  useEffect(() => {
    if (!finishingCap) return;
    const id = window.setTimeout(() => setFlashOver(true), CAP_FLASH_MS);
    return () => window.clearTimeout(id);
  }, [finishingCap]);

  const running = phase === "running";
  const showCap = capFlashShowing({ capped: phase === "held" && capped, finished, flashOver });
  const showDone = finished && !running && !showCap;
  const showTime = running || (phase === "held" && !showDone);
  const capLabel = `${capSec}s — max!`;
  const sub = running ? "Stop" : showCap ? capLabel : showDone ? null : hint;
  const bg = showCap ? "var(--sfy-lime)" : running ? "#b3261e" : "var(--sfy-lime)";
  const fg = running ? "#ffffff" : "var(--sfy-lime-deep)";
  const dim = !running && (showDone || disabled);
  const accessibleName = running ? "Stop" : showDone ? doneLabel : idleLabel;

  return (
    <div>
      <button
        type="button"
        data-testid="count-up-timer"
        data-phase={showDone ? "done" : phase}
        data-capped={showCap ? "true" : "false"}
        aria-label={accessibleName}
        aria-disabled={dim}
        onPointerDown={onPointerDown}
        onClick={onClick}
        style={{
          width: "100%",
          height: 168,
          boxSizing: "border-box",
          borderRadius: 14,
          border: "none",
          background: bg,
          color: fg,
          fontWeight: 800,
          cursor: dim ? "default" : "pointer",
          opacity: dim ? 0.45 : 1,
          touchAction: "manipulation",
          userSelect: "none",
          WebkitUserSelect: "none",
          WebkitTapHighlightColor: "transparent",
          overflow: "hidden",
          padding: "16px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <span aria-hidden="true" style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          {showCap && <div style={{ fontSize: 40, lineHeight: 1 }}>Time!</div>}
          <div
            style={{
              fontSize: showTime ? (showCap ? 36 : 64) : 22,
              lineHeight: 1.1,
              fontVariantNumeric: "tabular-nums",
              marginTop: showCap ? 6 : 0,
            }}
          >
            {showTime ? formatClockSeconds(display) : showDone ? doneLabel : idleLabel}
          </div>
          {sub && <div style={{ fontSize: 15, fontWeight: 700, marginTop: 8 }}>{sub}</div>}
        </span>
      </button>
      <div aria-live="polite" data-testid="count-up-note">
        {note && (
          <p className="text-sm mt-2" style={{ lineHeight: 1.35 }}>
            {note}
          </p>
        )}
      </div>
    </div>
  );
}
