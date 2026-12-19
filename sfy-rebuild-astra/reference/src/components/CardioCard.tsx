"use client";

// CardioCard — the home-screen surface for the week's maintenance cardio.
//
// Self-contained on purpose: it owns its own state and its own store, so wiring
// it into the dashboard is a single line and unwiring it is a single line. All
// the actual rules live in cardioMaintenance.ts (which is pure and tested); this
// file is only the rendering of them.
//
// DESIGN CALL (mine, flagged in BRAIN_DUMP_2026-08-03.md): this is a NUDGE, not
// an insertion into the lifting session. Derek's own protocol doc is explicit —
// "HIIT is STANDALONE — never inside a lifting session… Adding intervals would
// break the Efficient tier promise AND reduce interval quality due to fatigue."
// So the card sits beside the workout, escalates in tone across the week, and
// disappears entirely once the week is satisfied. A member who is doing their
// cardio never sees a nag; a member who isn't gets louder copy on Saturday.

import { useEffect, useState, useCallback } from "react";
import {
  cardioStatus,
  cardioNudge,
  hiitProtocolFor,
  hiitSteps,
  schedulingNoteFor,
  HIIT_MODALITIES,
  LISS_ACTIVITIES,
  LISS_SESSION,
  type CardioEntry,
  type CardioKind,
} from "@/lib/cardioMaintenance";
import { readCardioLog, logCardio, unlogCardio } from "@/lib/cardioLog";
import type { BlockKey } from "@/lib/program";
import Icon from "@/components/Icon";

const URGENCY_COLOR: Record<string, string> = {
  available: "var(--sfy-lime)",
  due: "var(--sfy-gold)",
  overdue: "var(--sfy-gold)",
};

export default function CardioCard({
  uid,
  block,
  weekInBlock,
  onRamp = false,
  absWeek,
  entriesVersion = 0,
  onEntries,
  walkOnly = false,
}: {
  uid: string;
  block: BlockKey;
  weekInBlock: number;
  /** Beginner on-ramp: the card offers the easy walk, not tempo intervals. */
  onRamp?: boolean;
  /** Program week a session logged here counts for. */
  absWeek?: number;
  /** Bumped by Home when Next Up logs a session, so the card re-reads the log. */
  entriesVersion?: number;
  /** Tells Home the log changed (Next Up may hand back the lifting day). */
  onEntries?: (entries: CardioEntry[]) => void;
  /** Intervals are already in Next Up, so this card offers only the easy walk. */
  walkOnly?: boolean;
}) {
  const [entries, setEntries] = useState<CardioEntry[]>([]);
  const [open, setOpen] = useState(false);
  const [justLogged, setJustLogged] = useState<CardioKind | null>(null);

  useEffect(() => {
    setEntries(readCardioLog(uid));
  }, [uid, entriesVersion]);

  const status = cardioStatus({ block, weekInBlock, entries, onRamp, walkOnly });
  const nudge = cardioNudge(status, block);
  const protocol = hiitProtocolFor(weekInBlock);
  const sched = schedulingNoteFor(block);

  const done = useCallback(
    (kind: CardioKind, what?: string) => {
      const next = logCardio(uid, kind, what, new Date(), absWeek);
      setEntries(next);
      onEntries?.(next);
      setJustLogged(kind);
      setOpen(false);
    },
    [uid, absWeek, onEntries]
  );

  const undo = useCallback(
    (kind: CardioKind) => {
      const next = unlogCardio(uid, kind);
      setEntries(next);
      onEntries?.(next);
      setJustLogged(null);
    },
    [uid, onEntries]
  );

  // Nothing to say: not a lifting block, or the week is already satisfied and
  // the member didn't just log something. Silence is the correct state here.
  if (!status.applies) return null;
  if (!nudge && !justLogged) {
    return (
      <div className="card mb-4" style={{ borderColor: "var(--sfy-lime)", borderWidth: 1 }}>
        <div style={{ fontSize: 11, letterSpacing: 1, textTransform: "uppercase", fontWeight: 800, opacity: 0.7 }}>
          Cardio this week
        </div>
        <div className="font-extrabold mt-1" style={{ lineHeight: 1.2 }}>
          {status.lissOnly || status.walkOnly ? "Easy walk done ✓" : "Both sessions done ✓"}
        </div>
        <p className="text-sm mt-1" style={{ opacity: 0.85, lineHeight: 1.4 }}>
          {status.lissOnly
            ? "That's the cardio for the week. Nothing else needed."
            : status.walkOnly
              ? "The walk is in. The interval session is still the one up top."
              : "Hard session and fun movement, both in. That's the whole cardio ask for the week. Nothing else needed."}
        </p>
      </div>
    );
  }

  if (justLogged) {
    return (
      <div className="card mb-4" style={{ borderColor: "var(--sfy-lime)", borderWidth: 1 }}>
        <div style={{ fontSize: 11, letterSpacing: 1, textTransform: "uppercase", fontWeight: 800, opacity: 0.7 }}>
          Cardio this week
        </div>
        <div className="font-extrabold mt-1" style={{ lineHeight: 1.2 }}>
          {justLogged === "hiit" ? "Hard session logged ✓" : status.lissOnly || status.walkOnly ? "Easy walk logged ✓" : "Fun movement logged ✓"}
        </div>
        <p className="text-sm mt-1" style={{ opacity: 0.85, lineHeight: 1.4 }}>
          {justLogged === "hiit"
            ? "That's the one that matters most. Aerobic fitness is the thing that fades fastest if you skip it, and you didn't."
            : status.lissOnly
              ? "That's the cardio for these weeks. Nice."
              : status.walkOnly
                ? "The walk is in. The interval session is still the one up top."
                : "That's the base that makes the hard session work. Nice."}
        </p>
        <button
          onClick={() => undo(justLogged)}
          className="text-sm mt-2"
          style={{ background: "none", border: "none", textDecoration: "underline", opacity: 0.7, cursor: "pointer", padding: 0 }}
        >
          Undo: I tapped that by mistake
        </button>
      </div>
    );
  }

  // Unreachable (the two branches above cover !nudge), but it narrows the type
  // for everything below without scattering non-null assertions through JSX.
  if (!nudge) return null;

  const accent = URGENCY_COLOR[status.urgency] ?? "var(--sfy-lime)";

  return (
    <div className="card mb-4" style={{ borderColor: accent, borderWidth: 1.5 }}>
      <div className="flex items-center gap-2">
        <span style={{ color: accent, display: "flex" }}>
          <Icon name={nudge.kind === "hiit" ? "heart" : "walk"} size={17} />
        </span>
        <span
          style={{ fontSize: 11, letterSpacing: 1, textTransform: "uppercase", fontWeight: 800, color: accent }}
        >
          Cardio this week
        </span>
      </div>

      {/* One heading. Closed, one paragraph; open, the steps REPLACE that
          paragraph rather than stacking under it (S15: the protocol name, its
          prescription and the scheduling note each printed twice). */}
      <div className="font-extrabold mt-1" style={{ lineHeight: 1.2 }}>
        {nudge.title}
      </div>
      {!open && (
        <p className="text-sm mt-1" style={{ opacity: 0.85, lineHeight: 1.4 }}>
          {nudge.text}
        </p>
      )}

      {!open && (
        <button onClick={() => setOpen(true)} className="btn-primary mt-3" style={{ width: "100%" }}>
          {nudge.cta}
        </button>
      )}

      {open && nudge.kind === "hiit" && (
        <div className="mt-2">
          <ol className="text-sm" style={{ opacity: 0.9, lineHeight: 1.6, paddingLeft: 18, listStyle: "decimal" }}>
            {hiitSteps(protocol).map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className="text-sm mt-2" style={{ opacity: 0.75, lineHeight: 1.4 }}>
            {protocol.modalityNote
              ? `Pick a machine you like: ${HIIT_MODALITIES.slice(0, 4).join(", ").toLowerCase()}, or whatever you have. ${protocol.modalityNote}`
              : `Pick a machine you like and stick with it: ${HIIT_MODALITIES.slice(0, 4).join(", ").toLowerCase()}, or whatever you have.`}
            {sched ? ` ${sched}` : ""}
          </p>
          <button onClick={() => done("hiit", protocol.id)} className="btn-primary mt-3" style={{ width: "100%" }}>
            Done? Log it
          </button>
        </div>
      )}

      {open && nudge.kind === "liss" && (
        <div className="mt-3" style={{ borderTop: "1px solid rgba(255,255,255,0.12)", paddingTop: 12 }}>
          <p className="text-sm" style={{ opacity: 0.9, lineHeight: 1.45 }}>
            {status.lissOnly
              ? "30 to 45 minutes at a pace where you could hold a conversation. A walk counts. It is not a workout."
              : `${LISS_SESSION.prescription} ${LISS_SESSION.why}`}
          </p>
          <p className="text-sm mt-2" style={{ opacity: 0.75, lineHeight: 1.4 }}>
            {LISS_ACTIVITIES.join(" · ")}
          </p>
          <button onClick={() => done("liss")} className="btn-primary mt-3" style={{ width: "100%" }}>
            Did it? Log it
          </button>
        </div>
      )}
    </div>
  );
}
