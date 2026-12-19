// engineSession.ts — deterministic adapter from the authored Engine block data
// (src/data/engineBlock.ts, Derek's curated VO2 hybrid sessions) into the typed
// segment model the Workout tab renders. NO parsing, NO AI: the data IS the program.

import {
  VO2_MAX_BUILDING_BLOCK,
  type HybridWorkout,
  type IntervalProtocol,
  type Exercise as EngineExercise,
  type SupersetPair,
} from "@/data/engineBlock";
import type { DayRef } from "./sessionPlan";
import { standardWarmupItems } from "./mobilityRoutine";

// ---------- Segment model (rendered by the Workout tab's guided flow) ----------

export interface SegSet {
  targetReps: number;
  repsLabel: string; // human label ("6-8", "8 abductions per side")
  weight: string;
  actualReps: string;
  completed: boolean;
}

export interface SegExercise {
  name: string;
  intensity?: string;
  cues: string[]; // shown behind a "cues" toggle — video demos will replace most of these
  videoUrl?: string; // demo video (wired later — exercise library mapping)
  /** "weights": weight × reps inputs. "check": bodyweight/core — completion only. */
  logType: "weights" | "check";
  sets: SegSet[];
  restSec: number;
  /** Baseline/PR lift — shows the small PR tag the classic renderer had. */
  prTracked?: boolean;
  /**
   * The AUTHORED movement, kept when a member tap-swaps this slot.
   *
   * A founding member, 2026-08-06: "when I modify something, it would help if I
   * could click on all the various mods and choose what I like and not have the
   * ones I viewed disappear from the dropdown list in case I want to go back to
   * it." Swapping used to be one-way — the movement she swapped away was pushed
   * onto the session's declined list, so neither it nor its own substitution
   * list was reachable again. Holding the original here means the swap list is
   * always built from what Derek programmed, and getting back is one tap.
   */
  original?: { name: string; cues: string[]; prTracked: boolean };
}

export interface ChecklistSegment {
  kind: "checklist"; // warmup & cooldown
  id: string;
  title: string;
  subtitle: string;
  durationMin: number;
  /** Items with a videoUrl (mobility sections, cooldown movements) open their
   *  clip on tap. `note` is the plain-English "how" — shown inline under the
   *  label, never behind a tap: a cooldown movement the member has never heard
   *  of is exactly the thing they won't go looking for (Derek, 2026-08-06). */
  items: { label: string; done: boolean; videoUrl?: string; note?: string }[];
}

export interface ExercisesSegment {
  kind: "exercises"; // core block — straight sets
  id: string;
  title: string;
  subtitle: string;
  durationMin: number;
  exercises: SegExercise[];
}

export interface SupersetSegment {
  kind: "superset"; // paired A/B, alternate with shared rest
  id: string;
  title: string;
  subtitle: string;
  a: SegExercise; // upper
  b: SegExercise; // lower
  rounds: number; // paired sets
  restAfterPairSec: number;
  note?: string;
}

export interface TimerPhase {
  kind: "work" | "rest" | "easy" | "moderate" | "sprint" | "continuous";
  label: string;
  durationSec: number;
  intensity: string;
  hrTarget?: string;
  round: number; // 1-based round for display
  totalRounds: number;
  set?: number; // 1-based set (30-20-10 / tabata)
  totalSets?: number;
}

export interface IntervalSegment {
  kind: "interval";
  id: string;
  title: string; // protocol name
  subtitle: string;
  protocolType: IntervalProtocol["protocol_type"];
  totalDurationMin: number;
  intro: string; // one-line what-this-is
  modalities: string[];
  cues: string[];
  phases: TimerPhase[];
  continuous: boolean; // fartlek/benchmark render as one guided countdown
  completed: boolean;
}

export type Segment =
  | ChecklistSegment
  | ExercisesSegment
  | SupersetSegment
  | IntervalSegment;

export interface EngineSession {
  title: string;
  subtitle: string;
  totalDurationMin: number;
  segments: Segment[];
}

// ---------- helpers ----------

function repsToNumber(reps: string | number): number {
  if (typeof reps === "number") return reps;
  const m = reps.match(/(\d+)\s*[-–]\s*(\d+)/); // "6-8" → 7
  if (m) return Math.round((parseInt(m[1], 10) + parseInt(m[2], 10)) / 2);
  const n = reps.match(/\d+/);
  return n ? parseInt(n[0], 10) : 1;
}

/** Core entries log by reps/completion — strip timed-hold prefixes ("30s hold + 8/side" → "8/side"). */
function cleanRepsLabel(reps: string | number, logType: "weights" | "check"): string {
  const label = typeof reps === "number" ? `${reps}` : reps;
  if (logType === "check") return label.replace(/^\s*\d+\s*s\s*hold\s*\+\s*/i, "");
  return label;
}

function toSegExercise(e: EngineExercise, restSec: number, logType: "weights" | "check"): SegExercise {
  const repsLabel = cleanRepsLabel(e.reps, logType);
  return {
    name: e.name,
    intensity: e.intensity,
    cues: e.coaching_cues,
    logType,
    restSec,
    sets: Array.from({ length: Math.max(1, e.sets) }, () => ({
      targetReps: repsToNumber(e.reps),
      repsLabel,
      weight: "",
      actualReps: "",
      completed: false,
    })),
  };
}

function supersetSegment(id: string, title: string, pair: SupersetPair): SupersetSegment {
  const rounds = Math.max(pair.upper_exercise.sets, pair.lower_exercise.sets);
  return {
    kind: "superset",
    id,
    title,
    subtitle: `${pair.upper_exercise.name} + ${pair.lower_exercise.name}`,
    a: toSegExercise(pair.upper_exercise, pair.rest_between_pair_sec, "weights"),
    b: toSegExercise(pair.lower_exercise, pair.rest_after_superset_sec, "weights"),
    rounds,
    restAfterPairSec: pair.rest_after_superset_sec,
    note: pair.notes?.[0],
  };
}

// ---------- interval protocol → timer phases ----------

export function expandPhases(p: IntervalProtocol): TimerPhase[] {
  const phases: TimerPhase[] = [];

  // Continuous efforts: fartlek (surges by feel) and benchmark (one sustained test).
  if (p.rounds === "continuous" || p.protocol_type === "fartlek") {
    phases.push({
      kind: "continuous",
      label: "Fartlek — surge & cruise",
      durationSec: p.total_duration_min * 60,
      intensity: p.work_intervals.intensity,
      hrTarget: p.work_intervals.hr_target,
      round: 1,
      totalRounds: 1,
    });
    return phases;
  }

  if (p.protocol_type === "benchmark") {
    phases.push({
      kind: "continuous",
      label: "Benchmark test",
      durationSec: p.work_intervals.duration_sec ?? p.total_duration_min * 60,
      intensity: p.work_intervals.intensity,
      hrTarget: p.work_intervals.hr_target,
      round: 1,
      totalRounds: 1,
    });
    return phases;
  }

  const rounds = typeof p.rounds === "number" ? p.rounds : 1;
  const sets = p.sets ?? 1;

  if (p.protocol_type === "30_20_10") {
    // Each round = 30s easy → 20s moderate → 10s all-out. Sets separated by rest.
    for (let s = 1; s <= sets; s++) {
      for (let r = 1; r <= rounds; r++) {
        phases.push(
          { kind: "easy", label: "Easy", durationSec: 30, intensity: "Genuinely easy — recover", round: r, totalRounds: rounds, set: s, totalSets: sets },
          { kind: "moderate", label: "Moderate", durationSec: 20, intensity: "Steady push — tempo effort", round: r, totalRounds: rounds, set: s, totalSets: sets },
          { kind: "sprint", label: "SPRINT", durationSec: 10, intensity: "MAXIMUM — empty the tank", round: r, totalRounds: rounds, set: s, totalSets: sets },
        );
      }
      if (s < sets && p.rest_between_sets_sec) {
        phases.push({
          kind: "rest",
          label: "Set break",
          durationSec: p.rest_between_sets_sec,
          intensity: p.rest_intervals.intensity,
          round: rounds,
          totalRounds: rounds,
          set: s,
          totalSets: sets,
        });
      }
    }
    return phases;
  }

  // Timed work/rest protocols: tempo, norwegian_4x4, tabata_variant.
  const workSec = p.work_intervals.duration_sec ?? 60;
  const restSec = p.rest_intervals.duration_sec ?? 0;
  for (let s = 1; s <= sets; s++) {
    for (let r = 1; r <= rounds; r++) {
      phases.push({
        kind: "work",
        label: p.protocol_type === "tabata_variant" ? "ALL-OUT" : "Work",
        durationSec: workSec,
        intensity: p.work_intervals.intensity,
        hrTarget: p.work_intervals.hr_target,
        round: r,
        totalRounds: rounds,
        set: sets > 1 ? s : undefined,
        totalSets: sets > 1 ? sets : undefined,
      });
      const isLastRound = r === rounds;
      const isLastSet = s === sets;
      if (!isLastRound && restSec > 0) {
        phases.push({
          kind: "rest",
          label: "Recover",
          durationSec: restSec,
          intensity: p.rest_intervals.intensity,
          hrTarget: p.rest_intervals.hr_target,
          round: r,
          totalRounds: rounds,
          set: sets > 1 ? s : undefined,
          totalSets: sets > 1 ? sets : undefined,
        });
      } else if (isLastRound && !isLastSet && p.rest_between_sets_sec) {
        phases.push({
          kind: "rest",
          label: "Set break",
          durationSec: p.rest_between_sets_sec,
          intensity: "Full recovery before the next set",
          round: r,
          totalRounds: rounds,
          set: s,
          totalSets: sets,
        });
      }
    }
  }
  return phases;
}

const PROTOCOL_INTRO: Record<IntervalProtocol["protocol_type"], string> = {
  tempo: "Steady 'comfortably hard' rounds — build your engine without redlining.",
  norwegian_4x4: "The gold-standard VO2 max protocol: 4 hard minutes, 3 easy, repeat.",
  fartlek: "Speed play — surge when you feel good, cruise to recover. No wrong way.",
  "30_20_10": "1-minute waves: 30s easy, 20s steady, 10s all-out. Sneaky effective.",
  tabata_variant: "20s maximum, 10s rest. Short, brutal, effective. Peak week only.",
  benchmark: "Your fitness test — one sustained best effort. Record the result.",
};

function intervalSegment(id: string, p: IntervalProtocol): IntervalSegment {
  const continuous = p.rounds === "continuous" || p.protocol_type === "benchmark" || p.protocol_type === "fartlek";
  return {
    kind: "interval",
    id,
    title: p.protocol_name,
    subtitle: `${p.total_duration_min} min`,
    protocolType: p.protocol_type,
    totalDurationMin: p.total_duration_min,
    intro: PROTOCOL_INTRO[p.protocol_type],
    modalities: p.modality_options.map((m) => m.replace(/_/g, " ")),
    cues: p.coaching_cues,
    phases: expandPhases(p),
    continuous,
    completed: false,
  };
}

// ---------- public API ----------

const DAY_TITLES: Record<string, string> = { monday: "Monday", wednesday: "Wednesday", friday: "Friday" };

function workoutsForWeek(weekInBlock: number): HybridWorkout[] {
  const wk = Math.min(4, Math.max(1, weekInBlock));
  return VO2_MAX_BUILDING_BLOCK.workouts.filter((w) => w.week === wk);
}

export function listEngineDays(weekInBlock: number): DayRef[] {
  return workoutsForWeek(weekInBlock).map((w, id) => ({
    id,
    label: `${DAY_TITLES[w.day] ?? w.day} — ${w.session_name.split("—")[1]?.trim() ?? w.session_name}`,
  }));
}

export function buildEngineSession(weekInBlock: number, dayId: number): EngineSession | null {
  const w = workoutsForWeek(weekInBlock)[dayId];
  if (!w) return null;
  const segments: Segment[] = [
    {
      kind: "checklist",
      id: "warmup",
      title: "Warmup",
      subtitle: `${w.warmup.duration_min} min`,
      durationMin: w.warmup.duration_min,
      // Cardio stays day-specific; mobility is Derek's STANDARD head-to-toe
      // routine (same on every training day — see mobilityRoutine.ts).
      items: standardWarmupItems(
        `${w.warmup.cardio.exercise} — ${w.warmup.cardio.duration_min} min, RPE ${w.warmup.cardio.rpe}`
      ),
    },
    {
      kind: "exercises",
      id: "core",
      title: "Core",
      subtitle: `${w.core.duration_min} min`,
      durationMin: w.core.duration_min,
      exercises: w.core.exercises.map((e) => toSegExercise(e, e.rest_sec, "check")),
    },
    supersetSegment("ss1", "Superset 1", w.resistance.superset_1),
    supersetSegment("ss2", "Superset 2", w.resistance.superset_2),
    intervalSegment("interval", w.interval),
    {
      kind: "checklist",
      id: "cooldown",
      title: "Cooldown",
      subtitle: `${w.cool_down.duration_min} min`,
      durationMin: w.cool_down.duration_min,
      items: w.cool_down.components.map((c) => ({
        label: `${c.name} (${c.duration_min} min): ${c.instructions[0] ?? ""}`,
        done: false,
      })),
    },
  ];
  return {
    title: w.session_name,
    // Length only: the Workout header already names the phase and the week.
    subtitle: `About ${w.total_duration_min} min`,
    totalDurationMin: w.total_duration_min,
    segments,
  };
}
