"use client";

// InjuryEditor — "anything we should train around?", answered once.
//
// One editor for Settings and the one-time Home card, so the list a member sees
// is always the same list Spotter and the Workout tab use (injuries.ts). Tap an
// area, pick a side if it has one, optionally say a few words, save. Each
// saved injury is removable in one tap — "it's better" must be as easy as
// "it hurts".

import { useState } from "react";
import { detectRedFlags } from "@/lib/adjustPlaybook";
import {
  INJURY_REGIONS,
  MAX_INJURIES,
  MAX_NOTE,
  injuryLabel,
  normalizeInjuries,
  type InjuryRegion,
  type InjurySide,
  type SavedInjury,
} from "@/lib/injuries";

interface Props {
  injuries?: SavedInjury[];
  onSave: (next: SavedInjury[]) => Promise<void>;
}

const SIDES: { key: InjurySide; label: string }[] = [
  { key: "left", label: "Left" },
  { key: "right", label: "Right" },
  { key: "both", label: "Both" },
];

const chip = (active: boolean): React.CSSProperties => ({
  border: "1.5px solid",
  borderColor: active ? "var(--sfy-lime)" : "rgba(10,51,32,0.18)",
  background: active ? "rgba(167,244,50,0.12)" : "rgba(10,51,32,0.03)",
  borderRadius: 12,
  padding: "8px 10px",
  fontSize: 13,
  fontWeight: 700,
});

export default function InjuryEditor({ injuries, onSave }: Props) {
  const list = normalizeInjuries(injuries);
  const [adding, setAdding] = useState(list.length === 0);
  const [region, setRegion] = useState<InjuryRegion | null>(null);
  const [side, setSide] = useState<InjurySide | undefined>(undefined);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const def = INJURY_REGIONS.find((r) => r.key === region);
  // Red-flag words (numbness, can't bear weight...) are a referral, never
  // something to train around: the same rule Spotter's save follows.
  const redFlag = detectRedFlags(note);
  const canSave = !redFlag && !!region && (!def?.sided || !!side) && (region !== "other" || note.trim().length > 1);

  const save = async () => {
    if (!region || !canSave || busy) return;
    setBusy(true);
    setErr("");
    try {
      await onSave(
        normalizeInjuries([
          ...list,
          {
            region,
            ...(def?.sided && side ? { side } : {}),
            ...(note.trim() ? { note: note.trim() } : {}),
            since: new Date().toISOString(),
          },
        ])
      );
      setRegion(null);
      setSide(undefined);
      setNote("");
      setAdding(false);
    } catch {
      setErr("That didn't save. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (i: SavedInjury) => {
    if (busy) return;
    setBusy(true);
    setErr("");
    try {
      await onSave(list.filter((x) => !(x.region === i.region && x.side === i.side)));
    } catch {
      setErr("That didn't save. Try again in a moment.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {err && (
        <p className="text-xs mb-2" role="alert" style={{ color: "var(--sfy-red)" }}>
          {err}
        </p>
      )}
      {list.length > 0 && (
        <ul className="space-y-2 mb-3">
          {list.map((i) => (
            <li
              key={`${i.region}-${i.side ?? ""}`}
              className="flex items-center justify-between gap-3 p-3 rounded-xl"
              style={{ background: "rgba(10,51,32,0.04)", border: "1px solid rgba(10,51,32,0.12)" }}
            >
              <div style={{ minWidth: 0 }}>
                <div className="font-bold text-sm" style={{ textTransform: "capitalize" }}>
                  {injuryLabel({ ...i, note: i.region === "other" ? i.note : undefined })}
                </div>
                {i.note && i.region !== "other" && <div className="text-xs opacity-60">{i.note}</div>}
              </div>
              <button
                onClick={() => remove(i)}
                disabled={busy}
                className="text-xs font-bold whitespace-nowrap"
                style={{ opacity: 0.7, textDecoration: "underline" }}
              >
                It&apos;s better, remove
              </button>
            </li>
          ))}
        </ul>
      )}

      {!adding && list.length < MAX_INJURIES && (
        <button onClick={() => setAdding(true)} className="btn-ghost w-full text-sm">
          {list.length ? "Add another" : "Add an injury"}
        </button>
      )}

      {adding && (
        <div>
          <div className="text-xs font-bold mb-2" style={{ opacity: 0.7 }}>
            Where?
          </div>
          <div className="flex flex-wrap gap-2 mb-3">
            {INJURY_REGIONS.map((r) => (
              <button
                key={r.key}
                onClick={() => {
                  setRegion(r.key);
                  if (!r.sided) setSide(undefined);
                }}
                aria-pressed={region === r.key}
                style={chip(region === r.key)}
              >
                {r.label}
              </button>
            ))}
          </div>
          {def?.sided && (
            <>
              <div className="text-xs font-bold mb-2" style={{ opacity: 0.7 }}>
                Which side?
              </div>
              <div className="flex flex-wrap gap-2 mb-3">
                {SIDES.map((s) => (
                  <button key={s.key} onClick={() => setSide(s.key)} aria-pressed={side === s.key} style={chip(side === s.key)}>
                    {s.label}
                  </button>
                ))}
              </div>
            </>
          )}
          {region && (
            <input
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, MAX_NOTE))}
              placeholder={region === "other" ? "Where, in a few words" : 'Optional, e.g. "achy on stairs"'}
              className="input w-full text-sm mb-3"
              disabled={busy}
            />
          )}
          {redFlag && (
            <p className="text-sm mb-3" role="alert" style={{ lineHeight: 1.45, color: "var(--sfy-gold)" }}>
              That sounds like one to get checked by a professional before you train it. Please see someone first.
            </p>
          )}
          <div className="flex gap-2">
            <button onClick={save} disabled={!canSave || busy} className="btn-primary flex-1 text-sm">
              {busy ? "Saving…" : "Save"}
            </button>
            {list.length > 0 && (
              <button onClick={() => setAdding(false)} disabled={busy} className="btn-ghost text-sm px-4">
                Cancel
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
