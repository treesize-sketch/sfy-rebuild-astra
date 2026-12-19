// todayChrome.ts — Today glance copy (CLAUDE.md UI rule 2 / issue #66).
//
// Phone tell (Marcella): Today restamped the block name three times in one
// glance. The program chip carries neither the phase name, the tier word nor
// the week: "Your plan · 3 sessions a week" (Efficient) or "4 sessions a week"
// (Optimal). The absolute week ("Week 21 of 22") lives on the 22-week map only
// (wording sweep PR 2, 2026-10-11); S14 showed "Week 21" four times on Today.
//
// The phase name appears ONCE per glance, in the days-left pill ("1 day left
// in Balance"). The intro and same-phase NEXT UP don't repeat it. NEXT UP
// names the phase only when it is a different one (end-of-phase handoff).
// That name is new information.
//
// Week strings come from programLabels (the one builder of position text).

import { daysLeftInPhaseLabel, weekInPhaseLabel } from "./programLabels";
import type { BlockDef } from "./program";

/**
 * The phase-ring modal's one line. The number is the served day count.
 * Two sessions (on-ramp Push) says "both"; every other count keeps the
 * original "at least N" sentence.
 */
export function consistencyTip(sessionsPerWeek: number): string {
  const n = Math.max(1, Math.round(sessionsPerWeek) || 3);
  if (n === 2) {
    return "Aim for both sessions most weeks. That's the sweet spot for progress without burnout.";
  }
  return `Push for at least ${n} sessions most weeks. That's the sweet spot for progress without burnout.`;
}

export function programLine(timeTier: string, sessionsOverride?: number): string {
  // The beginner on-ramp (audit item 23) runs 2 sessions in Push, 3 in Pull.
  const sessions = sessionsOverride ?? (timeTier === "optimal" ? 4 : 3);
  return `Your plan · ${sessions} sessions a week`;
}

export function daysLeftLabel(days: number, block: Pick<BlockDef, "key" | "name">): string {
  return daysLeftInPhaseLabel(days, block);
}

export function blockIntroTitle(): string {
  return "The why";
}

// "New phase", not "New block · Week 2 of 4": NEXT UP on the same glance
// already says "Week 2 of 4", and a week label printed twice is the repeat
// the wording sweep removes. "New" alone needs its noun, so it's "phase".
export function blockIntroEyebrow(isFinalWeek: boolean): string {
  return isFinalWeek ? "Final week" : "New phase";
}

export function nextUpMeta(opts: {
  currentBlockName: string;
  nextBlockName: string;
  weekInBlock: number;
  weeksTotal: number;
}): string {
  const week = weekInPhaseLabel(opts.weekInBlock, opts.weeksTotal);
  if (opts.nextBlockName && opts.nextBlockName !== opts.currentBlockName) {
    return week ? `${opts.nextBlockName} · ${week}` : opts.nextBlockName;
  }
  return week;
}

export interface TodayGlance {
  daysLeft: string | null;
  program: string;
  introEyebrow: string | null;
  introTitle: string | null;
  nextUpMeta: string;
}

/** The four chrome strings a member sees in one Today glance. */
export function todayGlanceCopy(input: {
  blockName: string;
  /** The current phase's key; names the days-left pill's phase ("in retest week"). */
  blockKey?: BlockDef["key"];
  timeTier: string;
  /** Absolute program week, 0–22. Assessment is Week 0. */
  week: number;
  daysLeft: number | null;
  showIntro: boolean;
  isFinalWeek?: boolean;
  weekInBlock: number;
  nextBlockName: string;
  nextWeekInBlock: number;
  weeksTotal: number;
}): TodayGlance {
  return {
    daysLeft:
      input.daysLeft == null
        ? null
        : daysLeftLabel(input.daysLeft, { key: input.blockKey ?? "push", name: input.blockName }),
    program: programLine(input.timeTier),
    introEyebrow: input.showIntro
      ? blockIntroEyebrow(!!input.isFinalWeek)
      : null,
    introTitle: input.showIntro ? blockIntroTitle() : null,
    nextUpMeta: nextUpMeta({
      currentBlockName: input.blockName,
      nextBlockName: input.nextBlockName,
      weekInBlock: input.nextWeekInBlock,
      weeksTotal: input.weeksTotal,
    }),
  };
}

/** How many times `blockName` appears across the glance (title + meta). */
export function glanceNameHits(glance: TodayGlance, blockName: string): number {
  const blob = [
    glance.daysLeft,
    glance.program,
    glance.introEyebrow,
    glance.introTitle,
    glance.nextUpMeta,
  ]
    .filter(Boolean)
    .join("\n");
  if (!blockName) return 0;
  return blob.split(blockName).length - 1;
}
