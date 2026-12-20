import { checklistMinutes } from "./warmupMinutes";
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

import type { AdjExercise, AdjustResult } from "./adjust";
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

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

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
        Math.ceil(seg.phases.reduce((s, p) => s + p.durationSec, 0) / 60);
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
        coachingCue: `${checklistMinutes(seg)} min — ${seg.subtitle || seg.items.map((i) => i.label).join(", ")}`,
      });
      refs.push({ segIdx, part: "seg" });
      return;
    }
    if (seg.kind === "exercises") {
      seg.exercises.forEach((e, exIdx) => {
        const role = e.intensity === "Strength" ? "strength-primary" :
          e.intensity === "Power" ? "power-primary" :
          /^core\d*$/i.test(seg.id) || /^core\b/i.test(seg.title) ? "core" : "accessory";
        flat.push(toAdj(e, role));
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

function restSecOf(rest: string): number | null {
  const n = parseInt((rest || "").replace(/[^\d]/g, ""), 10);
  return isNaN(n) || n <= 0 ? null : n;
}

/** Write a validated flat result back into one segment exercise. */
function writeBack(e: SegExercise, fin: AdjExercise): void {
  if (fin.name !== e.name) {
    // Swap: new movement, fresh sets, playbook cue. No stale video/PR baggage.
    e.original ??= { name: e.name, cues: e.cues, prTracked: !!e.prTracked };
    e.prTracked = false;
    e.name = fin.name;
    if (fin.coachingCue) e.cues = [fin.coachingCue];
    // `delete`, not `= undefined`: these segments get written straight to
    // Firestore, which rejects a document containing an explicit undefined
    // ANYWHERE in it — one stale key would fail the whole save (firestoreSafe).
    delete e.videoUrl;
    e.sets = fin.sets.map((s) => ({
      targetReps: s.targetReps,
      repsLabel: String(s.targetReps),
      weight: "",
      actualReps: "",
      completed: false,
    }));
  } else if (fin.sets.length < e.sets.length) {
    // Trimmed sets — keep completed work first, same rule as the validator.
    const completedFirst = [...e.sets].sort((a, b) => Number(b.completed) - Number(a.completed));
    e.sets = completedFirst.slice(0, fin.sets.length);
  }
  const rSec = restSecOf(fin.rest);
  if (rSec != null && rSec < e.restSec) e.restSec = rSec;
}

/**
 * Map a validated AdjustResult (with finalByIndex) back onto the original
 * segments. Returns null if the result can't be aligned (defensive — shouldn't
 * happen when flat/refs came from flattenSegments on the same segments).
 */
export function applyResultToSegments(
  original: Segment[],
  refs: SegRef[],
  result: AdjustResult,
  intervalMinutes: number
): AdjustedSegments | null {
  const finalByIndex = result.finalByIndex;
  if (!finalByIndex || finalByIndex.length !== refs.length) return null;

  const next = clone(original);
  const dropSeg = new Set<number>();
  const dropExercise: { segIdx: number; exIdx: number }[] = [];
  const dropHalf: { segIdx: number; part: "a" | "b" }[] = [];

  refs.forEach((ref, i) => {
    const fin = finalByIndex[i];
    const seg = next[ref.segIdx];
    if (!seg) return;

    if (seg.kind === "checklist") {
      if (!fin) {
        dropSeg.add(ref.segIdx);
        return;
      }
      const m = fin.coachingCue.match(/(\d{1,2})\s*min/i);
      if (m) seg.durationMin = Math.min(checklistMinutes(seg), parseInt(m[1], 10));
      return;
    }
    if (seg.kind === "exercises") {
      const e = seg.exercises[ref.exIdx!];
      if (!e) return;
      if (!fin) {
        dropExercise.push({ segIdx: ref.segIdx, exIdx: ref.exIdx! });
        return;
      }
      const oldName = e.name;
      writeBack(e, fin);
      // Single-lift cards are TITLED with the lift name — a swap must rename
      // the card too (Derek: "exercises switched but the title stayed").
      if (e.name !== oldName && seg.title === oldName) {
        seg.title = e.name;
        seg.subtitle = seg.subtitle ? `${seg.subtitle} · swapped` : "Swapped for today";
      }
      return;
    }
    if (seg.kind === "superset") {
      if (!fin) {
        dropHalf.push({ segIdx: ref.segIdx, part: ref.part as "a" | "b" });
        return;
      }
      writeBack(ref.part === "a" ? seg.a : seg.b, fin);
      seg.subtitle = `${seg.a.name} + ${seg.b.name}`; // header names follow swaps
      const rSec = restSecOf(fin.rest);
      if (rSec != null && rSec < seg.restAfterPairSec) seg.restAfterPairSec = rSec;
    }
  });

  // A dropped superset half converts the pair to straight sets with the survivor;
  // both halves dropped drops the segment.
  dropHalf.forEach(({ segIdx, part }) => {
    const seg = next[segIdx];
    if (!seg || seg.kind !== "superset") return;
    if (dropHalf.some((d) => d.segIdx === segIdx && d.part !== part)) {
      dropSeg.add(segIdx);
      return;
    }
    const survivor = part === "a" ? seg.b : seg.a;
    // A superset half's own restSec is the rest INSIDE the pair, which in the
    // Engine data is deliberately 0 — you go straight from upper to lower. The
    // moment the pair becomes straight sets that 0 changes meaning: it is now
    // the rest BETWEEN this movement's sets, and a 0 there is no rest timer at
    // all. The pair's `restAfterPairSec` is the rest the member was already
    // getting per round, so it is what carries over.
    survivor.restSec = survivor.restSec || seg.restAfterPairSec || 90;
    next[segIdx] = {
      kind: "exercises",
      id: seg.id,
      title: seg.title,
      subtitle: "Straight sets today",
      durationMin: Math.max(1, Math.round((survivor.sets.length * (45 + survivor.restSec)) / 60)),
      exercises: [survivor],
    };
  });

  // Superset rounds stay in lockstep — sync to the shorter half after set trims.
  next.forEach((seg) => {
    if (seg.kind !== "superset") return;
    const rounds = Math.max(1, Math.min(seg.a.sets.length, seg.b.sets.length));
    seg.a.sets = seg.a.sets.slice(0, rounds);
    seg.b.sets = seg.b.sets.slice(0, rounds);
    seg.rounds = rounds;
  });

  // Remove dropped exercises from the end so indices stay valid.
  dropExercise
    .sort((x, y) => y.exIdx - x.exIdx)
    .forEach(({ segIdx, exIdx }) => {
      const seg = next[segIdx];
      if (seg && seg.kind === "exercises") seg.exercises.splice(exIdx, 1);
    });

  // Segments left with nothing in them disappear.
  next.forEach((seg, i) => {
    if (seg.kind === "exercises" && seg.exercises.length === 0) dropSeg.add(i);
  });

  return {
    segments: next.filter((_, i) => !dropSeg.has(i)),
    reasoning: result.reasoning,
    changes: result.changes,
    estimatedMinutes: result.estimatedMinutes + intervalMinutes,
  };
}
