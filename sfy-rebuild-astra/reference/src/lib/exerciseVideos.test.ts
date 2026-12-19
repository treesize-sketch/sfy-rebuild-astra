import { describe, it, expect } from "vitest";
import { findDemoUrl, demoSlugFor, findCaptionUrl, CAPTIONED } from "./exerciseVideos";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { tierSubsFor, LADDERS } from "./equipmentTier";

// Regression guard, same shape as the equipmentTier one: these exact authored
// names had NO slug, which silently cost them the demo video and — after
// 2026-08-04 — every bracket comparison too (invariant 13), because
// bracketCelebration resolves movement identity through demoSlugFor.
describe("authored names that parse down to a bare word", () => {
  it("Push weeks 2-4 author the bench as '**Bench (Seedman)**' → cleanName gives 'Bench'", () => {
    // Week 1 always worked; weeks 2-4 did not, so the block's emphasis lift
    // could never produce a bracket celebration.
    expect(demoSlugFor("Bench Press")).toBe("bench-press");
    expect(demoSlugFor("Bench")).toBe("bench-press");
    expect(demoSlugFor("Bench (Seedman)")).toBe("bench-press");
  });

  it("pull/efficient week 4 (the TEST week) authors a slash name", () => {
    expect(demoSlugFor("Conventional/Seedman Hybrid Deadlift")).toBe("seedman-deadlift");
  });

  it("bare 'Bench' must not swallow the other bench variants", () => {
    expect(demoSlugFor("Pin Bench")).toBe("pin-bench");
    expect(demoSlugFor("DB Bench")).toBe("db-bench-press");
    expect(demoSlugFor("Incline DB Bench")).toBe("incline-db-press");
    expect(demoSlugFor("Close Grip Bench")).toBe("close-grip-bench");
  });
});

describe("findDemoUrl", () => {
  it("matches authored names incl. parenthetical variants", () => {
    expect(findDemoUrl("Bench Press (Seedman pause)")).toBe("/demos/bench-press.mp4");
    expect(findDemoUrl("Barbell Back Squat")).toBe("/demos/back-squat.mp4");
    expect(findDemoUrl("Leg Extension (Light)")).toBe("/demos/leg-extension.mp4");
    expect(findDemoUrl("Pin Squat")).toBe("/demos/pin-squat.mp4");
  });

  it("never cross-matches related-but-different movements", () => {
    expect(findDemoUrl("Reverse Nordic")).toBe("/demos/reverse-nordic.mp4"); // now filmed — quad iso, its OWN clip
    expect(findDemoUrl("Nordic Leg Curl")).toBe("/demos/nordic-leg-curls.mp4"); // still the distinct ham-curl clip
    expect(findDemoUrl("Lateral Raise")).toBe("/demos/lateral-raise.mp4"); // now filmed — delt raise, own clip
    expect(findDemoUrl("Lateral Plate Raise")).toBe("/demos/lateral-plate-raise.mp4"); // still the distinct glute-medius clip
    // RESOLVED by Derek 2026-08-05: it is the standing glute-med abduction, so
    // the old "ambiguous delt/glute" null is retired. The delt raise keeps its
    // own clip on the line above — the two still never cross-match.
    expect(findDemoUrl("Standing Lateral Plate Raise")).toBe("/demos/lateral-plate-raise.mp4");
  });

  it("returns null for anything unknown", () => {
    expect(findDemoUrl("")).toBeNull();
    expect(findDemoUrl("Kettlebell Juggling")).toBeNull();
  });

  it("matches the wave-2 clips (Jul 17)", () => {
    expect(findDemoUrl("RDL (Sat)")).toBe("/demos/romanian-deadlift.mp4");
    expect(findDemoUrl("Pull-Up (Seedman short ROM)")).toBe("/demos/pull-up.mp4");
    expect(findDemoUrl("Hip Thrust (Seedman lockout)")).toBe("/demos/barbell-hip-thrust.mp4");
    expect(findDemoUrl("DB Snatch (heavy ballistic)")).toBe("/demos/db-one-arm-snatch.mp4");
    expect(findDemoUrl("Overhead Press")).toBe("/demos/overhead-press.mp4");
    expect(findDemoUrl("Box Jump (light)")).toBe("/demos/box-jump.mp4");
    expect(findDemoUrl("Jump Lunge (BW)")).toBe("/demos/jump-lunge.mp4");
    expect(findDemoUrl("Close-Grip Bench")).toBe("/demos/close-grip-bench.mp4");
  });

  it("matches authored block-name variants (Jul 19 audit)", () => {
    // Pull block: the heavy hinge is authored "Seedman Hybrid Deadlift".
    expect(findDemoUrl("Seedman Hybrid Deadlift")).toBe("/demos/seedman-deadlift.mp4");
    // Balance block: single-leg pressing / curling variants.
    // The two contralateral spellings borrowed the same-side clip until wave 9
    // (2026-09-27) filmed the real movements — see the wave 9 block below.
    expect(findDemoUrl("Contralateral SL Arnold Press")).toBe("/demos/contralateral-arnold-press.mp4");
    expect(findDemoUrl("DB OHP on One Leg")).toBe("/demos/single-leg-arnold-press.mp4");
    expect(findDemoUrl("Contralateral SL DB Curl")).toBe("/demos/contralateral-bicep-curl.mp4");
    // Balance/drive: loaded jump-lunge variants.
    expect(findDemoUrl("DB Jump Lunge")).toBe("/demos/jump-lunge.mp4");
    expect(findDemoUrl("Bodyweight Jump Lunge")).toBe("/demos/jump-lunge.mp4");
  });

  it("matches wave-3 clips (Jul 20) incl. new movements", () => {
    expect(findDemoUrl("Leg Curl")).toBe("/demos/leg-curl.mp4"); // now filmed
    expect(findDemoUrl("Seated Leg Curl")).toBe("/demos/leg-curl.mp4");
    expect(findDemoUrl("Seedman Bana Leg Curl")).toBe("/demos/bana-leg-curl.mp4");
    expect(findDemoUrl("Nordic Leg Curl")).toBe("/demos/nordic-leg-curls.mp4"); // still distinct
    expect(findDemoUrl("Med Ball Rotational Throw")).toBe("/demos/med-ball-rotational-throw.mp4");
    expect(findDemoUrl("MB Scoop Throw")).toBe("/demos/med-ball-scoop-throw.mp4");
    expect(findDemoUrl("Bulgarian Split Squat")).toBe("/demos/bulgarian-split-squat.mp4");
    expect(findDemoUrl("Walking Lunge")).toBe("/demos/walking-lunge.mp4");
    expect(findDemoUrl("Hack Squat")).toBe("/demos/hack-squat.mp4");
    expect(findDemoUrl("SA DB Row")).toBe("/demos/db-row.mp4");
    expect(findDemoUrl("Hammer Curl")).toBe("/demos/db-hammer-curl.mp4");
    expect(findDemoUrl("Hyperextension")).toBe("/demos/hyperextension.mp4");
    expect(findDemoUrl("Single-Leg Hyperextension")).toBe("/demos/single-leg-hyperextension.mp4");
  });

  it("wave-3 additions keep distinct movements apart", () => {
    expect(findDemoUrl("Step-Up")).toBe("/demos/box-step-up.mp4");
    expect(findDemoUrl("Step-Down")).toBe("/demos/step-down.mp4"); // not the step-up clip
    // Filmed 2026-08-11 (wave 8) — 18 days, the biggest gap the library ever
    // had. It was pinned null here to prove it never picked up the DB row
    // clip; that half of the check still matters and is asserted directly.
    expect(findDemoUrl("Rotational Cable Row")).toBe("/demos/rotational-cable-row.mp4");
    expect(findDemoUrl("Rotational Cable Row")).not.toBe("/demos/db-row.mp4");
    expect(findDemoUrl("Reverse Nordic")).toBe("/demos/reverse-nordic.mp4"); // now has its own clip
  });

  it("matches wave-4 clips (Jul 20 PM): core + subs", () => {
    // Core rows (authored in blockData core splits).
    expect(findDemoUrl("Kazakhstan Crunch")).toBe("/demos/kazakhstan-crunch.mp4");
    expect(findDemoUrl("V-Up")).toBe("/demos/v-ups.mp4");
    expect(findDemoUrl("V-Ups")).toBe("/demos/v-ups.mp4");
    expect(findDemoUrl("Reverse Crunch")).toBe("/demos/reverse-crunch.mp4");
    expect(findDemoUrl("Rocking Chairs")).toBe("/demos/rocking-chairs.mp4");
    expect(findDemoUrl("Vacuum")).toBe("/demos/vacuum.mp4");
    expect(findDemoUrl("Side Hip Lift")).toBe("/demos/side-hip-lift.mp4");
    expect(findDemoUrl("Ab Wheel Rollout")).toBe("/demos/ab-wheel-rollout.mp4");
    expect(findDemoUrl("Ab Wheel")).toBe("/demos/ab-wheel-rollout.mp4");
    // Side plank: ONLY the leg-abduction variant is filmed.
    expect(findDemoUrl("Side Plank with Leg Abduction")).toBe("/demos/side-plank-abduction.mp4");
    expect(findDemoUrl("Side Plank with Abduction")).toBe("/demos/side-plank-abduction.mp4");
    // Quad iso.
    expect(findDemoUrl("Reverse Nordic")).toBe("/demos/reverse-nordic.mp4");
    // Equipment-tier subs.
    expect(findDemoUrl("Goblet Squat")).toBe("/demos/goblet-squat.mp4");
    expect(findDemoUrl("KB Fly")).toBe("/demos/kb-fly.mp4");
    expect(findDemoUrl("Pike Push-Up")).toBe("/demos/pike-push-up.mp4");
    expect(findDemoUrl("Backwards Bear Walk")).toBe("/demos/backwards-bear-walk.mp4");
  });

  it("each side-plank variant maps to its OWN clip (wave 5)", () => {
    expect(findDemoUrl("Side Plank")).toBe("/demos/side-plank.mp4");
    expect(findDemoUrl("Side Plank (standard)")).toBe("/demos/side-plank.mp4");
    expect(findDemoUrl("Side Plank with Leg Abduction")).toBe("/demos/side-plank-abduction.mp4"); // dynamic (wave 4)
    expect(findDemoUrl("Side Plank Abducted")).toBe("/demos/side-plank-abducted.mp4"); // static/easier hold (wave 5)
    expect(findDemoUrl("Side Plank with DB Lateral Raise")).toBe("/demos/side-plank-db-lateral-raise.mp4");
    expect(findDemoUrl("Side Plank + Rear Delt Fly")).toBe("/demos/side-plank-db-lateral-raise.mp4");
    // Goblet clean is a different movement than goblet squat.
    expect(findDemoUrl("Goblet Clean")).toBe("/demos/kb-clean.mp4");
  });

  it("matches wave-5 clips (Jul 21): box/plyo split, accessories, core, subs", () => {
    // Box step-up (strength) vs plyo step-up (power) — now separate clips.
    expect(findDemoUrl("Step-Up")).toBe("/demos/box-step-up.mp4");
    expect(findDemoUrl("Box Step Up")).toBe("/demos/box-step-up.mp4");
    expect(findDemoUrl("Plyo Step-Up")).toBe("/demos/plyo-step-up.mp4");
    // Accessories.
    expect(findDemoUrl("DB Lateral Raise (single-leg stance)")).toBe("/demos/lateral-raise.mp4");
    expect(findDemoUrl("Single-Leg Triple Raise")).toBe("/demos/single-leg-delt-triple-raise.mp4");
    expect(findDemoUrl("SA Preacher Curl")).toBe("/demos/sa-preacher-curl.mp4");
    expect(findDemoUrl("Suitcase Carry")).toBe("/demos/suitcase-carry.mp4");
    expect(findDemoUrl("Suitcase Deadlift")).toBe("/demos/suitcase-deadlift.mp4");
    expect(findDemoUrl("Swiss Ball SA DB Press")).toBe("/demos/swiss-ball-sa-db-press.mp4");
    expect(findDemoUrl("Lat Pulldown")).toBe("/demos/lat-pulldown.mp4");
    expect(findDemoUrl("SA Lat Pulldown")).toBe("/demos/sa-lat-pulldown.mp4");
    expect(findDemoUrl("SA DB Bench")).toBe("/demos/sa-db-bench.mp4");
    // Core.
    expect(findDemoUrl("Hanging Leg Raise")).toBe("/demos/hanging-leg-raise.mp4");
    expect(findDemoUrl("Hollow Hold")).toBe("/demos/hollow-hold.mp4");
    expect(findDemoUrl("Bicycle Crunch")).toBe("/demos/bicycle-crunch.mp4");
    expect(findDemoUrl("Windshield Wipers (Bent Knee)")).toBe("/demos/windshield-wipers.mp4");
    expect(findDemoUrl("Copenhagen Plank")).toBe("/demos/copenhagen-plank.mp4");
    // Subs.
    expect(findDemoUrl("Inverted Row")).toBe("/demos/inverted-row.mp4");
    expect(findDemoUrl("Band Row")).toBe("/demos/band-row.mp4");
    expect(findDemoUrl("Band Lat Pulldown")).toBe("/demos/band-lat-pulldown.mp4");
    expect(findDemoUrl("Single-Leg Hip Thrust")).toBe("/demos/single-leg-hip-thrust.mp4");
    expect(findDemoUrl("Single-Leg Hip Thrust (DB on hips)")).toBe("/demos/single-leg-hip-thrust.mp4");
    expect(findDemoUrl("Push-Up")).toBe("/demos/push-up.mp4");
    // TRX reverse-fly WAS the interim demo for the plain Rear Delt Fly. Derek
    // filmed a dumbbell version on 2026-08-11, so these moved off the stand-in
    // and the TRX slug narrowed to its own spellings — see the "no interim
    // stand-ins left" test below.
    expect(findDemoUrl("Rear Delt Fly")).toBe("/demos/db-reverse-fly.mp4");
    expect(findDemoUrl("Cable Rope Rear Delt Fly")).toBe("/demos/db-reverse-fly.mp4");
    expect(findDemoUrl("TRX Reverse Fly")).toBe("/demos/trx-reverse-fly.mp4");
  });

  it("wave-5 keeps distinct movements apart", () => {
    expect(findDemoUrl("Plyo Step-Up")).not.toBe("/demos/box-step-up.mp4"); // power ≠ strength step-up
    expect(findDemoUrl("Band Row")).not.toBe("/demos/inverted-row.mp4"); // banded ≠ bar row
    expect(findDemoUrl("Lat Pulldown")).not.toBe("/demos/sa-lat-pulldown.mp4"); // bilateral ≠ single-arm
    expect(findDemoUrl("Push-Up")).toBe("/demos/push-up.mp4");
    expect(findDemoUrl("Clap Push-Up")).toBe("/demos/clap-push-up.mp4"); // plyo push-up stays its own clip
    expect(findDemoUrl("Pike Push-Up")).toBe("/demos/pike-push-up.mp4");
  });

  it("wave-4 filmed-ahead clips resolve once named", () => {
    // No authored program row yet, but wired future-ready.
    expect(findDemoUrl("Heel Drags")).toBe("/demos/heel-drags.mp4");
    expect(findDemoUrl("Ceiling Kicks")).toBe("/demos/ceiling-kicks.mp4");
    expect(findDemoUrl("Bear Plank")).toBe("/demos/bear-plank.mp4");
    expect(findDemoUrl("Prone Overhead Reach")).toBe("/demos/prone-overhead-reach.mp4");
  });

  it("wave-2 additions still never cross-match", () => {
    expect(findDemoUrl("Snatch")).toBeNull(); // barbell snatch ≠ DB snatch clip
    expect(findDemoUrl("Arnold Press")).toBeNull(); // bilateral ≠ single-leg clip
    // "DB Curl" was pinned null here because the ONLY curl clip was the
    // single-leg balance version, and the standard two-foot curl is a different
    // movement. Derek filmed the standard "DB Biceps Curl" 2026-08-10, so the
    // bare name now has somewhere correct to go. The single-leg spellings all
    // still name the leg and still resolve to their own clip — asserted below.
    expect(findDemoUrl("DB Curl")).toBe("/demos/db-biceps-curl.mp4");
    expect(findDemoUrl("Single-Leg DB Curl")).toBe("/demos/single-leg-db-curl.mp4");
    expect(findDemoUrl("DB Curl on One Leg")).toBe("/demos/single-leg-db-curl.mp4");
    // "Bench" WAS pinned null here as the conservative default. Reversed
    // 2026-08-04 after auditing every authored occurrence: bare "Bench" appears
    // in exactly three places — push/optimal and push/efficient, where it is
    // "**Bench (Seedman)**" (week 1 of the same block spells it "Bench Press
    // (Seedman pause)"), and drive/optimal, where the superset is authored
    // "Flat Barbell Bench *(Seedman 3s)*" and then logged as "Bench 3×6 @ 75%".
    // All three are the flat barbell bench press, so this is not a cross-match.
    // Leaving it null cost those weeks the demo AND every bracket comparison.
    expect(findDemoUrl("Bench")).toBe("/demos/bench-press.mp4");
  });

  // Every DB row variant shares one clip (Derek, 2026-07-26: "1 arm db row and
  // db row should have the same video"). These are the names the SUBSTITUTION
  // engine and Spotter's adjust flow actually emit for home members, so a missing
  // alias here means a home member's row silently has no demo — exactly the case
  // Derek hit in a live session.
  it("every DB row variant resolves to the one db-row clip", () => {
    for (const name of [
      "DB Row",
      "1-Arm DB Row",
      "1 Arm DB Row",
      "One-Arm DB Row",
      "Single-Arm DB Row",
      "SA DB Row",
      "1-Arm Dumbbell Row",
      "Single-Arm Dumbbell Row",
      "One-Arm Dumbbell Row",
      "Dumbbell Row",
      "DB Rows",
      "Chest-Supported DB Row",
      "Bent-Over DB Row",
    ]) {
      expect(findDemoUrl(name), `${name} should link to the DB row demo`).toBe("/demos/db-row.mp4");
    }
  });

  it("substituted home-member rows resolve too (equipmentTier + adjust output)", () => {
    expect(findDemoUrl("1-Arm DB Row")).toBe("/demos/db-row.mp4");
    expect(findDemoUrl("Band Lat Pulldown")).not.toBe("/demos/db-row.mp4");
  });

  it("row variants still don't cross-match other row clips", () => {
    expect(findDemoUrl("Band Row")).toBe("/demos/band-row.mp4");
    expect(findDemoUrl("Inverted Row")).toBe("/demos/inverted-row.mp4");
    // Filmed 2026-08-10 (push W1–4 efficient); was asserted null here.
    expect(findDemoUrl("Barbell Row")).toBe("/demos/barbell-row.mp4");
    expect(findDemoUrl("Bent Over Row")).toBe("/demos/barbell-row.mp4");
    // …and does not swallow the dumbbell rows, which have their own clip.
    expect(findDemoUrl("Bent Over DB Row")).toBe("/demos/db-row.mp4");
    expect(findDemoUrl("1-Arm DB Row")).toBe("/demos/db-row.mp4");
  });
});

// ---- wave 6, filmed 2026-08-10 -----------------------------------------
// 18 clips shot against the coverage audit. Each assertion below is a movement
// that was DARK on a day Derek programmed until this batch landed.
describe("wave 6 (2026-08-10)", () => {
  it("resolves the authored spellings", () => {
    expect(findDemoUrl("Cable Pushdown")).toBe("/demos/cable-pushdown.mp4");
    expect(findDemoUrl("Pushdown")).toBe("/demos/cable-pushdown.mp4"); // bare, inside the Hammer Curl superset
    expect(findDemoUrl("Barbell Curl")).toBe("/demos/barbell-curl.mp4");
    expect(findDemoUrl("Reverse-Grip EZ Curl")).toBe("/demos/reverse-grip-ez-curl.mp4");
    expect(findDemoUrl("DB Biceps Curl")).toBe("/demos/db-biceps-curl.mp4");
    expect(findDemoUrl("Power Clean (from floor)")).toBe("/demos/power-clean.mp4");
    expect(findDemoUrl("Banded Hip Thrust")).toBe("/demos/banded-hip-thrust.mp4");
    expect(findDemoUrl("Dead Hang")).toBe("/demos/dead-hang.mp4");
    expect(findDemoUrl("Deep Squat Hold")).toBe("/demos/deep-squat-hold.mp4");
    expect(findDemoUrl("DB Clean")).toBe("/demos/db-clean.mp4");
    expect(findDemoUrl("DB Fly")).toBe("/demos/db-fly.mp4");
  });

  it("keeps the two chop DIRECTIONS on their own clips", () => {
    // Derek shot these as two clips because they are two movements: the
    // woodchop pulls DOWN from a high anchor, the half-kneeling chop lifts UP
    // from a low one. Showing one for the other teaches the wrong movement.
    expect(findDemoUrl("Cable Woodchop")).toBe("/demos/cable-woodchop.mp4");
    expect(findDemoUrl("Cable Woodchop (high→low)")).toBe("/demos/cable-woodchop.mp4");
    expect(findDemoUrl("Half-Kneeling Cable Chop")).toBe("/demos/half-kneeling-cable-chop.mp4");
    // The home-tier substitute reuses the cable clip — same line of pull, and
    // equipmentTier's cue carries the band-anchor height. Derek's call.
    expect(findDemoUrl("Band Woodchop")).toBe("/demos/cable-woodchop.mp4");
  });

  it("lights up the bodyweight power ladder", () => {
    // No authored row for any of these — they exist only as substitutions. The
    // swap engine stopped offering movements a member can't watch first, so an
    // unfilmed rung was a rung that vanished from the list.
    expect(findDemoUrl("Pogo Hop")).toBe("/demos/pogo-hop.mp4");
    expect(findDemoUrl("Sit-to-Stand Jump")).toBe("/demos/sit-to-stand-jump.mp4");
    expect(findDemoUrl("Squat Jump")).toBe("/demos/squat-jump.mp4");
    // The ladder's terminal rule — always available, whatever has been refused.
    expect(findDemoUrl("Bodyweight Squat (max acceleration)")).toBe("/demos/bodyweight-squat.mp4");
    // …without disturbing the neighbours it could plausibly have swallowed.
    expect(findDemoUrl("Split Squat Jump")).toBe("/demos/jump-lunge.mp4");
    expect(findDemoUrl("Skater Hop")).toBe("/demos/skater-bound.mp4");
    expect(findDemoUrl("Goblet Squat")).toBe("/demos/goblet-squat.mp4");
  });

  it("moves the two stand-ins onto real footage (Derek, 2026-08-10)", () => {
    // Was sa-db-overhead-press: single-arm AND standing against an authored
    // both-arms half-kneeling press. Wave 6 moved it to db-overhead-press —
    // both arms, standing, one wrong axis instead of two — and wave 7 gave it
    // its own clip the next day, which is what it resolves to now. Kept rather
    // than deleted because the sequence is the point: two stand-ins in two
    // days, then the real thing.
    expect(findDemoUrl("Half-Kneeling DB OHP")).toBe("/demos/half-kneeling-db-ohp.mp4");
    expect(findDemoUrl("SA DB OHP")).toBe("/demos/sa-db-overhead-press.mp4"); // genuinely single-arm, unchanged
    // "Pec Fly" was resolving to the kettlebell fly because it was the only fly
    // filmed. The KB spellings keep their own clip.
    expect(findDemoUrl("Pec Fly")).toBe("/demos/db-fly.mp4");
    expect(findDemoUrl("KB Fly")).toBe("/demos/kb-fly.mp4");
  });

  it("wave 7 (2026-08-11) resolves, and retires the last stand-ins", () => {
    // Core rows — the five Derek queried as unfamiliar, plus the three the
    // core sweep turned up that were never on any shoot list.
    expect(findDemoUrl("Cable Crunch")).toBe("/demos/cable-crunch.mp4");
    expect(findDemoUrl("Stir-the-Pot")).toBe("/demos/stir-the-pot.mp4");
    expect(findDemoUrl("Hanging Oblique Leg Raise")).toBe("/demos/hanging-oblique-raise.mp4");
    expect(findDemoUrl("Heel Touches")).toBe("/demos/heel-touches.mp4");
    expect(findDemoUrl("Med Ball Pass Back")).toBe("/demos/medball-pass-back.mp4");
    expect(findDemoUrl("Russian Twist")).toBe("/demos/russian-twist.mp4");
    expect(findDemoUrl("Plank")).toBe("/demos/plank.mp4");
    // Slots.
    expect(findDemoUrl("Overhead Carry")).toBe("/demos/overhead-carry.mp4");
    expect(findDemoUrl("SA Overhead Carry")).toBe("/demos/one-arm-overhead-carry.mp4");
    expect(findDemoUrl("Single-Arm Landmine Row")).toBe("/demos/one-arm-landmine-row.mp4");
    expect(findDemoUrl("Landmine Rotation")).toBe("/demos/landmine-rotation.mp4");
    expect(findDemoUrl("Lateral Lunge")).toBe("/demos/lateral-lunge.mp4");
    expect(findDemoUrl("DB Romanian Deadlift")).toBe("/demos/db-romanian-deadlift.mp4");
  });

  it("one clip serves both side-plank reach spellings, without loosening the family", () => {
    // Derek, 2026-08-11: "side plank reach and side plank rotation are the same
    // so I only filmed one." Two authored names, one movement, one clip.
    expect(findDemoUrl("Side Plank w/ reach")).toBe("/demos/side-plank-rotation.mp4");
    expect(findDemoUrl("Side Plank with Rotation (reach-through)")).toBe("/demos/side-plank-rotation.mp4");
    // The rest of the family keeps its own clips — the rule that has held since
    // wave 5 and the one the leg-abduction revert nearly broke.
    expect(findDemoUrl("Side Plank")).toBe("/demos/side-plank.mp4");
    expect(findDemoUrl("Side Plank with Leg Abduction")).toBe("/demos/side-plank-abduction.mp4");
    expect(findDemoUrl("Side Plank Abducted")).toBe("/demos/side-plank-abducted.mp4");
    expect(findDemoUrl("Copenhagen Plank")).toBe("/demos/copenhagen-plank.mp4");
    expect(findDemoUrl("Side Plank with DB Lateral Raise")).toBe("/demos/side-plank-db-lateral-raise.mp4");
    // …and plain "Plank" is a different movement again, not a side plank.
    expect(findDemoUrl("Plank")).toBe("/demos/plank.mp4");
  });

  it("wave 8 (2026-08-11) closes the shoot list", () => {
    // Rotational Cable Row: Pull, all four weeks, both tiers — 18 days, the
    // biggest single gap the library ever had.
    expect(findDemoUrl("Rotational Cable Row")).toBe("/demos/rotational-cable-row.mp4");
    // …and it must never be swallowed by the cable-CHOP family, which is the
    // one collision the equipmentTier comment warns about by name.
    expect(findDemoUrl("Cable Woodchop")).toBe("/demos/cable-woodchop.mp4");
    expect(findDemoUrl("Half-Kneeling Cable Chop")).toBe("/demos/half-kneeling-cable-chop.mp4");

    // The calf raises: six authored spellings, two clips, on the list since
    // July. The split is bilateral vs single-leg — the loaded "w/ DB" spelling
    // belongs to the single-leg clip, which is the one filmed with a bell.
    expect(findDemoUrl("Calf Raise")).toBe("/demos/calf-raise.mp4");
    expect(findDemoUrl("Standing Calf Raise")).toBe("/demos/calf-raise.mp4");
    expect(findDemoUrl("SL Calf Raise")).toBe("/demos/single-leg-calf-raise.mp4");
    expect(findDemoUrl("SL Calf Raise w/ DB")).toBe("/demos/single-leg-calf-raise.mp4");
    expect(findDemoUrl("Single-Leg Calf Raise")).toBe("/demos/single-leg-calf-raise.mp4");
    expect(findDemoUrl("Standing SL Calf Raise")).toBe("/demos/single-leg-calf-raise.mp4");

    // Cooldown items — a render path (cooldownRoutine.ts) that nothing measured
    // until today. "Box Breathing (Block Closer)" is the Engine spelling.
    expect(findDemoUrl("Box Breathing")).toBe("/demos/box-breathing.mp4");
    expect(findDemoUrl("Box Breathing (Block Closer)")).toBe("/demos/box-breathing.mp4");
    expect(findDemoUrl("Doorway Lat Stretch")).toBe("/demos/doorway-lat-stretch.mp4");
  });

  it("has no interim stand-ins left", () => {
    // Both near-misses that lived in this table are gone as of wave 7. Derek
    // filmed the real movement for each, so every alias here now points at
    // footage of the thing it names.
    //
    // Half-Kneeling DB OHP: was sa-db-overhead-press (single-arm, standing),
    // then db-overhead-press (both arms, standing), now its own clip.
    expect(findDemoUrl("Half-Kneeling DB OHP")).toBe("/demos/half-kneeling-db-ohp.mp4");
    expect(findDemoUrl("SA DB OHP")).toBe("/demos/sa-db-overhead-press.mp4");
    expect(findDemoUrl("DB Overhead Press")).toBe("/demos/db-overhead-press.mp4");
    // Rear Delt Fly: was the TRX reverse fly, a different body position
    // entirely. Now the dumbbell version, and TRX is TRX-only again.
    expect(findDemoUrl("Rear Delt Fly")).toBe("/demos/db-reverse-fly.mp4");
    expect(findDemoUrl("DB Rear-Delt Fly")).toBe("/demos/db-reverse-fly.mp4");
    expect(findDemoUrl("Cable Rear Delt Fly")).toBe("/demos/db-reverse-fly.mp4");
    expect(findDemoUrl("TRX Reverse Fly")).toBe("/demos/trx-reverse-fly.mp4");
    expect(findDemoUrl("TRX Rear Delt Fly")).toBe("/demos/trx-reverse-fly.mp4");
    // The side-plank rear-delt variant is its own movement and must not be
    // dragged onto either fly clip.
    expect(findDemoUrl("Side Plank + Rear Delt Fly")).toBe("/demos/side-plank-db-lateral-raise.mp4");
  });

  it("does NOT take the loaded barbell squat's aliases for the cooldown hold", () => {
    // The defect Derek killed on 2026-08-07: a barbell squat under a cooldown
    // row called "Deep Squat Hold" teaches the wrong movement. Now that the
    // real passive hold is filmed, the HOLD spellings move — and the bare
    // "Deep Squat" stays with the loaded clip, where it was authored.
    expect(findDemoUrl("Deep Squat Hold")).toBe("/demos/deep-squat-hold.mp4");
    expect(findDemoUrl("Passive Squat Hold")).toBe("/demos/deep-squat-hold.mp4");
    expect(findDemoUrl("Deep Squat")).toBe("/demos/full-squat.mp4");
    expect(findDemoUrl("Full Squat")).toBe("/demos/full-squat.mp4");
  });
});

// Reported by Derek 2026-08-05 while verifying the Drive parser fix.
describe("names reported dark on 2026-08-05", () => {
  it("'Flat Barbell Bench' resolves — the b13b791 expansion walked it off the alias list", () => {
    // The superset-header fix expands the shorthand "Bench" to the header's real
    // name. Correct for the member, but it moved 5 authored days from the bare
    // "bench" alias to a name nothing matched, taking the demo AND the bracket
    // with it. Both spellings must hold.
    expect(demoSlugFor("Flat Barbell Bench")).toBe("bench-press");
    expect(demoSlugFor("Bench")).toBe("bench-press");
    expect(findDemoUrl("Flat Barbell Bench")).toBe("/demos/bench-press.mp4");
  });

  it("the ABDUCTION spellings of the standing glute-med plate raise resolve", () => {
    for (const name of [
      "Standing Plate Hip Abduction",
      "Standing Plate Hip Abductions",
      "Standing Plate Abduction",
      "Lateral Plate Raise",
      "Standing Plate Hip Abduction (Lateral Plate Raise)",
    ]) {
      expect(demoSlugFor(name), `${name} should link to the glute-med plate raise`).toBe(
        "lateral-plate-raise",
      );
    }
  });

  it("'Standing Lateral Plate Raise' is the glute-med abduction (Derek, 2026-08-05)", () => {
    // Held back for one day as delt/glute ambiguous, then confirmed. It only
    // became a visible movement at all once the SS-pair fix stopped burying it
    // inside an "SS2" cue on balance/efficient wk2 d2.
    expect(demoSlugFor("Standing Lateral Plate Raise")).toBe("lateral-plate-raise");
    // The delt raise is a different movement with its own clip. Still separate.
    expect(demoSlugFor("Lateral Raise")).toBe("lateral-raise");
  });

  it("the delt plate raise and the lunge plate slide still don't cross-match", () => {
    // The file header's standing warning — abduction work must never pick up a
    // delt raise, and vice versa.
    expect(demoSlugFor("Lateral Lunge Plate Slide")).toBe("lateral-lunge-plate-slide");
    expect(demoSlugFor("Plate Front Raise")).toBeNull();
    expect(demoSlugFor("Lateral Raise")).toBe("lateral-raise");
    expect(demoSlugFor("Side Plank with Leg Abduction")).toBe("side-plank-abduction");
  });
});

describe("wave 9 (2026-09-27)", () => {
  const DEMOS = resolve(__dirname, "../../public/demos");

  it("lights up the home ladder rungs that had no video", () => {
    // Every name here is a rung equipmentTier can hand a home member, and every
    // one of them was dark until wave 9.
    expect(findDemoUrl("Archer Push-Up")).toBe("/demos/archer-push-up.mp4");
    expect(findDemoUrl("Incline Push-Up")).toBe("/demos/elevated-push-up.mp4");
    expect(findDemoUrl("Feet-Elevated Push-Up")).toBe("/demos/decline-push-up.mp4");
    expect(findDemoUrl("Feet-Elevated Inverted Row")).toBe("/demos/feet-elevated-inverted-row.mp4");
  });

  it("keeps the push-up family apart", () => {
    // Hands-raised and feet-raised are opposite progressions on one ladder;
    // neither may borrow the plain, plyo or pike clip, and vice versa.
    expect(findDemoUrl("Push-Up")).toBe("/demos/push-up.mp4");
    expect(demoSlugFor("Incline Push-Up")).not.toBe(demoSlugFor("Feet-Elevated Push-Up"));
    expect(findDemoUrl("Pike Push-Up")).toBe("/demos/pike-push-up.mp4");
    expect(findDemoUrl("Feet-Elevated Pike Push-Up")).toBeNull(); // unfilmed, not the plain pike
    expect(findDemoUrl("Inverted Row")).toBe("/demos/inverted-row.mp4");
    expect(findDemoUrl("High Inverted Row")).toBeNull(); // not the bent-knee row — Derek's call
  });

  it("contralateral moves get their own clips; same-side spellings keep theirs", () => {
    expect(findDemoUrl("Contralateral SL Arnold Press")).toBe("/demos/contralateral-arnold-press.mp4");
    expect(findDemoUrl("Contralateral SL DB Curl")).toBe("/demos/contralateral-bicep-curl.mp4");
    expect(findDemoUrl("Single-Leg DB OHP")).toBe("/demos/single-leg-arnold-press.mp4");
    expect(findDemoUrl("Single-Leg DB Curl")).toBe("/demos/single-leg-db-curl.mp4");
  });

  it("filmed-ahead clips resolve under their own names only", () => {
    for (const [name, slug] of [
      ["Air Bench", "air-bench"], ["B-Stance Hip Thrust", "b-stance-hip-thrust"],
      ["Bent-Knee Inverted Row", "bent-knee-inverted-row"], ["Chair Squat", "chair-squat"],
      ["Glute Marches", "glute-marches"], ["Hamstring Slides", "hamstring-slide"],
      ["Rebounder", "rebounder"], ["Single-Leg RDL", "single-leg-rdl"],
      ["Snap Down", "snap-down"], ["Split Squat Iso Hold", "split-squat-iso-hold"],
    ]) expect(findDemoUrl(name), name).toBe(`/demos/${slug}.mp4`);
    // Near-misses stay dark rather than show the wrong movement.
    expect(findDemoUrl("B-Stance Chair Squat")).toBeNull();
    expect(findDemoUrl("Glute Bridge")).toBeNull();
    expect(findDemoUrl("Romanian Deadlift")).toBe("/demos/romanian-deadlift.mp4");
    expect(findDemoUrl("Split Squat")).toBeNull();
  });

  it("every alias maps to exactly one clip", () => {
    // BY_NAME is last-write-wins, so a duplicated alias silently moves a name
    // to whichever slug is declared later. Read the table straight from source.
    const src = readFileSync(resolve(__dirname, "exerciseVideos.ts"), "utf8");
    const body = src
      .slice(src.indexOf("const DEMOS"), src.indexOf("// Build the reverse index"))
      .replace(/\/\/.*$/gm, ""); // comments quote names on purpose ("DO NOT add …")
    const owner = new Map<string, string>();
    const dup: string[] = [];
    for (const m of body.matchAll(/"([a-z0-9-]+)":\s*\[([^\]]*)\]/g)) {
      for (const a of m[2].matchAll(/"([^"]+)"/g)) {
        const k = a[1].toLowerCase().replace(/\(.*?\)/g, " ").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
        if (owner.has(k) && owner.get(k) !== m[1]) dup.push(`${a[1]}: ${owner.get(k)} vs ${m[1]}`);
        owner.set(k, m[1]);
      }
    }
    expect(dup).toEqual([]);
  });

  it("every captioned clip has its .mp4 and a non-empty WebVTT on disk", () => {
    // every clip in the library speaks, so every clip is captioned (2026-09-28)
    expect(CAPTIONED.size).toBe(170); // + wave 10 (5)
    for (const slug of CAPTIONED) {
      expect(existsSync(`${DEMOS}/${slug}.mp4`), `${slug}.mp4`).toBe(true);
      const vtt = readFileSync(`${DEMOS}/${slug}.vtt`, "utf8");
      expect(vtt.startsWith("WEBVTT"), slug).toBe(true);
      expect(vtt.match(/-->/g)?.length ?? 0, slug).toBeGreaterThan(0);
    }
  });

  it("no clip in the library is left uncaptioned", () => {
    // A new clip landing without its .vtt would silently fall back to the rotating
    // program cues. Every file on disk must be in CAPTIONED.
    const onDisk = [
      ...readdirSync(DEMOS).filter((f) => f.endsWith(".mp4")).map((f) => f.slice(0, -4)),
      ...readdirSync(`${DEMOS}/mobility`).filter((f) => f.endsWith(".mp4")).map((f) => "mobility/" + f.slice(0, -4)),
    ];
    expect(onDisk.filter((s) => !CAPTIONED.has(s))).toEqual([]);
  });

  it("captions resolve by the same exact lookup as the clip", () => {
    expect(findCaptionUrl("Incline Push-Up")).toBe("/demos/elevated-push-up.vtt");
    expect(findCaptionUrl("Pike Push-Up")).toBe("/demos/pike-push-up.vtt");
    expect(findCaptionUrl("Back Squat")).toBe("/demos/back-squat.vtt");
    // no clip, no caption
    expect(findCaptionUrl("Nonexistent Movement")).toBeNull();
  });

  it("no ladder rung that has a wave-9 clip is dark", () => {
    const rungs = new Set([...Object.values(LADDERS).flat(), ...tierSubsFor("bench press").map((s) => s.to)]);
    for (const n of ["Archer Push-Up", "Incline Push-Up", "Feet-Elevated Push-Up", "Feet-Elevated Inverted Row"]) {
      expect(rungs.has(n), `${n} should still be a rung`).toBe(true);
      expect(findDemoUrl(n), n).not.toBeNull();
    }
  });
});

describe("wave 10 (2026-09-28)", () => {
  it("regression rungs resolve under their own names", () => {
    for (const [name, slug] of [
      ["Knee Push-Up", "knee-push-up"], ["Kneeling Push-Ups", "knee-push-up"],
      ["Bodyweight Good Morning", "bodyweight-good-morning"], ["BW Good Mornings", "bodyweight-good-morning"],
      ["Bird Dog", "bird-dog"], ["Bird Dogs", "bird-dog"],
      ["Plank Walkout", "plank-walkout"], ["Plank Walk-Outs", "plank-walkout"],
      ["Prone Y-T Raise", "prone-y-t-raise"], ["Prone Y/T Raises", "prone-y-t-raise"], ["Y-T Raise", "prone-y-t-raise"],
    ]) {
      expect(findDemoUrl(name), name).toBe(`/demos/${slug}.mp4`);
      expect(findCaptionUrl(name), name).toBe(`/demos/${slug}.vtt`);
    }
  });

  it("skill-tier clip sign-offs (Derek, 2026-10-13)", () => {
    expect(findDemoUrl("Lateral Bound")).toBe(findDemoUrl("Skater Bound"));
    expect(findDemoUrl("Hang Clean")).toBe(findDemoUrl("Power Clean"));
    expect(findDemoUrl("Low Box Jump")).toBe(findDemoUrl("Box Jump"));
    expect(findDemoUrl("Incline Push-Up")).toBe(findDemoUrl("Elevated Push-Up"));
    expect(findDemoUrl("Bodyweight Squat")).not.toBeNull();
    // The KB hang power clean keeps its own clip.
    expect(findDemoUrl("Hang Power Clean")).toBe(findDemoUrl("KB Clean"));
  });

  it("near-misses stay dark or keep their own clip", () => {
    // The full push-up keeps its clip; the knee cut is only for the knee rung.
    expect(findDemoUrl("Push-Up")).toBe("/demos/push-up.mp4");
    expect(findDemoUrl("Push-Up (knees)")).toBe("/demos/push-up.mp4"); // parenthetical is stripped
    // "Modified" is also used for the incline push-up, so it is not claimed.
    expect(findDemoUrl("Modified Push-Up")).toBeNull();
    // A loaded good morning is not the bodyweight one.
    expect(findDemoUrl("Good Morning")).toBeNull();
    expect(findDemoUrl("Barbell Good Morning")).toBeNull();
    // An inchworm starts standing; the walkout starts in a plank.
    expect(findDemoUrl("Inchworm")).toBeNull();
  });
});
