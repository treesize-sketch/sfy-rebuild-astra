import { DEFAULT_WARMUP_MINUTES } from "./warmupMinutes";
// adjust.ts — instant workout modification ("something hurts" / "short on time" /
// "missing equipment") applying DEREK'S PLAYBOOK (adjustPlaybook.ts). v3:
// - model returns only a mods list; we apply + hard-validate deterministically
// - fuzzy target matching (live testing: the model never reproduces authored
//   names like "Bench Press (Seedman pause)" exactly — exact matching dropped
//   every mod and the feature looked broken)
// - the user-facing changes list is a COALESCED DIFF of original vs final,
//   never a play-by-play of sequential trims.
// v4 (2026-08-02): adjustment is no longer STATELESS. Each call used to know
//   nothing about the ones before it, so a second "I don't have X" could hand
//   back the very movement the first one removed. Live bug (Veronica, Aug 1):
//   "can't do plyo push-ups" → Med-Ball throw → "don't have a medicine ball" →
//   plyo push-ups again. Derek's playbook maps med-ball power work to jump
//   variants AND jump variants back to med-ball throws, so those two are inverse
//   substitutes — with no memory the cycle is guaranteed to close, not unlucky.
//   `declined` carries every movement the user has already rejected this session;
//   the prompt states them and the validator ENFORCES them (invariant 4: prompts
//   are not guarantees).

import { canonBlock } from "./canon";
import { demoSlugFor } from "./exerciseVideos";
import { playbookFor, JUDGMENT_RULES } from "./adjustPlaybook";
import type { AdjustMode } from "./spotterActions";
import { injuryLabel, type SavedInjury } from "./injuries";

/** Mirrors the Workout page's exercise shape (kept local: this module is server-safe). */
export interface AdjExercise {
  name: string;
  role: string;
  sets: { targetReps: number; weight: string; actualReps: string; completed: boolean }[];
  rest: string;
  coachingCue: string;
  prTracked?: boolean;
}

export interface AdjustResult {
  exercises: AdjExercise[];
  /** 1–2 sentence trainer-style explanation of WHY — the headline the user sees. */
  reasoning: string;
  /** Coalesced diff (one line per exercise), shown behind a "see what changed" toggle. */
  changes: string[];
  /** Rough duration of the adjusted session, minutes. */
  estimatedMinutes: number;
  /** Positional mirror of the ORIGINAL list (null = dropped) — lets segment-based
   * (engine day) sessions map the validated result back onto their segments. */
  finalByIndex?: (AdjExercise | null)[];
}

/** One modification the model may request. Everything else stays untouched. */
export interface Mod {
  target: string;
  action: "swap" | "sets" | "drop" | "rest" | "warmup";
  newName?: string; // swap
  cue?: string; // swap
  rest?: string; // swap or rest action
  sets?: number; // swap (optional) or sets action (required)
  targetReps?: number;
  minutes?: number; // warmup action
}

const ROLE_CRITICAL = ["power-primary", "strength-primary", "core"];
const ROLE_PROTECTED = new Set(["warmup", ...ROLE_CRITICAL]); // never droppable (time mode)

// ---------- duration math ----------

function restSeconds(rest: string): number {
  const n = parseInt((rest || "").replace(/[^\d]/g, ""), 10);
  return isNaN(n) ? 60 : Math.min(n, 300);
}

/** Rough per-exercise minutes: warmups read their cue (default 10), everything
 * else is sets × (~45s work + rest). Good enough to size cuts honestly. */
export function estimateExerciseMinutes(e: AdjExercise): number {
  if (e.role === "warmup") {
    const m = e.coachingCue.match(/(\d{1,2})\s*min/i);
    return m ? Math.min(parseInt(m[1], 10), 15) || DEFAULT_WARMUP_MINUTES : DEFAULT_WARMUP_MINUTES;
  }
  return (e.sets.length * (45 + restSeconds(e.rest))) / 60;
}

export function estimateSessionMinutes(exercises: AdjExercise[]): number {
  return Math.round(exercises.reduce((sum, e) => sum + estimateExerciseMinutes(e), 0));
}

/** Pull a minutes budget out of a free-text note ("only 25 minutes", "30 min"). */
export function parseTargetMinutes(note: string): number | null {
  const m = (note || "").match(/(\d{2,3})\s*(?:min|minute|m\b)/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return n >= 10 && n <= 120 ? n : null;
}

// ---------- fuzzy target matching ----------

/** Normalize an exercise name for matching: lowercase, parentheticals/punctuation gone. */
function normName(s: string): string {
  return (s || "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Find the original exercise a mod "target" refers to.
 * Order: exact normalized → unique containment → unique word overlap (≥2 shared
 * words covering half the shorter name). Returns null when zero or ambiguous.
 */
export function matchTarget(target: string, original: AdjExercise[]): AdjExercise | null {
  const t = normName(target);
  if (!t) return null;

  const exact = original.filter((e) => normName(e.name) === t);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;

  const contains = original.filter((e) => {
    const n = normName(e.name);
    return n.includes(t) || t.includes(n);
  });
  if (contains.length === 1) return contains[0];
  if (contains.length > 1) return null;

  const tWords = new Set(t.split(" "));
  const overlap = original.filter((e) => {
    const words = normName(e.name).split(" ");
    const hit = words.filter((w) => tWords.has(w)).length;
    return hit >= 2 && hit >= Math.ceil(Math.min(words.length, tWords.size) / 2);
  });
  return overlap.length === 1 ? overlap[0] : null;
}

// ---------- coalesced diff ----------

/** One line per changed exercise, comparing final state to original. */
export function computeChanges(original: AdjExercise[], final: (AdjExercise | null)[]): string[] {
  const changes: string[] = [];
  original.forEach((o, i) => {
    const f = final[i];
    if (!f) {
      changes.push(`Dropped ${o.name}`);
      return;
    }
    if (f.name !== o.name) {
      changes.push(`${o.name} → ${f.name}`);
      return;
    }
    if (o.role === "warmup" && f.coachingCue !== o.coachingCue) {
      const m = f.coachingCue.match(/(\d{1,2})\s*min/i);
      changes.push(`Warmup → ${m ? m[1] : "quick"} min version`);
      return;
    }
    const parts: string[] = [];
    if (f.sets.length !== o.sets.length) parts.push(`${o.sets.length}→${f.sets.length} sets`);
    if (f.rest !== o.rest) parts.push(`rest ${o.rest}→${f.rest}`);
    if (parts.length) changes.push(`${o.name}: ${parts.join(", ")}`);
  });
  return changes;
}

// ---------- prompt ----------

/**
 * Derek's own last resort for power work when every listed substitute is out.
 * Straight from EQUIPMENT_PLAYBOOK: "power → pogo hops, skater hops,
 * sit-to-stand jumps, jump lunges/squats, plyo push-ups, low depth jumps, or
 * simply MAXIMUM ACCELERATION ON EVERY CONCENTRIC." That last clause needs no
 * equipment and no jumping, so it is always available — which is what stops a
 * fully-declined power slot from dead-ending or looping.
 */
export const TERMINAL_POWER_RULE =
  "keep the movement the user CAN do and apply Derek's last-resort power rule — maximum acceleration on every concentric";

export function buildAdjustPrompt(input: {
  exercises: AdjExercise[];
  mode: AdjustMode;
  note: string;
  blockName?: string;
  targetMinutes?: number | null;
  /** Warmup can compress to this floor (3 default; 5 for 65+/injury-prone). */
  minWarmupMinutes?: number;
  /** Movements the user has ALREADY rejected earlier in this session. */
  declined?: string[];
  /** Injuries saved on the profile (injuries.ts). A constraint on every swap in
   *  every mode, so fitting a sore shoulder never swaps in a squat for a saved knee. */
  savedInjuries?: SavedInjury[];
  /** The member's saved gear (UserProfile.equipmentTier). Without it a pain
   *  swap could hand a home member a machine she doesn't own. */
  equipmentTier?: "full_gym" | "home_basic" | "bodyweight";
}): string {
  const { exercises, mode, note } = input;
  const totalEst = estimateSessionMinutes(exercises);
  const minWarmup = input.minWarmupMinutes ?? 3;
  const lean = exercises.map((e) => ({
    name: e.name,
    role: e.role,
    sets: e.sets.length,
    targetReps: e.sets[0]?.targetReps ?? 1,
    rest: e.rest,
    cue: e.coachingCue,
    estMin: Math.round(estimateExerciseMinutes(e)),
    doneSets: e.sets.filter((s) => s.completed).length,
  }));
  const nameList = exercises.map((e) => `"${e.name}"`).join(", ");

  const modeRules =
    mode === "pain"
      ? `MODE: PAIN/INJURY — the user reports: "${note || "unspecified pain"}".
- SWAP the exercises that would aggravate it, following Derek's playbook above. Where the playbook says SKIP, use "drop" (max 2 drops). Leave pain-free exercises alone.
- Every swapped exercise's cue must carry Derek's load rule: start at warm-up weight, progress only pain-free, stop the set if pain recurs.
- Be conservative — pain is a stop signal. Never diagnose. If nothing in this session touches the affected area, return an empty mods list and say so in the reasoning.
- Allowed actions in this mode: "swap" and "drop" (playbook-sanctioned skips only).`
      : mode === "time"
      ? `MODE: SHORT ON TIME — the user says: "${note || "less time than planned"}".
- The session currently runs ~${totalEst} min.${input.targetMinutes ? ` They have ~${input.targetMinutes} min, so cut ~${Math.max(totalEst - input.targetMinutes, 0)} min.` : " Cut roughly a third."}
- NEVER touch power-primary or strength-primary. Follow Derek's cut order above: "sets" on accessories/finishers first (core may go to 1 set but never dropped), then "rest" to shorten rests, then "warmup" to compress the warmup (minutes ≥ ${minWarmup} for this user), then "drop" whole accessories, last-listed first.
- Use each exercise's estMin to add up your cuts — be honest about the math.`
      : `MODE: EQUIPMENT — the user has: "${note || "different equipment"}".
- SWAP each exercise that needs missing equipment per Derek's playbook above. Leave everything doable alone.
- Apply Derek's rep rule: subs target similar effort (RIR), usually higher targetReps.
- Only "swap" is allowed in this mode.`;

  // Everything the user has already turned down, stated as a hard constraint.
  // Without this the model re-offers a movement it removed a minute ago and the
  // user concludes the app isn't listening (which, statelessly, it wasn't).
  const declined = (input.declined ?? []).filter((d) => d && d.trim());
  const declinedBlock = declined.length
    ? `
ALREADY RULED OUT THIS SESSION — the user has told you they cannot do these, or do not own the equipment for them:
${declined.map((d) => `- ${d}`).join("\n")}
NEVER prescribe any of them again, in any form or variation, even if Derek's playbook lists it as the preferred substitute. Go to the NEXT option in the playbook instead. If every option the playbook offers is on this list, do NOT return to the top of it — ${TERMINAL_POWER_RULE}. Acknowledge the constraint in your reasoning ("since jumping and the med ball are both out, …") so the user can see you registered it.
`
    : "";

  const gear =
    input.equipmentTier === "bodyweight"
      ? `
MEMBER'S EQUIPMENT: bodyweight only (little to no equipment). Never swap in a machine, barbell, cable or dumbbell movement.
`
      : input.equipmentTier === "home_basic"
      ? `
MEMBER'S EQUIPMENT: home basics (dumbbells and/or bands, maybe a bench). Never swap in a machine, barbell or cable movement (no leg press, hack squat, pulldown or cable work).
`
      : "";
  const saved = input.savedInjuries ?? [];
  const injuryBlock =
    saved.length
      ? `
STANDING INJURIES (saved on this member's profile): ${saved.map((i) => injuryLabel(i)).join("; ")}.
Any exercise you swap IN must not load these areas. Derek's pain playbook says what is safe.
${mode === "pain" ? "" : playbookFor("pain")}
`
      : "";

  return `${canonBlock({ training: true })}

${playbookFor(mode)}
${injuryBlock}${gear}

${JUDGMENT_RULES}
${declinedBlock}

You are Spotter, adjusting ONE already-authored SFY session in place, applying DEREK'S PLAYBOOK above — these are his real client decisions and they override anything generic. Never invent new programming, never reorder the session.

TODAY'S SESSION (${input.blockName ?? "current block"}), ~${totalEst} min total, as JSON (doneSets = already completed — untouchable):
${JSON.stringify(lean)}

${modeRules}

OUTPUT — respond with ONLY JSON listing JUST the modifications (everything you don't list stays exactly as is):
{"reasoning": string, "mods": [{"target": string, "action": "swap"|"sets"|"drop"|"rest"|"warmup", "newName"?: string, "cue"?: string, "rest"?: string, "sets"?: number, "targetReps"?: number, "minutes"?: number}]}
- "target" MUST be copied EXACTLY from this list: [${nameList}]
- "swap": replace target with newName (required) — include a ONE-sentence cue for the new movement.
- "sets": reduce target's set count to "sets" (required, smaller than current).
- "rest": shorten target's rest to "rest" (e.g. "90s", shorter than current).
- "warmup": compress the warmup to "minutes" (≥ ${minWarmup}); only valid on the warmup.
- "drop": remove target entirely (see mode rules for when).
- "reasoning": 1 to 2 plain sentences a trainer would say, referencing the user's actual constraint. This is the ONLY text the user reads up front, so make it warm and clear. No em dashes, en dashes, spaced hyphens or arrows in the reasoning or any cue: use a period, comma or colon.
- NEVER address the user by name. "Derek" above is the AUTHOR of the playbook, NOT the person training — you do not know this user's name, so do not guess one. Open with the constraint ("Since you don't have a pull-up bar, …"), never with a salutation.`;
}

/** The founder/method author's name. It appears throughout the adjust prompt as
 * the source of the playbook, which is exactly why a "warm" model reaches for it
 * as a salutation — the user then gets called by the founder's name. Live bug,
 * 2026-07-26 beta test: "Derek, since you don't have a pull-up bar…" shown to a
 * user named Ray. The prompt now forbids it; this strips it if the model does it
 * anyway (prompts are not guarantees — see invariant 4).
 * NOTE: only removes a leading VOCATIVE ("Derek, ..." / "Hey Derek — ..."), so
 * legitimate references like "straight from Derek's playbook" are untouched. */
export const FOUNDER_NAME = "Derek";

export function stripFounderVocative(text: string): string {
  // Leading greeting + founder name + separator, e.g. "Derek, " / "Hey Derek — " / "OK Derek: "
  const out = text.replace(
    new RegExp(`^\\s*(?:hey|hi|hello|ok|okay|alright|so)?[\\s,]*${FOUNDER_NAME}\\s*[,:—–-]+\\s*`, "i"),
    ""
  );
  // Recapitalize if we removed a salutation and left a lowercase opener.
  return out === text ? text : out.charAt(0).toUpperCase() + out.slice(1);
}

// ---------- apply + validate ----------

interface RawOut {
  reasoning?: string;
  mods?: Partial<Mod>[];
}

/**
 * Parse the model's mods and apply them to the original session with hard rules:
 * protected roles can't be dropped for time (pain may drop ≤2, playbook skips),
 * set counts only shrink (never below completed), swapped-in exercises get fresh
 * sets and no PR flag. Returns null only on unusable output — an empty valid
 * mods list is legitimate ("nothing in this session touches that knee").
 */
export function safeParseAdjust(
  raw: string,
  original: AdjExercise[],
  mode: AdjustMode,
  opts?: { minWarmupMinutes?: number; declined?: string[] }
): AdjustResult | null {
  let s = (raw || "").trim();
  if (s.startsWith("```")) s = s.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start >= 0 && end > start) s = s.slice(start, end + 1);

  let parsed: RawOut;
  try {
    parsed = JSON.parse(s) as RawOut;
  } catch {
    return null;
  }
  if (!parsed.reasoning || !Array.isArray(parsed.mods)) return null;

  const minWarmup = opts?.minWarmupMinutes ?? 3;
  // The prompt asks the model not to re-offer a declined movement; this is what
  // GUARANTEES it. A swap back to something the user already rejected is dropped
  // on the floor — if that leaves nothing applied we bail to the deterministic
  // fallback, which is declined-aware too, rather than closing the loop.
  const declinedSet = declinedKeySet(opts?.declined ?? []);
  // final[i] mirrors original[i]; null = dropped.
  const final: (AdjExercise | null)[] = original.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x })) }));
  const idxOf = new Map(original.map((e, i) => [e, i]));
  let applied = 0;
  let drops = 0;

  for (const m of parsed.mods) {
    const orig = matchTarget(String(m.target || ""), original);
    if (!orig) continue; // unmatched/ambiguous target — skip it, keep the rest
    const i = idxOf.get(orig)!;
    const action = String(m.action || "");

    if (action === "drop") {
      if (mode === "equipment") return null;
      if (mode === "time" && ROLE_PROTECTED.has(orig.role)) return null;
      if (mode === "pain" && (orig.role === "warmup" || ++drops > 2)) return null;
      final[i] = null;
      applied++;
    } else if (action === "rest") {
      const newRest = String(m.rest || "").trim();
      const newSec = restSeconds(newRest);
      if (!newRest || newSec >= restSeconds(orig.rest) || newSec < 30) continue;
      if (final[i]) final[i] = { ...final[i]!, rest: newRest };
      applied++;
    } else if (action === "warmup") {
      if (orig.role !== "warmup") continue;
      const mins = Math.max(minWarmup, Math.min(Number(m.minutes) || minWarmup, 15));
      if (mins >= estimateExerciseMinutes(orig)) continue;
      if (final[i])
        final[i] = { ...final[i]!, coachingCue: `${mins} min quick warmup: arm circles, hip sways, cat/cow, then straight to work.` };
      applied++;
    } else if (action === "sets") {
      const completed = orig.sets.filter((x) => x.completed).length;
      const n = Math.max(1, Math.min(Number(m.sets) || 1, orig.sets.length), completed);
      if (n >= orig.sets.length) continue;
      if (final[i]) {
        const kept = [...final[i]!.sets].sort((a, b) => Number(b.completed) - Number(a.completed)).slice(0, n);
        final[i] = { ...final[i]!, sets: kept };
      }
      applied++;
    } else if (action === "swap") {
      const newName = String(m.newName || "").trim();
      if (!newName || normNameEq(newName, orig.name)) continue;
      if (isDeclined(newName, declinedSet)) continue; // never hand back a rejected movement
      const nSets = Math.max(1, Math.min(Number(m.sets) || orig.sets.length, orig.sets.length));
      const reps = Math.max(1, Math.min(Number(m.targetReps) || orig.sets[0]?.targetReps || 8, 30));
      final[i] = {
        name: newName,
        role: orig.role,
        rest: String(m.rest || orig.rest),
        coachingCue: String(m.cue || `Swap for ${orig.name}: same job, easier on you today.`),
        prTracked: false,
        sets: Array.from({ length: nSets }, () => ({ targetReps: reps, weight: "", actualReps: "", completed: false })),
      };
      applied++;
    }
  }

  // Model listed mods but none were usable → its output is garbage; bail.
  if (parsed.mods.length > 0 && applied === 0) return null;

  const exercises = final.filter((e): e is AdjExercise => e != null);

  // Critical roles present in the original must survive — except pain-mode
  // playbook skips (safety beats completeness).
  if (mode !== "pain") {
    for (const role of ROLE_CRITICAL) {
      if (original.some((e) => e.role === role) && !exercises.some((e) => e.role === role)) return null;
    }
  }

  return {
    exercises,
    reasoning: stripFounderVocative(String(parsed.reasoning)).slice(0, 300),
    changes: computeChanges(original, final),
    estimatedMinutes: estimateSessionMinutes(exercises),
    finalByIndex: final,
  };
}

function normNameEq(a: string, b: string): boolean {
  return normName(a) === normName(b);
}

/**
 * Key used for "have they already refused this?" comparisons.
 *
 * Beyond normName it (a) singularizes and (b) removes spaces entirely. Both are
 * load-bearing: authored names are plural and spaced ("Plyo Push-Ups") while
 * users type neither ("plyo pushups"), and the model writes a third variant
 * again. Collapsing to "plyopushup" makes all three the same key. This is the
 * same plural/spacing drift that made the equipment sub-rules silently dead code
 * in July (see the regression note in CLAUDE.md invariant 8) — matching on a
 * raw string here would rebuild that bug in a new place.
 */
export function declineKey(s: string): string {
  return normName(s)
    .split(" ")
    // >2, not >3: the plural that actually matters here is "Push-UPS" → "up",
    // and a 3-letter word is exactly the case a longer threshold misses.
    // Both sides of every comparison get the same transform, so consistency
    // matters more than being linguistically right about every word.
    .map((w) => (w.length > 2 && w.endsWith("s") ? w.slice(0, -1) : w))
    .join("")
    .trim();
}

/**
 * Every identity this name should be refused under: its own key, plus the demo
 * slug if Derek's video table knows the movement (`@clap-push-up`).
 *
 * The slug is what catches a RENAMED same movement. Live bug 2026-08-02: a
 * member refused "plyo pushups" and got back "clap pushups" — a different string
 * for the identical exercise, which the key comparison alone can never catch.
 * Build declined sets with this, not with bare `declineKey`.
 */
export function declineKeys(name: string): string[] {
  const out: string[] = [];
  const k = declineKey(name);
  if (k) out.push(k);
  const slug = demoSlugFor(name);
  if (slug) out.push(`@${slug}`);
  return out;
}

/** Set of every identity in `names` — the argument `isDeclined` expects. */
export function declinedKeySet(names: string[]): Set<string> {
  const set = new Set<string>();
  for (const n of names) for (const k of declineKeys(n)) set.add(k);
  return set;
}

/**
 * True when `name` is something the user already turned down.
 *
 * Three ways to match, in order of confidence:
 *
 * 1. **Same demo clip** (`@slug`) — Derek's own alias lists say these are one
 *    movement, so a rename can't sneak it back in. `push-up` is deliberately its
 *    own slug, separate from `clap-push-up`, so refusing the plyo variant still
 *    leaves ordinary push-ups on the table.
 * 2. **Same key** after plural/spacing collapse.
 * 3. **Containment, ONE-DIRECTIONAL** — the candidate may contain a declined
 *    key, never the reverse. Refusing "Push-Up" rules out "Plyo Push-Up" (a
 *    variant of a movement you can't do is still out), but refusing "Plyo
 *    Push-Up" must NOT rule out an ordinary push-up, which is a different,
 *    easier movement and often the right answer. Getting that backwards would
 *    have the guard quietly delete half the session.
 *
 * Equipment is handled by seeding short generic keys ("med ball", "kettlebell")
 * from the user's note, so one refusal covers every movement using that item.
 * Keys under 4 chars match exactly only, so a stray token can't blank a session.
 */
export function isDeclined(name: string, declined: Set<string>): boolean {
  if (declined.size === 0) return false;
  const slug = demoSlugFor(name);
  if (slug && declined.has(`@${slug}`)) return true;
  const k = declineKey(name);
  if (!k) return false;
  for (const d of declined) {
    if (!d || d.startsWith("@")) continue; // slugs are exact-match only
    if (k === d) return true;
    if (d.length >= 4 && k.includes(d)) return true;
  }
  return false;
}

/**
 * The movements this adjustment took away — i.e. the ones the user just told us
 * they can't do. Feed the result back in as `declined` on the NEXT adjust so the
 * pipeline stops re-offering them. Only meaningful for pain/equipment: a time
 * trim drops accessories for the clock, which is not a refusal, so callers must
 * not accumulate declines from time mode.
 */
export function declinedFrom(original: AdjExercise[], final: (AdjExercise | null)[]): string[] {
  const out: string[] = [];
  original.forEach((o, i) => {
    const f = final[i];
    if (!f || !normNameEq(f.name, o.name)) out.push(o.name);
  });
  return out;
}

// ---------- deterministic time fallback ----------

/**
 * Duration-aware fallback when Gemini is unavailable (or its cut didn't fit),
 * following DEREK'S cut order exactly: accessory sets (3→2→1, core may go to 1),
 * then rest cuts on accessories, then warmup compression (respecting the 65+/
 * injury floor), then whole accessories from the end. Power and strength-primary
 * are never touched. Completed sets are never dropped. Changes = coalesced diff.
 */
export function fallbackTimeTrim(
  original: AdjExercise[],
  targetMinutes?: number | null,
  minWarmupMinutes = 3
): AdjustResult {
  const target = targetMinutes ?? Math.round(estimateSessionMinutes(original) * 0.66);
  const final: (AdjExercise | null)[] = original.map((e) => ({ ...e, sets: e.sets.map((x) => ({ ...x })) }));
  const live = () => final.filter((e): e is AdjExercise => e != null);
  // Apply the same strict budget as the route before deciding to stop trimming.
  const fits = () => live().reduce((n,e) => n + estimateExerciseMinutes(e), 0) <= target;

  // Pass 1: accessory/finisher sets → 2, then everything trimmable (incl. core) → 1.
  for (const { floor, includeCore } of [
    { floor: 2, includeCore: false },
    { floor: 1, includeCore: true },
  ]) {
    for (const e of final) {
      if (fits()) break;
      if (!e) continue;
      if (ROLE_PROTECTED.has(e.role) && !(includeCore && e.role === "core")) continue;
      const completed = e.sets.filter((x) => x.completed).length;
      const n = Math.max(floor, completed, 1);
      if (n < e.sets.length) {
        e.sets = [...e.sets].sort((a, b) => Number(b.completed) - Number(a.completed)).slice(0, n);
      }
    }
  }

  // Pass 2: shorten accessory rests to 60s (Derek: cut rest / superset the accessories).
  for (const e of final) {
    if (fits()) break;
    if (!e || ROLE_PROTECTED.has(e.role)) continue;
    if (restSeconds(e.rest) > 60) e.rest = "60s";
  }

  // Pass 3: compress the warmup (never below the user's floor).
  const warmup = final.find((e) => e?.role === "warmup");
  if (!fits() && warmup && estimateExerciseMinutes(warmup) > minWarmupMinutes) {
    warmup.coachingCue = `${minWarmupMinutes} min quick warmup: arm circles, hip sways, cat/cow, then straight to work.`;
  }

  // Pass 4: drop whole accessories from the END of the session (never core/warmup/mains).
  for (let i = final.length - 1; i >= 0 && !fits(); i--) {
    const e = final[i];
    if (!e || ROLE_PROTECTED.has(e.role)) continue;
    if (e.sets.some((x) => x.completed)) continue; // never erase logged work
    final[i] = null;
  }

  const exercises = live();
  const est = estimateSessionMinutes(exercises);
  return {
    exercises,
    reasoning:
      est <= target
        ? `No worries. I've trimmed today's session to fit your ${targetMinutes ? `${targetMinutes} minutes` : "schedule"}. Your power and main lift stay whole; the accessories took the hit.`
        : `Got it down to ~${est} minutes. That's the floor without cutting your main work, which I won't do.`,
    changes: computeChanges(original, final),
    estimatedMinutes: est,
    finalByIndex: final,
  };
}
