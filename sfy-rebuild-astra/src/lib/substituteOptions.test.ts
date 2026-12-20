// substituteOptions.test.ts — pins the tap-to-choose swap list.
//
// The member who asked for this said the free-text box was the problem twice, so
// the bar for these options is higher than "reasonable": they must come from
// Derek's tables, never repeat something she already refused, and never appear
// as an empty list pretending to be a feature.

import { describe, it, expect } from "vitest";
import { hasSubstituteOptions, substituteOptions, swapOptionsFor } from "./substituteOptions";
import { declinedKeySet, isDeclined } from "./adjust";
import { findDemoUrl } from "./exerciseVideos";

describe("substituteOptions", () => {
  it("offers real alternatives for a power slot", () => {
    const opts = substituteOptions("Plyo Push-Ups", "power-primary");
    expect(opts.length).toBeGreaterThan(0);
    expect(opts.every((o) => o.name && o.cue)).toBe(true);
    // Never offers the movement you're trying to replace.
    expect(opts.some((o) => /plyo push/i.test(o.name))).toBe(false);
  });

  it("never offers something already refused — including a rename of it", () => {
    const declined = ["Plyo Push-Ups", "Skater Hop"];
    const opts = substituteOptions("Med-Ball Slam", "power-primary", { declined });
    const set = declinedKeySet(declined);
    expect(opts.every((o) => !isDeclined(o.name, set))).toBe(true);
    // "Clap Push-Up" is the same clip as "Plyo Push-Up" — the exact substitution
    // that was handed back to her on 2026-08-02.
    expect(opts.some((o) => /clap/i.test(o.name))).toBe(false);
  });

  it("returns a LIST, not the same rung repeated", () => {
    const opts = substituteOptions("Box Jump", "power-primary", { limit: 4 });
    const names = opts.map((o) => o.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });

  it("offers the WHOLE power ladder now that every rung is filmed", () => {
    // This test used to assert the opposite: that Pogo Hop and Sit-to-Stand
    // Jump were absent, because neither had a clip and the walk had to skip
    // past them to reach Skater Hop and Jump Lunge underneath. Derek filmed all
    // four rungs on 2026-08-10 for exactly this reason — the shoot list called
    // section G "unlocks the swap lists" — so the skip no longer happens and
    // the full ladder is offered.
    //
    // The invariant that mattered (a skipped rung must not eat the walk's
    // budget, or the rungs below never get reached) can no longer be
    // reproduced from real data, because there is no unfilmed rung left. What
    // still guards it is "every option it offers can be watched" below: if a
    // new unfilmed rung ever appears, that test fails rather than this one.
    const opts = substituteOptions("Box Jump", "power-primary");
    expect(opts.some((o) => /skater/i.test(o.name))).toBe(true);
    expect(opts.some((o) => /jump lunge/i.test(o.name))).toBe(true);
    expect(opts.some((o) => /pogo|sit.to.stand/i.test(o.name))).toBe(true);
  });

  it("still has options left after the top rungs are refused", () => {
    // Derek, 2026-08-09: options with no demo video shouldn't be on the list.
    // This used to assert an EMPTY list — with Skater Hop and Jump Lunge
    // refused, everything remaining was unfilmed, so the honest answer was
    // nothing and a nudge to tell Spotter. Filming the ladder restored the
    // options, which was the whole point of shooting them.
    const declined = ["Skater Hop", "Jump Lunge"];
    const opts = substituteOptions("Box Jump", "power-primary", { declined });
    expect(opts.length).toBeGreaterThan(0);
    // The refusals are still honoured…
    for (const o of opts) expect(o.name).not.toMatch(/skater|jump lunge/i);
    // …every remaining option is watchable, which is the rule that produced
    // the empty list in the first place…
    for (const o of opts) expect(findDemoUrl(o.name), `no clip for ${o.name}`).toBeTruthy();
    // …and the terminal rule is present, so a lower-body power slot can never
    // run out of alternatives entirely.
    expect(opts.some((o) => /bodyweight squat/i.test(o.name))).toBe(true);
  });

  it("every option it offers can be watched", () => {
    for (const [name, role] of [
      ["Back Squat", "strength-primary"],
      ["Bench Press", "strength-primary"],
      ["Deadlift", "strength-primary"],
      ["Pull-Ups", "strength-primary"],
      ["Barbell Hip Thrust", "strength-primary"],
      ["Barbell Row", "accessory"],
      ["Overhead Press", "strength-primary"],
      ["Box Jump", "power-primary"],
      ["Med Ball Rotational Throw", "power-primary"],
      ["KB Swing", "power-primary"],
    ] as const) {
      const opts = substituteOptions(name, role);
      expect(opts.length, `${name} has no watchable option left`).toBeGreaterThan(0);
      for (const o of opts) expect(findDemoUrl(o.name), `${name} → ${o.name}`).toBeTruthy();
    }
  });

  it("draws strength substitutions from the equipment playbook", () => {
    const opts = substituteOptions("Back Squat", "strength-primary");
    expect(opts.length).toBeGreaterThan(0);
    // Goblet squat is the playbook's answer for a squat without a barbell.
    expect(opts.some((o) => /goblet|split squat|squat/i.test(o.name))).toBe(true);
  });

  it("offers a bench press the playbook's press options", () => {
    const opts = substituteOptions("Bench Press", "strength-primary");
    expect(opts.some((o) => /db bench|push[- ]?up/i.test(o.name))).toBe(true);
  });

  it("respects the limit", () => {
    expect(substituteOptions("Back Squat", "strength-primary", { limit: 2 }).length).toBeLessThanOrEqual(2);
  });

  it("says so honestly when the playbook has nothing", () => {
    // No invented options for a movement Derek's tables don't cover — the UI
    // shows "tell Spotter" instead of a dropdown with nothing useful in it.
    expect(substituteOptions("Vacuum", "core")).toEqual([]);
    expect(hasSubstituteOptions("Vacuum", "core")).toBe(false);
    expect(hasSubstituteOptions("Back Squat", "strength-primary")).toBe(true);
  });
});

describe("swapOptionsFor — browsing, and getting back (reported 2026-08-06)", () => {
  // Her words: "I clicked on med ball throw and modified it to 'pogo hop'...
  // it now removes that option from the possible modifications. So if I would
  // like to watch all of the modifications and choose the one that works best
  // for me, it seems like I can't do that."
  const ROLE = "power-primary";

  it("before any swap, behaves exactly like the plain list", () => {
    const plain = substituteOptions("Med Ball Rotational Throw", ROLE);
    const list = swapOptionsFor("Med Ball Rotational Throw", undefined, ROLE);
    expect(list.map((o) => o.name)).toEqual(plain.map((o) => o.name));
  });

  it("after a swap, offers the authored movement back — first", () => {
    const list = swapOptionsFor("Pogo Hop", "Med Ball Rotational Throw", ROLE);
    expect(list[0].name).toBe("Med Ball Rotational Throw");
  });

  it("offers the way back even when the authored movement is on the declined list", () => {
    // The old flow pushed the swapped-out movement onto `declined`, which is
    // the list that stops an adjustment re-offering something that HURTS.
    // Reversing your own choice is not a refusal, so it must not be filtered.
    const list = swapOptionsFor("Pogo Hop", "Med Ball Rotational Throw", ROLE, {
      declined: ["Med Ball Rotational Throw"],
    });
    expect(list[0].name).toBe("Med Ball Rotational Throw");
  });

  it("offers the way back even when the authored movement has no demo clip", () => {
    // The has-a-demo filter applies to SUBSTITUTIONS being proposed, not to
    // Derek's own programming. She has already seen that movement on the card;
    // losing the route home is the failure invariant 17 exists to prevent.
    //
    // This used to use "Sit-to-Stand Jump" as the unfilmed movement. It was
    // filmed on 2026-08-10, and as of 2026-08-11 the library has NO unfilmed
    // authored movement left — so a real name can no longer stand in for one.
    // Using a synthetic name keeps the invariant under test and stops this
    // breaking again every time Derek picks up the camera.
    const authored = "Kettlebell Juggling"; // will never have a clip
    expect(findDemoUrl(authored)).toBeNull();
    const list = swapOptionsFor("Skater Hop", authored, ROLE);
    expect(list[0].name).toBe(authored);
  });

  it("keeps the OTHER alternatives available, so she can keep browsing", () => {
    const before = substituteOptions("Med Ball Rotational Throw", ROLE).map((o) => o.name);
    const after = swapOptionsFor("Pogo Hop", "Med Ball Rotational Throw", ROLE).map((o) => o.name);
    // Everything still on offer except the one already in the slot.
    for (const n of before) {
      if (/pogo/i.test(n)) continue;
      expect(after).toContain(n);
    }
  });

  it("never offers the movement already in the slot", () => {
    const list = swapOptionsFor("Pogo Hop", "Med Ball Rotational Throw", ROLE);
    expect(list.some((o) => /pogo/i.test(o.name))).toBe(false);
  });

  it("builds the list from the AUTHORED movement, not the substitute", () => {
    // Building off the swapped-in movement hands her the substitutes for a
    // substitute and strands her one rung further from her plan each time.
    const fromAuthored = swapOptionsFor("Pogo Hop", "Med Ball Rotational Throw", ROLE).map((o) => o.name);
    const fromSubstitute = substituteOptions("Pogo Hop", ROLE).map((o) => o.name);
    expect(fromAuthored).not.toEqual(fromSubstitute);
    expect(fromAuthored).toContain("Med Ball Rotational Throw");
  });

  it("does not double-list the original when nothing was actually swapped", () => {
    const list = swapOptionsFor("Med Ball Rotational Throw", "Med Ball Rotational Throw", ROLE);
    expect(list.filter((o) => /med ball/i.test(o.name))).toHaveLength(0);
  });

  it("still respects a genuine refusal for the alternatives", () => {
    const list = swapOptionsFor("Med Ball Rotational Throw", undefined, ROLE, { declined: ["Pogo Hop"] });
    expect(list.some((o) => /pogo/i.test(o.name))).toBe(false);
  });
});
