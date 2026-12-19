// The session the Today coach note is about, rebuilt on the server.
//
// The note used to get only the block ("Push Block, Squat / Bench emphasis")
// and the server's weekday, so on a 3 sessions a week Lower Body Monday it
// wrote "focusing on squats and bench". The dashboard now sends its NEXT UP
// pointer; this module rebuilds that exact session the way the Workout tab
// does (/api/session's parse, then applyEquipmentTier) and never trusts lift
// names from the client. Anything invalid returns null and the brief falls
// back to the block-only prompt.

import { BLOCK_SOURCES } from "./blockData";
import { BLOCKS, type BlockKey } from "./program";
import { weeksInBlock } from "./progression";
import { absWeekFor, listDays, sliceDay, sliceWeek, sourceKeyFor, type DayRef, type Tier } from "./sessionPlan";
import { parseDay, liftCount } from "./parseSession";
import { buildEngineSession, listEngineDays } from "./engineSession";
import { applyEquipmentTier, type EquipmentTier } from "./equipmentTier";
import type { ClassicExercise } from "./classicSegments";
import { dayTitleForDisplay } from "./dashFree";
import { briefSessionId, type BriefSessionPointer } from "./todayBriefCache";

export interface BriefSession {
  id: string;
  pointer: BriefSessionPointer;
  /** Display title, the way the day list shows it ("Monday: Lower Body"). */
  title: string;
  /** Weekday from the day list label, or null when the label has none. */
  weekday: string | null;
  /** Movement names in session order, after the equipment swaps. */
  lifts: string[];
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LEADING_WEEKDAY = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;
// Slot rows whose real moves live in the cue (warm-up lists, a bare "Core").
const SLOT_NAME = /^(warm[- ]?up|core|cool[- ]?down|passive holds?|holds?|mobility|finisher)$/i;
const EQUIPMENT: readonly EquipmentTier[] = ["full_gym", "home_basic", "bodyweight"];

/** Validate the client's pointer. Integers only, inside the block's real range. */
export function parseSessionPointer(raw: unknown): BriefSessionPointer | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const block = BLOCKS.find((b) => b.key === r.blockKey);
  if (!block) return null;
  const w = r.weekInBlock;
  const d = r.dayId;
  if (typeof w !== "number" || !Number.isInteger(w) || w < 1 || w > weeksInBlock(block)) return null;
  if (typeof d !== "number" || !Number.isInteger(d) || d < 0 || d > 9) return null;
  return { blockKey: block.key, weekInBlock: w, dayId: d };
}

function weekdayOf(label: string): string | null {
  const m = dayTitleForDisplay(label).match(LEADING_WEEKDAY);
  return m ? m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() : null;
}

// A few authored names chain two moves with an arrow or a spaced dash
// ("Depth Jump \u2192 Broad Jump"). Spelled out here so neither reaches the
// prompt, where the model would copy it into the note.
function liftLabel(name: string): string {
  return name
    .replace(/\s*\u2192\s*/g, " then ")
    .replace(/\s+[\u2014\u2013-]\s+/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

function uniq(names: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const n of names.map(liftLabel).filter(Boolean)) {
    const k = n.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(n);
  }
  return out;
}

/**
 * Rebuild the NEXT UP session. `timeTier` and `equipmentTier` come from the
 * member's profile, the same inputs the Workout tab uses.
 */
export function resolveBriefSession(
  raw: unknown,
  opts: { timeTier?: unknown; equipmentTier?: unknown; onRamp?: boolean }
): BriefSession | null {
  const pointer = parseSessionPointer(raw);
  if (!pointer) return null;
  const tier: Tier = opts.timeTier === "optimal" ? "optimal" : "efficient";
  const equipment: EquipmentTier = EQUIPMENT.includes(opts.equipmentTier as EquipmentTier)
    ? (opts.equipmentTier as EquipmentTier)
    : "full_gym";
  const blockKey = pointer.blockKey as BlockKey;
  const absWeek = absWeekFor(blockKey, pointer.weekInBlock);

  let days: DayRef[];
  let title: string;
  let lifts: string[];
  if (blockKey === "engine") {
    days = listEngineDays(pointer.weekInBlock);
    const engine = days[pointer.dayId] ? buildEngineSession(pointer.weekInBlock, pointer.dayId) : null;
    if (!engine) return null;
    title = days[pointer.dayId].label;
    lifts = engine.segments.flatMap((s) =>
      s.kind === "exercises" ? s.exercises.map((e) => e.name) : s.kind === "superset" ? [s.a.name, s.b.name] : []
    );
  } else {
    const key = sourceKeyFor(blockKey, tier, { onRamp: !!opts.onRamp, equipmentTier: equipment });
    const text = key ? BLOCK_SOURCES[key] : undefined;
    if (!text) return null;
    const weekText = sliceWeek(text, absWeek);
    days = listDays(weekText);
    if (!days[pointer.dayId]) return null;
    const parsed = parseDay(sliceDay(weekText, pointer.dayId));
    // Same bar as /api/session: below three lifts the Workout tab asks the
    // model to reformat the day, so there is no deterministic list to pass.
    if (liftCount(parsed) < 3) return null;
    const classic: ClassicExercise[] = parsed.exercises.map((e) => ({
      name: e.name,
      role: e.role,
      rest: e.rest,
      coachingCue: e.cue,
      prTracked: e.prTracked,
      sets: [{ targetReps: Math.max(1, e.reps), repsText: e.repsText || "", weight: "", actualReps: "", completed: false }],
    }));
    title = parsed.title || days[pointer.dayId].label;
    lifts = applyEquipmentTier(classic, equipment)
      .exercises.filter((e) => e.role !== "warmup" && e.role !== "cooldown")
      .map((e) => e.name);
  }
  lifts = uniq(lifts).filter((n) => !SLOT_NAME.test(n));
  if (!lifts.length) return null;
  return {
    id: briefSessionId(pointer, tier, equipment),
    pointer,
    title: dayTitleForDisplay(title),
    weekday: weekdayOf(days[pointer.dayId].label) ?? weekdayOf(title),
    lifts,
  };
}

/** The member's weekday in their own time zone; the server clock if the zone is
 * missing or not a real IANA zone. */
export function weekdayFor(timeZone: unknown, now: Date = new Date()): string {
  if (typeof timeZone === "string" && timeZone.length <= 64 && /^[A-Za-z0-9_+\-/]+$/.test(timeZone)) {
    try {
      return new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone }).format(now);
    } catch {}
  }
  return WEEKDAYS[now.getDay()];
}

// Lift names the model reaches for from the block theme or the method canon.
// `stem` decides whether the session already has that lift. Words that are
// also everyday English ("clean", "dips", "rows") are left out on purpose.
const KNOWN_LIFTS: { re: RegExp; stem: RegExp }[] = [
  { re: /\bbench(?:\s+press(?:es)?)?\b/i, stem: /bench/i },
  { re: /\bdeadlifts?\b/i, stem: /deadlift|\bRDL\b|romanian/i },
  { re: /\bRDLs?\b/i, stem: /\bRDL\b|romanian/i },
  { re: /\bsquats?\b/i, stem: /squat/i },
  { re: /\b(?:overhead|military|shoulder) press(?:es)?\b|\bOHP\b/i, stem: /overhead press|military press|shoulder press|\bOHP\b|arnold press/i },
  { re: /\bpush press\b/i, stem: /push press/i },
  { re: /\bpull-?ups?\b/i, stem: /pull-?up/i },
  { re: /\bchin-?ups?\b/i, stem: /chin-?up/i },
  { re: /\bhip thrusts?\b/i, stem: /hip thrust/i },
  { re: /\bsnatch(?:es)?\b/i, stem: /snatch/i },
  { re: /\blunges?\b/i, stem: /lunge/i },
  { re: /\bpush-?ups?\b/i, stem: /push-?up/i },
];

/** Known lift names in `text` that the session does not contain. */
export function offSessionLifts(text: string, lifts: readonly string[]): string[] {
  if (!text) return [];
  const out: string[] = [];
  for (const { re, stem } of KNOWN_LIFTS) {
    const hit = text.match(re);
    if (hit && !lifts.some((l) => stem.test(l))) out.push(hit[0]);
  }
  return out;
}

/** Drop the sentences that name a lift outside the session. If that would
 * leave nothing, the text comes back unchanged. */
export function dropOffSessionLiftSentences(text: string, lifts: readonly string[]): string {
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];
  const kept = sentences.filter((s) => offSessionLifts(s, lifts).length === 0);
  const out = kept.join("").trim();
  return out || text;
}
