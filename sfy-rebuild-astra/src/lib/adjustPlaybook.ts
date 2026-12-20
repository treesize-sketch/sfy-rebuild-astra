// adjustPlaybook.ts — DEREK'S ADJUSTMENT PLAYBOOK, codified (interview, Jul 2026).
// This is the anti-improvisation spine for /api/adjust: Spotter applies Derek's
// documented client decisions, not Gemini's guesses. Human-readable source:
// repo-root ADJUSTMENT_PLAYBOOK.md — keep the two in sync.

import type { AdjustMode } from "./spotterActions";
import type { UserProfile } from "./profile";

// ---------- red flags: hard-coded, checked BEFORE any model call ----------

// Derek's REFER list: these words mean "stop coaching, suggest a professional" —
// never an exercise substitution. Deliberately conservative phrasing to avoid
// false positives on normal gym talk ("chest day", "slept badly").
const RED_FLAG_PATTERNS: RegExp[] = [
  /chest pain|pain in my chest/i,
  /short(ness)? of breath|can'?t (catch my|get a) breath/i,
  /numb|tingling|pins and needles/i,
  /can'?t (put (any )?weight|feel|move|grip|lift my)/i,
  /(isn'?t|not|stopped) working right/i,
  /intense pain|excruciating|unbearable|worst pain/i,
  /(losing|can'?t|no) sleep (because of|due to|from) (the )?pain|pain.{0,20}keep(s|ing)? me (up|awake)/i,
  /loss of function|gave out|giving out|buckl(ed|ing)/i,
];

/** True if the note contains any of Derek's immediate-refer red flags. */
export function detectRedFlags(note: string): boolean {
  const s = note || "";
  return RED_FLAG_PATTERNS.some((re) => re.test(s));
}

export const REFER_MESSAGE =
  "What you're describing is beyond a workout tweak — please skip training that area today and check in with a medical professional before loading it again. That's exactly what Derek would tell you in person. I'm ready to adjust things the moment you're cleared.";

// ---------- warmup floor: 65+ or injury-flagged keeps a longer warmup ----------

export function minWarmupFor(
  profile?: Pick<UserProfile, "ageBand" | "regressionsOn" | "injuries"> | null
): number {
  if (!profile) return 3;
  // A saved injury is "injury-flagged" (injuries.ts): it keeps the longer warm-up
  // that the time playbook promises injury-prone members.
  const injured = Array.isArray(profile.injuries) && profile.injuries.length > 0;
  return profile.ageBand === "65+" || profile.regressionsOn || injured ? 5 : 3;
}

// ---------- the playbook itself (injected into the adjust prompt per mode) ----------

const PAIN_PLAYBOOK = `DEREK'S PAIN SUBSTITUTION PLAYBOOK (use these EXACT preferences — only reach past them for movements not covered):
KNEE (achy/anterior): back or goblet squat → leg press LIGHT ONLY, or skip · split squats/lunges → a bilateral squat variety · jumps/lower-body power → skip legs; use med-ball throws or slams instead · leg press/step-ups → hinge-dominant sub (step-down, hyperextension) · HIIT bike/row/run → shift emphasis upper body (rower arms, battle ropes, possibly jump rope).
LOW BACK (tight/tweaky, not acute): deadlifts → non-spinal upper-back work (lat pulldown, 1-arm DB row) · back squat → leg press / hack squat / belt squat, or Bulgarians to avoid spinal load (leg extension = lower priority) · bent-over rows → chest-supported row, 1-arm DB row, a vertical pull, or pullovers · hip thrust → usually safe with corrected setup; skip if pain persists · loaded carries / loaded core → dead bug, side plank (load-free core).
SHOULDER (overhead pain): OHP → lateral raises or triple raises; possibly LIGHT Arnold press · bench → DB bench or push-ups; skip if pain persists · pull-ups/pulldowns → underhand or neutral grip; if pain persists switch to a row · dips/push-ups → triceps isolation (cable pushdown) · med-ball throws / overhead power → SKIP.
ELBOW/WRIST: pressing → neutral wrist position first, then wrist wraps, then DB neutral-grip or push-up handles; skip if pain persists · pulling → neutral-grip varieties; skip if persists · curls/grip work → hammer or reverse curls; skip if persists.
HIP: squat patterns → half depth or hack squat; then leg extension if pain persists · hinge patterns → hyperextension or hip thrust; then light abduction work or skip · unilateral work → bilateral varieties or single-leg press; then leg extension/curl.
ANKLE/FOOT: squats/lunges → hack squat, leg press, or single-leg press; then leg extension/curl · jumps & agility → SKIP; use throws, or cardio-machine intervals if the goal is cardio; single-leg balance OK if pain-free · cardio → bike and rower are safe; battle ropes for intervals; lap swimming (with buoy) for LISS.
GLOBAL RULES (always apply):
- Pain that INCREASES during a set or the workout → drop that movement entirely today.
- Sub load rule: start at warm-up weight; progress only while 100% pain-free; end the set the moment pain recurs. Say this in the new exercise's cue.
- Achy is usually workable; sharp usually isn't. If the user hasn't said which, note it in your reasoning and choose the MORE conservative option.
- Same pain two sessions running → skip that area entirely. No improvement after 2 weeks, or worsening → recommend a professional.`;

const TIME_PLAYBOOK = `DEREK'S TIME-CRUNCH RULES (follow this cut order exactly):
NEVER cut: power-primary and strength-primary work.
Cut order: (1) reduce accessory/finisher sets (3→2→1); core may drop to ONE set but never disappears; (2) shorten rests and/or pair accessories as supersets; (3) compress the warmup to a 3-minute quick version — arm circles, hip sways, cat/cow (KEEP ≥5 min for 65+ or injury-prone users — the prompt tells you the floor); (4) only then drop whole accessories, last-in-session first.
MINIMUM VIABLE SESSION (~20 min): main power + main strength at ~2 sets each, higher reps (8-10+ gets more volume in less time), plus the ONE accessory that best completes the session (bench-led day → keep a row or vertical pull; squat-led full-body day → keep something like a pullover).
ENGINE/interval days: lifting portion can become a circuit with fewer sets; intervals can be shortened or swapped for a shorter protocol (e.g. Tabata).`;

const EQUIPMENT_PLAYBOOK = `DEREK'S EQUIPMENT SUBSTITUTION PLAYBOOK (use these EXACT preferences):
DUMBBELLS ONLY (hotel gym): back squat → goblet squat or Bulgarian split squat · bench → DB bench, floor press, or push-ups · deadlift → DB deadlift; if too light, single-leg RDL · OHP → DB OHP; single-arm if loads are light · hip thrust → single-leg hip thrust (load contralaterally with a DB) · barbell row → 1-arm DB row or chest-supported DB row on a bench; plank row for advanced lifters.
BODYWEIGHT ONLY: squat → Bulgarian split squats or jump lunges (air bench / B-stance chair squats for foundation-tier) · hinge → B-stance or single-leg hip thrust, single-leg RDL · horizontal press → push-up ladder (elevated → knee → eccentric-only → full → clap) · vertical press → straight-leg backwards bear walk or pike push-ups · pull with NO bar/rings → skip it (or inverted row under something sturdy if genuinely available) · power → pogo hops, skater hops, sit-to-stand jumps, jump lunges/squats, plyo push-ups, low depth jumps, or simply maximum acceleration on every concentric.
BANDS AVAILABLE: adds band rows and curls; optionally lateral raises, lateral band walks, band overhead presses.
MACHINES ONLY: chest press / shoulder press · machine row / pulldown · leg press / hack squat · everything else calisthenics.
NO PULL-UP BAR: inverted rows — a treadmill handrail often works.
REP RULE for BB → DB/bodyweight subs: match effort (similar reps-in-reserve), which usually means noticeably higher reps — set targetReps accordingly.
PR RULE: a swapped session is "work, not testing" — subs never count as PR lifts (the app enforces this).`;

export function playbookFor(mode: AdjustMode): string {
  if (mode === "pain") return PAIN_PLAYBOOK;
  if (mode === "time") return TIME_PLAYBOOK;
  return EQUIPMENT_PLAYBOOK;
}

/** Cross-mode judgment rules — short enough to include in every adjust call. */
export const JUDGMENT_RULES = `DEREK'S JUDGMENT CALLS:
- Sore + short on time in a PEAK/Week-4 session: keep the intensity, cut the volume (fewer sets, drop last exercises) — a deload is coming. Pain changes everything and wins.
- "Too easy": counsel patience first (the program's intensity targets make sessions hard when followed); then raise load or reps before changing exercises.`;
