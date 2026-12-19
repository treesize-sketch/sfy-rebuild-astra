// Sessions for the public /week1 page (public/week1/index.html).
// Built from BLOCK_SOURCES through sliceWeek / listDays / parseDay.
// The page embeds the JSON this module returns. week1Page.test.ts fails
// if that embed drifts from this function.
//
// Push Week 1 only. Starting out is the on-ramp (gym or home, 2 sessions).
// Already active is the efficient 3-day week and the optimal 4-day week.

import { BLOCK_SOURCES } from "./blockData";
import { coreMovements } from "./classicSegments";
import { sanitizeFunnelUtm } from "./funnelEvents";
import { parseDay, type ParsedExercise } from "./parseSession";
import { absWeekFor, listDays, sliceDay, sliceWeek, sourceKeyFor } from "./sessionPlan";

export const WEEK1_ONBOARDING_HREF =
  "https://sfy-coach.vercel.app/onboarding?plan=monthly&source=week1&utm_campaign=week1_launch";

export const WEEK1_DEFAULT_CAMPAIGN = "week1_launch";

/** Query keys read off /week1 and carried onto the trial link and both events. */
export const WEEK1_UTM_KEYS = ["utm_medium", "utm_campaign", "utm_content", "utm_source"] as const;
export type Week1UtmKey = (typeof WEEK1_UTM_KEYS)[number];
export type Week1Utms = Partial<Record<Week1UtmKey, string>>;

/**
 * utm_medium, utm_campaign, utm_content, and utm_source from a /week1 query.
 * Same cleaning as the funnel store: trim, strip control characters, cap length.
 * Empty after that is absent.
 */
export function week1UtmsFromSearch(search: string | null | undefined): Week1Utms {
  const raw = search && search.startsWith("?") ? search.slice(1) : search || "";
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(raw);
  } catch {
    return {};
  }
  const out: Week1Utms = {};
  for (const key of WEEK1_UTM_KEYS) {
    const value = sanitizeFunnelUtm(params.get(key));
    if (value) out[key] = value;
  }
  return out;
}

/**
 * What the onboarding link and the two /week1 events carry.
 * utm_campaign stays week1_launch unless the page URL overrides it.
 */
export function week1CarriedUtms(search: string | null | undefined): Week1Utms & { utm_campaign: string } {
  const found = week1UtmsFromSearch(search);
  return {
    utm_campaign: found.utm_campaign || WEEK1_DEFAULT_CAMPAIGN,
    ...(found.utm_medium ? { utm_medium: found.utm_medium } : {}),
    ...(found.utm_content ? { utm_content: found.utm_content } : {}),
    ...(found.utm_source ? { utm_source: found.utm_source } : {}),
  };
}

/**
 * Body posted to /api/funnel-event for the /week1 page view and the start click.
 * source stays week1. The carried UTMs are the same ones week1TrialHref puts on the link.
 */
export function week1FunnelPayload(input: {
  name: "landing_view" | "trial_click";
  search?: string | null;
  anonId: string;
  sessionId: string;
  uid?: string | null;
  ts: string;
}): Record<string, string> {
  const utms = week1CarriedUtms(input.search);
  const doc: Record<string, string> = {
    event: input.name,
    source: "week1",
    ts: input.ts,
    anonId: input.anonId,
    sessionId: input.sessionId,
    utm_campaign: utms.utm_campaign,
  };
  if (input.name === "landing_view") doc.path = "/week1";
  if (input.name === "trial_click") doc.plan = "monthly";
  if (input.uid) doc.uid = input.uid;
  if (utms.utm_medium) doc.utm_medium = utms.utm_medium;
  if (utms.utm_content) doc.utm_content = utms.utm_content;
  if (utms.utm_source) doc.utm_source = utms.utm_source;
  return doc;
}

/** Member-facing lines on /week1. The HTML must contain each one. */
export const WEEK1_COPY = {
  question: "Where are you starting?",
  askLede: "Two ways to run this week. Pick the one that matches how you train right now.",
  startTitle: "Starting out",
  startDetail: "2 sessions · about 25 min",
  activeTitle: "Already active",
  activeDetail: "3 or 4 days · the regular Push week",
  placeQuestion: "Gym or home?",
  gymTitle: "Gym",
  gymDetail: "Cables, a bench, and a lat pulldown",
  homeTitle: "Home",
  homeDetail: "Dumbbells and a bench or a sturdy chair",
  startHero: "Two short sessions, ready to run",
  activeHero: "Your first week, ready to run",
  startLede:
    "Two sessions this week, about 25 minutes each. Log your weights as you go. It's free. In the app, next week picks up from the numbers you log here.",
  activeLede:
    "Pick three or four days, tap a session, and log your weights as you go. Every lift comes with its sets, reps and rest. It's free. In the app, Week 2 picks up from the numbers you log here.",
  startCallout:
    "Week 1 is for learning the movements. Lighter weights, reps left in the tank.",
  activeCallout:
    "Week 1 is the intro week. Lighter weights, two reps left in the tank on every set. You are learning the moves and setting starting numbers. The weeks after this one build on them.",
} as const;

export interface Week1Move {
  name: string;
  rx: string;
  sets: number;
  /** Bodyweight primers render as a checklist. Weighted moves get one weight and a bubble per set. */
  bodyweight?: boolean;
}

export interface Week1Session {
  /** Authored day header from listDays, unchanged. */
  label: string;
  title: string;
  tag: string;
  min: string;
  wu: string;
  power: Week1Move[];
  core: Week1Move[];
  lifts: Week1Move[];
  cd: string;
}

export interface Week1Track {
  sourceKey: string;
  /** Default weekday indexes (0 = Sunday), in authored day order. */
  days: number[];
  sessions: Week1Session[];
}

export interface Week1Tracks {
  start: { gym: Week1Track; home: Week1Track };
  active: { "3": Week1Track; "4": Week1Track };
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Light primers and plyo prep that have no external load. */
const BODYWEIGHT_NAME = /^(pogo hop|snap-down|box jump|clap push-up|lateral bound|skater bound|broad jump)$/i;

export function presentDayLabel(label: string): { day: string; dayIndex: number; title: string; min: string } {
  const day = WEEKDAYS.find((d) => new RegExp("^" + d + "\\b", "i").test(label)) || "";
  const minM = label.match(/~?\s*\d+\s*min/i);
  const min = minM ? minM[0].replace(/\s+/g, " ").trim() : "";
  let title = label;
  if (day) title = title.replace(new RegExp("^" + day + "\\s*[—–-]\\s*", "i"), "");
  if (minM) title = title.replace(minM[0], "");
  title = title
    .replace(/\s*·\s*·\s*/g, " · ")
    .replace(/(?:\s*·\s*)+$/g, "")
    .replace(/^(?:\s*·\s*)+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return { day, dayIndex: day ? WEEKDAYS.indexOf(day) : -1, title, min };
}

function cleanText(s: string): string {
  return s.replace(/\*/g, "").replace(/\s+/g, " ").trim();
}

function cleanCue(name: string, cue: string): string {
  // Slot letters and authoring marks stay in the parser cue. They are not
  // part of what a member logs, so the line on this page drops them.
  let c = cleanText(cue).replace(/[✓✔★☆✦]/g, " ");
  c = c.replace(/\s+/g, " ").trim();
  c = c.replace(/^[A-Z]\d?\s*[.:]\s*/, "");
  c = c.replace(/^(Light Power|Heavy Power|Power|Primary|Primer|Light Primer)\s*[—–-]\s*/i, "");
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  c = c.replace(new RegExp("^" + escaped + "\\s*[—–:-]\\s*", "i"), "");
  c = c.replace(new RegExp("^" + escaped + "\\s+", "i"), "");
  // parseDay keeps 150 characters of cue. A cut section mark ("(§") is not a dose.
  c = c.replace(/\s*\(§[^)]*$/, "");
  return c.replace(/\s+/g, " ").trim();
}

function doseLine(e: ParsedExercise): string {
  const dose = (e.repsText || (e.reps ? String(e.reps) : "")).replace(/\s+/g, "");
  const head = dose ? `${e.sets} × ${dose}` : `${e.sets} sets`;
  const rest = e.rest && e.rest !== "-" ? `rest ${e.rest}` : "";
  return [head, rest].filter(Boolean).join(" · ");
}

function moveRx(e: ParsedExercise): string {
  const cue = cleanCue(e.name, e.cue || "");
  return cue || doseLine(e);
}

function toMove(e: ParsedExercise): Week1Move {
  const move: Week1Move = {
    name: e.name,
    rx: moveRx(e),
    sets: Math.max(1, e.sets || 1),
  };
  if (BODYWEIGHT_NAME.test(e.name)) move.bodyweight = true;
  return move;
}

function isCarry(name: string): boolean {
  return /\bcarry\b/i.test(name);
}

function coreRows(e: ParsedExercise): Week1Move[] {
  if (e.name !== "Core") return [toMove(e)];
  const moves = coreMovements(e.cue || "");
  if (!moves.length) return [{ name: e.name, rx: moveRx(e), sets: 1 }];
  return moves.map((m) => {
    const target = m.sets[0]?.repsLabel || "";
    const sets = m.sets.length || 1;
    const extra = m.cues.filter(Boolean).join(" · ");
    const rx = [target ? `${sets} × ${target}` : "", extra].filter(Boolean).join(" · ");
    return { name: m.name, rx: rx || moveRx(e), sets };
  });
}

function toSession(dayText: string, label: string): Week1Session {
  const parsed = parseDay(dayText);
  const shown = presentDayLabel(label);
  const session: Week1Session = {
    label,
    title: shown.title || parsed.title,
    tag: "",
    min: shown.min,
    wu: "",
    power: [],
    core: [],
    lifts: [],
    cd: "",
  };
  for (const e of parsed.exercises) {
    if (e.role === "warmup") session.wu = cleanText(e.cue || "");
    else if (e.role === "cooldown") session.cd = cleanText(e.cue || "");
    else if (e.role === "core" && !isCarry(e.name)) session.core.push(...coreRows(e));
    else if (e.role === "power-primer" || e.role === "power-primary") session.power.push(toMove(e));
    else session.lifts.push(toMove(e));
  }
  return session;
}

function trackFrom(sourceKey: string): Week1Track {
  const src = BLOCK_SOURCES[sourceKey];
  if (!src) throw new Error("missing block source " + sourceKey);
  const weekText = sliceWeek(src, absWeekFor("push", 1));
  const days = listDays(weekText);
  const sessions = days.map((d) => toSession(sliceDay(weekText, d.id), d.label));
  return {
    sourceKey,
    days: sessions.map((s) => presentDayLabel(s.label).dayIndex).filter((n) => n >= 0),
    sessions,
  };
}

export function week1Tracks(): Week1Tracks {
  const efficient = sourceKeyFor("push", "efficient");
  const optimal = sourceKeyFor("push", "optimal");
  if (!efficient || !optimal) throw new Error("push week 1 sources missing");
  return {
    start: {
      gym: trackFrom("push_onramp_gym"),
      home: trackFrom("push_onramp_home"),
    },
    active: {
      "3": trackFrom(efficient),
      "4": trackFrom(optimal),
    },
  };
}

/** Eyebrow above a session. `sessions` is the same list that fills the day tabs. */
export function week1SessionLabel(day: string, index: number, sessions: readonly unknown[]): string {
  return day + " · Session " + (index + 1) + " of " + sessions.length;
}

/** Summary stat under the week log. One is singular; every other count stays plural. */
export function week1LiftsWithWeights(n: number): string {
  return (n === 1 ? "lift" : "lifts") + " with weights";
}

/**
 * Trial link for the week-1 page. Keeps plan=monthly and source=week1.
 * utm_campaign stays week1_launch unless the visit's query overrides it.
 * utm_medium, utm_content, and utm_source are added only when the visit has them.
 * A Youthspan score, when present, is appended as s=. Does not read the URL itself.
 */
export function week1TrialHref(score: string | number | null | undefined, search?: string | null): string {
  const utms = week1CarriedUtms(search);
  const q = new URLSearchParams("plan=monthly&source=week1&utm_campaign=week1_launch");
  q.set("utm_campaign", utms.utm_campaign);
  if (utms.utm_medium) q.set("utm_medium", utms.utm_medium);
  if (utms.utm_content) q.set("utm_content", utms.utm_content);
  if (utms.utm_source) q.set("utm_source", utms.utm_source);
  const href = "https://sfy-coach.vercel.app/onboarding?" + q.toString();
  if (score == null || score === "") return href;
  const n = String(score).trim();
  if (!/^\d{1,3}$/.test(n) || Number(n) > 100) return href;
  return href + "&s=" + String(Number(n));
}

/**
 * Score from the visit. ?s= wins, then the older ?score=, then #s55.
 * Empty string when nothing usable is there.
 */
export function week1ScoreFromLocation(search: string, hash: string): string {
  let v: string | null = null;
  try {
    const q = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
    v = q.get("s") || q.get("score");
  } catch {
    v = null;
  }
  if (!v) {
    const m = (hash || "").match(/^#s(\d{1,3})$/);
    v = m ? m[1] : null;
  }
  if (v && /^\d{1,3}$/.test(v) && Number(v) <= 100) return String(Number(v));
  return "";
}
