"use client";

// Single-leg balance: 3 tries a leg, cap 60s, the better leg's best fills
// balanceSeconds. The number box stays on the page so a typed value still
// works. The Best line shows that box, so a typed number and a timed number
// can't disagree. Clear tries drops the attempts and leaves the box alone.
// Undo drops the current leg's latest try, or the other leg's when this
// leg has none (the automatic switch just moved here).

import { useState } from "react";
import CountUpTimer from "@/components/CountUpTimer";
import {
  BALANCE_CAP_SEC,
  BALANCE_TRIES_PER_LEG,
  BOTH_LEGS_DONE,
  type BalanceAttempt,
  type BalanceLeg,
  balanceReading,
  displayBest,
  doneButtonLabel,
  formatAttemptSeconds,
  recordAttempt,
  sameSeconds,
  triesUsed,
  undoLast,
  undoLeg,
} from "@/lib/balanceTimer";

const EMPTY: BalanceAttempt[] = [null, null, null];

function legLabel(leg: BalanceLeg): string {
  return leg === "left" ? "Left" : "Right";
}

function legMeta(attempts: readonly BalanceAttempt[]): string {
  if (triesUsed(attempts) === 0) return `0 of ${BALANCE_TRIES_PER_LEG}`;
  return attempts.map((v) => (v == null ? "—" : `${formatAttemptSeconds(v)}s`)).join(" · ");
}

function legBestText(best: number | null): string {
  return best == null ? "—" : `${formatAttemptSeconds(best)}s`;
}

export default function BalanceTimer({
  value = "",
  onBest,
  onClear,
  tone = "on-dark",
  doneNote = BOTH_LEGS_DONE,
}: {
  /** Current number-box text. The Best line repeats it. */
  value?: string;
  onBest: (seconds: number) => void;
  onClear?: () => void;
  /** Snapshot is a dark page. The Youthspan test card is white. */
  tone?: "on-dark" | "on-light";
  /** Snapshot says to tap Next. The in-app card has no Next. */
  doneNote?: string;
}) {
  const [leg, setLeg] = useState<BalanceLeg>("left");
  const [left, setLeft] = useState<BalanceAttempt[]>(EMPTY);
  const [right, setRight] = useState<BalanceAttempt[]>(EMPTY);
  const [clockKey, setClockKey] = useState(0);
  const [running, setRunning] = useState(false);
  const [keepAwake, setKeepAwake] = useState(false);

  const onLight = tone === "on-light";
  const ink = onLight ? "var(--sfy-ink)" : "var(--sfy-light)";
  const quiet = onLight ? "rgba(10,51,32,0.72)" : "rgba(255,255,255,0.78)";
  const reading = balanceReading(left, right);
  const active = leg === "left" ? left : right;
  const activeCount = triesUsed(active);
  const activeFull = activeCount >= BALANCE_TRIES_PER_LEG;
  const bothFull = triesUsed(left) >= BALANCE_TRIES_PER_LEG && triesUsed(right) >= BALANCE_TRIES_PER_LEG;
  const headline = displayBest(value, reading.seconds);
  const doneLabel = headline ? doneButtonLabel(headline) : "Done";

  const apply = (nextLeft: BalanceAttempt[], nextRight: BalanceAttempt[], syncBox: boolean) => {
    const prevBest = reading.seconds;
    setLeft(nextLeft);
    setRight(nextRight);
    if (!syncBox) return;
    const next = balanceReading(nextLeft, nextRight);
    if (!sameSeconds(value, prevBest)) return;
    if (next.seconds == null) onClear?.();
    else onBest(next.seconds);
  };

  const record = (seconds: number) => {
    const nextLeft = leg === "left" ? recordAttempt(left, seconds) : left;
    const nextRight = leg === "right" ? recordAttempt(right, seconds) : right;
    setLeft(nextLeft);
    setRight(nextRight);
    if (leg === "left" && triesUsed(nextLeft) >= BALANCE_TRIES_PER_LEG && triesUsed(nextRight) < BALANCE_TRIES_PER_LEG) {
      setLeg("right");
    } else if (leg === "right" && triesUsed(nextRight) >= BALANCE_TRIES_PER_LEG && triesUsed(nextLeft) < BALANCE_TRIES_PER_LEG) {
      setLeg("left");
    }
    const next = balanceReading(nextLeft, nextRight);
    if (next.seconds != null) onBest(next.seconds);
  };

  const undoTarget = undoLeg(leg, left, right);

  const undo = () => {
    if (running || !undoTarget) return;
    const nextLeft = undoTarget === "left" ? undoLast(left) : left;
    const nextRight = undoTarget === "right" ? undoLast(right) : right;
    if (undoTarget !== leg) setLeg(undoTarget);
    apply(nextLeft, nextRight, true);
    setClockKey((k) => k + 1);
  };

  const clearTries = () => {
    if (running) return;
    setLeft([null, null, null]);
    setRight([null, null, null]);
    setLeg("left");
    setClockKey((k) => k + 1);
  };

  const actionStyle = {
    minHeight: 44,
    borderRadius: 12,
    border: onLight ? "1.5px solid rgba(10,51,32,0.22)" : "1.5px solid rgba(255,255,255,0.28)",
    background: "transparent",
    color: ink,
    fontWeight: 700,
    fontSize: 15,
    padding: "0 10px",
  } as const;

  const idleLabel = activeFull ? "Switch leg" : "Start";
  const hint = activeFull
    ? "Pick the other leg"
    : `${legLabel(leg)} · try ${activeCount + 1} of ${BALANCE_TRIES_PER_LEG}`;

  return (
    <div data-testid="balance-timer">
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        {(["left", "right"] as const).map((side) => {
          const attempts = side === "left" ? left : right;
          const selected = leg === side;
          return (
            <button
              key={side}
              type="button"
              aria-pressed={selected}
              aria-disabled={running}
              onClick={() => {
                if (!running) setLeg(side);
              }}
              style={{
                height: 72,
                boxSizing: "border-box",
                borderRadius: 12,
                border: selected ? "2px solid var(--sfy-lime)" : onLight ? "1.5px solid rgba(10,51,32,0.2)" : "1.5px solid rgba(255,255,255,0.28)",
                background: selected ? "rgba(167,244,50,0.16)" : "transparent",
                color: ink,
                fontWeight: 800,
                padding: "8px 10px",
                textAlign: "left",
                cursor: running ? "default" : "pointer",
                touchAction: "manipulation",
                overflow: "hidden",
              }}
            >
              <div style={{ fontSize: 15, lineHeight: 1.2 }}>{legLabel(side)}</div>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: quiet,
                fontVariantNumeric: "tabular-nums",
                marginTop: 2,
                lineHeight: 1.25,
              }}
              >
                {legMeta(attempts)}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-3">
        <CountUpTimer
          key={clockKey}
          capSec={BALANCE_CAP_SEC}
          disabled={activeFull}
          finished={bothFull}
          doneLabel={doneLabel}
          idleLabel={idleLabel}
          hint={hint}
          holdWake={keepAwake && !bothFull}
          onRunningChange={(isRunning) => {
            setRunning(isRunning);
            if (isRunning) setKeepAwake(true);
          }}
          onStop={(seconds) => record(seconds)}
        />
      </div>

      {bothFull && (
        <p className="text-sm mt-2" style={{ color: ink, lineHeight: 1.35 }} data-testid="balance-done">
          {doneNote}
        </p>
      )}

      {headline && (
        <div className="mt-2" aria-live="polite">
          <p data-testid="balance-best" className="text-sm" style={{ color: ink, lineHeight: 1.35 }}>
            Best {headline}
            <span style={{ color: quiet }}>
              {" "}
              · Left {legBestText(reading.leftBest)} · Right {legBestText(reading.rightBest)}
            </span>
          </p>
          {!running && (triesUsed(left) + triesUsed(right) > 0) && (
            <div className="mt-2" style={{ display: "grid", gridTemplateColumns: undoTarget ? "1fr 1fr" : "1fr", gap: 8 }}>
              {undoTarget && (
                <button type="button" onClick={undo} style={actionStyle}>
                  Undo last try
                </button>
              )}
              <button type="button" onClick={clearTries} style={actionStyle}>
                Clear tries
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
