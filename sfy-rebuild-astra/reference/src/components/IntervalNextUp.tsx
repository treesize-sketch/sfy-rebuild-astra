"use client";

// IntervalNextUp — the week's interval session, standing in Home's NEXT UP
// slot (C-progress, Derek 2026-10-20): once the week's lifts are done, the
// interval session moves up here until it is logged or skipped.
//
// Shown only when owedIntervalWeek() says so. It stays a standalone session,
// never added to a lifting day. Logging it, or skipping it, hands Next Up
// back to the next lifting day. An on-ramp member can still see the walk
// card underneath. A regular member's cardio card stays hidden.

import { useState } from "react";
import { hiitProtocolFor, hiitSteps, HIIT_MODALITIES, type CardioEntry } from "@/lib/cardioMaintenance";
import { logCardio, skipIntervalsFor } from "@/lib/cardioLog";

export default function IntervalNextUp({
  uid,
  absWeek,
  weekInBlock,
  meta,
  onLogged,
  onSkipped,
}: {
  uid: string;
  /** The program week the session is owed for. */
  absWeek: number;
  weekInBlock: number;
  /** Same "Week 2 of 4" line the lifting card shows. */
  meta: string;
  onLogged: (entries: CardioEntry[]) => void;
  onSkipped: (skipped: number[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const p = hiitProtocolFor(weekInBlock);
  return (
    <div className="card-light mb-4 breathe">
      <div className="flex items-center justify-between mb-3">
        <span className="chip-dark">Next up</span>
        <span className="text-sm muted-ink">{meta}</span>
      </div>
      <h2 className="text-2xl font-extrabold mb-1" style={{ color: "var(--sfy-ink)", lineHeight: 1.15 }}>
        Intervals: {p.name}
      </h2>
      <p className="text-sm muted-ink mb-3">About {p.minutes} min</p>
      {!open ? (
        <p className="text-sm muted-ink mb-4" style={{ lineHeight: 1.4 }}>
          This week&apos;s lifts are done. One interval session finishes the week. {p.prescription}
        </p>
      ) : (
        <div className="mb-4">
          <ol className="text-sm muted-ink" style={{ lineHeight: 1.6, paddingLeft: 18, listStyle: "decimal" }}>
            {hiitSteps(p).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="text-sm muted-ink mt-2" style={{ lineHeight: 1.4 }}>
            {`Any machine you like: ${HIIT_MODALITIES.slice(0, 4).join(", ").toLowerCase()}.`}
            {p.modalityNote ? ` ${p.modalityNote}` : ""}
          </p>
        </div>
      )}
      {!open ? (
        <button className="btn-dark" onClick={() => setOpen(true)}>
          Start intervals <span className="arrow">→</span>
        </button>
      ) : (
        <button className="btn-dark" onClick={() => onLogged(logCardio(uid, "hiit", p.id, new Date(), absWeek))}>
          Done? Log it <span className="arrow">→</span>
        </button>
      )}
      <button
        type="button"
        onClick={() => onSkipped(skipIntervalsFor(uid, absWeek))}
        className="text-sm mt-3"
        style={{
          background: "none",
          border: "none",
          textDecoration: "underline",
          opacity: 0.7,
          cursor: "pointer",
          padding: 0,
          minHeight: 44,
          height: 44,
          display: "flex",
          alignItems: "center",
          width: "100%",
          textAlign: "left",
        }}
      >
        Skip this week&apos;s intervals
      </button>
    </div>
  );
}
