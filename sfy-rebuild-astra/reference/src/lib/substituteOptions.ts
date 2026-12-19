// substituteOptions.ts — the named swaps offered inside a single exercise.
//
// Built 2026-08-02 from a founding member's own design. She had told us twice
// that the free-text box was the problem:
//
//   "I'm terrible with AI, it seems you have to get the prompt just right."
//   "I'm still finding it tricky to word my request correctly... maybe click on
//    the exercise and see a list of substitutions already listed there that I
//    can choose from like a dropdown menu?"
//
// So this path involves NO model call at all. Every option is resolved from
// Derek's own tables — the equipment playbook (`tierSubsFor`) and the power
// ladder (`pickPowerSubstitute`) — which is invariant 6 made visible on screen
// instead of merely enforced behind it. If the playbook has nothing to say about
// a movement we return an empty list and the UI falls back to asking Spotter,
// rather than inventing a substitution to fill the space.

import { declinedKeySet, isDeclined } from "./adjust";
import { pickPowerSubstitute } from "./adjustFallback";
import { tierSubsFor, type EquipmentTier } from "./equipmentTier";
import { findDemoUrl } from "./exerciseVideos";

export interface SubOption {
  /** Exercise name to swap in. */
  name: string;
  /** Coaching cue that travels with it. */
  cue: string;
}

/** Same normalization the adjust engine uses for name comparisons. */
function norm(s: string): string {
  return (s || "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const POWER_ROLE = /power/;
const POWER_NAME = /jump|pogo|skater|bound|depth|plyo|broad|throw|slam|med ?ball/;

/**
 * Up to `limit` named substitutions for one exercise, best first.
 *
 * Power slots walk Derek's bodyweight power ladder (which already knows how to
 * skip refused rungs and where to stop); everything else comes from the
 * equipment playbook. Anything the member has already declined is filtered out,
 * so the list never re-offers a movement they just rejected — the same rule the
 * model validator and the deterministic fallback both enforce.
 *
 * **An option with no demo clip is not offered** (Derek, 2026-08-09). The whole
 * point of the list is that a member who can't do the programmed movement can
 * SEE the alternative before committing to it — invariant 17 records that the
 * ▶ Watch button was added because she was swapping movements in purely to get
 * at their video. An option she can only read the name of asks her to accept a
 * movement she may never have performed, which is the free-text problem this
 * feature exists to remove. Consequence, deliberately accepted: a slot whose
 * every alternative is unfilmed now offers only "tell Spotter" rather than a
 * list she can't evaluate. Film the clip and the option returns on its own.
 */
export function substituteOptions(
  exerciseName: string,
  role: string,
  opts?: { declined?: string[]; limit?: number; tier?: EquipmentTier }
): SubOption[] {
  const limit = opts?.limit ?? 4;
  const declined = declinedKeySet(opts?.declined ?? []);
  const current = norm(exerciseName);
  // "Same movement as the one being replaced" has to be an IDENTITY check, not a
  // string compare: the authored name is plural ("Plyo Push-Ups") and the
  // playbook writes it singular, so `norm` alone lets the movement offer itself.
  const self = declinedKeySet([exerciseName]);
  const out: SubOption[] = [];

  const add = (name: string, cue: string) => {
    if (out.length >= limit) return;
    if (!name || isDeclined(name, self)) return;
    if (isDeclined(name, declined)) return;
    // `findDemoUrl`, not `demoSlugFor`: the exact-match lookup is the one the
    // ▶ Watch button uses, so "has a clip" here means the same thing it means
    // one tap later. The loose lookup exists for movement IDENTITY and would
    // promise a video the card then can't play.
    if (!findDemoUrl(name)) return;
    if (out.some((o) => norm(o.name) === norm(name))) return;
    out.push({ name, cue });
  };

  const isPower = POWER_ROLE.test(role || "") || POWER_NAME.test(current);
  if (isPower) {
    // Walk the ladder by feeding each pick back in as declined — that's how the
    // ladder yields a LIST rather than just its next rung. It terminates on
    // Derek's max-acceleration rule, which is always available.
    const seen = new Set([...declined, ...self]);
    // Iterate over the LADDER's length, not the display limit: an unfilmed rung
    // is skipped by `add` without consuming a slot, so a short budget used to
    // stop before reaching the filmed rungs below it. The terminal rule repeats
    // once the ladder is exhausted, so break as soon as a pick recurs.
    for (let i = 0; i < limit + 8 && out.length < limit; i++) {
      const pick = pickPowerSubstitute(exerciseName, seen, false);
      if (!pick?.name || isDeclined(pick.name, seen)) break;
      add(pick.name, pick.cue);
      for (const k of declinedKeySet([pick.name])) seen.add(k);
    }
  }

  // No tier (every caller today) or Full gym: the same list as main.
  for (const s of tierSubsFor(exerciseName, opts?.tier)) add(s.to, s.cue);

  return out;
}

/** Loose identity — the playbook writes names singular where the blocks author
 *  them plural, so a string compare is not enough to spot "already in the slot". */
function key(s: string): string {
  return (s || "").toLowerCase().replace(/\(.*?\)/g, " ").replace(/[^a-z0-9]/g, "");
}

/**
 * The list shown inside ONE exercise, including the way back.
 *
 * A founding member, 2026-08-06: "when I modify something, it would help if I
 * could click on all the various mods and choose what I like and not have the
 * ones I viewed disappear from the dropdown list of choices in case I want to
 * go back to it."
 *
 * Two rules, both learned from that:
 *  - the list is built from what DEREK PROGRAMMED (`original`), never from
 *    whatever is currently in the slot. Building it off the swapped-in movement
 *    hands her the substitutes for a substitute and strands her there.
 *  - the authored movement is always offered back, FIRST, and is never filtered
 *    by the declined list. Reversing your own choice is not a refusal, and the
 *    two were being conflated: swapping used to push the movement you left onto
 *    `declined`, which is the list that exists to stop an adjustment handing
 *    back something that HURTS. That is why her options kept vanishing.
 */
export function swapOptionsFor(
  current: string,
  original: string | undefined,
  role: string,
  opts?: { declined?: string[]; limit?: number; tier?: EquipmentTier }
): SubOption[] {
  const authored = original || current;
  const here = key(current);
  const list = substituteOptions(authored, role, opts).filter((o) => key(o.name) !== here);
  if (!original || key(original) === here) return list;
  // The way back is exempt from the has-a-demo rule as well as the declined
  // one. It is not a substitution being proposed — it is Derek's own
  // programming, which she has already seen on the card, and losing the route
  // home is the exact failure invariant 17 exists to prevent.
  return [{ name: original, cue: "Back to the movement in your plan." }, ...list];
}

/**
 * True when we have something real to offer. The UI uses this to decide between
 * showing the list and showing only "tell Spotter" — never to show an empty
 * dropdown, which reads as a broken feature.
 */
export function hasSubstituteOptions(exerciseName: string, role: string, declined?: string[]): boolean {
  return substituteOptions(exerciseName, role, { declined, limit: 1 }).length > 0;
}
