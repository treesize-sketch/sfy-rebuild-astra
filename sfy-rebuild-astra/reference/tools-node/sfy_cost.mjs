// SFY session cost model — Node port of tools/sfy_session_timer.py + sfy_cost.py.
// Difference from the Python original: it costs what the APP's own parseDay
// actually delivers, not what the markdown appears to say. Drift between the
// two is exactly how the duration problem hid, so this removes that gap.
import { parseDay } from "../src/lib/parseSession.ts";

export const TEMPO = { standard:3.5, accessory:3.5, seedman_2s:5.5, seedman_3s:6.5,
                       power:4.0, ballistic:4.0, slow_ecc:5.5, core:2.5 };
export const SETUP = { bb_rack:150, bb_floor:120, bb_thrust:165, machine:45, cable:45,
                       db:30, bench:45, implement:45, bw:15 };
export const SWAP = 15, SIDE = 10, RAMP_HEAVY = 240, RAMP_POWER = 60;
export const CAPS = { efficient: 45*60, optimal: 60*60 };
const REUSE_DISCOUNT = 0.5, DEFAULT_HOLDS_MIN = 2, CARRY_SEC_PER_LEG = 45;
// The standard warm-up the app actually serves on EVERY training day.
// MOBILITY_MIN is the studio routine mobilityRoutine.ts calls "the full 5 minutes";
// DEFAULT_CARDIO_MIN is the midpoint of standardWarmupItems() "3-5 min" default,
// used when the authored cue names no cardio duration of its own.
// MOBILITY_MIN = 3: Marcella, who knows the routine, 2026-09-19 ("about 3 minutes").
// The studio video itself runs 5.0 min (301.5 s across the 7 clips), with demonstration —
// that is the ceiling, not a member doing it. DEFAULT_CARDIO_MIN = 3 is the low end of
// the app label "3–5 min", on the same report.
export const MOBILITY_MIN = 3, DEFAULT_CARDIO_MIN = 3;

// Order matters. An explicitly named barbell wins; then any dumbbell / kettlebell /
// single-arm / suitcase implement, BEFORE the generic barbell lift names. Until
// 2026-09-19 "bench press|deadlift|ohp" were checked first, so SA DB Bench Press,
// Suitcase Deadlift and Single-Leg DB OHP were costed as barbell lifts — a 150s rack
// setup plus a 4-min barbell ramp that never happens. That phantom ~6 min is what
// put every Balance Suitcase-DL / SA-DB-Bench day over cap.
const STATION_RULES = [
  // A single-leg / single-arm variant is not the loaded barbell station: a single-leg
  // hip thrust is a bench and maybe one dumbbell, so it pays neither the 165s barbell
  // set-up nor a barbell ramp (Drive Optimal W14 Saturday was charged both).
  [/\b(single-leg|sl|sa|single-arm)\b.*\b(hip thrust|thrust)\b|\b(hip thrust|thrust)\b.*\b(single-leg|sl|sa|single-arm)\b/, "db"],
  [/band(ed)?\b.*\bthrust\b|\bthrust\b.*\bband(ed)?\b/, "implement"],   // a banded thrust needs no bar either
  [/hip thrust/, "bb_thrust"],
  [/\b(bb|barbell)\b/, "bb_rack"],
  [/\bdb\b|dumbbell|kettlebell|\bkb\b|\bsa\b|single[- ]arm|goblet|suitcase|farmer/, "db"],
  [/back squat|front squat|overhead press|\bohp\b|bench press|close-grip bench|deadlift|barbell curl|\bez\b/, "bb_rack"],
  [/landmine|conventional deadlift|hybrid deadlift/, "bb_floor"],
  [/cable|pulldown|woodchop|chop|pushdown|rope/, "cable"],
  [/leg curl|leg extension|hyperextension|calf raise|pec deck|machine|preacher/, "machine"],
  [/\bdb\b|dumbbell|kettlebell|\bkb\b|goblet|suitcase|farmer|carry/, "db"],
  [/med ball|medicine ball|box jump|depth jump|band|plate|step-?up|step-?down|sled/, "implement"],
  [/bench/, "bench"],
];
const TEMPO_RULES = [
  [/seedman|pause 3s|3s pause|shortened pause|stretched pause/, "seedman_3s"],
  [/pause 1[–-]2s|pause 2s|2s pause/, "seedman_2s"],
  [/throw|slam|jump|snatch|clean|bound|plyo|ballistic|explosive/, "power"],
  [/slow eccentric|bana|negative|3[–-]4s/, "slow_ecc"],
];
export const stationOf = n => (STATION_RULES.find(([rx]) => rx.test(n.toLowerCase())) || [,"bw"])[1];
const tempoOf = (line, name) => (TEMPO_RULES.find(([rx]) => rx.test(`${line} ${name}`.toLowerCase())) || [,"standard"])[1];

const restSec = (e, dflt=90) => { const m = /(\d+)\s*s/.exec(e.rest || ""); return m ? +m[1] : dflt; };
const isUni   = e => /\/\s*(side|leg|arm)/.test(e.repsText || "");
const isHold  = e => /^\d+(?:[–-]\d+)?s(?:\/\w+)?$/.test(e.repsText || "");

function tut(e) {
  let base;
  if (/carry|farmer|suitcase/i.test(e.name) || /\b(yd|yds|m)\b/.test(e.cue || "")) base = CARRY_SEC_PER_LEG;
  else if (isHold(e)) base = e.reps || 30;
  else base = (e.reps || 10) * TEMPO[tempoOf(e.cue || "", e.name)];
  return isUni(e) ? base * 2 + SIDE : base;
}
// You ramp the bar ONCE. The Python model charged RAMP_HEAVY per qualifying lift,
// and roleOf() returns "strength-primary" for every line carrying PR vocabulary —
// including a disclaimed one, deliberately (invariant 16). So push W1 Wednesday paid
// a full 4-minute heavy ramp for Bench Press AND another for the Barbell Row that
// follows it on the same bar, a lift Derek explicitly does not PR track: 9 minutes of
// ramp in one session, which alone put that day 9 min over its cap. Drive never showed
// it because every Drive warm-up names its ramp sets, zeroing the charge.
// `seenRamp` is per-session state, so the heavy ramp is charged at most once.
//
// Ramps are costed AS WRITTEN (2026-09-18). Derek's rule: ramp sets run immediately
// before their lift, and the lift line says how many — "No ramp needed", "One ramp set
// first", "Two ramp sets", "its first working set is the ramp". The flat RAMP_HEAVY /
// RAMP_POWER charge is only the fallback for a lift that says nothing. A ramp written
// into the WARM-UP (Drive, "hip thrust ramp — empty bar ×8, 50% ×5, 70% ×3") used to
// zero the charge, but the app serves its standard warm-up in place of the authored one
// and costWarmup counts only that — so the ramp was free twice over. It is now charged
// at the lift, one RAMP_SET per load written.
export const RAMP_SET = 60; // one ramp set, from Derek's own figures: Pull "real 0–2 min" for 0–2 sets, Drive "2 min" for 3 loads
const NUM = { one:1, two:2, three:3, four:4, a:1, single:1 };
export function writtenRamp(text) {
  const t = (text || "").toLowerCase();
  if (/\bno ramp\b|\bfirst (?:working )?set is the ramp\b/.test(t)) return 0;
  const n = /\b(one|two|three|four|single|a|\d)\s+ramp sets?\b/.exec(t);
  if (n) return (NUM[n[1]] ?? +n[1]) * RAMP_SET;
  const d = /(\d+)\s*min\s+[a-z ]*\bramp\b/.exec(t);        // "2 min hip thrust ramp — …": his own duration wins
  if (d) return +d[1] * 60;
  const w = /\bramp\s*[—–:-]\s*([^·]*)/.exec(t);
  if (w) { const loads = (w[1].match(/×\s*\d+/g) || []).length; if (loads) return loads * RAMP_SET; }
  return null; // nothing written
}
function needsRamp(e, fullLine, warmupCue, seenRamp) {
  const heavy = e.role === "strength-primary" && stationOf(e.name).startsWith("bb");
  const power = e.role === "power-primary";
  const own = writtenRamp(fullLine);
  if (own !== null) {                     // the lift says what it needs — believe it
    if (heavy) seenRamp.heavy = true;
    if (power) seenRamp.power = true;
    return own;
  }
  if (heavy && !seenRamp.heavy) {
    seenRamp.heavy = true;
    const inWarmup = writtenRamp(warmupCue);
    return inWarmup !== null ? inWarmup : RAMP_HEAVY;
  }
  if (power && !seenRamp.power) {
    seenRamp.power = true;
    return RAMP_POWER;
  }
  return 0;
}
function coreMoves(cue) {
  const out = [];
  for (const chunk of cue.split("·")) {
    const c = chunk.trim();
    if (!c || /^rest\b/i.test(c)) continue;
    const m = /(\d+)\s*[×x]\s*(\S+)/.exec(c);
    if (!m) continue;
    out.push({ sets:+m[1], reps:m[2], uni:/\/\s*(side|leg|arm)/.test(m[2]), hold:/^\d+(?:[–-]\d+)?s/.test(m[2]) });
  }
  return out;
}

// Every session in a block file, in order. The library uses several heading
// conventions, so this walks headings linearly: a heading naming a weekday is a
// session, any other heading naming a WEEK sets the current week. Shared by
// cost_block.mjs (CLI) and programTime.test.ts (C-time gate) so the two can't drift.
const DAY_RX = /(mon|tues|wednes|thurs|fri|satur|sun)day/i;
export function costBlock(md) {
  const out = [];
  let week = "";
  for (const chunk of md.replace(/\r\n/g, "\n").split(/\n(?=#{1,4}\s)/)) {
    const head = chunk.split("\n")[0].replace(/^#+\s*/, "").trim();
    if (!DAY_RX.test(head)) {
      const w = /\bWEEK\s+\d+/i.exec(head);
      if (w) week = w[0].toUpperCase();
      continue;
    }
    // A weekday heading with no lifts under it is prose (e.g. a rotation note), not a session.
    let r;
    try { r = costDay(chunk); } catch (err) { out.push({ week, head, error: err.message }); continue; }
    if (!r.rows.some(([label]) => !/^(Warmup|Holds)/.test(label))) continue;
    out.push({ week, head, ...r });
  }
  return out;
}

export function costDay(dayText) {
  const { title, exercises } = parseDay(dayText);
  const rows = [], seen = new Set(), seenRamp = { heavy:false, power:false };
  const setup = st => { const c = SETUP[st] * (seen.has(st) ? REUSE_DISCOUNT : 1); seen.add(st); return c; };
  // Ramp notes are read from the FULL authored line. parseDay shortens e.cue (~150 chars),
  // and a ramp note is usually the last thing on the line — "…Deload load — no ramp sets
  // this week." arrived as "…Deload lo", so the flat 4 min was charged against his note.
  const lines = dayText.replace(/\r\n/g, "\n").split("\n");
  const fullLine = e => lines.find(l => l.includes(e.name)) || e.cue || "";
  const warmupCue = (exercises.find(e => e.role === "warmup") || {}).cue || "";      // cardio minutes are read from this
  const warmupLine = lines.find(l => /warm-?up/i.test(l)) || warmupCue;               // ramp notes are read from this

  // The authored warm-up duration is NOT what the member does. exercisesToSegments
  // replaces every authored warm-up with standardWarmupItems() — Derek's fixed
  // head-to-toe routine (mobilityRoutine.ts: 7 sections, "the full 5 minutes"),
  // keeping only the CARDIO phrase from the authored cue via cardioFromWarmupCue.
  // So the header number is decorative: editing "(8 min)" to "(7 min)" changes the
  // markdown and nothing else. Cost what ships — authored cardio, else the routine's
  // own "3–5 min" default, plus the fixed mobility block.
  const cm = /^\s*~?(\d+)(?:\s*[-–]\s*\d+)?\s*min/i.exec(warmupCue);
  const cardio = cm ? +cm[1] : DEFAULT_CARDIO_MIN;
  rows.push(["Warmup (cardio + standard mobility)", (cardio + MOBILITY_MIN) * 60]);

  for (const e of exercises.filter(x => x.role === "core")) {
    const moves = coreMoves(e.cue || ""), r = restSec(e, 30);
    if (!moves.length) { rows.push(["Core", SETUP.bw + 2*45 + r]); continue; }
    const rounds = Math.max(...moves.map(m => m.sets));
    let per = 0;
    for (const m of moves) {
      const n = parseInt(m.reps, 10) || 10;
      const base = m.hold ? n : n * TEMPO.core;
      per += (m.uni ? base*2 + SIDE : base) + SWAP;
    }
    rows.push(["Core", SETUP.bw + rounds*per + (rounds-1)*r]);
  }

  const lifts = exercises.filter(e => !["warmup","core","cooldown"].includes(e.role));
  for (let i = 0; i < lifts.length; i++) {
    const a = lifts[i], b = lifts[i+1];
    const ramp = needsRamp(a, fullLine(a), warmupLine, seenRamp);
    if (ramp) rows.push([`Ramp before ${a.name}`, ramp]);
    if (a.role === "superset" && b?.role === "superset") {
      const rounds = Math.max(a.sets, b.sets);
      const per = tut(a) + SWAP + tut(b) + SWAP;
      rows.push([`${a.name} + ${b.name} (${rounds} rd)`,
        setup(stationOf(a.name)) + setup(stationOf(b.name))
        + rounds*per + (rounds-1)*Math.max(restSec(a,60), restSec(b,60))]);
      i++; continue;
    }
    rows.push([`${a.name} ${a.sets}x${a.repsText ?? a.reps}`,
      setup(stationOf(a.name)) + a.sets*tut(a) + (a.sets-1)*restSec(a)]);
  }
  rows.push(["Holds / cooldown", DEFAULT_HOLDS_MIN * 60]);
  return { title, rows, seconds: rows.reduce((s, [, v]) => s + v, 0) };
}
