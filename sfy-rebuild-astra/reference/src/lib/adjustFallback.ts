// adjustFallback.ts — DETERMINISTIC pain & equipment adjustments straight from
// Derek's playbook tables (adjustPlaybook.ts). The model path is preferred (it
// handles nuance), but it must never be the ONLY path: when Gemini is down,
// blocked, or returns garbage twice, these rules run — they're Derek's real
// client decisions, so applying them isn't guessing. Time-crunch already has
// fallbackTimeTrim in adjust.ts; this module completes the other two modes.
//
// Conservative by design: only movements that match a playbook pattern change;
// an unrecognized note yields null so the API can ask ONE clarifying question
// instead of a dead "couldn't adjust".

import {
  computeChanges,
  declineKey,
  declineKeys,
  declinedKeySet,
  estimateSessionMinutes,
  isDeclined,
  type AdjExercise,
  type AdjustResult,
} from "./adjust";

const PAIN_CUE =
  "Start at warm-up weight, progress only while 100% pain-free, and end the set the moment pain recurs.";
const EQUIP_CUE =
  "Sub per Derek's playbook: match the effort (similar reps in reserve), which usually means a few more reps.";

/** Shown when we can't act without more detail — a question, not an error. */
export const CLARIFY_MESSAGE: Record<"pain" | "equipment", string> = {
  pain:
    "Tell me where it's bothering you (knee, low back, shoulder, elbow/wrist, hip, or ankle) and whether it's sharp or just achy. Then I'll adjust today's session.",
  equipment:
    "Tell me what you're working with (e.g. \"dumbbells only\", \"bodyweight only\", \"machines only\", \"no pull-up bar\", \"no bench\") and I'll swap today's work to match.",
};

function norm(s: string): string {
  return (s || "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------- movement-pattern tests (run against normalized exercise names) ----------

const P = {
  jump: /jump|pogo|skater|bound|depth|plyo|broad/,
  squat: /squat/,
  lunge: /lunge|split squat|bulgarian|step up|step down/,
  hinge: /deadlift|rdl|romanian|good morning|hinge/,
  bench: /bench|chest press|floor press/,
  pushup: /push up|pushup|dip/,
  ohp: /overhead|ohp|push press|shoulder press|arnold|pike/,
  pullVert: /pull up|pullup|chin up|chinup|pulldown|pull down/,
  row: /\brows?\b/,
  curl: /curl/,
  legCurlish: /leg curl|nordic|ham/,
  legMachine: /leg press|hack squat/,
  throw: /throw|slam|med ball|medball/,
  hipThrust: /hip thrust|glute bridge/,
  carry: /carr(y|ies)|farmer/,
};

// ---------- power substitution ladder ----------

/**
 * Derek's no-equipment power list, in the order EQUIPMENT_PLAYBOOK writes it:
 * "power → pogo hops, skater hops, sit-to-stand jumps, jump lunges/squats, plyo
 * push-ups, low depth jumps, or simply maximum acceleration on every concentric."
 * Walking a LADDER rather than picking one favourite is what lets a user refuse
 * an option and get the next one instead of the one they just refused.
 */
const BW_POWER_LADDER: { name: string; upper?: true }[] = [
  { name: "Pogo Hop" },
  { name: "Skater Hop" },
  { name: "Sit-to-Stand Jump" },
  { name: "Jump Lunge" },
  { name: "Squat Jump" },
  { name: "Plyo Push-Up", upper: true },
];

/**
 * The end of the ladder: Derek's own "or simply maximum acceleration on every
 * concentric." Needs no equipment and no jumping, so it is ALWAYS available —
 * which is precisely what stops a fully-declined power slot from either
 * dead-ending or cycling back to the top of the list.
 *
 * ⚠️ NEEDS DEREK'S EYE: the playbook gives the RULE ("max acceleration") but not
 * a movement name to hang it on. Pairing it with a push-up for upper-body power
 * and a bodyweight squat for lower-body power is my reading of his intent, not
 * something he wrote. Confirm or correct the two names.
 */
const TERMINAL_POWER = {
  lower: {
    name: "Bodyweight Squat (max acceleration)",
    cue: "No jumping and no equipment needed: drive up as fast as you possibly can on every rep, then lower under control. Speed is the whole point.",
  },
  upper: {
    name: "Push-Up (max acceleration)",
    cue: "No jumping and no equipment needed: push away as fast as you possibly can on every rep, then lower under control. Speed is the whole point.",
  },
};

/**
 * Next power option this user hasn't already refused. `declined` is matched with
 * the same one-directional rule the model validator uses, so refusing "Plyo
 * Push-Up" skips only that rung — it does not disqualify an ordinary push-up.
 */
export function pickPowerSubstitute(
  originalName: string,
  declined: Set<string>,
  noJump: boolean
): { name: string; cue: string } {
  const n = norm(originalName);
  const wantsUpper = P.pushup.test(n) || /overhead|chest|shotput|press/.test(n);
  const terminal = wantsUpper ? TERMINAL_POWER.upper : TERMINAL_POWER.lower;
  // Every rung of the ladder is a jump or a plyo, so "I can't jump" skips
  // straight to the rule that needs neither.
  if (noJump) return terminal;

  // A rotational/lateral throw maps to the lateral rung first — the same
  // mapping equipmentTier.ts already uses for med-ball rotational work.
  const ladder = /rotational|rotation|lateral|side/.test(n)
    ? [...BW_POWER_LADDER].sort((a, b) => Number(b.name === "Skater Hop") - Number(a.name === "Skater Hop"))
    : BW_POWER_LADDER;

  for (const rung of ladder) {
    if (!!rung.upper !== wantsUpper) continue;
    if (isDeclined(rung.name, declined)) continue;
    if (norm(rung.name) === n) continue;
    return {
      name: rung.name,
      cue: "Same job as the original: fast and explosive. Land soft, reset, repeat.",
    };
  }
  return terminal;
}

// ---------- pain ----------

export type PainRegion = "knee" | "low back" | "shoulder" | "elbow/wrist" | "hip" | "ankle";

export function detectPainRegion(note: string): PainRegion | null {
  const s = (note || "").toLowerCase();
  if (/knee|patell/.test(s)) return "knee";
  if (/low(er)?\s*back|lumbar|spine|spinal/.test(s) || /\bback\b(?!\s*squat)/.test(s)) return "low back";
  if (/shoulder|rotator|delt/.test(s)) return "shoulder";
  if (/elbow|wrist|forearm/.test(s)) return "elbow/wrist";
  if (/\bhip\b(?!\s*thrust)/.test(s)) return "hip";
  if (/ankle|foot|feet|achilles|heel/.test(s)) return "ankle";
  return null;
}

interface Rule {
  test: (n: string) => boolean;
  /** null = playbook says SKIP (drop). */
  newName: string | null;
}

/** Derek's pain tables → pattern rules, first match wins. */
function painRules(region: PainRegion): Rule[] {
  switch (region) {
    case "knee":
      return [
        { test: (n) => P.jump.test(n), newName: "Med-Ball Slam" }, // skip legs; throws/slams instead
        { test: (n) => P.legMachine.test(n) || /step up|step down/.test(n), newName: "Hyperextension" },
        { test: (n) => P.lunge.test(n), newName: "Goblet Squat (pain-free depth)" },
        { test: (n) => P.squat.test(n), newName: "Leg Press (LIGHT, pain-free range)" },
      ];
    case "low back":
      return [
        { test: (n) => P.hinge.test(n), newName: "One-Arm DB Row" },
        { test: (n) => P.squat.test(n) && !P.jump.test(n), newName: "Leg Press" },
        { test: (n) => P.row.test(n) && !/chest supported|one arm|1 arm/.test(n), newName: "Chest-Supported Row" },
        { test: (n) => P.carry.test(n), newName: "Side Plank + Dead Bug" },
        // hip thrust: usually safe with corrected setup — leave it.
      ];
    case "shoulder":
      return [
        { test: (n) => P.throw.test(n) && /overhead|rotational/.test(n), newName: null }, // overhead power → SKIP
        { test: (n) => P.ohp.test(n), newName: "Lateral Raise (light)" },
        { test: (n) => P.bench.test(n), newName: "DB Bench Press (neutral grip)" },
        { test: (n) => P.pushup.test(n), newName: "Cable Pushdown" },
        { test: (n) => P.pullVert.test(n), newName: "Neutral-Grip Pulldown" },
      ];
    case "elbow/wrist":
      return [
        { test: (n) => P.bench.test(n) || P.ohp.test(n) || P.pushup.test(n), newName: "Neutral-Grip DB Press" },
        { test: (n) => P.row.test(n) || P.pullVert.test(n), newName: "Neutral-Grip Row" },
        { test: (n) => P.curl.test(n) && !P.legCurlish.test(n), newName: "Hammer Curl" },
      ];
    case "hip":
      return [
        { test: (n) => P.lunge.test(n), newName: "Single-Leg Press (light)" },
        { test: (n) => P.squat.test(n) && !P.jump.test(n), newName: "Hack Squat (half depth)" },
        { test: (n) => P.hinge.test(n), newName: "Hyperextension" },
      ];
    case "ankle":
      return [
        { test: (n) => P.jump.test(n), newName: "Med-Ball Throw" },
        { test: (n) => P.squat.test(n) || P.lunge.test(n), newName: "Leg Press" },
      ];
  }
}

/**
 * Apply Derek's pain playbook deterministically. Returns:
 *  - AdjustResult with swaps/drops when the session loads the region
 *  - AdjustResult with NO changes when nothing in the session touches it
 *  - null when no region is detectable (caller asks a clarifying question)
 */
export function fallbackPainAdjust(
  original: AdjExercise[],
  note: string,
  declined: string[] = []
): AdjustResult | null {
  const region = detectPainRegion(note);
  if (!region) return null;
  const sharp = /sharp|stab|shooting/i.test(note || "");
  const declinedSet = new Set([...declinedKeySet(declined), ...declinedTokensFromNote(note)].filter(Boolean));
  // The knee and ankle tables both substitute jumps with MED-BALL work. For a
  // member who has already said they have no medicine ball that is the same
  // dead end the model hit, so those rules are filtered out here too.
  const rules = painRules(region).filter((r) => r.newName == null || !isDeclined(r.newName, declinedSet));

  const final: (AdjExercise | null)[] = original.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x })) }));
  let drops = 0;
  let touched = 0;

  original.forEach((e, i) => {
    if (e.role === "warmup" || e.role === "cooldown") return;
    const n = norm(e.name);
    const rule = rules.find((r) => r.test(n));
    if (!rule && P.jump.test(n) && (region === "knee" || region === "ankle")) {
      // Derek's knee/ankle tables answer a jump with a MED-BALL throw. If this
      // user has ruled the med ball out, that rule was just filtered away — and
      // leaving a jump in the session for a painful knee is the worst outcome
      // available. Fall through to the no-equipment, no-jumping power rule.
      const sub = pickPowerSubstitute(e.name, declinedSet, true);
      final[i] = {
        name: sub.name,
        role: e.role,
        rest: e.rest,
        coachingCue: `${sub.cue} ${PAIN_CUE}`,
        prTracked: false,
        sets: e.sets.map((s) => ({ targetReps: s.targetReps, weight: "", actualReps: "", completed: false })),
      };
      touched++;
      return;
    }
    if (!rule) return;
    if (rule.newName === null || (sharp && P.jump.test(n))) {
      // Playbook SKIP — cap at 2 drops (same rule the model validator enforces).
      if (drops >= 2) return;
      drops++;
      final[i] = null;
      touched++;
      return;
    }
    if (norm(rule.newName) === n) return;
    final[i] = {
      name: rule.newName,
      role: e.role,
      rest: e.rest,
      coachingCue: `${PAIN_CUE}`,
      prTracked: false,
      sets: e.sets.map((s) => ({ targetReps: s.targetReps, weight: "", actualReps: "", completed: false })),
    };
    touched++;
  });

  const exercises = final.filter((e): e is AdjExercise => e != null);
  if (touched === 0) {
    return {
      exercises: original,
      reasoning: `Nothing in today's session loads the ${region} directly, so you're clear to train it as written. If anything twinges mid-set, stop that set and tell me.`,
      changes: [],
      estimatedMinutes: estimateSessionMinutes(original),
      finalByIndex: original.map((e) => e),
    };
  }
  return {
    exercises,
    reasoning: `Adjusted for your ${region}${sharp ? " (sharp = extra conservative today)" : ""}: swapped what loads it, straight from Derek's playbook. ${PAIN_CUE}`,
    changes: computeChanges(original, final),
    estimatedMinutes: estimateSessionMinutes(exercises),
    finalByIndex: final,
  };
}

// ---------- equipment ----------

export interface EquipFlags {
  bwOnly: boolean;
  dbOnly: boolean;
  machinesOnly: boolean;
  bands: boolean;
  noBar: boolean;
  noBench: boolean;
  noBarbell: boolean;
  /** Single-item refusals (2026-08-02) — see detectEquipFlags. */
  noMedBall: boolean;
  noKettlebell: boolean;
  noBox: boolean;
  /** "can't do plyo push-ups", "no jumping", "bad knees, can't jump". */
  noJump: boolean;
}

/**
 * 2026-08-02: the first seven flags all describe a whole SETUP ("dumbbells only",
 * "machines only"). Real users don't always talk that way — Veronica's actual
 * words were "I don't have the medicine ball" and "I can't do plyo pushups",
 * which named ONE item each. Both returned null here, so the deterministic floor
 * couldn't catch the model, and the model looped between the two movements.
 * These four flags make a single-item refusal a first-class input.
 */
export function detectEquipFlags(note: string): EquipFlags | null {
  const s = (note || "").toLowerCase();
  const lacks = (thing: string) =>
    new RegExp(
      `(?:no|without|don'?t have|do not have|haven'?t got|lack|missing|can'?t use|cannot use)\\s+(?:a |an |the |any )?${thing}`
    ).test(s);
  const f: EquipFlags = {
    bwOnly: /body\s*weight only|no (equipment|weights|gym)|nothing (here|to lift|but me)|only my body/.test(s),
    dbOnly: /dumbbells? only|only (have |got )?dumbbells|db only|just dumbbells|hotel gym/.test(s),
    machinesOnly: /machines? only|only machines/.test(s),
    bands: /\bbands?\b/.test(s),
    noBar: /no (pull\s*up|chin\s*up) bar|no bar\b(?!bell)/.test(s),
    noBench: /no bench/.test(s),
    noBarbell: /no barbells?|barbells? (are |all )?(taken|busy|gone)|no bb\b/.test(s),
    noMedBall: lacks("(?:medicine|med|slam|wall)\\s*balls?"),
    noKettlebell: lacks("(?:kettlebells?|kb)\\b"),
    noBox: lacks("(?:plyo\\s*)?box(?:es)?"),
    // GENERAL refusal of jumping only. "I can't do plyo pushups" names ONE
    // movement and must not land here — that member can still do a skater hop,
    // and sending her to the no-jump terminal rule would take away an option
    // she never refused. So "plyo"/"jump" counts only when nothing follows it.
    noJump:
      /(?:can'?t|cannot|don'?t|do not|shouldn'?t)\s+(?:do\s+)?(?:any\s+)?(?:jump|jumping|hop|bound)(?:ing)?s?\s*(?:$|[.,!;]|any\s?more|at all|today)/.test(s) ||
      /(?:can'?t|cannot|don'?t|do not|shouldn'?t)\s+(?:do\s+)?(?:any\s+)?plyo(?:metric)?s?\s*(?:$|[.,!;]|any\s?more|at all|today)/.test(s) ||
      /(?:no|without)\s+(?:more\s+)?(?:jumping|jumps|plyo(?:metric)?s|impact|hopping)/.test(s) ||
      /low[- ]impact only|nothing high impact/.test(s),
  };
  return Object.values(f).some(Boolean) ? f : null;
}

/**
 * Generic keys seeded into the declined set straight from the user's words, so
 * ONE refusal covers every movement that uses that item — "I don't have the
 * medicine ball" has to rule out the slam, the rotational throw and the scoop
 * toss, not just whichever one was on screen.
 */
/** All-false flags, so a note that names a movement but no setup still runs. */
const NO_FLAGS: EquipFlags = {
  bwOnly: false,
  dbOnly: false,
  machinesOnly: false,
  bands: false,
  noBar: false,
  noBench: false,
  noBarbell: false,
  noMedBall: false,
  noKettlebell: false,
  noBox: false,
  noJump: false,
};

/**
 * Exercises from THIS session that the member named in their note. "I can't do
 * plyo pushups" refuses one specific movement — which is neither an equipment
 * profile nor a pain region, so before this the deterministic floor had nothing
 * to act on and answered a perfectly clear sentence with a clarifying question.
 * Keys are spaceless (declineKey), so "plyo pushups" matches "Plyo Push-Ups".
 */
export function movementsNamedInNote(original: AdjExercise[], note: string): string[] {
  const noteKey = declineKey(note);
  if (!noteKey) return [];
  return original
    .filter((e) => {
      const k = declineKey(e.name);
      // ≥6 chars so a short token can't sweep half the session into "refused".
      return k.length >= 6 && noteKey.includes(k);
    })
    .map((e) => e.name);
}

export function declinedTokensFromNote(note: string): string[] {
  const f = detectEquipFlags(note);
  if (!f) return [];
  const out: string[] = [];
  if (f.noMedBall) out.push("med ball", "medicine ball", "slam ball", "wall ball");
  if (f.noKettlebell) out.push("kettlebell");
  if (f.noBox) out.push("box jump", "box step");
  return out.map(declineKey);
}

function equipRules(f: EquipFlags): Rule[] {
  const rules: Rule[] = [];
  if (f.bwOnly) {
    rules.push(
      { test: (n) => P.hipThrust.test(n), newName: "Single-Leg Hip Thrust" },
      { test: (n) => P.hinge.test(n), newName: "Single-Leg RDL (bodyweight)" },
      { test: (n) => P.squat.test(n) && !P.jump.test(n), newName: "Bulgarian Split Squat (bodyweight)" },
      { test: (n) => P.bench.test(n), newName: "Push-Up (full ROM, elevate feet to load)" },
      { test: (n) => P.ohp.test(n) && !/pike/.test(n), newName: "Pike Push-Up" },
      { test: (n) => P.pullVert.test(n) || P.row.test(n), newName: f.bands ? "Band Row" : "Inverted Row (under something sturdy)" },
    );
  } else if (f.dbOnly || f.noBarbell) {
    rules.push(
      { test: (n) => P.hipThrust.test(n), newName: "Single-Leg Hip Thrust (DB on hips)" },
      { test: (n) => /rdl|romanian/.test(n), newName: "Single-Leg RDL (DBs)" },
      { test: (n) => P.hinge.test(n), newName: "DB Deadlift" },
      { test: (n) => P.squat.test(n) && !P.jump.test(n) && !/goblet/.test(n), newName: "Goblet Squat" },
      { test: (n) => P.bench.test(n) && !/\bdb\b|dumbbell/.test(n), newName: "DB Bench Press" },
      { test: (n) => P.ohp.test(n) && !/\bdb\b|dumbbell|arnold|pike/.test(n), newName: "DB Overhead Press" },
      { test: (n) => P.row.test(n) && !/one arm|1 arm|\bdb\b|chest supported/.test(n), newName: "One-Arm DB Row" },
    );
  } else if (f.machinesOnly) {
    rules.push(
      { test: (n) => P.hipThrust.test(n), newName: "Machine Hip Thrust or Glute Kickback" },
      { test: (n) => P.hinge.test(n), newName: "Back Extension" },
      { test: (n) => P.squat.test(n) && !P.jump.test(n), newName: "Leg Press" },
      { test: (n) => P.bench.test(n), newName: "Machine Chest Press" },
      { test: (n) => P.ohp.test(n), newName: "Machine Shoulder Press" },
      { test: (n) => P.row.test(n), newName: "Machine Row" },
      { test: (n) => P.pullVert.test(n) && !/pulldown/.test(n), newName: "Lat Pulldown" },
      { test: (n) => P.curl.test(n) && !P.legCurlish.test(n), newName: "Cable Curl" },
    );
  }
  // Overlays (apply on top of any profile, or alone).
  if (f.noBar) rules.push({ test: (n) => /pull up|pullup|chin up|chinup/.test(n), newName: "Inverted Row (a treadmill handrail works)" });
  if (f.noBench) rules.push({ test: (n) => P.bench.test(n) && !/floor/.test(n), newName: "Floor Press" });
  return rules;
}

/**
 * Apply Derek's equipment playbook deterministically. No drops in this mode
 * (mirrors the model validator). Returns null when the note names no
 * recognizable setup (caller asks a clarifying question).
 */
export function fallbackEquipmentAdjust(
  original: AdjExercise[],
  note: string,
  declined: string[] = []
): AdjustResult | null {
  const flags = detectEquipFlags(note) ?? NO_FLAGS;
  const named = movementsNamedInNote(original, note);
  const rules = equipRules(flags);
  // A single-item refusal ("no medicine ball", "can't do plyo pushups") names no
  // setup, so equipRules is legitimately empty for it — the power ladder below
  // is the rule in that case.
  const singleItem = flags.noMedBall || flags.noJump || flags.noBox || flags.noKettlebell || named.length > 0;
  if (rules.length === 0 && !singleItem) return null;

  // Seed the declined set from the running history, the equipment named in this
  // note, AND any session movement the note names outright — so the thing the
  // member just refused is out on this very pass, not only the next one.
  const declinedSet = new Set(
    [...declinedKeySet(declined), ...declinedTokensFromNote(note), ...declinedKeySet(named)].filter(Boolean)
  );

  const final: (AdjExercise | null)[] = original.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x })) }));
  let touched = 0;

  original.forEach((e, i) => {
    if (e.role === "warmup" || e.role === "cooldown" || e.role === "core") return;
    const n = norm(e.name);

    // Power slots resolve off the ladder, which knows what's already been
    // refused — this is the path that breaks the med-ball ↔ plyo cycle.
    const isPowerSlot = P.throw.test(n) || P.jump.test(n);
    if (isPowerSlot && (isDeclined(e.name, declinedSet) || (flags.noJump && P.jump.test(n)))) {
      const sub = pickPowerSubstitute(e.name, declinedSet, flags.noJump);
      if (norm(sub.name) === n) return;
      final[i] = {
        name: sub.name,
        role: e.role,
        rest: e.rest,
        coachingCue: sub.cue,
        prTracked: false,
        sets: e.sets.map((s) => ({ targetReps: s.targetReps, weight: "", actualReps: "", completed: false })),
      };
      for (const k of declineKeys(e.name)) declinedSet.add(k);
      touched++;
      return;
    }

    const rule = rules.find(
      (r) => r.test(n) && r.newName != null && norm(r.newName) !== n && !isDeclined(r.newName, declinedSet)
    );
    if (!rule || !rule.newName) return;
    // Derek's rep rule: BB → DB/BW subs match effort, usually more reps.
    const bump = flags.bwOnly ? 1.5 : 1.25;
    final[i] = {
      name: rule.newName,
      role: e.role,
      rest: e.rest,
      coachingCue: EQUIP_CUE,
      prTracked: false, // swapped session = work, not testing
      sets: e.sets.map((s) => ({
        targetReps: Math.min(30, Math.max(s.targetReps, Math.round(s.targetReps * bump))),
        weight: "",
        actualReps: "",
        completed: false,
      })),
    };
    touched++;
  });

  const exercises = final.filter((e): e is AdjExercise => e != null);
  if (touched === 0) {
    // The member named a movement we couldn't substitute from the playbook.
    // Telling them "everything already works" would be answering a refusal with
    // a contradiction — ask instead.
    if (named.length > 0) return null;
    return {
      exercises: original,
      reasoning: "Good news: everything in today's session already works with what you've got. Train it as written.",
      changes: [],
      estimatedMinutes: estimateSessionMinutes(original),
      finalByIndex: original.map((e) => e),
    };
  }
  return {
    exercises,
    reasoning:
      "Swapped today's work to fit your setup, straight from Derek's playbook. Same effort, expect a few more reps on the subs. Subs don't count as PR lifts.",
    changes: computeChanges(original, final),
    estimatedMinutes: estimateSessionMinutes(exercises),
    finalByIndex: final,
  };
}
