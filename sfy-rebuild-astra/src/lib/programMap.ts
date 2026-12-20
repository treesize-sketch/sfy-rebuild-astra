// programMap.ts — the in-app 22-week fill map.
//
// Home already owns program position. This is the whole cycle, not the
// current-block consistency modal. Weeks fill from the same session ids
// (`week{abs}_{block}_d{n}`, finished vs started). Past weeks with nothing
// logged are "open": muted, never a skipped alarm. Week 13 is the unprogrammed
// flex week and is never treated as a miss.

import type { BlockKey } from "./program";
import { programWeekLabel } from "./programLabels";

export type MapWeekStatus = "complete" | "in_progress" | "upcoming" | "open";

export interface MapWeek {
  absWeek: number;
  blockKey: BlockKey | "flex";
  status: MapWeekStatus;
  finished: number;
  expected: number;
}

export interface MapRow {
  key: string;
  label: string;
  weeks: MapWeek[];
}

export interface ProgramMapModel {
  rows: MapRow[];
  weeks: MapWeek[];
  currentWeek: number;
  completeWeeks: number;
  title: string;
  line: string;
}

const ROWS: { key: string; label: string; blockKey: BlockKey | "flex"; from: number; to: number }[] = [
  { key: "assessment", label: "Start", blockKey: "assessment", from: 0, to: 0 },
  { key: "push", label: "Push", blockKey: "push", from: 1, to: 4 },
  { key: "pull", label: "Pull", blockKey: "pull", from: 5, to: 8 },
  { key: "engine", label: "Engine", blockKey: "engine", from: 9, to: 12 },
  { key: "flex", label: "Flex", blockKey: "flex", from: 13, to: 13 },
  { key: "drive", label: "Drive", blockKey: "drive", from: 14, to: 17 },
  { key: "balance", label: "Balance", blockKey: "balance", from: 18, to: 21 },
  { key: "retest", label: "Retest", blockKey: "retest", from: 22, to: 22 },
];

/** Sessions that close a week. Engine, assessment, and retest are authored at 3. */
export function mapDaysPerWeek(blockKey: BlockKey, tier: "optimal" | "efficient"): number {
  if (blockKey === "engine" || blockKey === "assessment" || blockKey === "retest") return 3;
  return tier === "optimal" ? 4 : 3;
}

function sessionId(absWeek: number, blockKey: BlockKey, day: number): string {
  return `week${absWeek}_${blockKey}_d${day}`;
}

function mapLine(currentWeek: number, completeWeeks: number): string {
  const weekBit = programWeekLabel(currentWeek);
  if (completeWeeks > 0) {
    const filled = completeWeeks === 1 ? "1 week filled in" : `${completeWeeks} weeks filled in`;
    return `${filled}. ${weekBit}.`;
  }
  return `${weekBit}. Fill it in as you go.`;
}

export function buildProgramMap(input: {
  currentWeek: number;
  tier: "optimal" | "efficient";
  daysForWeek?: (week:number,block:BlockKey)=>number;
  tierForWeek?: (week: number) => "optimal" | "efficient";
  finishedIds: ReadonlySet<string>;
  startedIds?: ReadonlySet<string>;
}): ProgramMapModel {
  const currentWeek = Math.max(0, Math.min(22, Math.floor(input.currentWeek)));
  const started = input.startedIds ?? new Set<string>();
  const weeks: MapWeek[] = [];

  for (const row of ROWS) {
    for (let w = row.from; w <= row.to; w++) {
      if (row.blockKey === "flex") {
        const status: MapWeekStatus =
          currentWeek === 13 ? "in_progress" : currentWeek > 13 ? "open" : "upcoming";
        weeks.push({ absWeek: 13, blockKey: "flex", status, finished: 0, expected: 0 });
        continue;
      }
      const expected = input.daysForWeek?.(w,row.blockKey) ?? mapDaysPerWeek(row.blockKey, input.tierForWeek?.(w) ?? input.tier);
      let finished = 0;
      let touched = 0;
      for (let d = 0; d < expected; d++) {
        const id = sessionId(w, row.blockKey, d);
        if (input.finishedIds.has(id)) {
          finished++;
          touched++;
        } else if (started.has(id)) {
          touched++;
        }
      }
      let status: MapWeekStatus;
      if (expected > 0 && finished >= expected) status = "complete";
      else if (w === currentWeek || touched > 0) status = "in_progress";
      else if (w < currentWeek) status = "open";
      else status = "upcoming";
      weeks.push({ absWeek: w, blockKey: row.blockKey, status, finished, expected });
    }
  }

  const completeWeeks = weeks.filter((w) => w.status === "complete").length;
  const rows: MapRow[] = ROWS.map((def) => ({
    key: def.key,
    label: def.label,
    weeks: weeks.filter((w) => w.absWeek >= def.from && w.absWeek <= def.to),
  }));

  return {
    rows,
    weeks,
    currentWeek,
    completeWeeks,
    title: "22-week map",
    line: mapLine(currentWeek, completeWeeks),
  };
}
