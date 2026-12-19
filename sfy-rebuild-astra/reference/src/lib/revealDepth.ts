// Checkout B2: reveal progress, a short Week 1 Day 1 peek, and the
// Snapshot score on the Week 0 line.
//
// The peek names are the first three loggable movements of Push week 1 day 1,
// taken from the authored block (optimal Monday is upper, efficient Monday is
// lower). revealDepth.test.ts rebuilds those lines with parseDay and fails if
// this table drifts. Equipment swaps use the same playbook as the session.
// The full block markdown stays off the client bundle.

import { applyEquipmentTier, type EquipmentTier } from "./equipmentTier";
import type { ClassicExercise } from "./classicSegments";
import { REVEAL_COPY } from "./revealPolish";

export const REVEAL_PROGRESS = [
  { id: "plan", label: "Plan built", current: true },
  { id: "session", label: "First session", current: false },
  { id: "retest", label: "Week 22 retest", current: false },
] as const;

export type RevealProgressId = (typeof REVEAL_PROGRESS)[number]["id"];

type PeekLift = { name: string; dose: string };

type PeekDay = { day: string; lifts: readonly PeekLift[] };

/** Full-gym names. Home and bodyweight run through applyEquipmentTier. */
const DAY1_GYM: Record<"optimal" | "efficient", PeekDay> = {
  optimal: {
    day: "Monday, Upper 1 (Bench-led)",
    lifts: [
      { name: "Clap Push-Up", dose: "3 x 3 to 5" },
      { name: "Med Ball Rotational Throw", dose: "3 x 6/side" },
      { name: "Bench Press", dose: "3 x 10" },
    ],
  },
  efficient: {
    day: "Monday, Lower Body",
    lifts: [
      { name: "KB Clean", dose: "3 x 5/side" },
      { name: "Back Squat", dose: "3 x 8" },
      { name: "Barbell Hip Thrust", dose: "2 x 10 to 12" },
    ],
  },
};

/** Beginner on-ramp Day 1 (audit item 23), first three loggable movements of
 * Push on-ramp week 1 Monday. Gym and home files differ, so both are listed;
 * bodyweight runs the home file through applyEquipmentTier like the session.
 * revealDepth.test.ts rebuilds these from the embedded files. */
const DAY1_ONRAMP: Record<"gym" | "home", PeekDay> = {
  gym: {
    day: "Monday, Full Body",
    lifts: [
      { name: "Med Ball Rotational Throw", dose: "2 x 5/side" },
      { name: "Goblet Squat", dose: "2 x 8" },
      { name: "Lateral Lunge", dose: "2 x 8/side" },
    ],
  },
  home: {
    day: "Monday, Full Body",
    lifts: [
      { name: "Pogo Hop", dose: "2 x 5" },
      { name: "Goblet Squat", dose: "2 x 8" },
      { name: "1-Arm DB Row", dose: "2 x 8/side" },
    ],
  },
};

export const DAY1_ONRAMP_FOR_TEST = DAY1_ONRAMP;

type TaggedLift = ClassicExercise & { lift: PeekLift };

/** "3 x 5/side" → three sets of "5/side", so the swap can give a swapped
 *  move its own dose ("2 x 10 to 12" reads as the range 10-12). */
function asClassic(lift: PeekLift): TaggedLift {
  const m = lift.dose.match(/^(\d+) x (.+)$/);
  const reps = m ? m[2].replace(/ to /g, "-") : "";
  return {
    name: lift.name,
    role: "strength-primary",
    sets: Array.from({ length: m ? Number(m[1]) : 0 }, () => ({
      targetReps: parseInt(reps, 10) || 0,
      repsText: reps,
      weight: "",
      actualReps: "",
      completed: false,
    })),
    rest: "",
    coachingCue: "",
    lift,
  };
}

/** A swapped move prints its own dose, in the peek's "x" and "to" style. */
function peekLine(exercise: ClassicExercise): string {
  const { lift } = exercise as TaggedLift;
  if (exercise.name === lift.name) return `${lift.name}, ${lift.dose}`;
  const reps = exercise.sets[0]?.repsText;
  if (!exercise.sets.length || !reps) return `${exercise.name}, ${lift.dose}`;
  return `${exercise.name}, ${exercise.sets.length} x ${reps.replace(/(\d)-(\d)/g, "$1 to $2")}`;
}

function equipmentOf(tier: string | null | undefined): EquipmentTier {
  if (tier === "home_basic" || tier === "bodyweight") return tier;
  return "full_gym";
}

export type Day1Peek = {
  heading: string;
  day: string;
  lines: string[];
};

/** Three movements from the first training day. Not the whole session. */
export function week1Day1Peek(input: {
  timeTier?: string | null;
  equipmentTier?: string | null;
  /** Beginner on-ramp member: the peek shows the on-ramp's own Day 1. */
  onRamp?: boolean;
}): Day1Peek {
  const track = input.timeTier === "optimal" ? "optimal" : "efficient";
  const kit = equipmentOf(input.equipmentTier) === "full_gym" ? "gym" : "home";
  const base = input.onRamp ? DAY1_ONRAMP[kit] : DAY1_GYM[track];
  const swapped = applyEquipmentTier(base.lifts.map(asClassic), equipmentOf(input.equipmentTier));
  return {
    heading: "Week 1, Day 1",
    day: base.day,
    lines: swapped.exercises.map(peekLine),
  };
}

/**
 * The Snapshot number on the Week 0 line, when one actually exists.
 * Snapshot tests are not Week 0 tests, so this never invents a baseline
 * and never names a test result. A missing score returns null.
 */
export function week0ScoreLine(score: number | null | undefined, onRamp = false): string | null {
  if (typeof score !== "number" || !Number.isFinite(score)) return null;
  const n = Math.round(score);
  if (n < 0 || n > 100) return null;
  // On-ramp members' Week 0 is the Snapshot only: no lift baselines (audit item 23).
  if (onRamp) return `Your Snapshot gave you a Youthspan score of ${n}. Week 22 retests it so you can see it move.`;
  return `Your Snapshot gave you a Youthspan score of ${n}. Week 0 adds your lift baselines so Week 22 can show both moving.`;
}

/** Week 0 body for an on-ramp member with no score yet: the Snapshot only. */
export const ONRAMP_WEEK0_BODY =
  "Five quick life tests, no lifting tests. Week 22 retests them to show how far you've come.";

/** Week 0 purpose when there is no Snapshot score to cite. */
export function week0PurposeLine(score: number | null | undefined, onRamp = false): string {
  return week0ScoreLine(score, onRamp) ?? (onRamp ? ONRAMP_WEEK0_BODY : REVEAL_COPY.firstMoveBody);
}
