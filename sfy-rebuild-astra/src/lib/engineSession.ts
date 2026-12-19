import type { DayRef } from "./sessionPlan";
import { VO2_MAX_BUILDING_BLOCK, type HybridWorkout, type IntervalProtocol } from "@/data/engineBlock";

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
