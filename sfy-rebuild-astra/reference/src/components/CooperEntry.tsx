"use client";

// CooperEntry — the distance box on the 12-minute run/walk card.
//
// Logic lives in lib/cooperResults.ts (Cooper formula, on-foot guard, MDC
// comparison). This file only collects the number and shows the answer.
// Week 22 shows the Week 0 reading beside the new one; a member whose Week 0
// distance never reached the app (no box existed before Oct 2026) can add it
// here from what they wrote down.

import { useState } from "react";
import type { DistanceUnit } from "@/lib/vo2Estimate";
import {
  cooperEntry,
  latestCooper,
  baselineCooper,
  saveCooper,
  compareCooper,
  comparisonLine,
  refusalLine,
  formatDistance,
  type CooperResult,
} from "@/lib/cooperResults";

interface Props {
  /** Program week this card belongs to: 0 or 22. */
  week: number;
  results: CooperResult[];
  /** Persist the new full list. Resolves when saved. */
  onSave: (next: CooperResult, all: CooperResult[]) => Promise<void>;
  /** Tick the card once a distance is saved. */
  onSaved?: () => void;
  /** ISO start of this program week, so an earlier cycle's reading isn't shown as today's. */
  weekStartIso?: string;
  /** A kilogram member thinks in metric: the box starts on km, not miles. */
  metric?: boolean;
}

const UNITS: DistanceUnit[] = ["mi", "km", "m"];

function DistanceForm({
  label,
  defaultUnit,
  onSubmit,
  busy,
  error,
}: {
  label: string;
  defaultUnit: DistanceUnit;
  onSubmit: (distance: string, unit: DistanceUnit) => void;
  busy: boolean;
  error: string | null;
}) {
  const [distance, setDistance] = useState("");
  const [unit, setUnit] = useState<DistanceUnit>(defaultUnit);
  return (
    <form
      className="mt-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(distance, unit);
      }}
    >
      <label className="text-xs" style={{ opacity: 0.75 }}>{label}</label>
      <div className="flex flex-wrap items-center gap-2 mt-1">
        <input
          type="text"
          inputMode="decimal"
          placeholder="distance"
          aria-label={label}
          value={distance}
          onChange={(e) => setDistance(e.target.value)}
          className="input set-box text-center text-sm py-1.5 px-2"
          style={{ width: 96 }}
        />
        <div className="flex rounded-lg overflow-hidden" role="group" aria-label="Unit" style={{ border: "1px solid rgba(10,51,32,0.28)" }}>
          {UNITS.map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUnit(u)}
              aria-pressed={unit === u}
              className="text-xs px-2.5 py-1.5"
              style={{
                fontWeight: 700,
                background: unit === u ? "var(--sfy-green-deep)" : "transparent",
                color: unit === u ? "#fff" : "var(--sfy-green-deep)",
              }}
            >
              {u}
            </button>
          ))}
        </div>
        <button type="submit" className="btn-primary text-xs" disabled={busy || !distance.trim()}>
          {busy ? "Saving" : "Save"}
        </button>
      </div>
      {error && <p className="text-xs mt-1" role="alert" style={{ color: "#b42318" }}>{error}</p>}
    </form>
  );
}

export default function CooperEntry({ week, results, onSave, onSaved, weekStartIso, metric }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ week: number; text: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [addingBaseline, setAddingBaseline] = useState(false);

  const mine = latestCooper(results, week, weekStartIso ? { since: weekStartIso } : undefined);
  const baseline = week > 0 ? baselineCooper(results, mine) : null;
  const comparison = week > 0 ? compareCooper(baseline, mine) : null;
  const defaultUnit: DistanceUnit = mine?.unit ?? baseline?.unit ?? (metric ? "km" : "mi");

  const submit = async (forWeek: number, distance: string, unit: DistanceUnit, done: () => void) => {
    setError(null);
    const out = cooperEntry({ week: forWeek, distance, unit, nowIso: new Date().toISOString() });
    if (!out.ok) {
      setError({ week: forWeek, text: refusalLine(out.refusal) });
      return;
    }
    setBusy(true);
    try {
      await onSave(out.result, saveCooper(results, out.result));
      done();
      if (forWeek === week) onSaved?.();
    } catch {
      setError({ week: forWeek, text: "Couldn't save that. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 p-3 rounded-lg" style={{ background: "rgba(10,51,32,0.05)" }}>
      {mine && !editing ? (
        <>
          <p className="text-sm" style={{ fontWeight: 700 }}>
            {formatDistance(mine)} · VO2 max about {mine.vo2max}
          </p>
          {comparison && <p className="text-xs mt-1" style={{ opacity: 0.85 }}>{comparisonLine(comparison)}</p>}
          <button type="button" className="text-xs mt-1 underline" style={{ opacity: 0.7 }} onClick={() => setEditing(true)}>
            Change distance
          </button>
        </>
      ) : (
        <DistanceForm
          label="Distance covered in 12 minutes"
          defaultUnit={defaultUnit}
          busy={busy}
          error={error?.week === week ? error.text : null}
          onSubmit={(d, u) => void submit(week, d, u, () => setEditing(false))}
        />
      )}

      {week > 0 && !baseline && (
        addingBaseline ? (
          <DistanceForm
            label="Your Week 0 distance"
            defaultUnit={defaultUnit}
            busy={busy}
            error={error?.week === 0 ? error.text : null}
            onSubmit={(d, u) => void submit(0, d, u, () => setAddingBaseline(false))}
          />
        ) : (
          <button type="button" className="text-xs mt-2 underline" style={{ opacity: 0.7 }} onClick={() => setAddingBaseline(true)}>
            Wrote down your Week 0 distance? Add it to compare
          </button>
        )
      )}
    </div>
  );
}
