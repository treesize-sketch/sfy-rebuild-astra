"use client";

import React from "react";
import { setBoxPlaceholder } from "./setBoxPlaceholder";
import { convertTyped, type WeightUnit } from "@/lib/weightUnits";
import type { LastSet } from "@/lib/lastSets";
import type { SegSet } from "@/lib/engineSession";

export type SetChange = Partial<Pick<SegSet, "actualReps" | "weight" | "completed">>;

export function LogRow({ set, label, last, unit, onChange }: {
  set: SegSet; label: string; last: LastSet | null; unit: WeightUnit;
  onChange: (patch: SetChange) => void;
}) {
  const hint = last && { weight: convertTyped(last.weight, last.unit ?? "lb", unit), reps: last.reps };
  const style = "min-w-0 rounded-lg border px-2 py-3 text-center text-base tabular-nums";
  return (
    <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-2" role="group" aria-label={label}>
      <input aria-label={"Weight in " + unit} inputMode="decimal" autoComplete="off"
        className={style} placeholder={setBoxPlaceholder("weight", hint, unit)}
        value={set.weight} onChange={event => onChange({ weight: event.target.value })} />
      <input aria-label="Reps" inputMode="numeric" autoComplete="off" className={style}
        placeholder={setBoxPlaceholder("reps", hint, unit)}
        value={set.actualReps} onChange={event => onChange({ actualReps: event.target.value })} />
      <button type="button" aria-pressed={set.completed} className="min-h-12 rounded-lg border px-4 aria-pressed:bg-emerald-800 aria-pressed:text-white"
        onClick={() => onChange({ completed: !set.completed })}>{set.completed ? "Undo" : "Done"}</button>
    </div>
  );
}
