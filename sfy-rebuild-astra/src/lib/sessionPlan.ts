// sessionPlan.ts — pure (server-safe) helpers to locate the right week/day inside
// Derek's curated block files, so the session engine reformats the EXACT authored
// session (no invention). Used by /api/session.

import { BLOCKS, positionFromWeek, type BlockKey } from "./program";
import { effectiveTimeTier, isOnRampBlock, onRampRequestFields, onRampSourceKey, type OnRampProfile } from "./onRamp";

export type Tier = "optimal" | "efficient";

/** Which embedded source key holds a block's sessions for a tier.
 * On-ramp members (audit item 23) get the on-ramp file for Push and Pull,
 * picked by equipment; every other block is unchanged for them. */
export function sourceKeyFor(
  blockKey: BlockKey,
  tier: Tier,
  opts?: { onRamp?: boolean; equipmentTier?: string | null }
): string | null {
  if (opts?.onRamp && isOnRampBlock(blockKey)) return onRampSourceKey(blockKey, opts.equipmentTier);
  if (blockKey === "push" || blockKey === "pull" || blockKey === "drive" || blockKey === "balance")
    return `${blockKey}_${tier}`;
  // Engine block serves the curated VO2 hybrid sessions (weeks 9–12). Single
  // authored tier (efficient) is served to both tiers. The old "engine_maintenance"
  // doc (VO2 upkeep during lifting blocks) is not a per-session source and produced
  // garbage in the tracker — do not point the Workout tab at it.
  if (blockKey === "engine") return "engine_efficient";
  if (blockKey === "assessment") return "assessment";
  if (blockKey === "retest") return "retest";
  return null;
}

/** Resolve a requested program week without advancing the saved cursor.
 * Week 13 retains its identity while drawing from Engine's fourth week.
 * Equipment stays available for downstream swaps. Skill is recorded separately. */
export function trackForWeek(profile: OnRampProfile, week: number, now: Date) {
  const position = positionFromWeek(week, now);
  const { block, weekInBlock } = position;
  const fields = onRampRequestFields(profile);
  const tier = effectiveTimeTier(profile, position.week);
  return {
    ...fields,
    tier,
    blockKey: block.key,
    week: position.week,
    weekInBlock,
    sourceKey: sourceKeyFor(block.key, tier, fields),
    sourceWeek: absWeekFor(block.key, weekInBlock),
  };
}

/** Authored week (0–22) for a block + week-in-block. */
export function absWeekFor(blockKey: BlockKey, weekInBlock: number): number {
  const b = BLOCKS.find((x) => x.key === blockKey);
  if (!b) return weekInBlock;
  if (blockKey === "assessment") return 0;
  if (blockKey === "retest") return 22;
  if (blockKey === "engine" && weekInBlock === 5) return b.endWeek;
  return b.startWeek + (weekInBlock - 1);
}

/** Extract the markdown section for a given absolute week. Robust to files where
 * the DAY headers also contain "WEEK n" (e.g. "### WEEK 18 — MONDAY") — we end the
 * section only at the next week header with a DIFFERENT number. */
export function sliceWeek(text: string, absWeek: number): string {
  // Week 13 is a buffer. Direct requests for it use the final authored
  // Engine week, never all four weeks. Keep unrelated documents untouched.
  if (absWeek === 13 && !/^#{1,4}[ \t]*WEEK[ \t]*13\b/im.test(text)) absWeek = 12;
  const startRe = new RegExp(`^#{1,4}\\s*WEEK\\s*${absWeek}\\b.*$`, "im");
  const m = text.match(startRe);
  if (!m || m.index == null) return text; // fall back to whole file
  const start = m.index;
  const headerEnd = start + m[0].length;

  const weekRe = /^#{1,4}\s*WEEK\s*(\d+)\b/im;
  let offset = 0;
  let end = text.length;
  while (true) {
    const rest = text.slice(headerEnd + offset);
    const nm = rest.match(weekRe);
    if (!nm || nm.index == null) break;
    const num = parseInt(nm[1], 10);
    if (num !== absWeek) {
      end = headerEnd + offset + nm.index;
      break;
    }
    offset += nm.index + nm[0].length; // same week number (a day header) — keep going
  }
  return text.slice(start, end);
}

export interface DayRef {
  id: number;
  label: string;
}

// A "day" header = a markdown header (## … ####) naming a weekday, "Day N", or
// "Session N". This works across the block files, which use different header levels.
const DAY_HEADER =
  /^#{2,4}\s+(.*(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Day\s*\d|Session\s*\d).*?)\s*$/i;

function dayHeaderLineIdxs(lines: string[]): number[] {
  const idxs: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(DAY_HEADER);
    if (!m) continue;
    if (/audit|summary|rotation|template|architecture/i.test(m[1])) continue;
    idxs.push(i);
  }
  return idxs;
}

/** List the training-day headers inside a week section. */
export function listDays(weekText: string): DayRef[] {
  const lines = weekText.split("\n");
  return dayHeaderLineIdxs(lines).map((i, id) => ({
    id,
    label: (lines[i].match(DAY_HEADER)?.[1] || `Day ${id + 1}`).replace(/[#*]/g, "").trim(),
  }));
}

/** Extract one day's markdown from a week section by its index in listDays.
 *
 * A day also ends at the next heading at its own level or above. The LAST day
 * of a week used to run to the end of the week's text, so it swallowed whatever
 * Derek wrote after it: Balance Efficient Week 4 Friday picked up "Superset
 * logic: alternating upper-unilateral + lower-unilateral" from the block's
 * design notes and served a card titled "lower-unilateral" (S6, Oct 4), and
 * Week 0 Friday picked up the assessment summary's list of tests and served
 * "Single-leg balance" twice. Sub-sections inside a day ("### A. Extended
 * Warmup" under "## SESSION 3") sit one level deeper, so they stay in. */
export function sliceDay(weekText: string, dayId: number): string {
  const lines = weekText.split("\n");
  const idxs = dayHeaderLineIdxs(lines);
  if (dayId < 0 || dayId >= idxs.length) return weekText;
  const start = idxs[dayId];
  let end = dayId + 1 < idxs.length ? idxs[dayId + 1] : lines.length;
  const level = (lines[start].match(/^#+/)?.[0].length ?? 4);
  for (let i = start + 1; i < end; i++) {
    const h = lines[i].match(/^(#{1,6})\s/);
    if (h && h[1].length <= level) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join("\n");
}
