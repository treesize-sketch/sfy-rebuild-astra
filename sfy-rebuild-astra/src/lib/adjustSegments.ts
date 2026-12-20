// adjustSegments.ts — Spotter adjustments for ENGINE (segment-based) days.
//
// Why this exists: the adjust pipeline (adjust.ts) hard-validates Derek's
// playbook against a flat exercise list, but engine days are built from
// SEGMENTS (warmup checklist, straight sets, supersets, interval work). Before
// this module, engine days silently had NO adjust support: the card was hidden
// and chat deep-links no-opd — Spotter "took you to the workout" and did nothing.
//
// Strategy: flatten the trimmable segments into the AdjExercise shape the
// pipeline already validates, run the SAME model + playbook + fallback, then
// map the positional result (finalByIndex) back onto the segments.
//
// HARD RULE: interval work is the engine day's primary (its "power-primary").
// It is never sent to the model and never cut — its minutes are subtracted
// from the time budget instead, so cuts land on warmup/strength/accessories.

import type { AdjExercise } from "./adjust";
import type { Segment, SegExercise } from "./engineSession";

export interface SegRef {
  segIdx: number;
  /** "seg" = checklist or an exercises-segment entry; "a"/"b" = superset half. */
  part: "seg" | "a" | "b";
  exIdx?: number; // for exercises segments
}

export interface FlatSegments {
  flat: AdjExercise[];
  refs: SegRef[];
  /** Minutes of protected interval work, excluded from the flat list. */
  intervalMinutes: number;
}

export interface AdjustedSegments {
  segments: Segment[];
  reasoning: string;
  changes: string[];
  estimatedMinutes: number;
}


function toAdj(e: SegExercise, role: string): AdjExercise {
  return {
    name: e.name,
    role,
    sets: e.sets.map((s) => ({
      targetReps: s.targetReps,
      weight: s.weight,
      actualReps: s.actualReps,
      completed: s.completed,
    })),
    rest: `${e.restSec}s`,
    coachingCue: e.cues[0] ?? "",
  };
}

/** Flatten adjustable segments → AdjExercise[]; intervals stay behind (protected). */
export function flattenSegments(segments: Segment[]): FlatSegments {
  const flat: AdjExercise[] = [];
  const refs: SegRef[] = [];
  let intervalMinutes = 0;

  segments.forEach((seg, segIdx) => {
    if (seg.kind === "interval") {
      intervalMinutes +=
        seg.totalDurationMin ||
        Math.round(seg.phases.reduce((s, p) => s + p.durationSec, 0) / 60);
      return;
    }
    if (seg.kind === "checklist") {
      const isWarmup = /warm/i.test(seg.title) || segIdx === 0;
      flat.push({
        name: seg.title,
        role: isWarmup ? "warmup" : "accessory",
        sets: [],
        rest: "0s",
        // The warmup estimator reads "<N> min" from the cue — keep that format.
        coachingCue: `${seg.durationMin} min — ${seg.subtitle || seg.items.map((i) => i.label).join(", ")}`,
      });
      refs.push({ segIdx, part: "seg" });
      return;
    }
    if (seg.kind === "exercises") {
      seg.exercises.forEach((e, exIdx) => {
        flat.push(toAdj(e, "accessory"));
        refs.push({ segIdx, part: "seg", exIdx });
      });
      return;
    }
    // superset — both halves, so pain/equipment swaps can hit either one
    flat.push(toAdj(seg.a, "superset"));
    refs.push({ segIdx, part: "a" });
    flat.push(toAdj(seg.b, "superset"));
    refs.push({ segIdx, part: "b" });
  });

  return { flat, refs, intervalMinutes };
}
