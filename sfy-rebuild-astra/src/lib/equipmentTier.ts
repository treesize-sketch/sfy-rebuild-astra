// equipmentTier.ts — DETERMINISTIC equipment substitution applied at session
// build from the member's saved equipment tier. This is the DEFAULT adaptation
// (every session, no model), distinct from the one-off Spotter "missing gear"
// Adjust flow. Subs come straight from DEREK'S EQUIPMENT PLAYBOOK
// (adjustPlaybook.ts EQUIPMENT_PLAYBOOK / repo-root ADJUSTMENT_PLAYBOOK.md) —
// nothing is invented. Keep the three in sync.
//
// Tiers:
//   full_gym    — barbell + machines + everything. No changes.
//   home_basic  — dumbbells + bands + a bench, no barbell/machines/pull-up bar.
//                 (playbook "DUMBBELLS ONLY" + "BANDS AVAILABLE")
//                 Derek, 2026-10-03: dumbbells are REQUIRED; bands, an exercise
//                 ball or a suspension trainer are optional upgrades, and there
//                 is NO pull-up bar. His swaps for this tier default to
//                 dumbbell-only (DEREK_SWAPS below).
//   bodyweight  — no equipment. (playbook "BODYWEIGHT ONLY")

import type { ClassicExercise, ClassicSet } from "./classicSegments";
import { expandCooldownCue } from "./cooldownRoutine";
import { isTrackedPRName } from "./prRules";

export type EquipmentTier = "full_gym" | "home_basic" | "bodyweight";

export const EQUIPMENT_TIERS: { key: EquipmentTier; label: string; blurb: string }[] = [
  { key: "full_gym", label: "Full gym", blurb: "Barbell, machines, the works." },
  { key: "home_basic", label: "Home (dumbbells + bands)", blurb: "Dumbbells, bands, a bench." },
  { key: "bodyweight", label: "Bodyweight only", blurb: "No equipment — variation ladders keep it progressing." },
];

/**
 * How a swapped move handles a per-side / per-leg suffix on the authored reps.
 *   undefined → strip it (a bilateral move never inherits "/side" or "/leg")
 *   "keep"    → keep the authored suffix if there is one, never add one
 *   "/leg" | "/side" → the move is unilateral: always prescribe per leg / side
 */
type SideRule = "keep" | "/leg" | "/side";

interface Sub {
  /** New exercise name (the CANONICAL rung when a ladder exists). */
  to: string;
  /** The swapped move's OWN coaching cue. Nothing from the authored lift's cue
   * is carried over (Derek, 2026-10-03: no "@ ~60%" on a Push-Up). This is also
   * the text the "Swap it" menu shows (tierSubsFor), so a RULES cue stays as it
   * was on main and `face` holds the card line instead. */
  cue: string;
  /** The card face when it differs from `cue`: one short line, 14 words or
   * fewer, so shortCue never cuts it off. */
  face?: string;
  /** Extra lines that render under "More detail", never on the card face. */
  detail?: string[];
  /** Add the plain effort note (EFFORT_NOTE) under "More detail". */
  effort?: true;
  /** Set to true when the sub can't be done at all in this tier → drop it. */
  drop?: boolean;
  /** Why a dropped move is gone, for the change log. Plain words. */
  dropNote?: string;
  /** Keep the authored move and its dose; only append `cue`. */
  keep?: boolean;
  /** Progression ladder id + ordered rungs (easiest → hardest). The member's
   * current rung persists (see readLadderRungs) and the session prescribes it —
   * progressive overload via mechanics instead of load. `to` must appear in
   * `steps`; its index is the default rung for members with no history. */
  ladderId?: string;
  steps?: string[];
  /** The swapped move's own dose. `sets` omitted keeps the authored set count.
   * With no dose, reps come from the authored prescription, cleaned: no load or
   * percent note, no "RM", and the per-side rule below. */
  dose?: { sets?: number; reps: string };
  side?: SideRule;
  /** Derek's next rung. Shown in the app cue as "Next step: …". */
  progression?: string;
  /** False for timed holds and stretches: never a PR slot. */
  pr?: false;
  /** No demo clip exists for this name yet: the cue is the whole explanation. */
  noClip?: true;
}

interface Rule {
  /** Matches the authored exercise name (already lowercased). */
  match: RegExp;
  /** Limit the rule to some roles (e.g. a passive hang in a cooldown). */
  roles?: (role: string) => boolean;
  home_basic?: Sub;
  bodyweight?: Sub;
}

// Effort note for every barbell → DB/bodyweight swap (playbook REP RULE).
// EFFORT is the wording the "Swap it" menu has always shown (tierSubsFor), kept
// as is so those menus don't change. The session card shows EFFORT_NOTE, in
// plain sentences, under "More detail" (Critiquito HOLD on #172).
const EFFORT = "Match effort, not the number — expect higher reps at this load; stop 1–2 reps shy of failure.";
const EFFORT_NOTE = "Match the effort, not the number. Expect more reps at this weight and stop 1 to 2 reps before you'd fail.";

/** A card face longer than this gets cut off by shortCue. */
const FACE_WORDS = 14;

// ---- DEREK'S EQUIPMENT-SWAP ANSWERS (2026-10-03) ---------------------------
// Checked BEFORE the already-doable exemption below, because several of these
// names would otherwise be exempt by keyword ("Box Jump" has "jump", "Suitcase
// Carry" has "carry", "Lateral Lunge Plate Slide" has "lunge", and every "DB"
// move is exempt for home members). A rule here applies only to the tiers it
// names; a tier it leaves out falls through to the normal path.
//
// Derek's global rule: every swapped move carries its OWN reps and its OWN cue.
// Nothing inherits from the authored lift (no "@ ~60%" on a Push-Up, no "/side"
// or "/leg" carried onto a two-sided move). Where he gave no reps, the dose is
// the authored sets and reps, cleaned (see cleanReps), unless `dose` says
// otherwise. `progression` is his next rung, shown as a short "Next step" note.
//
// Moves with no demo clip yet are marked `noClip`: the cue is the explanation.
const PASSIVE_ROLE = (role: string) => role === "warmup" || role === "cooldown";

const DOORWAY_LAT_STRETCH: Sub = {
  to: "Doorway Lat Stretch",
  cue: "Hold a door frame at shoulder height and sit your hips back.",
  detail: ["Let your lats lengthen. 60s total, in one hold or a few short ones."],
  dose: { sets: 1, reps: "60s" },
  pr: false,
};

const WALL_SIT: Sub = {
  to: "Wall Sit",
  cue: "Back flat against a wall, thighs level with the floor, knees over ankles. Hold.",
  dose: { sets: 3, reps: "45-60s" }, // Marcella, 2026-10-03
  progression: "Reverse Nordic or Sissy Squat",
  pr: false,
};

const BROAD_JUMP: Sub = {
  to: "Broad Jump",
  cue: "Jump forward as far as you can and stick the landing.",
  detail: ["Walk back between reps."],
};

// Both towel moves lead with the anchor check (Critiquito HOLD on #172).
const TOWEL_FACE = "Towel around a sturdy post. Test that it won't slip before you lean back.";

const REVERSE_CRUNCH: Sub = {
  to: "Reverse Crunch",
  cue: "Knees bent, curl your hips up off the floor, then lower slowly.",
};

const DEREK_SWAPS: Rule[] = [
  // Dead hang in a warmup or cooldown is decompression, not grip work. Derek:
  // Doorway Lat Stretch for the cooldown hang only, never a threshold hang.
  {
    match: /\b(dead ?-?hangs?|passive hangs?|bar hangs?)\b/,
    roles: PASSIVE_ROLE,
    home_basic: DOORWAY_LAT_STRETCH,
    bodyweight: DOORWAY_LAT_STRETCH,
  },
  // Dead hang as GRIP work (the member's weak-grip focus). NOT a stretch.
  {
    match: /\b(dead ?-?hangs?|passive hangs?|bar hangs?)\b/,
    home_basic: {
      to: "DB Farmer Hold",
      cue: "Use a heavy pair you can hold with tall posture. Squeeze hard.",
      detail: ["Dumbbells at your sides, shoulders down, arms straight. Hold for the time shown."],
      pr: false,
      noClip: true,
    },
    bodyweight: {
      to: "Anchored Towel Row Hold",
      cue: TOWEL_FACE,
      detail: ["Loop a towel around a sturdy post or railing and hold one end in each hand. Lean back, row up, and hold the top while you squeeze the towel hard."],
      pr: false,
      noClip: true,
    },
  },
  { match: /\bbox jumps?\b/, home_basic: BROAD_JUMP, bodyweight: BROAD_JUMP },
  {
    // Both tiers: no tier has a pull-up bar to hang from.
    match: /\bhanging (leg|knee) raises?\b/,
    home_basic: REVERSE_CRUNCH,
    bodyweight: REVERSE_CRUNCH,
  },
  {
    match: /\bpec fl(y|ye|ies|yes)\b/,
    bodyweight: { to: "Wide Push-Up", cue: "Hands wider than your shoulders. Lower your chest between them, then press up.", noClip: true },
  },
  {
    match: /^(?!.*\b(side plank|trx|suspension|band|banded)\b).*\b(rear[- ]delt|reverse) fl(y|ye|ies|yes)\b/,
    bodyweight: {
      to: "Prone Y-T Raise",
      cue: "Lie face down, thumbs up. Lift your arms into a Y, then a T.",
      detail: ["Squeeze your shoulder blades. One Y and one T is one rep."],
    },
  },
  {
    match: /\bfrench press\b/,
    bodyweight: {
      to: "Close-Grip Push-Up",
      cue: "Hands a little narrower than your shoulders, elbows tucked in.",
      // Derek: "Bench/Chair Dip". This tier has no bench, so the member text says chair.
      progression: "Chair Dip",
      noClip: true,
    },
  },
  {
    // Biceps curls with a dumbbell. Derek: drop it; the rows cover biceps.
    match: /^(?!.*\b(leg curls?|hamstring|curl[- ]?ups?)\b).*\b(db|dumbbell|biceps?|hammer)\b.*\bcurls?\b/,
    bodyweight: { to: "", cue: "", drop: true, dropNote: "Your rows already work your biceps." },
  },
  {
    match: /^(?!.*\b(upright|inverted|towel)\b).*\b(db|dumbbell)\b.*\brows?\b/,
    bodyweight: {
      to: "Anchored Towel Row",
      cue: TOWEL_FACE,
      detail: ["Loop a towel around a sturdy post or railing and hold one end in each hand. Lean back with straight arms, then row your chest to your hands. Walk your feet forward to make it harder."],
      noClip: true,
    },
  },
  {
    match: /\b(single[- ]leg|sl)\s+lateral raises?\b/,
    bodyweight: { to: "", cue: "Use water bottles or cans.", keep: true },
  },
  {
    // Machine leg curl. Leaves the no-machine versions alone.
    match: /^(?!.*\b(slid\w*|slider|ball|swiss|stability|band|banded|towel|nordic|heel)\b).*\bleg curls?\b/,
    // Same move the hamstring-slide clip demonstrates ("sliding leg curl" alias).
    bodyweight: {
      to: "Sliding Leg Curl",
      cue: "Towel under your heels on a hard floor. Hips up, curl heels in.",
      detail: ["Slide your heels in toward you, then back out under control."],
    },
    home_basic: {
      to: "Heel Slide",
      cue: "On your back, towel under your heels. Lift your hips, slide your heels in.",
      detail: ["Use a hard floor. Slide your heels back out under control."],
      progression: "Ball Leg Curl, if you own an exercise ball",
      noClip: true,
    },
  },
  { match: /\bleg extensions?\b/, home_basic: WALL_SIT, bodyweight: WALL_SIT },
  {
    match: /\b(lateral lunge plate slide|plate slide)\b/,
    bodyweight: {
      to: "Lateral Lunge with Towel Slide",
      cue: "Towel under the sliding foot. Slide it out and sit into the other hip.",
      detail: ["Use a hard floor. Pull the foot back in to stand."],
      side: "/side",
      noClip: true,
    },
  },
  {
    match: /\b(single[- ]leg|sl|1[- ]leg)\s+(hyperextensions?|back extensions?)\b/,
    bodyweight: {
      to: "Single-Leg RDL",
      cue: "Hinge at the hip on one leg, back flat, free leg reaching back.",
      detail: ["Touch a wall for balance if you need it."],
      side: "/leg",
    },
  },
  {
    match: /\b(hyperextensions?|back extensions?)\b/,
    bodyweight: {
      to: "Bodyweight Good Morning",
      cue: "Hands behind head. Hips back with a flat back, then stand tall.",
      detail: ["Soft knees. Go until you feel your hamstrings stretch."],
    },
  },
  {
    match: /\bsuitcase carry\b/,
    bodyweight: {
      to: "Side Plank",
      cue: "Elbow under your shoulder, body in one straight line, hips up.",
      dose: { sets: 2, reps: "30s/side" }, // Marcella, 2026-10-03: a unilateral hold, per side
      progression: "a real suitcase carry with a loaded suitcase or bag",
      pr: false,
    },
  },
];

// Plain card line for the Inverted Row subs (the menu keeps the old cue).
const INVERTED_ROW_FACE = "Use a sturdy table or a bar in a rack, or skip it.";

// Order matters: first match wins, so put more-specific patterns first.
const RULES: Rule[] = [
  // ---- vertical press ----
  {
    match: /\b(overhead press|ohp|push press|military press)\b/,
    home_basic: { to: "DB Overhead Press", cue: `${EFFORT} Single-arm if the load feels light.`, face: "Single-arm if the load feels light.", effort: true },
    bodyweight: {
      to: "Pike Push-Up",
      cue: "Hips high, head between hands.",
      dose: { sets: 2, reps: "8" }, // Derek, 2026-10-03 interim
      ladderId: "vpress",
      steps: ["Incline Pike Push-Up", "Pike Push-Up", "Feet-Elevated Pike Push-Up"],
    },
  },
  // ---- horizontal press ----
  {
    match: /\b(bench press|bench|close[- ]grip bench|pin bench)\b/,
    home_basic: { to: "DB Bench Press", cue: `${EFFORT} Floor press if you have no bench.`, face: "Floor press if you have no bench.", effort: true },
    bodyweight: {
      to: "Push-Up",
      cue: "Full range — chest to an inch off the floor, full lockout.",
      face: "Full range: chest to an inch off the floor, then full lockout.",
      ladderId: "hpress",
      steps: ["Incline Push-Up", "Push-Up", "Feet-Elevated Push-Up", "Archer Push-Up"],
    },
  },
  // ---- hinge / deadlift ----
  {
    match: /\b(deadlift|rdl|romanian|seedman.*deadlift|hybrid deadlift|good ?morning)\b/,
    home_basic: { to: "DB Romanian Deadlift", cue: `${EFFORT} Single-leg RDL if the DBs run light.`, face: "Single-leg RDL if the DBs run light.", effort: true },
    bodyweight: {
      to: "Single-Leg Hip Thrust",
      cue: "Hips fully locked out; pause at the top.",
      side: "/leg",
      ladderId: "hinge",
      steps: ["Glute Bridge", "Single-Leg Hip Thrust", "Paused Single-Leg Hip Thrust"],
    },
  },
  // ---- hip thrust ----
  {
    match: /\bhip thrust\b/,
    home_basic: { to: "Single-Leg DB Hip Thrust", cue: `${EFFORT} Hold a DB on the working hip.`, face: "Hold a DB on the working hip.", effort: true, side: "/leg" },
    bodyweight: {
      to: "Single-Leg Hip Thrust",
      cue: "Drive through the heel; pause at lockout.",
      side: "/leg",
      ladderId: "hinge", // same movement family as the hinge sub — shared rung
      steps: ["Glute Bridge", "Single-Leg Hip Thrust", "Paused Single-Leg Hip Thrust"],
    },
  },
  // ---- squat patterns ----
  {
    match: /\b(back squat|front squat|pin squat|barbell squat|hack squat)\b/,
    home_basic: { to: "Goblet Squat", cue: `${EFFORT} Bulgarian split squat if a single DB runs light.`, face: "Bulgarian split squat if a single DB runs light.", effort: true },
    bodyweight: {
      to: "Bulgarian Split Squat",
      cue: "Rear foot elevated; controlled depth.",
      side: "/leg",
      ladderId: "squat",
      steps: ["B-Stance Chair Squat", "Split Squat", "Bulgarian Split Squat", "Deficit Bulgarian Split Squat"],
    },
  },
  // ---- horizontal pull / rows ----
  {
    match: /\b(barbell row|bent[- ]over row|pendlay|t[- ]bar row)\b/,
    home_basic: { to: "1-Arm DB Row", cue: "Chest-supported on a bench if your low back is a factor.", side: "/side" },
    bodyweight: {
      to: "Inverted Row",
      cue: "Under a sturdy table or a bar in a rack; skip if nothing safe is available.",
      face: INVERTED_ROW_FACE,
      ladderId: "hpull",
      steps: ["High Inverted Row", "Inverted Row", "Feet-Elevated Inverted Row"],
    },
  },
  // ---- vertical pull ----
  {
    match: /\b(pull[- ]?ups?|chin[- ]?ups?|lat pulldowns?|pulldowns?)\b/,
    home_basic: { to: "Band Lat Pulldown", cue: "Anchor a band overhead; add a 1-arm DB row for load." },
    bodyweight: {
      to: "Inverted Row",
      cue: "No bar/rings → inverted row under something sturdy, or skip.",
      face: INVERTED_ROW_FACE,
      drop: false,
      ladderId: "hpull",
      steps: ["High Inverted Row", "Inverted Row", "Feet-Elevated Inverted Row"],
    },
  },

  // ---- IMPLEMENT-BASED RULES (added 2026-07-26) --------------------------
  // The rules above match BARBELL movement names, so the filter only ever
  // covered barbells and pull-up bars. The 2026-07-26 beta test found KB Clean,
  // KB Fly and Cable Woodchop served intact to a dumbbells-and-bands member
  // whose tier was stored correctly. These catch the implement itself.
  //
  // Faithful to DEREK'S EQUIPMENT PLAYBOOK: a kettlebell movement becomes the
  // same movement with the implement they own (DUMBBELLS ONLY), and cable work
  // becomes band work (BANDS AVAILABLE). Power patterns fall back to the
  // playbook's own bodyweight power list (pogo/skater hops, jump squats).
  {
    // KB clean/snatch/swing = POWER. Playbook bodyweight power: jump squats,
    // skater hops, pogo hops.
    match: /\b(kb|kettlebell)\b.*\b(clean|snatch|swing|high pull)\b|\b(clean|snatch|swing)\b.*\b(kb|kettlebell)\b/,
    home_basic: { to: "DB Clean", cue: `${EFFORT} Same movement, dumbbell in place of the bell.`, face: "Same movement, dumbbell in place of the bell.", effort: true, side: "keep" },
    bodyweight: {
      to: "Squat Jump",
      cue: "Maximum acceleration on every rep; land soft.",
      dose: { sets: 3, reps: "5" }, // Derek, 2026-10-03 interim
      ladderId: "power",
      steps: ["Pogo Hop", "Squat Jump", "Skater Hop"],
    },
  },
  {
    // Kettlebell FLY/press accessory → the dumbbell version. Spotter's live
    // equipment-adjust already resolves KB Fly → DB Fly, so this matches it.
    match: /\b(kb|kettlebell)\b.*\b(fly|flye|press|raise|curl|pullover)\b/,
    home_basic: { to: "DB Fly (on bench)", cue: "Dumbbells in place of the bell — same movement, same effort.", face: "Dumbbells in place of the bell. Same movement, same effort." },
    bodyweight: {
      to: "Push-Up",
      cue: "No load available — press the same pattern with bodyweight.",
      face: "No load needed. Press the same pattern with your bodyweight.",
      ladderId: "hpress",
      steps: ["Incline Push-Up", "Push-Up", "Feet-Elevated Push-Up", "Archer Push-Up"],
    },
  },
  {
    // Med-ball POWER work. Derek's playbook lists the no-equipment power
    // substitutes explicitly: "pogo hops, skater hops, sit-to-stand jumps, jump
    // lunges/squats, plyo push-ups, low depth jumps, or simply maximum
    // acceleration on every concentric." A rotational/lateral throw maps to the
    // skater hop; a scoop/overhead throw maps to the jump. Nothing invented.
    match: /\b(med ?ball|medicine ball|slam ?ball)\b.*\b(rotational|rotation|shotput|side)\b/,
    home_basic: { to: "Skater Hop", cue: "Max lateral push-off, stick the landing. Same intent: fast and explosive.", side: "/side" },
    bodyweight: {
      to: "Skater Hop",
      cue: "Max lateral push-off, stick the landing.",
      side: "/side",
      ladderId: "power",
      steps: ["Pogo Hop", "Squat Jump", "Skater Hop"],
    },
  },
  {
    match: /\b(med ?ball|medicine ball|slam ?ball)\b/,
    home_basic: { to: "Squat Jump", cue: "Maximum acceleration on every rep; land soft.", dose: { sets: 3, reps: "5" } },
    bodyweight: {
      to: "Squat Jump",
      cue: "Maximum acceleration on every rep; land soft.",
      dose: { sets: 3, reps: "5" }, // Derek, 2026-10-03 interim
      ladderId: "power",
      steps: ["Pogo Hop", "Squat Jump", "Skater Hop"],
    },
  },
  {
    // The original passive-hang guess. Sessions never reach it now: Derek's
    // answers in DEREK_SWAPS (Doorway Lat Stretch for a cooldown hang, a grip
    // hold for grip work) are checked first. It stays so the "Swap it" menu a
    // Full gym member sees for a hang is the same as on main (tierSubsFor).
    match: /\b(dead ?hang|passive hang|bar hang)\b/,
    home_basic: { to: "Doorway Lat Stretch", cue: "Grip a door frame, sit your hips back, let the lats lengthen. 60s." },
    bodyweight: { to: "Doorway Lat Stretch", cue: "Grip a door frame, sit your hips back, let the lats lengthen. 60s." },
  },
  // ---- cable / machine work → bands (playbook BANDS AVAILABLE) ----
  // Matched by MOVEMENT, never generically: a blanket "cable → Band Woodchop"
  // would turn a cable row into a woodchop. Anything not listed here falls
  // through untouched rather than being mapped to something wrong.
  {
    match: /\b(cable|machine|band)\b.*\b(woodchop|wood chop|chop|rotation|rotational|pallof)\b/,
    // Reuses the cable-woodchop clip (Derek, 2026-08-10) rather than a second
    // shoot — the line of pull is identical, so the cue carries the only thing
    // that actually differs: where the band gets tied off.
    home_basic: {
      to: "Band Woodchop",
      cue: "Tie a band off at shoulder height to chop down, ankle height to lift up — same line of pull as the cable.",
      face: "Band at shoulder height to chop down, ankle height to lift up.",
      detail: ["Same line of pull as the cable."],
    },
    // WAS "Plank Shoulder Tap" until 2026-08-10. That movement is BANNED in
    // Derek's own programming — every block file says so in as many words
    // ("item-15 clean — no bird dog, no plank shoulder taps, any tier") — and
    // this rule was serving it to bodyweight-tier members anyway. It also has
    // no clip, so it reached them as a name with no video. Derek's call: the
    // Kazakhstan Crunch, his named transverse-plane pick, which is authored in
    // all four blocks and filmed.
    bodyweight: {
      to: "Kazakhstan Crunch",
      cue: "Rotate under control — drive the far shoulder across, don't yank the neck.",
      face: "Rotate under control. Drive the far shoulder across and don't yank your neck.",
    },
  },
  {
    match: /\b(cable|machine)\b.*\b(row|seated row)\b/,
    home_basic: { to: "1-Arm DB Row", cue: "Chest-supported on a bench if your low back is a factor.", side: "/side" },
    bodyweight: {
      to: "Inverted Row",
      cue: "Under a sturdy table or a bar in a rack; skip if nothing safe is available.",
      face: INVERTED_ROW_FACE,
      ladderId: "hpull",
      steps: ["High Inverted Row", "Inverted Row", "Feet-Elevated Inverted Row"],
    },
  },
  {
    match: /\b(cable|machine|pec dec|pec deck|smith)\b.*\b(press|fly|flye|crossover)\b/,
    home_basic: { to: "DB Bench Press", cue: `${EFFORT} Floor press if you have no bench.`, face: "Floor press if you have no bench.", effort: true },
    bodyweight: {
      to: "Push-Up",
      cue: "Full range — chest to an inch off the floor, full lockout.",
      face: "Full range: chest to an inch off the floor, then full lockout.",
      ladderId: "hpress",
      steps: ["Incline Push-Up", "Push-Up", "Feet-Elevated Push-Up", "Archer Push-Up"],
    },
  },
];

/** All ladders, keyed by id — derived from RULES so there's one source of truth. */
export const LADDERS: Record<string, string[]> = (() => {
  const out: Record<string, string[]> = {};
  for (const r of RULES) {
    for (const sub of [r.home_basic, r.bodyweight]) {
      if (sub?.ladderId && sub.steps) out[sub.ladderId] = sub.steps;
    }
  }
  return out;
})();

/** Locate an exercise name on any ladder → { id, index, steps } (or null). */
export function ladderForName(name: string): { id: string; index: number; steps: string[] } | null {
  const n = (name || "").trim().toLowerCase();
  for (const [id, steps] of Object.entries(LADDERS)) {
    const index = steps.findIndex((s) => s.toLowerCase() === n);
    if (index >= 0) return { id, index, steps };
  }
  return null;
}

export type LadderRungs = Record<string, number>;

/** Per-user rung persistence (localStorage; client-only, guarded for tests/SSR). */
export function readLadderRungs(uid: string): LadderRungs {
  try {
    if (typeof window === "undefined") return {};
    const raw = window.localStorage.getItem(`sfy_ladder_rungs_${uid}`);
    return raw ? (JSON.parse(raw) as LadderRungs) : {};
  } catch {
    return {};
  }
}

export function writeLadderRungs(uid: string, rungs: LadderRungs): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(`sfy_ladder_rungs_${uid}`, JSON.stringify(rungs));
  } catch {}
}

// Names that are ALREADY tier-doable → never swap (avoids turning a DB move into
// another DB move, or touching bodyweight core/plyo work).
// NOTE: "rower/rowing" (the cardio machine) is deliberately NOT the bare word
// "row" — a bare \brow\b silently exempted Barbell/Bent-Over Row from
// substitution (bug found Jul 24; the horizontal-pull rule was dead code).
// Doable with NO equipment at all — safe to exempt in every tier.
const ALREADY_OK_BODYWEIGHT =
  /\b(push[- ]?ups?|plank|hollow|crunch|dead ?bug|bulgarian|split squat|lunge|step[- ]?downs?|step[- ]?ups?|calf|nordic|glute|carry|jump|hop|bound|skater|sprint|inverted)\b/;

// Additionally fine for home_basic, which HAS dumbbells, bands, a bench and
// (usually) a cardio machine. These must NOT be exempt for bodyweight members —
// a bodyweight user owns no dumbbells, so exempting "DB …" from substitution
// silently served them gear they don't have. Same class of bug as the bare-`row`
// exemption fixed on Jul 24; found again 2026-07-26.
// NOTE: med ball / slam ball are NOT here. They were, and a PR-tracked "Med Ball
// Rotational Throw" was served to a dumbbells-and-bands member as a result
// (beta pass 2, 2026-07-27). A home gym has dumbbells and bands; it does not
// have a medicine ball. Cardio machines stay exempt — "bike"/"rower" days are
// written as "or equivalent" and most home members have or can improvise one.
const ALREADY_OK_HOME_EXTRA =
  /\b(db|dumbbell|band|goblet|pallof|bike|rower|rowing|erg\b|cardio|renegade)\b/;

/**
 * Every substitution Derek's equipment playbook offers for this movement, across
 * both tiers, easiest-first within each ladder.
 *
 * Exposed so the per-exercise "Swap it" list can be built from the SAME table
 * that drives automatic tier substitution — one source of truth for "what may
 * this movement become," per invariant 6. Returns [] for a movement the playbook
 * has no rule for; callers must handle that rather than inventing something.
 */
export function tierSubsFor(exerciseName: string, tier?: EquipmentTier): { to: string; cue: string }[] {
  const n = (exerciseName || "").toLowerCase();
  const out: { to: string; cue: string }[] = [];
  const push = (s?: Sub) => {
    if (!s || s.drop || s.keep || !s.to) return;
    // A ladder's rungs ARE the substitution options — easiest to hardest.
    for (const step of s.steps ?? [s.to]) {
      if (!out.some((o) => o.to.toLowerCase() === step.toLowerCase())) out.push({ to: step, cue: s.cue });
    }
  };
  if (tier === "home_basic" || tier === "bodyweight") {
    // A member on a geared tier: the same lookup the session swap uses, for
    // their tier only. Role-free (the "Swap it" list is for a lift slot, so a
    // passive-hang rule never applies here).
    push(findSub(DEREK_SWAPS, n, "", tier) ?? findSub(RULES, n, "", tier));
    return out;
  }
  // Full gym, or no tier given: exactly the list main has always offered, from
  // the playbook RULES only. Derek's 2026-10-03 swaps are for members without
  // the gear, so they never show up in a Full gym menu.
  const rule = RULES.find((r) => r.match.test(n));
  if (!rule) return [];
  push(rule.home_basic);
  push(rule.bodyweight);
  return out;
}

function alreadyOk(name: string, tier: EquipmentTier): boolean {
  if (ALREADY_OK_BODYWEIGHT.test(name)) return true;
  return tier === "home_basic" && ALREADY_OK_HOME_EXTRA.test(name);
}

/** First rule in `rules` that matches the name and role AND has a sub for this
 * tier. A rule written for one tier never blocks a later rule for the other. */
function findSub(rules: Rule[], name: string, role: string, tier: "home_basic" | "bodyweight"): Sub | undefined {
  for (const r of rules) {
    if (!r.match.test(name)) continue;
    if (r.roles && !r.roles(role)) continue;
    const sub = r[tier];
    if (sub) return sub;
  }
  return undefined;
}

// A served rung that works one side at a time. A ladder can mix two-sided and
// one-sided rungs (Glute Bridge and Single-Leg Hip Thrust share "hinge"), so a
// per-leg rule only applies to a rung that is actually unilateral.
const UNILATERAL = /\b(single[- ](leg|arm)|sl|1[- ](arm|leg)|split squat|bulgarian|b-stance|lunge|skater|side plank|step[- ]?ups?)\b/i;

const SIDE_SUFFIX = /\s*(\/\s*(side|leg|arm|each)|(per|each)\s+(side|leg|arm))\b/gi;

/**
 * Authored reps → the swapped move's reps. Drops a load or percent note
 * ("@ ~60%"), turns a bare "8RM" into "8", and applies the per-side rule.
 * Rep ranges use a plain hyphen.
 */
export function cleanReps(reps: string, side?: SideRule): string {
  const raw = reps || "";
  const authoredSide = raw.match(/\/\s*(side|leg)\b/i)?.[1]?.toLowerCase();
  const r = raw
    .replace(/@.*$/, "")
    .replace(/(\d)\s*RM\b/gi, "$1")
    .replace(SIDE_SUFFIX, "")
    .replace(/\s*[–—]\s*/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  if (!r) return r;
  if (side === "keep") return authoredSide ? `${r}/${authoredSide}` : r;
  if (side === "/leg" || side === "/side") return `${r}${side}`;
  return r;
}

/** The swapped move's sets: its own count and reps, logged state carried by index. */
function swappedSets(ex: ClassicExercise, sub: Sub, subName: string): ClassicSet[] {
  const first = ex.sets[0];
  const authored = first ? first.repsText || (first.targetReps ? `${first.targetReps}` : "") : "";
  const side = sub.side && (!sub.steps || UNILATERAL.test(subName)) ? sub.side : undefined;
  // A LADDER (Week 22: "12 easy", "8 moderate", "5RM") keeps one target per
  // set unless the playbook gives the sub its own dose. Copying set 1 onto
  // every set turned the 5RM attempt into a third easy set of 12.
  const labels = ex.sets.map((s) => s.repsText || "");
  if (!sub.dose && new Set(labels).size > 1 && labels.every(Boolean)) {
    const perSide = side === "/leg" || side === "/side" ? side : "";
    return ex.sets.map((s) => {
      const [num, ...desc] = (s.repsText as string).split(" ");
      return { ...s, repsText: [`${num}${perSide}`, ...desc].join(" ") };
    });
  }
  const reps = sub.dose?.reps ?? cleanReps(authored, side);
  const count = sub.dose?.sets ?? ex.sets.length;
  if (!count) return ex.sets;
  const targetReps = parseInt(reps.match(/\d+/)?.[0] ?? "", 10) || first?.targetReps || 0;
  return Array.from({ length: count }, (_, i) => ({
    ...(ex.sets[i] ?? first ?? { weight: "", actualReps: "", completed: false }),
    targetReps,
    repsText: reps,
  }));
}

/** Prescription in the authored core/cooldown style: "3×8-12", "2×30s/side". */
function doseText(sets: ClassicSet[]): string {
  const reps = sets[0]?.repsText || (sets[0]?.targetReps ? `${sets[0].targetReps}` : "");
  return sets.length && reps ? `${sets.length}×${reps}` : "";
}

const GENERIC_SLOT = /^(warm[- ]?up|core|cool[- ]?down|passive holds?|holds?)$/i;

/** Roles that render as their own card (exercisesToSegments), never paired. */
const STANDALONE = new Set(["power-primary", "power-primer", "strength-primary", "accessory"]);

/**
 * Core, warmup and cooldown are often authored as ONE row whose cue lists the
 * movements ("Hanging Leg Raise 3×8–12 (sagittal) + Side Plank …", "Dead Hang
 * 60s (accumulated or continuous) + Deep Squat Hold 60s …"). The app splits
 * that cue into rows (coreMovements / cooldownItems) and the Week 1 email
 * prints it, so the swap has to happen inside the text. Only Derek's named
 * swaps are applied here; the rest of the line stays as authored.
 */
function rewriteSlotCue(cue: string, role: string, tier: "home_basic" | "bodyweight"): string {
  let text = cue || "";
  if (role === "cooldown" || role === "warmup") {
    const sub = findSub(DEREK_SWAPS, "dead hang", role, tier);
    if (sub && role === "cooldown") text = expandCooldownCue(text);
    if (sub) {
      text = text.replace(
        /\b(?:passive\s+)?(?:dead\s*-?\s*hangs?|bar\s+hangs?|passive\s+hangs?)\b(?:\s*\d+\s*[×x]\s*\d+\s*s(?:ec)?\b|\s*\d+(?:\s*[–-]\s*\d+)?\s*s(?:ec)?\b)?/gi,
        `${sub.to} ${sub.dose?.reps ?? ""}`.trim()
      );
    }
  }
  if (role === "core") {
    const sub = findSub(DEREK_SWAPS, "hanging leg raise", role, tier);
    if (sub) {
      // "Hanging Leg Raise 3×8–12 *(sagittal)*" → "Reverse Crunch 3×8-12 *(<own cue>)*".
      // The authored plane label ("sagittal") is not carried: it is authoring
      // shorthand, and the swapped move says what to do in plain words.
      // Drive writes "Hanging Leg Raise: 2×10 — knees to chest, no swing": the
      // colon is optional, and an authored coaching tail after a dash stays as
      // the row's cue (it fits the reverse crunch too), so no note is added
      // there; a note in front of the tail would end up in the row's name.
      text = text.replace(
        /\bhanging\s+(?:leg|knee)\s+raises?\b(?:\s*:?\s*(\d+)\s*[×x]\s*([\d–\-]+s?))?(\s*\*?\(([^)]*)\)\*?)?/gi,
        (m: string, sets: string | undefined, reps: string | undefined, _paren: string | undefined, _note: string | undefined, offset: number, all: string) => {
          const dose = sets && reps ? ` ${sets}×${cleanReps(reps)}` : "";
          const tail = /^\s+[—–]\s/.test(all.slice(offset + m.length));
          // Lowercase inside the parentheses, like the authored notes it replaces.
          const note = sub.cue.replace(/\.$/, "").replace(/^./, (c) => c.toLowerCase());
          return tail ? `${sub.to}${dose}` : `${sub.to}${dose} *(${note})*`;
        }
      );
    }
  }
  return text;
}

const wordCount = (t: string) => t.split(/\s+/).filter(Boolean).length;

/**
 * The swapped move's cue, one line per entry (Critiquito re-review of #172).
 * The card renders each entry as its own cue: shortCue of the first is the face,
 * and every other entry is its own "More detail" bullet (or its own "Form cues"
 * bullet in a superset). So the first line is the face: the sub's own line, plus
 * its "Next step" when both fit in 14 words. Then, in order: detail lines, the
 * effort note, the ladder note, and last a Next step that didn't fit the face.
 *
 * `text` is the same lines joined with " · " for coachingCue (the Week 1 email
 * and the core row parser read that). It also keeps a "Ladder 2/4" bookkeeping
 * clause, which shortCue and fullCue drop.
 */
function cueLines(sub: Sub, ladder: { rung: number; steps: string[] } | null): { lines: string[]; text: string } {
  const face = sub.face ?? sub.cue;
  const next = sub.progression ? `Next step: ${sub.progression}.` : "";
  const nextOnFace = !!next && wordCount(`${face} ${next}`) <= FACE_WORDS;
  let tag = "";
  let note = "";
  if (ladder) {
    const { rung, steps } = ladder;
    const total = steps.length;
    tag = `Ladder ${rung + 1}/${total}`;
    note =
      rung === total - 1
        ? `Rung ${total} of ${total}, the top rung. Add reps or slow the lowering to keep progressing.`
        : `Rung ${rung + 1} of ${total}. Hit the target reps on every set and your next session moves up to ${steps[rung + 1]}.`;
  }
  const head = nextOnFace ? `${face} ${next}` : face;
  const tailNext = nextOnFace ? "" : next;
  const body = [...(sub.detail ?? []), sub.effort ? EFFORT_NOTE : ""];
  return {
    lines: [head, ...body, note, tailNext].filter(Boolean),
    text: [head, ...body, tag, note, tailNext].filter(Boolean).join(" · "),
  };
}

/**
 * Swap barbell/machine lifts for the member's equipment tier, deterministically.
 * Returns the new exercise list plus a change log (internal; the workout page
 * only uses its length to label the session).
 *
 * A swapped move carries its OWN dose and cue (Derek, 2026-10-03): the sets
 * come from the sub's dose or the cleaned authored reps, and the cue is the
 * sub's cue, its "Next step" progression, and any ladder note. Nothing from the
 * authored lift's cue is kept.
 *
 * Runs at RENDER time, after the localStorage session cache (sfy_sess_v*) is
 * read, so the cached /api/session shape never changes and no cache bump is
 * needed when these rules change.
 *
 * PRs: a sub that replaces a PR slot stays PR-tracked AS ITS OWN LIFT ("DB
 * Romanian Deadlift", "Push-Up (reps)") — its history never touches the barbell
 * lift's. Rows and banded work stay untracked (prRules NEVER_PR), and so do
 * timed holds and stretches (`pr: false`). This is the home-member PR loop from
 * CLARITY_PLAN item 6.
 *
 * Ladders: when a bodyweight sub carries a ladder, the member's persisted rung
 * (`rungs`, from readLadderRungs) picks the variation; no history → the
 * canonical rung. Topping the rep target on every set advances the rung
 * (handled at session save — see maybeAdvanceLadders in workout page).
 */
export function applyEquipmentTier(exercises: ClassicExercise[], tier: EquipmentTier, rungs?: LadderRungs) {
  return adapt(exercises, tier, rungs, false);
}

// November 5 decision (lesson 25c), applied only to new prescriptions.
// Keep the October playbook intact for old logs and legacy previews.
export const hipThrustSteps = ["Glute Bridge", "BW Hip Thrust", "Single-Leg Hip Thrust"];

export function prescribeEquipment(exercises: ClassicExercise[], tier: EquipmentTier, rungs?: LadderRungs, remember = false) {
  return adapt(exercises, tier, rungs, true, remember);
}

function adapt(
  exercises: ClassicExercise[], tier: EquipmentTier, rungs: LadderRungs | undefined, current: boolean, remember = false
): { exercises: ClassicExercise[]; changes: string[] } {
  if (tier === "full_gym") return { exercises, changes: [] };
  const changes: string[] = [];
  const out: ClassicExercise[] = [];
  /** Rows this pass substituted, as opposed to rows Derek wrote. */
  const swapped = new Set<ClassicExercise>();

  for (const ex of exercises) {
    // Core, warmup and cooldown are SUBSTITUTABLE but never droppable: the
    // movement must survive, only the implement changes (invariant 6 — core
    // trims, never disappears). All three used to be skipped outright, which is
    // how a Cable Woodchop reached a member with no cable machine and a Dead
    // Hang stayed in the cooldown of a member with no pull-up bar (beta tests
    // 2026-07-26 and 07-27). Most warmup/cooldown work is equipment-light, so in
    // practice only the rare geared item changes.
    const isCore = ex.role === "core" || ex.role === "warmup" || ex.role === "cooldown";
    const name = (ex.name || "").toLowerCase();

    // Derek's 2026-10-03 answers win over the keyword exemption.
    let sub = findSub(DEREK_SWAPS, name, ex.role, tier);
    if (current && !sub && /^(?:barbell |bb )?hip thrusts?(?:\s*\(.*\))?$/.test(name.trim())) {
      const cue = "Drive through the heel. Pause at lockout.";
      sub = tier === "home_basic" ? { to: "DB Hip Thrust", cue, effort: true }
        : { to: hipThrustSteps[0], cue, steps: hipThrustSteps, ladderId: "hipThrust", side: "/leg" };
    }
    if (!sub) {
      // A warmup/cooldown row, or a core row that is just the slot label
      // ("Core"), holds a list of movements: swap inside the text.
      if (isCore && (ex.role !== "core" || GENERIC_SLOT.test(name.trim()))) {
        const cue = rewriteSlotCue(ex.coachingCue, ex.role, tier);
        if (cue !== ex.coachingCue) {
          changes.push(`${ex.name}: swapped moves in the list`);
          out.push({ ...ex, coachingCue: cue });
          continue;
        }
      }
      if (alreadyOk(name, tier)) {
        out.push(ex);
        continue;
      }
      sub = findSub(RULES, current ? name.replace(/\brows\b/g, "row") : name, ex.role, tier);
    }
    if (!sub) {
      out.push(ex);
      continue;
    }
    if (sub.keep) {
      // Same move, same dose; one extra line of coaching.
      out.push({ ...ex, coachingCue: [ex.coachingCue, sub.cue].filter(Boolean).join(" · ") });
      continue;
    }
    if (sub.drop || (isCore && !sub.to)) {
      if (isCore) {
        out.push(ex); // never drop core — keep the authored movement
        continue;
      }
      changes.push(sub.dropNote ? `Dropped ${ex.name}. ${sub.dropNote}` : `Skipped ${ex.name} — no safe version without more gear.`);
      continue;
    }

    // Ladder: prescribe the member's current rung (default = canonical rung).
    let subName = sub.to;
    let ladder: { rung: number; steps: string[] } | null = null;
    if (sub.ladderId && sub.steps?.length) {
      const def = Math.max(0, sub.steps.indexOf(sub.to));
      const rung = Math.max(0, Math.min(sub.steps.length - 1, rungs?.[sub.ladderId] ?? def));
      subName = sub.steps[rung];
      ladder = { rung, steps: sub.steps };
    }

    // Two authored lifts can land on the same substitute: Bodyweight Week 22
    // Thursday swapped both the deadlift and the hip thrust to Single-Leg Hip
    // Thrust, so the member saw it twice. Derek, 2026-10-11: "just have single
    // leg hip thrust once and drop the second one." The first keeps the slot,
    // unless the first is a smaller swap (Week 0 Monday's 1×5 RDL screen also
    // lands on Single-Leg Hip Thrust, ahead of the 2×10 hip-thrust slot): then
    // the bigger one stays. An authored row is never the one removed.
    // Standalone cards only: superset halves pair by position, so dropping one
    // re-pairs every superset after it into pairs Derek never wrote.
    const sets = swappedSets(ex, sub, subName);
    const dupAt = isCore || ex.role === "superset"
      ? -1
      : out.findIndex((o) => STANDALONE.has(o.role) && o.name === subName);
    if (dupAt >= 0) {
      const prev = out[dupAt];
      if (!swapped.has(prev) || prev.sets.length >= sets.length) {
        changes.push(`Dropped ${ex.name}. ${subName} is already in today's session.`);
        continue;
      }
      out.splice(dupAt, 1);
      changes.push(`Dropped the earlier ${subName}. ${ex.name} keeps it.`);
    }

    const { lines, text } = cueLines(sub, ladder);
    // Core rows are rendered from the cue text (coreMovements), so a swapped
    // core move is written the way Derek authors one: "Name 2×30s/side (cue)".
    const dose = doseText(sets);
    const coachingCue = ex.role === "core" ? `${subName}${dose ? ` ${dose}` : ""} (${text})` : text;

    changes.push(`${ex.name} → ${subName}`);
    const next: ClassicExercise = {
      ...ex,
      name: subName,
      ...(remember && subName !== ex.name ? { original: {
        name: ex.name, cues: ex.cueLines ?? (ex.coachingCue ? [ex.coachingCue] : []), prTracked: !!ex.prTracked,
      } } : {}),
      sets,
      // PR slots survive the swap as the SUB'S own lift; never-eligible names
      // (rows, bands) are filtered by the shared rule.
      prTracked: sub.pr === false ? false : !!ex.prTracked && isTrackedPRName(subName),
      coachingCue,
      cueLines: lines,
    };
    swapped.add(next);
    out.push(next);
  }
  return { exercises: out, changes };
}

/**
 * Derek's 2026-10-03 swap table as data, for review and for later surfaces
 * (progressions, missing clips). Not used to build sessions.
 */
export function derekSwapTable(): {
  tier: "home_basic" | "bodyweight";
  match: string;
  to: string;
  cue: string;
  detail?: string[];
  dose?: { sets?: number; reps: string };
  progression?: string;
  drop?: boolean;
  keep?: boolean;
  noClip?: boolean;
}[] {
  const out: ReturnType<typeof derekSwapTable> = [];
  for (const r of DEREK_SWAPS) {
    for (const tier of ["home_basic", "bodyweight"] as const) {
      const s = r[tier];
      if (!s) continue;
      out.push({
        tier,
        match: r.match.source,
        to: s.to,
        cue: s.cue,
        ...(s.detail ? { detail: s.detail } : {}),
        ...(s.dose ? { dose: s.dose } : {}),
        ...(s.progression ? { progression: s.progression } : {}),
        ...(s.drop ? { drop: true } : {}),
        ...(s.keep ? { keep: true } : {}),
        ...(s.noClip ? { noClip: true } : {}),
      });
    }
  }
  return out;
}
