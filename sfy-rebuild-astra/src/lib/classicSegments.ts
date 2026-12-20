import { checklistMinutes } from "./warmupMinutes";
// classicSegments.ts — converts classic (Push/Pull/Drive/Balance) day data into
// the SAME typed segment model the Engine block renders. This is what makes the
// workout UI uniform across all blocks: there is ONE renderer (EngineSession),
// and classic days become segments on load.
//
// Why convert client-side instead of changing /api/session: the authored data,
// the localStorage session cache, and users' saved logs all speak the old
// Exercise[] shape. Converting at the edge keeps every one of those working.
//
// Pure module — no React, no Firestore — so it's unit-testable.

import type { Segment, SegExercise, SegSet, ExercisesSegment } from "./engineSession";
import { standardWarmupItems, cardioFromWarmupCue } from "./mobilityRoutine";
import { cooldownItems } from "./cooldownRoutine";

// The classic shapes (as served by /api/session and saved in old logs).
export interface ClassicSet {
  targetReps: number;
  /** Full authored target text ("12–15/side", "30s") — preferred over the bare
   * number for display. Optional: legacy caches/AI-fallback sets omit it. */
  repsText?: string;
  weight: string;
  actualReps: string;
  completed: boolean;
}
export interface ClassicExercise {
  pairSlot?: number;
  original?: SegExercise["original"];
  name: string;
  role: string;
  sets: ClassicSet[];
  rest: string;
  coachingCue: string;
  prTracked?: boolean;
  /** Set only by applyEquipmentTier at render time, never by /api/session: a
   *  swapped move's cue split into lines. The card shows each line as its own
   *  cue (the first is the face, the rest are separate "More detail" bullets),
   *  so swap text never needs a dash to join it. Authored cues don't have it
   *  and render exactly as before. */
  cueLines?: string[];
}

/** "150s" | "2min" | "2.5min" | "2-3min" → seconds (range → upper bound). */
export function restToSec(rest: string): number {
  const r = (rest || "").toLowerCase().replace(/\s+/g, "");
  if (!r || r === "-") return 0;
  const min = r.match(/([\d.]+)(?:[-–]([\d.]+))?min/);
  if (min) return Math.round(parseFloat(min[2] || min[1]) * 60);
  const sec = r.match(/(\d+)(?:[-–](\d+))?s?$/);
  if (sec) return parseInt(sec[2] || sec[1], 10);
  return 0;
}

/**
 * Rest between core sets when the authored day doesn't name one.
 *
 * Not invented: the Engine block's core carries `rest_sec: 45` on every entry
 * (`data/engineBlock.ts`) and Derek writes "· rest 45s" into the balance core
 * lines. Classic core mostly authors no rest at all, and a 0 there is what
 * produced a rest bar that appeared and vanished in the same instant.
 * A rest of 0 must mean "no timer", never "a timer of length zero".
 */
export const CORE_REST_SEC = 45;

const ROLE_LABEL: Record<string, string> = {
  "power-primer": "Power primer",
  "power-primary": "Power",
  "strength-primary": "Strength",
  secondary: "Secondary",
  accessory: "Accessory",
};

function toSegSet(s: ClassicSet): SegSet {
  return {
    targetReps: s.targetReps,
    // Prefer the full authored target ("12–15/side", "30s") over the bare number.
    repsLabel: s.repsText || `${s.targetReps}`,
    weight: s.weight ?? "",
    actualReps: s.actualReps ?? "",
    completed: !!s.completed,
  };
}

function toSegExercise(e: ClassicExercise, logType: "weights" | "check"): SegExercise {
  // OMIT the label when the role isn't one of the five above — never set it to
  // undefined. ROLE_LABEL has no entry for "core" or "superset", and Firestore
  // rejects an explicit undefined anywhere in the document, so this single key
  // was failing the whole setDoc. Every authored day contains a Core item, so
  // in practice NO push/pull/drive/balance session was persisting at all
  // (found 2026-08-04: "Failed to save engine session … Unsupported field
  // value: undefined"). The write boundary now strips undefined as well, but
  // the value should never be created in the first place.
  const intensity = ROLE_LABEL[e.role];
  return {
    name: e.name,
    ...(e.original ? { original: e.original } : {}),
    ...(intensity ? { intensity } : {}),
    cues: e.cueLines?.length ? [...e.cueLines] : e.coachingCue ? [e.coachingCue] : [],
    logType,
    // Work with no authored rest still gets a sane timer: 90s weighted, 45s for
    // the check-type core fallback row. Never 0 — see CORE_REST_SEC.
    restSec: restToSec(e.rest) || (logType === "weights" ? 90 : CORE_REST_SEC),
    // Banded work is never PR-tracked (HIGH_REP_PR_SPEC) regardless of flags.
    prTracked: !!e.prTracked && !/\bband(ed)?\b/i.test(e.name),
    sets: e.sets.map(toSegSet),
  };
}

/**
 * Split an authored core cue into its individual movements so Core renders like
 * every other block — one titled, loggable row per movement (video-linked when a
 * clip exists) with its target reps/time shown, instead of a single opaque
 * "Core → Set 1" button. Handles both the full form
 *   "Side Plank 3×30s/side (frontal) + Hollow Hold 3×20–30s (anti-extension)"
 * and the compact bullet form
 *   "Side Plank w/ leg abduction + Ab Wheel Rollout"  (no sets/reps authored → 3×).
 * Returns [] when there's nothing parseable (caller falls back to one check row).
 *
 * `slotRestSec` is the rest column from the authored table row (0 when Derek
 * wrote "-"). Precedence for each movement's rest timer: a "rest 45s" chunk
 * written INSIDE the core line wins, then the slot's rest column, then
 * CORE_REST_SEC. It is never 0 — a zero-length timer is the bug, not a feature.
 */
export function coreMovements(cue: string, slotRestSec = 0): SegExercise[] {
  const raw = (cue || "").trim();
  if (!raw) return [];
  // Split on " + " OR "·". The push/pull blocks author core as
  //   "Side Plank 3×30s/side (frontal) + Hollow Hold 3×20–30s"
  // but DRIVE uses a middot list with a colon after each name
  //   "· Kazakhstan Crunch: 2×10/side — oblique-driven · Hollow Hold: 2×40s"
  // Only "+" was handled, so every Drive core rendered as ONE garbled row with
  // both movements crushed together (reported 2026-08-05).
  // Split on separators that sit OUTSIDE any parenthetical — same rule the
  // superset splitter uses. A cue like "Side Plank with Rotation (frontal ·
  // coil)" carries a middot INSIDE the note, and splitting on it tore the
  // movement in half: one row titled "…(frontal" and another titled "coil)".
  const chunks: string[] = [];
  let depth = 0;
  let buf = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && ch === "·") {
      chunks.push(buf);
      buf = "";
      continue;
    }
    if (depth === 0 && ch === "+" && /\s$/.test(buf) && /^\s/.test(raw.slice(i + 1))) {
      chunks.push(buf);
      buf = "";
      continue;
    }
    buf += ch;
  }
  chunks.push(buf);
  // Drop the item's slot label ("B1:", "B2:", "A2."). Balance and push author
  // core as "B1: Side Plank + Leg Abduction 2×30s · B2: Ab Wheel Rollout 2×8",
  // and the label rode into the row title the member reads (found 2026-08-07).
  const cleaned = chunks
    .map((c) => c.replace(/\*/g, "").trim().replace(/^[A-Z]?\d\s*[:.]\s*/, ""))
    .filter(Boolean);
  // "· rest 45s" is the SECTION's rest, written as its own chunk (balance /
  // efficient authors every core line this way). It was being dropped on the
  // floor below as "not a movement" — which is true, but it is also the one
  // place Derek states how long to rest between core sets, so read it first.
  const authoredRest = cleaned
    .map((c) => c.match(/^rest\s+(\d+)\s*s?\b/i))
    .find(Boolean);
  const restSec =
    (authoredRest ? parseInt(authoredRest[1], 10) : 0) || slotRestSec || CORE_REST_SEC;

  const moves: SegExercise[] = [];
  for (const chunk of cleaned) {
    // Trailing "(plane / anti-extension …)" note becomes a coaching cue.
    const noteMatch = chunk.match(/\(([^)]*)\)\s*$/);
    const note = noteMatch ? noteMatch[1].trim() : "";
    let body = chunk.replace(/\([^)]*\)\s*$/, "").trim();
    // An em-dash tail on a Drive chunk is coaching, not part of the name:
    // "Kazakhstan Crunch: 2×10/side — oblique-driven, controlled".
    let tail = "";
    body = body.replace(/\s+[—–]\s+(?=\d+\s*[×x])/, " ");
    const dash = body.match(/\s+[—–]\s+(.+)$/);
    if (dash) {
      tail = dash[1].trim();
      body = body.slice(0, dash.index).trim();
    }
    // "N×target" where target is reps ("12–15", "8–12/side") or a hold ("30s/side", "20–30s").
    const m = body.match(/(\d+)\s*[×x]\s*(\d+(?:\s*[–-]\s*\d+)?\s*(?:s|yds?)?(?:\s*\/\s*side)?)/i);
    let sets = 3;
    let target = "";
    if (m) {
      sets = parseInt(m[1], 10) || 3;
      target = m[2].replace(/\s+/g, "");
      const effort = body.slice(m.index! + m[0].length).trim();
      if (effort.startsWith("@")) {
        tail = [effort, tail].filter(Boolean).join(" — ");
        body = body.slice(0, m.index).trim();
      } else body = body.replace(m[0], "").trim();
    }
    // Also drop a trailing ":" — Drive authors "Hollow Hold: 2×40s", so without
    // this the row title reads "Hollow Hold:".
    const name = body.replace(/[–\-·,:]\s*$/, "").replace(/\s{2,}/g, " ").trim();
    if (!name) continue;
    // "rest 45s" is the section's rest, not a movement — it was rendering as a
    // core exercise the member could tick off (balance/efficient W1).
    if (/^rest\b/i.test(name)) continue;
    // A chunk that OPENS with a number is the tail of the previous movement's
    // prescription, not a new movement: "B1: Side Plank + Leg Abduction 2×30s +
    // 8 abductions/side" is one exercise with two doses, and the "+" split gave
    // the member a row titled "8 abductions/side". Keep the text as coaching on
    // the movement it belongs to rather than dropping it.
    if (/^\d/.test(name) && moves.length) {
      moves[moves.length - 1].cues.push(name);
      continue;
    }
    moves.push({
      name,
      cues: [tail, note].filter(Boolean),
      logType: "check",
      restSec,
      prTracked: false,
      sets: Array.from({ length: Math.max(1, sets) }, () => ({
        targetReps: 0,
        repsLabel: target,
        weight: "",
        actualReps: "",
        completed: false,
      })),
    });
  }
  // A pair authored as one movement shares one dose — "Side Plank + Leg
  // Abduction 2×30s" prices only the second half, and the first rendered as a
  // bare "3×" with no target at all. Inherit forward from the next priced
  // movement; a genuinely undosed core line still falls back to 3× as before.
  for (let k = moves.length - 2; k >= 0; k--) {
    if (moves[k].sets[0]?.repsLabel || !moves[k + 1].sets[0]?.repsLabel) continue;
    moves[k].sets = moves[k + 1].sets.map((s) => ({ ...s }));
  }
  return moves;
}

/**
 * Classic Exercise[] → Segment[]:
 *  - warmup   → checklist: the day's cardio + Derek's standard mobility routine
 *  - core     → "check" exercises segment (tap sets done)
 *  - superset → pair within a slot, then log any remaining sets separately
 *  - lifts    → each becomes its own weighted card (title = lift name), matching
 *               the Engine block's collapsed-card flow
 *  - cooldown → checklist
 * Segment ids are DETERMINISTIC (position-based) so Spotter adjustments saved
 * as segments survive a reload (subset-of-authored-ids rule).
 */
export function exercisesToSegments(exercises: ClassicExercise[]): Segment[] {
  // Old flat saves predate slot tags and classified a prohibition as a pair.
  exercises = exercises.map(e => e.role === "superset" && /\bnever supersetted\b/i.test(e.coachingCue)
    ? { ...e, role: "strength-primary" } : e);
  const segs: Segment[] = [];
  let ssCount = 0;
  for (let i = 0; i < exercises.length; ) {
    const e = exercises[i];

    if (e.role === "warmup") {
      const done = e.sets.every((s) => s.completed);
      segs.push({
        kind: "checklist",
        id: "warmup",
        title: "Warmup",
        subtitle: "Cardio + mobility",
        durationMin: 0,
        items: standardWarmupItems(cardioFromWarmupCue(e.coachingCue)).map((it) => ({ ...it, done })),
      });
      i++;
      continue;
    }

    if (e.role === "cooldown") {
      // One row per movement, each with its prescription, a plain-English
      // description and a demo where one exists — the cooldown used to be a
      // single row holding the authored string verbatim, which is how "dynamic
      // lat/pec flossing" reached members with no duration and no explanation
      // (Derek, 2026-08-06). Falls back to the old single row if unparseable.
      const done = e.sets.every((s) => s.completed);
      const moves = cooldownItems(e.coachingCue);
      segs.push({
        kind: "checklist",
        id: "cooldown",
        title: "Cooldown",
        subtitle: "",
        durationMin: 0,
        items: moves.length
          ? moves.map((m) => ({ ...m, done }))
          : [{ label: e.coachingCue || "Easy movement + breathe", done }],
      });
      i++;
      continue;
    }

    if (e.role === "checklist") {
      // A tick-off task (Snapshot retest, Cooper run/walk, fun movement):
      // the slot name is the card title, the first "·" chunk of the cue is the
      // one thing to tick, and the rest is the plain-English how underneath.
      // No rep boxes, no timer — there is nothing to log but "done".
      const done = e.sets.every((s) => s.completed);
      const [label, ...how] = (e.coachingCue || "")
        .split("·")
        .map((c) => c.replace(/\*/g, "").trim())
        .filter(Boolean);
      segs.push({
        kind: "checklist",
        id: `task-${e.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
        title: e.name,
        subtitle: "",
        durationMin: 0,
        items: [{
          label: label || e.name,
          ...(how.length ? { note: how.map((c) => (/[.!?:]$/.test(c) ? c : `${c}.`)).join(" ") } : {}),
          done,
        }],
      });
      i++;
      continue;
    }

    if (e.role === "core") {
      // Core renders like every other block: one loggable row per movement
      // (video-linked title + target reps/time + a set-complete box), parsed
      // from the authored cue. Falls back to a single check row if unparseable.
      //
      // Back-to-back core slots are ONE card. Push W1 Friday authors its last
      // slot as "E1: Suitcase Carry / E2: Core from rotation", and each half
      // used to become its own card titled "Core", stacked on top of each other.
      const rows: SegExercise[] = [];
      for (; exercises[i]?.role === "core"; i++) {
        const c = exercises[i];
        const moves = coreMovements(c.coachingCue, restToSec(c.rest));
        // A core move swapped whole (applyEquipmentTier) is one row whose cue is
        // the swap's own lines, one per bullet, like any other swapped card.
        if (c.cueLines?.length && moves.length === 1) moves[0].cues = [...c.cueLines];
        rows.push(...(moves.length ? moves : [toSegExercise(c, "check")]));
      }
      segs.push({
        kind: "exercises",
        id: "core",
        title: "Core",
        subtitle: "",
        durationMin: 0,
        exercises: rows,
      });
      continue;
    }

    // Older flat documents lack slot metadata on both partners.
    const partner = exercises[i + 1];
    if (e.role === "superset" && partner?.role === "superset" &&
        e.pairSlot === partner.pairSlot && e.sets.length && partner.sets.length) {
      const a = exercises[i];
      const b = partner;
      const rounds = Math.min(a.sets.length, b.sets.length);
      const restAfterPairSec = Math.max(restToSec(a.rest), restToSec(b.rest)) || 90;
      ssCount++;
      segs.push({
        kind: "superset",
        id: `ss${ssCount}`,
        title: `Superset ${ssCount}`,
        subtitle: `${a.name} + ${b.name}`,
        a: toSegExercise({ ...a, sets: a.sets.slice(0, rounds) }, "weights"),
        b: toSegExercise({ ...b, sets: b.sets.slice(0, rounds) }, "weights"),
        rounds,
        restAfterPairSec,
      });
      const longer = a.sets.length > rounds ? a : b;
      if (longer.sets.length > rounds) {
        segs.push({
          kind: "exercises",
          id: `ss${ssCount}-remaining`,
          title: longer.name,
          subtitle: "Remaining sets",
          durationMin: 0,
          exercises: [toSegExercise({
            ...longer,
            rest: restToSec(longer.rest) ? longer.rest : `${restAfterPairSec}s`,
            sets: longer.sets.slice(rounds),
          }, "weights")],
        });
      }
      i += 2;
      continue;
    }

    // Everything else (power/strength/secondary/accessory, or an unpaired
    // superset leftover) → its own weighted card.
    segs.push({
      kind: "exercises",
      id: `ex${i}`,
      title: e.name,
      // An unpaired superset-role lift lands here. That happens legitimately —
      // `roleOf` assigns "superset" from the words "finisher"/"closing" too, and
      // Derek's closing slots are sometimes a single movement by design (drive
      // optimal "**Finisher:** Single-Leg Calf Raise"). Falling through to the
      // raw role printed a card subtitled the bare word "superset" under one
      // movement, which reads as a broken pair — reported from the app 2026-09-01
      // against drive efficient W15/W16. It is an accessory; say so.
      subtitle: ROLE_LABEL[e.role] ?? (e.role === "superset" ? "Accessory" : e.role),
      durationMin: 0,
      exercises: [toSegExercise(e, "weights")],
    });
    i++;
  }

  // A day can still hold two separate core slots (Push W1 Friday puts Side Hip
  // Lift inside its opening power circuit and a carry + deadbug at the end).
  // Two cards both titled "Core" read as a repeat, and two segments sharing the
  // id "core" would collide wherever a segment is looked up by id. A one-movement
  // core card is named for its movement, the way every lift card is; the id
  // gets a position suffix only on days that have more than one core card, so
  // every other day keeps the plain "core" id its saved logs already use.
  const cores = segs.filter((s): s is ExercisesSegment => s.kind === "exercises" && s.id === "core");
  if (cores.length > 1) {
    cores.forEach((s, n) => {
      if (n > 0) s.id = `core${n + 1}`;
      if (s.exercises.length === 1) {
        s.title = s.exercises[0].name;
        s.subtitle = "Core";
      }
    });
    const left = cores.filter((s) => s.title === "Core");
    if (left.length > 1) left.forEach((s, n) => n > 0 && (s.title = `Core ${n + 1}`));
  }

  // EVERY day starts with the standard warm-up (cardio + Derek's head-to-toe
  // mobility) — even when the authored markdown never wrote one down. A day
  // that is nothing but tick-off tasks (Week 22's fun-movement Saturday) is
  // not a training session and gets none.
  const tasksOnly = segs.length > 0 && segs.every((s) => s.id.startsWith("task-"));
  if (!tasksOnly && !segs.some((s) => s.id === "warmup")) {
    segs.unshift({
      kind: "checklist",
      id: "warmup",
      title: "Warmup",
      subtitle: "Cardio + mobility",
      durationMin: 0,
      items: standardWarmupItems(),
    });
  }
  return segs;
}

/**
 * Saved segments win (Spotter adjustments must survive a refresh) — EXCEPT
 * checklist CONTENT. Warm-ups/cooldowns are routine definitions, not user
 * data: when Derek updates the standard mobility routine, every saved log and
 * cache must pick it up on next load. So checklists always take the AUTHORED
 * items, carrying over only the user's ✓ state (by label; a fully-done saved
 * checklist stays fully done).
 */
export function reconcileChecklists(authored: Segment[], saved: Segment[]): Segment[] {
  return saved.map((s) => {
    // Migrate the LEGACY collapsed core (a single exercise literally named
    // "Core") to the authored per-movement layout. New-format saves (real
    // movement names) and Spotter-adjusted cores are left untouched.
    if (s.kind === "exercises" && s.id === "core") {
      const isOldFormat = s.exercises.length === 1 && /^core$/i.test(s.exercises[0]?.name || "");
      if (isOldFormat) {
        const auth = authored.find((a) => a.id === "core" && a.kind === "exercises");
        if (auth && auth.kind === "exercises") return auth;
      }
      return s;
    }
    if (s.kind !== "checklist") return s;
    const auth = authored.find((a) => a.id === s.id && a.kind === "checklist");
    if (!auth || auth.kind !== "checklist") return s;
    const allDone = s.items.length > 0 && s.items.every((i) => i.done);
    const doneByLabel = new Map(s.items.map((i) => [i.label, i.done]));
    return {
      ...auth,
      ...(s.id === "warmup" && s.durationMin >= 3 && s.durationMin <= checklistMinutes(auth) ? {durationMin:s.durationMin} : {}),
      items: auth.items.map((it) => ({ ...it, done: allDone || !!doneByLabel.get(it.label) })),
    };
  });
}

/**
 * Repair a saved session whose rest values are 0.
 *
 * A member-adjusted day keeps its SAVED segments (invariant 20 — her edit
 * wins), which is right for structure and wrong for a rest length: how long to
 * rest is programming, exactly like the mobility routine `reconcileChecklists`
 * refreshes, and nothing a member can do sets it to 0. Every classic core row
 * was built with `restSec: 0` until 2026-08-10, so without this the members who
 * hit the bug hardest — the ones who adjusted or tap-swapped the day — would be
 * the only ones the fix never reached.
 *
 * Only ever fills a MISSING value (`<= 0`) from the authored counterpart,
 * matched by segment id. A Spotter adjustment that deliberately shortened rest
 * is a real positive number and is left alone.
 */
export function healRests(authored: Segment[], saved: Segment[]): Segment[] {
  const authBySegId = new Map(authored.map((a) => [a.id, a]));
  const norm = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return saved.map((s) => {
    const a = authBySegId.get(s.id);
    if (!a) return s;
    if (s.kind === "exercises" && a.kind === "exercises") {
      const byName = new Map(a.exercises.map((e) => [norm(e.name), e]));
      // A swapped-in movement has no authored twin — fall back to any rest the
      // authored segment states, since a slot's rest belongs to the slot.
      const segRest = a.exercises.find((e) => e.restSec > 0)?.restSec ?? 0;
      return {
        ...s,
        exercises: s.exercises.map((e) =>
          e.restSec > 0
            ? e
            : { ...e, restSec: byName.get(norm(e.original?.name ?? e.name))?.restSec || segRest || CORE_REST_SEC }
        ),
      };
    }
    if (s.kind === "superset" && a.kind === "superset") {
      return s.restAfterPairSec > 0 ? s : { ...s, restAfterPairSec: a.restAfterPairSec || 90 };
    }
    return s;
  });
}

/**
 * Overlay a LEGACY saved log (old exercises format) onto freshly converted
 * segments so nobody's history disappears with the renderer change. Matches by
 * normalized exercise name + set index.
 */
export function mergeSavedExercises(segments: Segment[], saved: ClassicExercise[]): Segment[] {
  const norm = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const byName = new Map<string, ClassicExercise>();
  for (const e of saved) byName.set(norm(e.name), e);

  const patchEx = (ex: SegExercise, offset = 0) => {
    const s = byName.get(norm(ex.name));
    if (!s) return;
    ex.sets.forEach((set, i) => {
      const sv = s.sets[offset + i];
      if (!sv) return;
      set.weight = sv.weight ?? set.weight;
      set.actualReps = sv.actualReps ?? set.actualReps;
      set.completed = !!sv.completed;
    });
  };

  const next = structuredClone(segments);
  const offsets = remainingOffsets(next);
  for (const seg of next) {
    if (seg.kind === "exercises") seg.exercises.forEach(ex => patchEx(ex, offsets.get(seg.id)));
    if (seg.kind === "superset") { patchEx(seg.a); patchEx(seg.b); }
    if (seg.kind === "checklist") {
      const s = byName.get(seg.id === "warmup" ? norm("Warm-up") : norm("Cooldown"));
      if (s && s.sets.every((x) => x.completed)) seg.items.forEach((it) => (it.done = true));
    }
  }
  return next;
}

// Keep set indices continuous when a movement spans a pair and its own card.
// Derive the offset from existing segment IDs without adding document fields.
function remainingOffsets(segments: Segment[]) {
  const offsets = new Map<string, number>();
  for (const s of segments) {
    if (s.kind === "superset") offsets.set(s.id + "-remaining", s.rounds);
  }
  return offsets;
}

// ---------------------------------------------------------------------------
// Letting a CONTENT FIX reach a session the member has already opened.
//
// Opening a workout persists a snapshot of it. On the next load the saved
// segments were taken wholesale — only checklists were refreshed from the
// authored session — so any later correction to Derek's files or to the parser
// could never reach that day again. Derek hit it on 2026-08-07: push W1
// Thursday still showed the collapsed superset a day after the parser fix,
// purely because it was his "next up" session and had therefore been saved.
// Every content fix we ship has this problem, not just that one.
//
// Saved segments are trusted for a real reason: a Spotter adjustment or a
// tap-swap must survive a refresh. But both leave EVIDENCE — an adjustment
// persists `originalSegments`, and a swap sets `SegExercise.original`. With
// neither, the saved session is just the authored session with progress logged
// on it, and the authored structure is strictly better.

/** Has the MEMBER changed this session's structure, or is it just the authored
 * session with progress on it? Only a per-exercise swap is visible here; the
 * caller adds the Spotter-adjustment check (it lives in a separate field). */
export function isMemberAdjusted(saved: Segment[]): boolean {
  for (const s of saved) {
    const list = s.kind === "exercises" ? s.exercises : s.kind === "superset" ? [s.a, s.b] : [];
    if (list.some((e) => e.original)) return true;
  }
  return false;
}

/**
 * Rebuild the session from the AUTHORED structure, carrying logged progress.
 *
 * Structure (which movements exist, their names, sets, cues, videos) comes from
 * `authored`. Everything the member entered — weight, reps, completed ticks —
 * comes from `saved`, matched by exercise NAME rather than by position, so a
 * fix that splits one card into two still lands the logged sets on the right
 * one. A movement whose name changed loses its logged sets, which is correct:
 * it is not the same movement any more.
 */
export function adoptAuthored(authored: Segment[], saved: Segment[]): Segment[] {
  const norm = (s: string) => (s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const savedEx = new Map<string, SegExercise>();
  const tails = new Map<string, SegExercise>();
  const offsets = remainingOffsets(authored);
  const doneByLabel = new Map<string, boolean>();
  const allDoneIn = new Set<string>();
  const doneIntervals = new Set<string>();
  for (const s of saved) {
    if (s.kind === "exercises") for (const e of s.exercises) {
      const key = norm(e.name);
      if (s.id.endsWith("-remaining")) tails.set(s.id + ":" + key, e);
      else savedEx.set(key, e);
    }
    else if (s.kind === "superset") for (const e of [s.a, s.b]) savedEx.set(norm(e.name), e);
    else if (s.kind === "interval") { if (s.completed) doneIntervals.add(s.id); }
    else if (s.kind === "checklist") {
      // A checklist ticked off as a whole stays ticked even when the authored
      // routine has since gained rows — same rule reconcileChecklists uses.
      if (s.items.length > 0 && s.items.every((i) => i.done)) allDoneIn.add(s.id);
      for (const i of s.items) doneByLabel.set(`${s.id}::${i.label}`, i.done);
    }
  }

  // Index tails separately so even a partial or reordered save keeps set indices.
  for (const pair of [...saved, ...authored]) {
    if (pair.kind !== "superset") continue;
    for (const row of [pair.a, pair.b]) {
      const name = norm(row.name);
      const key = pair.id + "-remaining:" + name;
      const tail = tails.get(key);
      if (!tail) continue;
      const sets = savedEx.get(name)?.sets.slice() ?? [];
      tail.sets.forEach((set, i) => { sets[pair.rounds + i] = set; });
      savedEx.set(name, { ...row, sets });
      tails.delete(key);
    }
  }

  const carry = (ex: SegExercise, offset = 0): SegExercise => {
    const was = savedEx.get(norm(ex.name));
    if (!was) return ex;
    return {
      ...ex,
      sets: ex.sets.map((set, i) => {
        const old = was.sets[offset + i];
        if (!old) return set;
        return { ...set, weight: old.weight, actualReps: old.actualReps, completed: old.completed };
      }),
    };
  };

  return authored.map((a) => {
    if (a.kind === "exercises") return { ...a, exercises: a.exercises.map(ex => carry(ex, offsets.get(a.id))) };
    if (a.kind === "superset") return { ...a, a: carry(a.a), b: carry(a.b) };
    if (a.kind === "interval") return doneIntervals.has(a.id) ? { ...a, completed: true } : a;
    if (a.kind === "checklist") {
      const all = allDoneIn.has(a.id);
      return { ...a, items: a.items.map((it) => ({ ...it, done: all || !!doneByLabel.get(`${a.id}::${it.label}`) })) };
    }
    return a;
  });
}

/** A saved adjustment owns its layout even when authored slot IDs changed. */
export function restoreClassicSegments(authored: Segment[], saved: Segment[], originalSegments?: Segment[] | null) {
  return originalSegments || isMemberAdjusted(saved)
    ? healRests(authored, reconcileChecklists(authored, saved))
    : adoptAuthored(authored, saved);
}
