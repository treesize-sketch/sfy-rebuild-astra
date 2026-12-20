// phaseRing.ts — the Home "This phase" ring.
//
// The ring used to stay on a dash, and its modal could not open, whenever the
// grid was never built. That happened for every account in Week 0: Home
// returned before the grid, because Assessment is not a lifting phase.
// The same blank showed up for active accounts when that lookup came back
// empty (a Week 0 read, or an on-ramp member whose calendar week had shifted).
//
// The ring describes the phase they are training. Week 0 describes Push,
// the phase they start, so a day logged from the Week 0 train door counts.
// On-ramp Push is 2 days × 4 weeks. Nothing here is invented: day counts
// are the served schedule (onRamp.ts / the tier), and a cell is complete
// only when that session id is finished.

import { BLOCKS, type BlockKey } from "./program";
import { weeksInBlock } from "./progression";
import { isOnRampBlock, onRampSessionsPerWeek } from "./onRamp";
import { absWeekFor } from "./sessionPlan";
import { blockDayStatus, historyCoversSession, type BlockDayCellStatus } from "./sessionArchive";

export type PhaseRingStatus = BlockDayCellStatus;

export interface PhaseRingCell {
  label: string;
  status: PhaseRingStatus;
}

export interface PhaseRingModel {
  /** "3/12". Never a dash. */
  value: string;
  done: number;
  total: number;
  /** The modal can open. False only when there is no phase to describe. */
  openable: boolean;
  grid: { week: number; cells: PhaseRingCell[] }[];
}

/**
 * Which phase the ring counts. Assessment (program week 0) has no lifting
 * grid, so the lookup that used it returned nothing. Push is the phase
 * they start.
 */
export function phaseRingBlock(input: { week: number; blockKey: BlockKey }): BlockKey {
  if (input.week === 0 || input.blockKey === "assessment") return "push";
  return input.blockKey;
}

/** Sessions in one week of the phase the ring is counting. */
export function phaseSessionsPerWeek(
  blockKey: BlockKey,
  tier: "efficient" | "optimal",
  onRamp: boolean,
): number {
  if (onRamp && isOnRampBlock(blockKey)) return onRampSessionsPerWeek(blockKey);
  if (blockKey === "engine") return 3;
  if (blockKey === "retest") return 4;
  return tier === "optimal" ? 4 : 3;
}

const DAY_LETTERS: Record<number, string[]> = {
  2: ["M", "Th"],
  3: ["M", "W", "F"],
  4: ["M", "T", "Th", "Sa"],
};

export function buildPhaseRing(input: {
  week: number;
  blockKey: BlockKey;
  onRamp: boolean;
  tier: "efficient" | "optimal";
  finishedIds?: ReadonlySet<string>;
  startedIds?: ReadonlySet<string>;
  shelvedIds?: readonly string[];
  /** Weekday letters from the served week, when Home has them. */
  dayLabels?: readonly string[];
}): PhaseRingModel {
  const scope = phaseRingBlock({ week: input.week, blockKey: input.blockKey });
  const block = BLOCKS.find((b) => b.key === scope);
  if (!block) return { value: "0/0", done: 0, total: 0, openable: false, grid: [] };

  const perWeek = phaseSessionsPerWeek(scope, input.tier, input.onRamp);
  const labels =
    input.dayLabels && input.dayLabels.length === perWeek
      ? input.dayLabels
      : (DAY_LETTERS[perWeek] ?? Array.from({ length: perWeek }, (_, i) => String(i + 1)));
  const finished = input.finishedIds ?? new Set<string>();
  const started = input.startedIds ?? new Set<string>();
  const shelved = input.shelvedIds ?? [];

  const grid: PhaseRingModel["grid"] = [];
  let done = 0;
  let total = 0;
  for (let w = 1; w <= weeksInBlock(block); w++) {
    const absWeek = absWeekFor(scope, w);
    const cells: PhaseRingCell[] = [];
    for (let d = 0; d < perWeek; d++) {
      total++;
      const cellId = `week${absWeek}_${scope}_d${d}`;
      const complete = finished.has(cellId);
      if (complete) done++;
      cells.push({
        label: labels[d] ?? String(d + 1),
        status: blockDayStatus({
          complete,
          started: started.has(cellId),
          absWeek,
          calendarWeek: input.week,
          shelved: historyCoversSession(shelved, cellId),
        }),
      });
    }
    grid.push({ week: w, cells });
  }

  return {
    value: `${done}/${total}`,
    done,
    total,
    openable: total > 0,
    grid,
  };
}
