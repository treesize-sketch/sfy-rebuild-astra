// SFY 22-week program position engine.
// Computes where a user is in the fixed cycle from their programStartDate.
// This does NOT invent training content — it only locates the user in the
// curated cycle so the right (existing) session can be served.

import { isOnRamp, onRampProgramWeek, ONRAMP_RETEST_FOLLOWS_SHIFT, type OnRampProfile } from "./onRamp";
import { programPositionLabel } from "./programLabels";

export type BlockKey = "assessment" | "push" | "pull" | "engine" | "drive" | "balance" | "retest";

export interface BlockDef {
  key: BlockKey;
  name: string;
  emphasis: string;
  /** Plain-language "why this block exists" — the user-facing rationale line.
   * Distilled from the block files' Block Overview sections; surfaced in the
   * Switch panel, WorkoutBrowser headers, and the Block Intro card. */
  why: string;
  startWeek: number; // inclusive
  endWeek: number;   // inclusive
  color: string;     // CSS var or hex for UI accents
}

// `name` is what members read, so it is the plain word ("Push", not "Push
// Block"; UI wording sweep 2026-10-11). Build any position string from it via
// programLabels.ts. `key` stays the internal id (URLs, Firestore, cache keys).
//
// Block order is non-negotiable: Push → Pull → Engine → Drive → Balance.
// Every training block is 4 weeks. Week 13 is a single unprogrammed buffer/taper
// week between Engine (ends wk12) and Drive (starts wk14) — it belongs to no
// block's programming and is absorbed by real-world scheduling (missed sessions,
// travel, earned recovery). blockForWeek() resolves it to the Engine tail so the
// app never crashes there; it does NOT add a 5th Engine week.
export const BLOCKS: BlockDef[] = [
  { key: "assessment", name: "Assessment", emphasis: "Youthspan Snapshot + lift baselines + tier selection",
    why: "One week to capture your starting line: five life tests plus lift baselines, so Week 22 can prove how far you've come.",
    startWeek: 0, endWeek: 0, color: "var(--sfy-gold)" },
  { key: "push", name: "Push", emphasis: "Squat / Bench emphasis",
    why: "Four weeks building your squat and bench, the leg and pressing strength behind almost everything you do.",
    startWeek: 1, endWeek: 4, color: "var(--sfy-lime)" },
  { key: "pull", name: "Pull", emphasis: "Deadlift / Pull-Up emphasis",
    why: "Four weeks on deadlift and pull-ups, the grip and posterior chain that protect your back and predict how well you age.",
    startWeek: 5, endWeek: 8, color: "var(--sfy-lime)" },
  { key: "engine", name: "Engine", emphasis: "VO2 building: cardio primary, lifting maintenance",
    why: "Four weeks rebuilding your engine. Aerobic capacity declines fastest with age, so cardio leads while lifting maintains.",
    startWeek: 9, endWeek: 12, color: "var(--sfy-gold)" },
  { key: "drive", name: "Drive", emphasis: "OHP / Hip Thrust emphasis",
    why: "Four weeks on overhead press and hip thrust: shoulder strength and hip drive, the power in every sprint, lift, and climb.",
    startWeek: 14, endWeek: 17, color: "var(--sfy-lime)" },
  { key: "balance", name: "Balance", emphasis: "Single-leg strength · fall-prevention",
    why: "Four weeks of single-leg and balance work, the coordination that prevents falls and keeps you athletic for decades.",
    startWeek: 18, endWeek: 21, color: "var(--sfy-lime)" },
  { key: "retest", name: "Retest & Celebration", emphasis: "Re-test lifts and Youthspan Snapshot",
    why: "Retest week: re-run the five life tests and your lifts, and see the proof you got Stronger, Faster, Younger.",
    startWeek: 22, endWeek: 22, color: "var(--sfy-gold)" },
];

// ---------------------------------------------------------------------------
// Tier-aware block copy
// ---------------------------------------------------------------------------
// The block `emphasis`/`why` above name the BARBELL lifts, because that's the
// authored program. Shown verbatim to a home/bodyweight member they read as a
// list of things they can't do — the worst moment in the 2026-07-26 beta test
// was the Plan Reveal promising "squat and bench / deadlift and pull-ups" to a
// user who had said, one answer earlier, that he owns dumbbells and bands.
//
// The session underneath is already adapted correctly (equipmentTier.ts) — only
// the labels lied. These overrides name the lifts that member will ACTUALLY do,
// and MUST stay in sync with the RULES table in equipmentTier.ts. Nothing here
// is invented: every named movement is the canonical sub for that pattern.
type TierCopy = { emphasis: string; why: string };

const TIER_COPY: Partial<Record<BlockKey, { home_basic: TierCopy; bodyweight: TierCopy }>> = {
  push: {
    home_basic: {
      emphasis: "Goblet Squat / DB Press emphasis",
      why: "Four weeks building your goblet squat and dumbbell pressing, the leg and pressing strength behind almost everything you do.",
    },
    bodyweight: {
      emphasis: "Split Squat / Push-Up emphasis",
      why: "Four weeks building your split squat and push-up: the leg and pressing strength behind almost everything you do, progressed by leverage instead of load.",
    },
  },
  pull: {
    home_basic: {
      emphasis: "DB Romanian Deadlift / Band Pulldown emphasis",
      why: "Four weeks on dumbbell hinging and pulling, the grip and posterior chain that protect your back and predict how well you age.",
    },
    bodyweight: {
      emphasis: "Hip Thrust / Inverted Row emphasis",
      why: "Four weeks on hip hinging and rowing, the posterior chain that protects your back and predicts how well you age.",
    },
  },
  drive: {
    home_basic: {
      emphasis: "DB Overhead Press / Single-Leg Hip Thrust emphasis",
      why: "Four weeks on dumbbell overhead pressing and hip drive: shoulder strength and the power in every sprint, lift, and climb.",
    },
    bodyweight: {
      emphasis: "Pike Push-Up / Hip Thrust emphasis",
      why: "Four weeks on vertical pressing and hip drive: shoulder strength and the power in every sprint, lift, and climb.",
    },
  },
};

/** The block's name/emphasis/why as the MEMBER's own program describes it.
 * full_gym (or an unknown tier) returns the authored copy unchanged. */
export function blockCopy(block: BlockDef, tier?: string): TierCopy {
  const t = tier === "home_basic" || tier === "bodyweight" ? tier : null;
  const override = t ? TIER_COPY[block.key]?.[t] : undefined;
  return override ?? { emphasis: block.emphasis, why: block.why };
}

// Short "lift hint" for block cards ("Squat / Bench"). Same rule as blockCopy:
// name the lifts the MEMBER will actually do. The block LIST kept showing the
// barbell hints after the Plan Reveal was fixed — the fix had been applied one
// level too deep (beta pass 2, 2026-07-27).
const LIFT_HINT: Record<BlockKey, string> = {
  assessment: "Baselines",
  push: "Squat / Bench",
  pull: "Deadlift / Pull-Up",
  engine: "VO2 Max",
  drive: "OHP / Hip Thrust",
  balance: "Single-leg strength", // not "Unilateral / Balance" under the title "Balance" (UI rule 2)
  retest: "Retest",
};

const LIFT_HINT_TIER: Partial<Record<BlockKey, { home_basic: string; bodyweight: string }>> = {
  push: { home_basic: "Goblet Squat / DB Press", bodyweight: "Split Squat / Push-Up" },
  pull: { home_basic: "DB RDL / Band Pulldown", bodyweight: "Hip Thrust / Inverted Row" },
  drive: { home_basic: "DB Press / Hip Thrust", bodyweight: "Pike Push-Up / Hip Thrust" },
};

/** The two headline lifts of a block, named for the member's own equipment. */
export function blockLifts(key: BlockKey, tier?: string): string {
  const t = tier === "home_basic" || tier === "bodyweight" ? tier : null;
  return (t && LIFT_HINT_TIER[key]?.[t]) || LIFT_HINT[key] || "";
}

/** Short badge for an adapted program ("Home version" / "Bodyweight version"),
 * or null for full_gym. Frame as capability, never as absence. */
export function tierBadge(tier?: string): string | null {
  if (tier === "home_basic") return "Home version";
  if (tier === "bodyweight") return "Bodyweight version";
  return null;
}

export type WeekPhase = "intro" | "build" | "intensity" | "peak" | "n/a";

export interface ProgramPosition {
  week: number;            // 0–22
  block: BlockDef;
  weekInBlock: number;     // 1-based week index within the current block
  phase: WeekPhase;        // weekly progression phase within a 4-week block
  phaseLabel: string;
  dayOfWeek: number;       // 0=Sun … 6=Sat
  isComplete: boolean;     // past week 22
}

const PHASE_BY_WEEK_IN_BLOCK: Record<number, { phase: WeekPhase; label: string }> = {
  1: { phase: "intro", label: "Intro week: deliberately light (~60%, 10–15 reps) to groove the movements; the heavy work comes later" },
  2: { phase: "build", label: "Build week: the weights climb (~75–80%, 6–10 reps)" },
  3: { phase: "intensity", label: "Intensity week: heavy (~85–90%, 4–6 reps)" },
  4: { phase: "peak", label: "Peak week: max effort (1–5 reps), your PR opportunities" },
};

export function blockForWeek(week: number): BlockDef {
  const clamped = Math.max(0, Math.min(22, week));
  const exact = BLOCKS.find((b) => clamped >= b.startWeek && clamped <= b.endWeek);
  if (exact) return exact;
  // Buffer/transition weeks (e.g. wk13 between Engine and Drive) resolve to the
  // most recently STARTED block, so we never crash or bounce back to Assessment.
  const started = [...BLOCKS].reverse().find((b) => clamped >= b.startWeek);
  return started ?? BLOCKS[0];
}

/**
 * Computes the user's current program position.
 * Week 0 = Assessment runs during the first 7 days after programStartDate.
 * Each subsequent 7-day span advances one week, capped at 22.
 *
 * `assessmentCompleted` is a hard override: once the user has finished their
 * Longevity Snapshot, they are PAST assessment — even if the time-based math
 * still lands on Week 0 (e.g. programStartDate didn't advance, or they're
 * testing on day one). This keeps the Today screen and Workout tab from
 * nagging "do your longevity tests" after they're already done.
 *
 * On-ramp members skip Week 0 (Derek, 2026-10-14: Snapshot only). Their
 * program week is the calendar week plus one for the whole cycle, so Push
 * Week 2 starts on day 7 and every block boundary moves up a week. Nothing
 * is written. `ONRAMP_RETEST_FOLLOWS_SHIFT` decides whether Week 22 moves
 * with that shift.
 */
export function getProgramPosition(
  programStartDate?: string,
  now: Date = new Date(),
  assessmentCompleted?: boolean,
  onRamp?: boolean,
  retestFollowsShift: boolean = ONRAMP_RETEST_FOLLOWS_SHIFT,
): ProgramPosition {
  let calendarWeek = 0;
  if (programStartDate) {
    const start = new Date(programStartDate);
    if (!isNaN(start.getTime())) {
      const days = Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      calendarWeek = Math.max(0, Math.floor(days / 7));
    }
  }
  // On-ramp: calendar week + 1, capped at 22. Everyone else keeps the
  // calendar week, and a finished Snapshot still steps off Week 0.
  let week = onRamp
    ? onRampProgramWeek(calendarWeek, retestFollowsShift)
    : Math.min(22, calendarWeek);
  if (assessmentCompleted && week === 0) week = 1;
  return positionFromWeek(week, now);
}

/** Position for an absolute program week already chosen. Week 23 displays as
 * the retest (22); the restart reads the unclamped place separately. */
export function positionFromWeek(week: number, now: Date): ProgramPosition {
  const shown = Math.max(0, Math.min(22, Math.floor(week)));
  const block = blockForWeek(shown);
  // Cap weekInBlock at the block's length so a buffer week (e.g. wk13 resolving to
  // Engine) lands on the block's final session instead of showing a phantom Week 5.
  const maxWeekInBlock = block.endWeek - block.startWeek + 1;
  const rawWeekInBlock = shown - block.startWeek + 1;
  const weekInBlock =
    shown === 0 || shown === 22 ? 1 : Math.min(Math.max(1, rawWeekInBlock), maxWeekInBlock);
  const phaseInfo =
    block.key === "assessment" || block.key === "retest" || block.key === "engine"
      ? { phase: "n/a" as WeekPhase, label: block.emphasis }
      : PHASE_BY_WEEK_IN_BLOCK[Math.min(4, weekInBlock)] ?? { phase: "n/a" as WeekPhase, label: "" };

  return {
    week: shown,
    block,
    weekInBlock,
    phase: phaseInfo.phase,
    phaseLabel: phaseInfo.label,
    dayOfWeek: now.getDay(),
    isComplete: shown >= 22,
  };
}

/**
 * Where this member is, from the profile alone. On-ramp membership is read
 * here (`isOnRamp`) and is not written back: flipping `onRamp` off restores
 * the calendar, including Week 0. Does not write `assessmentCompleted`.
 */
export function positionFromProfile(
  profile: (OnRampProfile & { assessmentCompleted?: boolean | null }) | null | undefined,
  now: Date = new Date(),
): ProgramPosition {
  return getProgramPosition(
    profile?.programStartDate || undefined,
    now,
    !!profile?.assessmentCompleted,
    isOnRamp(profile),
    ONRAMP_RETEST_FOLLOWS_SHIFT,
  );
}

/**
 * The position every surface shows. No stored place: `positionFromProfile`
 * (the on-ramp shift included). A stored place is built here, from that week,
 * and does not go through `getProgramPosition`'s `onRamp` argument.
 */
export function programPositionFor(
  profile: (OnRampProfile & { assessmentCompleted?: boolean | null; programCursorWeek?: number | null }) | null | undefined,
  now: Date = new Date(),
): ProgramPosition {
  const stored = readableCursor(profile);
  if (stored == null) return positionFromProfile(profile, now);
  return positionFromWeek(stored, now);
}

/**
 * Whole days left in the member's current block. On-ramp training blocks
 * end one week earlier. The retest runs until a cycle restart is due:
 * calendar week 22 when the on-ramp retest moved up, calendar week 23
 * otherwise. Null on Week 0 and without a start date.
 */
export function daysLeftInBlock(
  programStartDate: string | null | undefined,
  pos: Pick<ProgramPosition, "week" | "block">,
  now: Date = new Date(),
  onRamp = false,
  retestFollowsShift: boolean = ONRAMP_RETEST_FOLLOWS_SHIFT,
): number | null {
  if (!programStartDate || pos.week === 0) return null;
  const start = new Date(programStartDate).getTime();
  if (isNaN(start)) return null;
  let endCalendarWeek: number | null = null;
  for (let cal = 0; cal <= 30; cal++) {
    const programWeek = onRamp
      ? onRampProgramWeek(cal, retestFollowsShift)
      : Math.min(22, cal);
    if (programWeek > pos.block.endWeek) {
      endCalendarWeek = cal;
      break;
    }
  }
  // Retest never produces a week past 22, so it runs until the calendar
  // week a cycle restart becomes due.
  const end = start + (endCalendarWeek ?? cycleRestartCalendarWeek(onRamp, retestFollowsShift)) * 7 * 24 * 60 * 60 * 1000;
  const days = Math.ceil((end - now.getTime()) / (24 * 60 * 60 * 1000));
  return days > 0 ? days : null;
}

/** Whole weeks since `programStartDate`, NOT capped at 22. Null without a valid date. */
export function rawProgramWeek(programStartDate?: string, now: Date = new Date()): number | null {
  if (!programStartDate) return null;
  const start = new Date(programStartDate);
  if (isNaN(start.getTime())) return null;
  return Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 7));
}

/** Where a new cycle starts: Push Week 1. Week 0 is a once-only starting line. */
export const CYCLE_RESTART_ABS_WEEK = 1;

/** Past Week 22: the cycle is over and waits for the restart to Week 1. */
export const CYCLE_DONE_WEEK = 23;

type CursorProfile = {
  programStartDate?: string | null;
  programCursorWeek?: number | null;
  assessmentCompleted?: boolean | null;
  onRamp?: boolean | null;
  trainingStatus?: string | null;
} | null | undefined;

/**
 * A stored place, or null when the profile has none (including a Week 0
 * stored on an on-ramp member — that is not a place).
 */
export function readableCursor(profile: CursorProfile): number | null {
  const stored = profile?.programCursorWeek;
  if (typeof stored !== "number" || !Number.isInteger(stored) || stored < 0 || stored > CYCLE_DONE_WEEK) {
    return null;
  }
  if (stored === 0 && isOnRamp(profile)) return null;
  if (stored === 0 && profile?.assessmentCompleted) return 1;
  return stored;
}

/**
 * C-progress (REVIEW.md): the absolute week the member is on.
 * A stored `programCursorWeek` decides. With none, an on-ramp member is
 * seeded from the shifted week (calendar week + 1, never Week 0) and then
 * the first week of that block. Everyone else is seeded from the first week
 * of the block the calendar week falls in. Week 0 stays Week 0 until the
 * assessment is done. The calendar never becomes place 23 for an on-ramp
 * member — that place means the retest is finished.
 */
export function cursorWeekFor(profile: CursorProfile, now: Date = new Date()): number {
  const stored = readableCursor(profile);
  if (stored != null) return stored;
  const raw = rawProgramWeek(profile?.programStartDate ?? undefined, now);
  if (isOnRamp(profile)) {
    const cal = raw == null ? 0 : Math.max(0, raw);
    return blockForWeek(onRampProgramWeek(cal)).startWeek;
  }
  if (raw != null && raw >= CYCLE_DONE_WEEK) return CYCLE_DONE_WEEK;
  let week = Math.max(0, raw ?? 0);
  if (week === 0) return profile?.assessmentCompleted ? 1 : 0;
  week = Math.min(22, week);
  return blockForWeek(week).startWeek;
}

/**
 * Home's new-cycle offer. No stored place: the calendar, including an
 * on-ramp member at calendar week 22. A stored place decides, and only 23
 * (the retest is finished) is due — the calendar must not skip unfinished
 * weeks. The caller still passes the calendar answer so the on-ramp flag
 * stays on that call.
 */
export function restartAskDue(profile: CursorProfile, calendarDue: boolean): boolean {
  const stored = readableCursor(profile);
  if (stored == null) return calendarDue;
  return stored >= CYCLE_DONE_WEEK;
}

/**
 * Calendar week when Home asks about a new cycle. An on-ramp member whose
 * retest moved up a week is asked the morning after that retest (calendar
 * week 22). Everyone else, including an on-ramp member whose retest stayed
 * on the original calendar, is asked at calendar week 23.
 */
export function cycleRestartCalendarWeek(
  onRamp = false,
  retestFollowsShift: boolean = ONRAMP_RETEST_FOLLOWS_SHIFT,
): number {
  return onRamp && retestFollowsShift ? 22 : 23;
}

/**
 * Past Week 22, the cycle is over. Derek, 2026-10-11: "week 23 [should]
 * default back to the beginning of the program with push week 1, only now all
 * the previous cycle's weights are saved to try and improve upon." Home asks
 * first. Only "Start Week 1" runs the same shelf-and-move as Change
 * (sessionArchive.ts) to absolute week 1, so last cycle's days move to
 * history instead of reading as this cycle's. On-ramp accounts are asked
 * one week earlier, right after their shifted retest.
 */
export function cycleRestartDue(
  programStartDate?: string,
  now: Date = new Date(),
  onRamp = false,
  retestFollowsShift: boolean = ONRAMP_RETEST_FOLLOWS_SHIFT,
): boolean {
  const w = rawProgramWeek(programStartDate, now);
  return w != null && w >= cycleRestartCalendarWeek(onRamp, retestFollowsShift);
}

/** Human label like "Push · Week 2 of 22" ("Assessment week" / "Retest week"
 * on Week 0 / Week 22). Built by programLabels. */
export function positionLabel(pos: ProgramPosition): string {
  return programPositionLabel(pos);
}
