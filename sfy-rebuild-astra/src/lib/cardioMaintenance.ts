// cardioMaintenance.ts — the cardio the program has always prescribed and the
// app has never delivered.
//
// WHY THIS EXISTS (Derek, 2026-08-03): "if you look at the training KB we should
// be having maintenance cardio during all the non-engine blocks, but it's not
// specifically listed."
//
// He is right, and it is a fidelity gap rather than a feature request. Every
// layer of the canon already states the requirement:
//   • Training KB §12.2 + the §14 summary — "Weekly cardio minimum: 1 HIIT
//     (~20 min) + 1 LISS (30 min, recommended)."
//   • GEMINI.md §2 hard rule 7, and canon.ts CANON_METHOD, both repeat it.
//   • `vo2_maintenance_integration.md` — Derek's own curated protocol document —
//     specifies the whole thing down to the interval structure.
// The Workout tab serves lifting days only, so a member following the app
// literally has been getting three-quarters of the "Faster" pillar.
//
// EVERYTHING IN THIS FILE IS COPIED FROM `vo2_maintenance_integration.md`.
// Nothing is invented. If the protocol changes, change that file and this one
// together (same rule as adjustPlaybook.ts ↔ ADJUSTMENT_PLAYBOOK.md).
//
// ---------------------------------------------------------------------------
// TWO CALLS THAT ARE MINE, NOT DEREK'S — flagged in BRAIN_DUMP_2026-08-03.md
// ---------------------------------------------------------------------------
// 1. NUDGE, NOT FORCE. Derek asked whether to insert cardio into the "today's
//    workout" lineup. The protocol doc's own implementation note #1 answers it:
//    "HIIT is STANDALONE — never inside a lifting session… Adding intervals
//    would break the Efficient tier promise AND reduce interval quality due to
//    fatigue." So cardio is surfaced as its own card with its own session, and
//    the nudge escalates in tone across the week — it never rewrites a lift day.
// 2. THE BLOCK MAPPING. The protocol doc numbers its blocks 1–4 assuming the
//    VO2 block comes first; the app's cycle is Push → Pull → Engine → Drive →
//    Balance. Mapped by the lifts the doc names, which match exactly:
//    doc Block 1 (Squat/Bench)=push · 2 (Deadlift/Pull-Up)=pull ·
//    3 (OHP/Hip Thrust)=drive · 4 (Unilateral/Balance)=balance.
//
// Dependency-free (no Firebase, no React) so pure tests can import it.

import { rawProgramWeek, type BlockKey } from "./program";
import { onRampProgramWeek } from "./onRamp";

export type CardioKind = "hiit" | "liss";

// ---------------------------------------------------------------------------
// The HIIT protocol rotation — doc "4-Week Rotation (repeats for each lifting
// block)". Keyed by week-in-block, which is exactly how the doc keys it
// ("the user doesn't need to track where they are in the rotation — it's always
// tied to the lifting block week number").
// ---------------------------------------------------------------------------

export interface HiitProtocol {
  id: "tempo" | "norwegian" | "bangsbo" | "benchmark";
  name: string;
  /** Whole-session minutes including warmup, walk-down and box breathing. */
  minutes: number;
  /** One-line prescription, in the member's language. */
  prescription: string;
  /** Why this protocol, this week — the doc's own rationale, said plainly. */
  why: string;
  /** Modality restriction, when the doc states one. */
  modalityNote?: string;
  /** Minutes of easy warm-up before the hard part (doc: 3, or 5 for the test). */
  warmupMin?: number;
  /** The hard part as a step, when it differs from `prescription` (the
   * benchmark's prescription carries its own warm-up and "same machine" rule,
   * which the step list and the machine note already say). */
  main?: string;
}

const HIIT_ROTATION: Record<number, HiitProtocol> = {
  1: {
    id: "tempo",
    name: "Tempo intervals",
    minutes: 20,
    prescription: "3 minutes hard (comfortably hard, RPE 7), 2 minutes easy. 4 rounds.",
    why: "Intro week is deliberately light on the bar, so it's light here too. Find your rhythm; don't hunt your limit.",
  },
  2: {
    id: "norwegian",
    name: "Norwegian 4×4",
    minutes: 21,
    prescription: "4 minutes hard (RPE 8 to 9), 3 minutes easy. 3 rounds.",
    why: "The gold-standard protocol for holding onto aerobic fitness. Three rounds is enough to maintain without eating into your lifting recovery.",
  },
  3: {
    id: "bangsbo",
    name: "30-20-10",
    minutes: 16,
    prescription: "30s easy, 20s moderate, then 10s all-out. 5 rounds, then 2 minutes rest. Do that 3 times.",
    why: "Only ten seconds of true sprinting per minute, which makes it the most doable hard session there is, and it works a different gear than the 4×4.",
  },
  4: {
    id: "benchmark",
    name: "Benchmark test",
    minutes: 25,
    prescription: "Same test, same machine, every time: 12 minutes for max distance, or a 20-minute time trial. Warm up 5 minutes, start at 85%, build to 90% by minute 4, finish at max.",
    why: "Peak week tests your lifts, so it tests your engine too. This is the number that tells us whether your maintenance is actually working.",
    modalityNote: "Use the same machine and the same test every time, or the comparison means nothing.",
    warmupMin: 5,
    main: "12 minutes for max distance, or a 20-minute time trial. Start at 85%, build to 90% by minute 4, finish at max.",
  },
};

/**
 * The hard session as steps, for the card's open panel. One list, nothing said
 * twice (S15, Sep 29: the panel repeated the protocol name, its prescription
 * and the scheduling note, and told a benchmark week to do "the intervals
 * above" when there were none).
 */
export function hiitSteps(p: HiitProtocol): string[] {
  const isTest = p.id === "benchmark";
  return [
    `${p.warmupMin ?? 3} minutes easy to warm up.`,
    `${isTest ? "The test" : "The intervals"}: ${p.main ?? p.prescription}`,
    "2 minutes walking it down.",
    "3 minutes box breathing: in 4, hold 4, out 4, hold 4.",
  ];
}

// The doc's Tabata caveat, kept where the modality choice is made.
export const HIIT_MODALITIES = [
  "Bike (stationary or outdoor)",
  "Rower",
  "Treadmill or outdoor run",
  "Elliptical",
  "Ski erg",
  "Swimming",
] as const;

/** Doc: "LISS is PERMISSION to move, not a prescription." */
export const LISS_ACTIVITIES = [
  "Walking",
  "Rucking (a weighted vest or a loaded backpack)",
  "Swimming",
  "Cycling",
  "Hiking",
  "Dancing",
  "Pick-up sport",
  "Yoga flow",
] as const;

export const LISS_SESSION = {
  name: "Fun movement",
  minutes: 35,
  prescription: "30 to 45 minutes at a pace where you could hold a conversation.",
  why: "This is your fun movement time, not a workout. It builds the aerobic base that makes the hard session work, and it helps you recover from lifting rather than adding to the pile.",
} as const;

/** Blocks that carry a maintenance-cardio prescription.
 * Engine is excluded because during Engine cardio IS the program (KB §5.3);
 * assessment and retest weeks are measurement weeks, not training weeks. */
const MAINTENANCE_BLOCKS: readonly BlockKey[] = ["push", "pull", "drive", "balance"];

export function blockNeedsMaintenanceCardio(block: BlockKey): boolean {
  return MAINTENANCE_BLOCKS.includes(block);
}

/** The HIIT protocol for a given week inside a lifting block. */
export function hiitProtocolFor(weekInBlock: number): HiitProtocol {
  const wk = Math.min(4, Math.max(1, Math.round(weekInBlock) || 1));
  return HIIT_ROTATION[wk];
}

/** Doc "Integration Notes by Lifting Block" — scheduling advice, per block. */
const BLOCK_SCHEDULING: Partial<Record<BlockKey, string>> = {
  push: "Put it on a Tuesday or Thursday. After Monday's squats, the bike or rower will feel better than running.",
  pull: "Put it on a Tuesday or Thursday and, if you can, the day BEFORE deadlifts rather than the day after. Deadlift recovery is the demanding one.",
  drive: "Tuesday or Thursday. Overhead press and hip thrust ask less of your nervous system than squats and deadlifts, so this should feel easier during Drive.",
  balance: "Tuesday or Thursday. Single-leg work tires your whole body less than two-leg lifting, so the hard session should feel easiest during Balance.",
};

export function schedulingNoteFor(block: BlockKey): string | null {
  return BLOCK_SCHEDULING[block] ?? null;
}

// ---------------------------------------------------------------------------
// Weekly status
// ---------------------------------------------------------------------------

/** One completed cardio session. */
export interface CardioEntry {
  kind: CardioKind;
  /** Local date, YYYY-MM-DD. */
  date: string;
  /** Protocol id for HIIT sessions; free text (the activity) for LISS. */
  what?: string;
  /** Program week this session counted for. Entries logged before the
   * interval slot shipped have none. A regular member's untagged entry
   * still counts for the calendar week it was logged. An on-ramp member's
   * untagged entry counts for the shifted program week (calendar week + 1),
   * never the raw calendar week. */
  absWeek?: number;
}

export type CardioUrgency = "none" | "available" | "due" | "overdue";

export interface CardioStatus {
  /** Does this member's current block prescribe maintenance cardio at all? */
  applies: boolean;
  hiitDone: boolean;
  lissDone: boolean;
  /** What to offer next — the one thing, never two. */
  next: CardioKind | null;
  urgency: CardioUrgency;
  /** Days left in the training week (Mon–Sun), including today. */
  daysLeft: number;
  /** The HIIT protocol for this week, whether or not it's been done. */
  protocol: HiitProtocol;
  /** Beginner on-ramp Push and Pull: the easy walk is the whole ask.
   * Intervals are the main program's maintenance dose, and these weeks
   * are 30-minute full-body sessions. Drive and later stay on the rotation. */
  lissOnly: boolean;
  /** The interval session is already in Next Up, so this card offers only
   * the easy walk. The walk does not count as the hard session. */
  walkOnly?: boolean;
}

/** Monday-start week key (YYYY-MM-DD of that week's Monday), local time. */
export function weekKey(d: Date = new Date()): string {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  // getDay(): 0=Sun … 6=Sat. Monday-start → Sunday is day 7 of the PREVIOUS week.
  const offset = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - offset);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

/** Days remaining in the Mon–Sun week, counting today. Monday = 7, Sunday = 1. */
export function daysLeftInWeek(d: Date = new Date()): number {
  return 7 - ((d.getDay() + 6) % 7);
}

/**
 * Where the member stands this week.
 *
 * `entries` should already be filtered to the current week (see cardioLog.ts),
 * but this function re-filters defensively so a stale cache can't mark a session
 * done forever.
 */
export function cardioStatus(input: {
  block: BlockKey;
  weekInBlock: number;
  entries: readonly CardioEntry[];
  now?: Date;
  /** Beginner on-ramp member. Push and Pull then prescribe the easy walk
   * instead of the HIIT rotation. Unset is the regular program. */
  onRamp?: boolean;
  /** Intervals are already in Next Up. Offer only the easy walk, and do
   * not mark the hard session done because of that. */
  walkOnly?: boolean;
}): CardioStatus {
  const now = input.now ?? new Date();
  const wk = weekKey(now);
  const protocol = hiitProtocolFor(input.weekInBlock);
  const applies = blockNeedsMaintenanceCardio(input.block);
  const lissOnly = !!input.onRamp && (input.block === "push" || input.block === "pull");

  const thisWeek = input.entries.filter((e) => e && e.date && weekKey(new Date(e.date + "T00:00:00")) === wk);
  const hiitDone = thisWeek.some((e) => e.kind === "hiit");
  const lissDone = thisWeek.some((e) => e.kind === "liss");
  const daysLeft = daysLeftInWeek(now);

  if (!applies) {
    return { applies: false, hiitDone, lissDone, next: null, urgency: "none", daysLeft, protocol, lissOnly: false };
  }

  // Intervals are already in Next Up. The on-ramp walk line belongs only to
  // an on-ramp member. A regular member's card would repeat that line under
  // the interval session, so the card stays hidden.
  if (input.walkOnly) {
    if (!input.onRamp) {
      return { applies: false, hiitDone, lissDone, next: null, urgency: "none", daysLeft, protocol, lissOnly: false };
    }
    const next: CardioKind | null = lissDone ? null : "liss";
    return {
      applies: true,
      hiitDone,
      lissDone,
      next,
      urgency: next ? "available" : "none",
      daysLeft,
      protocol,
      lissOnly: false,
      walkOnly: true,
    };
  }

  if (lissOnly) {
    const next: CardioKind | null = lissDone ? null : "liss";
    return {
      applies: true,
      hiitDone,
      lissDone,
      next,
      urgency: next ? "available" : "none",
      daysLeft,
      protocol,
      lissOnly: true,
    };
  }

  // HIIT is the minimum and comes first; LISS is "recommended", so it is offered
  // but never allowed to generate urgency. (KB §12.2: HIIT minimum, LISS optional
  // but recommended.) Nagging someone about their optional fun walk is exactly
  // the grindy voice the method disowns.
  const next: CardioKind | null = !hiitDone ? "hiit" : !lissDone ? "liss" : null;

  let urgency: CardioUrgency = "none";
  if (next === "hiit") {
    urgency = daysLeft <= 1 ? "overdue" : daysLeft <= 3 ? "due" : "available";
  } else if (next === "liss") {
    urgency = "available";
  }

  return { applies, hiitDone, lissDone, next, urgency, daysLeft, protocol, lissOnly: false };
}

// ---------------------------------------------------------------------------
// Copy — deterministic, so the nudge exists even when a generative call fails.
// ---------------------------------------------------------------------------

export interface CardioNudge {
  title: string;
  text: string;
  cta: string;
  kind: CardioKind;
}

export function cardioNudge(status: CardioStatus, block: BlockKey): CardioNudge | null {
  if (!status.applies || !status.next) return null;

  if (status.next === "liss") {
    if (status.lissOnly || status.walkOnly) {
      return {
        kind: "liss",
        title: "Easy walk this week",
        text: "Take a 30-minute walk, ride, or swim at a pace where you could still talk. That's the cardio for these weeks.",
        cta: "Log the walk",
      };
    }
    return {
      kind: "liss",
      title: "Fun movement",
      text: "Hard session's done for the week. Take a 30-minute walk, ride, or swim at a pace where you could still talk. It's what makes the hard one work.",
      cta: "Log fun movement",
    };
  }

  const p = status.protocol;
  const sched = schedulingNoteFor(block);

  if (status.urgency === "overdue") {
    return {
      kind: "hiit",
      title: "Last call this week",
      text: `${p.minutes} minutes of ${p.name.toLowerCase()} is the only cardio the week asks for, and it's the piece that fades fastest if you skip it. ${p.prescription}`,
      cta: `Do it · ${p.minutes} min`,
    };
  }
  if (status.urgency === "due") {
    return {
      kind: "hiit",
      title: `${p.name} this week`,
      text: `${p.prescription} About ${p.minutes} minutes, on its own, not tacked onto a lifting day.`,
      cta: `Start · ${p.minutes} min`,
    };
  }
  return {
    kind: "hiit",
    title: `${p.name} this week`,
    text: `${p.why}${sched ? ` ${sched}` : ""}`,
    cta: `Start · ${p.minutes} min`,
  };
}

/**
 * The block injected into Spotter's prompts so the coach knows the same thing
 * the card knows — and stops writing weeks that quietly omit cardio.
 * Returns "" when the block carries no prescription.
 */
export function cardioCoachBlock(input: { status: CardioStatus; block: BlockKey }): string {
  const { status, block } = input;
  if (!status.applies) {
    return block === "engine"
      ? `CARDIO: this member is in the Engine block — cardio IS their program right now. Do not prescribe extra maintenance sessions on top.`
      : "";
  }

  if (status.lissOnly) {
    const lines = [
      `CARDIO THIS WEEK (beginner on-ramp: the easy walk is the whole ask):`,
      `- ONE easy session of about 30 minutes at a talking pace: a walk, an easy ride, or a swim.`,
      `- No hard session and no intervals during the on-ramp. Do not assign a tempo session, a 4×4, or a benchmark.`,
      status.lissDone ? `- The easy walk is already logged this week.` : `- Nothing logged yet this week.`,
      `- ${status.daysLeft} day${status.daysLeft === 1 ? "" : "s"} left in the week.`,
      status.next
        ? `- ACTION: if you mention cardio, mention the easy walk ONCE, as permission. Never prescribe intervals.`
        : `- ACTION: the walk is done. Say so if cardio comes up; ask for nothing more this week.`,
    ];
    return lines.join("\n");
  }

  const p = status.protocol;
  const done = [status.hiitDone ? "the hard session" : null, status.lissDone ? "their fun movement" : null].filter(Boolean);

  const lines = [
    `CARDIO THIS WEEK (from Derek's maintenance protocol — deliver it, don't redesign it):`,
    `- The week asks for ONE hard session (${p.name}: ${p.prescription} ~${p.minutes} min) plus ONE easy fun-movement session of 30–45 min.`,
    `- The hard session is STANDALONE. Never fold intervals into a lifting session and never tell them to add cardio to the end of a lift day.`,
    done.length ? `- Already done this week: ${done.join(" and ")}.` : `- Nothing logged yet this week.`,
    `- ${status.daysLeft} day${status.daysLeft === 1 ? "" : "s"} left in the week.`,
  ];

  if (status.next === "hiit" && (status.urgency === "due" || status.urgency === "overdue")) {
    lines.push(
      `- ACTION: work the hard session into today's brief as a real assignment — inside the existing "Today" block, in one sentence, naming the protocol. Do not add an extra block. If today is a lifting day, offer it for the next non-lifting day rather than stacking the two.`
    );
  } else if (status.next === "liss") {
    lines.push(
      `- ACTION: the hard session is done. If you mention cardio at all, mention the fun movement ONCE, framed as permission rather than homework. Never nag about it — it is recommended, not required.`
    );
  } else if (!status.next) {
    lines.push(`- ACTION: both are done. Say so with real credit if cardio comes up; ask for nothing more this week.`);
  }

  const sched = schedulingNoteFor(block);
  if (sched) lines.push(`- Scheduling note for this block: ${sched}`);

  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// C-progress (REVIEW.md, Derek 2026-10-20): once the week's lifts are done,
// the interval session takes Next Up until it is logged or skipped. LISS
// never takes that slot. On-ramp Push and Pull stay walk-only; Drive still
// owes the intervals.
// ---------------------------------------------------------------------------

/**
 * Program week an untagged log belongs to. On-ramp logs use the shifted
 * week (calendar week + 1). Everyone else keeps the Monday calendar week
 * they were logged in, compared by the caller.
 */
function onRampWeekOfUntagged(programStartDate: string, date: string): number | null {
  const at = new Date(`${date}T12:00:00Z`);
  if (isNaN(at.getTime())) return null;
  const raw = rawProgramWeek(programStartDate, at);
  if (raw == null) return null;
  return onRampProgramWeek(Math.max(0, raw));
}

function hiitCountsForWeek(
  entry: CardioEntry,
  week: number,
  input: { onRamp?: boolean; programStartDate?: string | null; now?: Date }
): boolean {
  if (entry?.kind !== "hiit") return false;
  if (typeof entry.absWeek === "number") return entry.absWeek === week;
  if (!entry.date) return false;
  if (input.onRamp && input.programStartDate) {
    return onRampWeekOfUntagged(input.programStartDate, entry.date) === week;
  }
  const wk = weekKey(input.now ?? new Date());
  return weekKey(new Date(entry.date + "T00:00:00")) === wk;
}

/**
 * The program week whose interval session Next Up should show, or null.
 * Owed when the last finished lifting week is behind Next Up, that week
 * asks for intervals, and no interval session was logged for it or skipped.
 */
export function owedIntervalWeek(input: {
  /** Absolute week of the last finished lifting day that counted. */
  lastFinishedWeek: number | null;
  /** Absolute week of Next Up's lifting day. */
  pointerWeek: number | null;
  /** Block of `lastFinishedWeek`. */
  lastBlock: BlockKey | null;
  entries: readonly CardioEntry[];
  skippedWeeks: readonly number[];
  onRamp?: boolean;
  /** Needed so an untagged on-ramp log maps to the shifted program week. */
  programStartDate?: string | null;
  now?: Date;
}): number | null {
  const L = input.lastFinishedWeek;
  if (L == null || input.pointerWeek == null || input.lastBlock == null) return null;
  if (input.pointerWeek <= L) return null;
  if (!blockNeedsMaintenanceCardio(input.lastBlock)) return null;
  if (input.onRamp && (input.lastBlock === "push" || input.lastBlock === "pull")) return null;
  if (input.skippedWeeks.includes(L)) return null;
  const logged = input.entries.some((e) => hiitCountsForWeek(e, L, input));
  return logged ? null : L;
}

/**
 * Week to store as the member's place. While intervals are still owed,
 * that week stays the place. Saving the next lifting week hides the
 * finished days under the cursor floor and the interval slot vanishes
 * on the next open.
 */
export function placeWhileOwed(placeAbsWeek: number, owed: number | null): number {
  return owed != null ? owed : placeAbsWeek;
}
