// declinedMovements.test.ts — pins the fix for the live substitution loop
// reported by a real founding member on 2026-08-01:
//
//   "I told it I can't do plyo pushups and it subbed it for a medicine ball
//    exercise. So I told it I don't have the medicine ball and it gave me back
//    the plyo pushups instead."
//
// Two root causes, both pinned here: adjustment was STATELESS (no call knew what
// the previous one removed), and Derek's playbook maps med-ball power work to
// jump variants AND jump variants back to med-ball throws, so those two are
// inverse substitutes — with no memory the cycle was guaranteed, not unlucky.

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  buildAdjustPrompt,
  declineKey,
  declinedFrom,
  declinedKeySet,
  isDeclined,
  safeParseAdjust,
  type AdjExercise,
} from "./adjust";
import {
  declinedTokensFromNote,
  detectEquipFlags,
  fallbackEquipmentAdjust,
  fallbackPainAdjust,
  movementsNamedInNote,
  pickPowerSubstitute,
} from "./adjustFallback";

const ex = (name: string, role = "accessory", reps = 8, sets = 3): AdjExercise => ({
  name,
  role,
  rest: "90s",
  coachingCue: `${name} cue`,
  prTracked: false,
  sets: Array.from({ length: sets }, () => ({ targetReps: reps, weight: "", actualReps: "", completed: false })),
});

/** Veronica's session at the point the loop started: a bodyweight power slot. */
const PLYO_DAY: AdjExercise[] = [
  ex("Warmup", "warmup", 1, 1),
  ex("Plyo Push-Ups", "power-primary", 5),
  ex("Goblet Squat", "strength-primary", 10),
  ex("Incline DB Press", "accessory"),
];

/** The same session after round one swapped the plyo work for a med ball. */
const MEDBALL_DAY: AdjExercise[] = [
  ex("Warmup", "warmup", 1, 1),
  ex("Med-Ball Slam", "power-primary", 5),
  ex("Goblet Squat", "strength-primary", 10),
  ex("Incline DB Press", "accessory"),
];

describe("declineKey / isDeclined", () => {
  it("collapses plural and spacing drift to one key", () => {
    expect(declineKey("Plyo Push-Ups")).toBe(declineKey("plyo pushup"));
    expect(declineKey("Pull-Ups")).toBe(declineKey("pull up"));
    expect(declineKey("Med-Ball Slam")).toBe("medballslam");
  });

  it("rules out variants of a declined movement", () => {
    const declined = new Set([declineKey("Push-Up")]);
    expect(isDeclined("Plyo Push-Up", declined)).toBe(true);
    expect(isDeclined("Push-Ups (elevated)", declined)).toBe(true);
  });

  it("does NOT generalize upward from a specific variant", () => {
    // Refusing plyo push-ups must not take away ordinary push-ups — that's a
    // different, easier movement and often the right substitute. Getting this
    // backwards would have the guard quietly delete half the session.
    const declined = new Set([declineKey("Plyo Push-Up")]);
    expect(isDeclined("Push-Up", declined)).toBe(false);
    expect(isDeclined("Push-Up (max acceleration)", declined)).toBe(false);
  });

  it("one equipment token covers every movement using that item", () => {
    const declined = new Set(declinedTokensFromNote("I don't have the medicine ball"));
    expect(isDeclined("Med-Ball Slam", declined)).toBe(true);
    expect(isDeclined("Med Ball Rotational Throw", declined)).toBe(true);
    expect(isDeclined("Goblet Squat", declined)).toBe(false);
  });
});

describe("a renamed movement is still the same movement", () => {
  // Round 2 of the same member's report, 2026-08-02, AFTER the first fix shipped:
  //
  //   "I typed in that I can't do pylo pushups, it gave me clap pushups which
  //    looks like the same thing?"
  //
  // She was right, and the codebase already agreed: exerciseVideos.ts maps
  // "clap push up" and "plyo push up" to ONE demo clip. Name-string comparison
  // couldn't see it — "clappushup" does not contain "plyopushup". Identity now
  // comes from Derek's own alias table, which is the only curated "these are the
  // same exercise" source we have.

  it("refusing the plyo push-up also refuses the clap push-up", () => {
    const declined = declinedKeySet(["Plyo Push-Ups"]);
    expect(isDeclined("Clap Push-Up", declined)).toBe(true);
    expect(isDeclined("Clapping Push-Ups", declined)).toBe(true);
  });

  it("still leaves the ordinary push-up available", () => {
    // The whole point of the one-directional rule. `push-up` is its own slug.
    const declined = declinedKeySet(["Plyo Push-Ups"]);
    expect(isDeclined("Push-Up", declined)).toBe(false);
    expect(isDeclined("Push-Up (max acceleration)", declined)).toBe(false);
  });

  it("covers other aliased families, not just this one", () => {
    expect(isDeclined("Skater Bound", declinedKeySet(["Skater Hop"]))).toBe(true);
    expect(isDeclined("Ball Slam", declinedKeySet(["Medicine Ball Slam"]))).toBe(true);
    expect(isDeclined("Goblet Squat", declinedKeySet(["Skater Hop"]))).toBe(false);
  });

  it("the validator blocks the rename end-to-end", () => {
    const modelRenamesIt = JSON.stringify({
      reasoning: "Here's a bodyweight power option instead.",
      mods: [{ target: "Med-Ball Slam", action: "swap", newName: "Clap Push-Ups", cue: "Explode up." }],
    });
    const out = safeParseAdjust(modelRenamesIt, MEDBALL_DAY, "equipment", { declined: ["Plyo Push-Ups"] });
    expect(out).toBeNull(); // → deterministic fallback, which is declined-aware
  });

  it("an unknown movement name is still handled by key matching", () => {
    // Nothing in the video table matches, so the old path must still work.
    expect(isDeclined("Banded Woodchop", declinedKeySet(["banded woodchops"]))).toBe(true);
  });
});

describe("reading a real member's words", () => {
  it("recognizes a single-item equipment refusal", () => {
    const f = detectEquipFlags("I don't have the medicine ball");
    expect(f?.noMedBall).toBe(true);
  });

  it("treats a named movement as a refusal, not an equipment profile", () => {
    expect(movementsNamedInNote(PLYO_DAY, "I can't do plyo pushups")).toEqual(["Plyo Push-Ups"]);
  });

  it("does not read one refused plyo movement as 'no jumping at all'", () => {
    // She refused plyo PUSH-UPS. A skater hop is still on the table, and
    // sending her to the no-jump terminal rule would remove an option she
    // never turned down.
    expect(detectEquipFlags("I can't do plyo pushups")?.noJump ?? false).toBe(false);
    expect(detectEquipFlags("I can't jump")?.noJump).toBe(true);
    expect(detectEquipFlags("no jumping, bad knees")?.noJump).toBe(true);
  });
});

describe("the validator refuses to close the loop", () => {
  const modelSaysPlyoAgain = JSON.stringify({
    reasoning: "Since you don't have a medicine ball, here's a bodyweight option.",
    mods: [{ target: "Med-Ball Slam", action: "swap", newName: "Plyo Push-Up", cue: "Explode up." }],
  });

  it("accepts the swap when nothing has been declined", () => {
    const out = safeParseAdjust(modelSaysPlyoAgain, MEDBALL_DAY, "equipment");
    expect(out?.exercises.some((e) => e.name === "Plyo Push-Up")).toBe(true);
  });

  it("HARD-BLOCKS handing back a movement the member already refused", () => {
    // The prompt asks the model not to do this; this is what guarantees it.
    const out = safeParseAdjust(modelSaysPlyoAgain, MEDBALL_DAY, "equipment", {
      declined: ["Plyo Push-Ups"],
    });
    // Every mod was refused, so the result is unusable and the route falls
    // through to the deterministic playbook — which is declined-aware too.
    expect(out).toBeNull();
  });

  it("states the constraint in the prompt", () => {
    const p = buildAdjustPrompt({
      exercises: MEDBALL_DAY,
      mode: "equipment",
      note: "I don't have the medicine ball",
      declined: ["Plyo Push-Ups"],
    });
    expect(p).toContain("ALREADY RULED OUT THIS SESSION");
    expect(p).toContain("Plyo Push-Ups");
    expect(p).toContain("maximum acceleration on every concentric");
  });

  it("reports what an adjustment took away, for the next call", () => {
    const final = [PLYO_DAY[0], ex("Skater Hop", "power-primary", 5), PLYO_DAY[2], null];
    expect(declinedFrom(PLYO_DAY, final)).toEqual(["Plyo Push-Ups", "Incline DB Press"]);
  });
});

describe("the deterministic floor breaks the cycle too", () => {
  it("round 1: 'I can't do plyo pushups' gets a real substitution, not a question", () => {
    const out = fallbackEquipmentAdjust(PLYO_DAY, "I can't do plyo pushups");
    expect(out).not.toBeNull();
    const power = out!.exercises.find((e) => e.role === "power-primary")!;
    expect(power.name).not.toMatch(/plyo/i);
    expect(power.prTracked).toBe(false);
  });

  it("round 2: 'I don't have the medicine ball' never returns the plyo push-up", () => {
    const out = fallbackEquipmentAdjust(MEDBALL_DAY, "I don't have the medicine ball", ["Plyo Push-Ups"]);
    expect(out).not.toBeNull();
    const power = out!.exercises.find((e) => e.role === "power-primary")!;
    expect(power.name).not.toMatch(/plyo/i); // the loop
    expect(power.name).not.toMatch(/med.?ball|slam/i); // the thing she doesn't own
    expect(power.name).toBe("Pogo Hop"); // next rung of Derek's playbook list
  });

  it("keeps the power slot alive — it is never just dropped", () => {
    const out = fallbackEquipmentAdjust(MEDBALL_DAY, "I don't have the medicine ball", ["Plyo Push-Ups"]);
    expect(out!.exercises.some((e) => e.role === "power-primary")).toBe(true);
  });

  it("falls back to Derek's max-acceleration rule when every option is out", () => {
    const declined = ["Pogo Hop", "Skater Hop", "Sit-to-Stand Jump", "Jump Lunge", "Squat Jump"];
    const sub = pickPowerSubstitute("Med-Ball Slam", new Set(declined.map(declineKey)), false);
    expect(sub.name).toMatch(/max acceleration/i);
  });

  it("a general 'I can't jump' goes straight to the no-jump rule", () => {
    const sub = pickPowerSubstitute("Box Jump", new Set(), true);
    expect(sub.name).toBe("Bodyweight Squat (max acceleration)");
    expect(sub.cue).toMatch(/no jumping/i);
  });

  it("upper-body power lands on an upper-body terminal", () => {
    const sub = pickPowerSubstitute("Plyo Push-Up", new Set(), true);
    expect(sub.name).toBe("Push-Up (max acceleration)");
  });

  it("knee pain plus no medicine ball still removes the jump", () => {
    // Derek's knee table answers a jump with a med-ball throw. With the med ball
    // ruled out that rule is filtered away — and leaving a jump in the session
    // for a painful knee is the worst outcome available.
    const day = [ex("Warmup", "warmup", 1, 1), ex("Box Jump", "power-primary", 5), ex("Leg Press", "strength-primary", 10)];
    const out = fallbackPainAdjust(day, "my knee hurts", ["Med-Ball Slam", "medicine ball"]);
    expect(out).not.toBeNull();
    const power = out!.exercises.find((e) => e.role === "power-primary")!;
    expect(power.name).not.toMatch(/jump/i);
    expect(power.name).not.toMatch(/med.?ball/i);
  });
});

describe("adjustments stack — a second constraint refines, never restarts", () => {
  // Also from 2026-08-02: "I put in 'dumbells only' and it adjusted the workout,
  // but I couldn't adjust again to include 'no pylo pushups', I had to undo
  // (revert back to the original) and then request both changes."
  //
  // The data layer always supported this — the workout page sends the LIVE
  // segments and the running declined list, and the pre-adjustment snapshot is
  // taken only once. The bug was purely that the UI hid the Adjust button once a
  // result existed, making "Undo" the only visible way back to the box. These
  // pin the layer underneath so a UI regression can't quietly break it.

  const GYM_DAY: AdjExercise[] = [
    ex("Warmup", "warmup", 1, 1),
    ex("Plyo Push-Ups", "power-primary", 5),
    ex("Back Squat", "strength-primary", 8),
  ];

  it("round 2 keeps round 1's substitution", () => {
    const r1 = fallbackEquipmentAdjust(GYM_DAY, "dumbbells only");
    expect(r1).not.toBeNull();
    const afterR1 = r1!.exercises;
    expect(afterR1.find((e) => /back squat/i.test(e.name))).toBeUndefined();

    const r2 = fallbackEquipmentAdjust(afterR1, "I can't do plyo pushups");
    expect(r2).not.toBeNull();
    // The new constraint is applied...
    expect(r2!.exercises.some((e) => /plyo|clap/i.test(e.name))).toBe(false);
    // ...and the barbell squat did NOT come back.
    expect(r2!.exercises.find((e) => /back squat/i.test(e.name))).toBeUndefined();
    expect(r2!.exercises.some((e) => e.role === "strength-primary")).toBe(true);
  });

  it("declines accumulate across rounds instead of replacing each other", () => {
    const round1 = declinedFrom(PLYO_DAY, [PLYO_DAY[0], ex("Med-Ball Slam", "power-primary", 5), PLYO_DAY[2], PLYO_DAY[3]]);
    // Equipment enters the set as a seeded token from the member's note, not as
    // a movement name — that's what makes one refusal cover every med-ball drill.
    const carried = new Set([
      ...declinedKeySet(round1),
      ...declinedTokensFromNote("I don't have the medicine ball"),
    ]);
    expect(isDeclined("Plyo Push-Up", carried)).toBe(true); // round 1's refusal
    expect(isDeclined("Med-Ball Slam", carried)).toBe(true); // round 2's refusal
    expect(isDeclined("Clap Push-Up", carried)).toBe(true); // and the rename of round 1's
  });
});

describe("regressions the fix must not cause", () => {
  it("leaves an unconstrained session completely alone", () => {
    const out = fallbackEquipmentAdjust(PLYO_DAY, "dumbbells only");
    expect(out).not.toBeNull();
    expect(out!.exercises.find((e) => e.name === "Plyo Push-Ups")).toBeTruthy();
  });

  it("an unrecognizable note still asks a question rather than guessing", () => {
    expect(fallbackEquipmentAdjust(PLYO_DAY, "hmm not sure")).toBeNull();
  });

  it("time mode is unaffected — a trim is not a refusal", () => {
    const p = buildAdjustPrompt({ exercises: PLYO_DAY, mode: "time", note: "only 25 minutes" });
    expect(p).not.toContain("ALREADY RULED OUT");
  });
});

// A day's refusals belong to that day. The Workout page loads one day at a time
// and only overwrote the list when the saved doc HAD a list, so opening a day
// with nothing saved kept the previous day's refusals in memory, and its next
// adjustment avoided movements the member never refused there (found 2026-10-10).
describe("the Workout tab forgets the previous day's refusals", () => {
  const page = readFileSync(resolve(__dirname, "../app/workout/page.tsx"), "utf8").replace(/\r\n/g, "\n");
  const loadStart = page.indexOf("const cacheKey = `sfy_sess_");
  const asyncStart = page.indexOf("(async () => {", loadStart);
  const perDayReset = page.slice(loadStart, asyncStart);

  it("clears the list with the other per-day state, before the saved doc loads", () => {
    expect(loadStart).toBeGreaterThan(-1);
    expect(perDayReset).toContain("setHasOriginal(false);");
    expect(perDayReset).toContain("setDeclinedList([]);");
  });

  it("still restores a day's own saved refusals afterwards", () => {
    expect(page.indexOf("setDeclinedList(savedDeclined.filter(", asyncStart)).toBeGreaterThan(asyncStart);
  });
});
