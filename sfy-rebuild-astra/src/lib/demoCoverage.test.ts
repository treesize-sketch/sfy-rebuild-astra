// demoCoverage.test.ts — every movement the parser emits must resolve to a demo
// clip, or be listed here as a known and understood gap.
//
// Born 2026-08-05. Derek reported two exercises with no video. Both were name
// misses in exerciseVideos.ts, and one of them was a REGRESSION CREATED THE DAY
// BEFORE: the superset-header fix (b13b791) correctly expanded the shorthand
// "Bench" to "Flat Barbell Bench" and, in doing so, walked 5 authored days off
// the bare "bench" alias that had been added 24h earlier to rescue them. The
// demo AND the bracket comparison (invariant 13) went dark again by a different
// route, and nothing in the suite objected.
//
// That is the class this file closes. Slug lookup is normalized-exact and
// SILENT on a miss — a renamed movement doesn't throw, it just quietly stops
// having a video. So any change to how names are produced (parseSession) or
// consumed (exerciseVideos) must be checked against the whole authored program,
// not against the handful of names someone thought to write a case for.
//
// HOW TO USE THIS WHEN IT FAILS:
//   A new name in the failure output means a name changed or a movement was
//   added. Either add the alias to exerciseVideos.ts (if the clip exists) or add
//   the name to the right list below WITH a reason. Never silence it by deleting
//   the assertion — the silence is the bug.

import { describe, it, expect } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { sourceKeyFor, absWeekFor, sliceWeek, listDays, sliceDay, type Tier } from "./sessionPlan";
import { parseDay } from "./parseSession";
import { demoSlugFor, findDemoUrl } from "./exerciseVideos";
import { coreMovements } from "./classicSegments";

const CLASSIC: ["push" | "pull" | "drive" | "balance", number][] = [
  ["push", 4],
  ["pull", 4],
  ["drive", 4],
  ["balance", 4],
];
const TIERS: Tier[] = ["efficient", "optimal"];

/** Movements Derek has not filmed. Real gaps, not defects — the member sees the
 * exercise and no video button. Shrinks when a clip lands in /public/demos. */
const NO_CLIP_FILMED = new Set<string>([
  // ======================================================================
  //  EMPTY, as of 2026-08-11. There is no movement in any authored classic
  //  day that Derek has not filmed. The shoot list is done.
  // ======================================================================
  //
  // Do not repopulate this casually. A name landing here means a NEW movement
  // entered a block with no footage — that is the only thing it should ever
  // mean, and the "no dead entries" test below deletes it again the moment a
  // clip lands.
  //
  // Cleared over three days:
  //   wave 6, Aug 10 — Barbell Row · Barbell Curl · DB Biceps Curl ·
  //     Reverse-Grip EZ Curl · Cable Pushdown · Cable Woodchop ·
  //     Half-Kneeling Cable Chop · Power Clean · Dead Hang · Banded Hip Thrust
  //   wave 7, Aug 11 — Overhead Carry · SA Overhead Carry ·
  //     Single-Arm Landmine Row · Plank · Lateral Lunge · Landmine Rotation
  //   wave 8, Aug 11 — Rotational Cable Row (18 days, the biggest single gap
  //     the library ever had) and the CALF RAISE family: six authored
  //     spellings, ~15 days, on the list since July, covered by two clips.
]);

/** A clip for this movement EXISTS — only the alias is missing. Each one is a
 * dark video and a lost bracket comparison on a day Derek programmed, so this
 * list is meant to reach zero. Not fixed blind: mapping a name to the wrong clip
 * is worse than no clip, and several are judgement calls only Derek can make
 * (see the "Standing Lateral Plate Raise" note in exerciseVideos.ts). */
const ALIAS_GAP_CLIP_EXISTS = new Set([
  "BB Hip Thrust", // → barbell-hip-thrust
  "BB Standing OHP", // → overhead-press
  "Decline Pullover", // → decline-db-pullover
  // "SL Hyper" was here. It was never a movement Derek wrote — it was the
  // abbreviation from a shared-prescription sub-bullet ("- SL Hyper 3×10/leg /
  // Leg Ext 3×12"), which the parser read as one exercise while silently
  // discarding Leg Ext entirely. Splitting those bullets one-per-movement
  // (2026-09-02) makes the slot title supply the real name, so the alias is
  // gone along with 12 other movements that were never reaching the member.
  "DB Walking Lunge", // → walking-lunge
  "Close-Grip Underhand Lat Pulldown", // → lat-pulldown
  "SA DB Press", // → sa-db-overhead-press
  // "Half-Kneeling DB OHP" was here with a question mark against it. Derek hit
  // it live on push W1 Thursday 2026-08-06 ("doesn't have a video link"), so it
  // is now mapped to sa-db-overhead-press as a flagged INTERIM — same implement
  // and press, but single-arm and standing. On the shoot list for its own clip;
  // see the comment on that slug in exerciseVideos.ts.
  // "Hanging Band Barbell Bench" was here. #70 renamed W18 Tue to Hanging Band
  // Bench (already an alias of sa-db-bench), so the old name no longer parses.
  "Hanging Band Bench Press", // → sa-db-bench
  // "Lateral Bound" was here. Derek signed off on the skater-bound clip
  // 2026-10-13 (skill-tier plan), so it is now an alias.
  "Depth Jump → Broad Jump", // combined name; depth-jump AND broad-jump both exist
  "Depth Jump → Vertical Jump", // combined name; depth-jump exists
  // "Standing Lateral Plate Raise" was here for one day. Surfaced by the SS-pair
  // fix (it had been hidden inside an "SS2" cue), held back as delt/glute
  // ambiguous, then CONFIRMED by Derek as the standing glute-med abduction and
  // mapped. Removed rather than left behind — the dead-entry assertion enforces
  // that, which is the whole point of these lists staying honest.
]);

/** 🔴 NOT movements at all — section labels and authoring fragments that the
 * parser is emitting as exercises. A member opening these days sees a card
 * titled "SS1". programAudit.test.ts guards several junk shapes (":", unbalanced
 * parens, "Intensity Technique") but none of these, which is why they survived.
 * This list must only ever SHRINK — the assertion below enforces that. */
const PARSER_EMITS_NON_MOVEMENT = new Set([
  // "SS1" and "SS2" were here and are FIXED (2026-08-05) — the lettered-section
  // pair-label rule in parseSession.ts now splits them into their real
  // movements across 9 balance/efficient days. Removed rather than left behind,
  // which the "no dead entries" assertion below enforces.
  "Core",
  "Core from rotation",
  "Warm-up",
  "Cooldown",
  // "Carry" was here and is FIXED (2026-08-07). "**F. Carry (3 min)** — SA
  // Overhead Carry — 3×40 yd/arm" was titling the row with the slot label and
  // discarding the movement; "carry" now joins the generic slot labels in
  // parseSession.ts, so the member sees the movement and it resolves (to a
  // known missing clip) like any other.
  // "lower-unilateral" was here and is FIXED (2026-10-11, wording sweep PR 3).
  // Balance Efficient W4 Friday, the last day of the file's last week, ran on
  // into the design notes; sliceDay now stops at the next heading at the
  // day's own level.
  // "Incline per PR protocol / DB Row" was here and is FIXED (2026-08-26).
  // drive_optimal W17 Thursday had a sub-bullet under a slot header that already
  // carried a prescription, so parseDay closed the section and titled the row
  // with the fragment. The slot is now two sub-bullets. Removed rather than left
  // behind, which the "no dead entries" assertion below enforces.
]);

const KNOWN = new Set([...NO_CLIP_FILMED, ...ALIAS_GAP_CLIP_EXISTS, ...PARSER_EMITS_NON_MOVEMENT]);

/** Walk every authored classic day through the real pipeline. Deliberately the
 * real parser and not a regex over blockData.ts — the `name:` fields there are
 * the ENGINE block's cardio sessions, while the classic lifting names only exist
 * inside the prose parseSession reads. A sweep over the wrong source looks like
 * it works and proves nothing. */
function collect() {
  const unmapped = new Map<string, string[]>();
  let instances = 0;
  let resolved = 0;
  for (const [blockKey, weeks] of CLASSIC) {
    for (const tier of TIERS) {
      const key = sourceKeyFor(blockKey, tier);
      const src = key ? BLOCK_SOURCES[key] : null;
      expect(src, `${blockKey}/${tier} source missing`).toBeTruthy();
      if (!src) continue;
      for (let w = 1; w <= weeks; w++) {
        const weekText = sliceWeek(src, absWeekFor(blockKey, w));
        for (const d of listDays(weekText)) {
          for (const e of parseDay(sliceDay(weekText, d.id)).exercises) {
            instances++;
            if (demoSlugFor(e.name)) {
              resolved++;
              continue;
            }
            const tag = `${blockKey}/${tier} wk${w} d${d.id}`;
            const at = unmapped.get(e.name) ?? [];
            if (at.length < 3) at.push(tag);
            unmapped.set(e.name, at);
          }
        }
      }
    }
  }
  return { unmapped, instances, resolved };
}

describe("demo coverage — every parsed movement resolves to a clip or a known gap", () => {
  it("finds no NEW unmapped movement name", () => {
    const { unmapped } = collect();
    const novel = [...unmapped.entries()].filter(([name]) => !KNOWN.has(name));
    expect(
      novel.map(([name, at]) => `${name}  (${at.join(", ")})`),
      "New unmapped names. A rename just took the demo AND the bracket off these days — " +
        "add the alias to exerciseVideos.ts, or list the name in demoCoverage.test.ts with a reason.",
    ).toEqual([]);
  });

  it("the parser never emits a NEW non-movement as an exercise", () => {
    const { unmapped } = collect();
    // Anything that looks like a label rather than a movement: an ordinal
    // superset tag, a lowercase slot key, or a bare section word.
    const shaped = [...unmapped.keys()].filter(
      (n) => /^SS\d+$/.test(n) || /^[a-z]/.test(n) || /^(core|warm-?up|cool-?down|carry)\b/i.test(n),
    );
    expect(
      shaped.filter((n) => !PARSER_EMITS_NON_MOVEMENT.has(n)),
      "The parser emitted a new label-shaped name as an exercise — a member sees this as a card title.",
    ).toEqual([]);
  });

  it("the defect lists carry no dead entries — a fixed name must be deleted, not left behind", () => {
    const { unmapped } = collect();
    // Forces the lists to stay honest in BOTH directions. Without this a fixed
    // defect lingers as a permanent excuse and the list slowly stops describing
    // reality — which is how "two missing videos" hid 47 names.
    const dead = [...KNOWN].filter((n) => !unmapped.has(n));
    expect(dead, "listed as a known gap but no longer unmapped — delete these entries").toEqual([]);
  });

  it("coverage does not regress below the 2026-08-05 baseline", () => {
    const { instances, resolved } = collect();
    // Aug 5 baseline: 901 parsed instances, 586 resolved = 65.0%, 45 distinct
    // names unmapped. (Start of that day: 883 / 562 / 63.6% with 47 names —
    // splitting the pairs added 18 real movements, 17 of which had clips.)
    //
    // 2026-08-10, wave 6: 917 / 629 = 68.6%, 34 distinct names unmapped. Ten
    // names came off NO_CLIP_FILMED in one shoot. The remaining 34 are listed
    // above and the calf raises are now the single biggest cluster.
    //
    // The floor sits just under today's so a change that maps fewer INSTANCES
    // is caught even when the distinct-name list looks unchanged. Raise it as
    // the gaps close.
    // 2026-08-11, wave 8: 917 / 691 = 75.4%, 21 distinct names unmapped —
    // and NONE of the 21 is missing footage. Fifteen are alias gaps where the
    // clip already exists (ALIAS_GAP_CLIP_EXISTS) and six are parser artifacts
    // (PARSER_EMITS_NON_MOVEMENT). Every remaining point of coverage on this
    // path is a table edit or a parser fix; there is nothing left to film.
    expect(instances, "far fewer exercises parsed than baseline — parser regression").toBeGreaterThan(880);
    // 2026-08-26, drive v3.0: 940 / 690 = 73.4%. This is NOT a coverage loss.
    // The rebuilt drive_efficient authors an explicit warmup and cooldown on
    // every day where v2.2 had neither, so 24 more structural rows ("Warm-up",
    // "Cooldown") now parse — and those count as unmapped instances here by
    // design. Coverage over REAL movements is unchanged: 690/738 vs 691/739,
    // both 93.50%. The floor moves with the denominator, not with the gaps.
    // 2026-09-19, pull_optimal v3.0 after #83: 994 / 718 = 72.23%. Same shape —
    // W6–W8 previously had no warmup or cooldown line; every day now carries
    // both. Those structural rows are unmapped by design ("Warm-up"/"Cooldown"
    // already sit in PARSER_EMITS_NON_MOVEMENT). Real-movement coverage is
    // not the drop. Floor follows the new denominator.
    expect(resolved / instances, "demo coverage dropped below the Aug 26 baseline").toBeGreaterThanOrEqual(0.722);
  });
});

// ---------------------------------------------------------------------------
// CORE ROWS — the blind spot the sweep above has always had.
//
// parseSession collapses an entire authored "**Core:** Kazakhstan Crunch
// 2×10/side · Tuck-Ups 2×12" line into ONE exercise literally named "Core".
// The individual movements only exist later, when classicSegments.coreMovements
// splits that cue at render time — and EngineSession then runs each of THOSE
// names through findDemoUrl, exactly like any other exercise. So a member taps
// them and gets a video or doesn't, while the sweep above sees one row called
// "Core" and reports nothing.
//
// Found 2026-08-10: 223 core rows render across the authored blocks and 38 of
// them were dark, including five movements Derek had queried by name because
// they looked unfamiliar to him. Sixteen of the 38 needed no filming at all —
// just aliases nobody knew were missing, because nothing measured this path.
// ---------------------------------------------------------------------------

/** Core movements with no clip. Same contract as the lists above: shrink it by
 * filming or aliasing, never by deleting the assertion. */
const CORE_NO_CLIP = new Set([
  // ---- Nothing here is missing footage any more. ----
  // Filmed 2026-08-11 (wave 7), deleted from this list: Plank · Heel Touches ·
  // Med Ball Pass Back · Cable Crunch · Hanging Oblique Leg Raise ·
  // Stir-the-Pot · Russian Twist · Side Plank w/ reach and Side Plank with
  // Rotation (ONE clip for both — Derek: "side plank reach and side plank
  // rotation are the same so I only filmed one").
  //
  // The five Derek queried on 2026-08-10 as unfamiliar were all in that batch.
  // They were his all along; they live in the core-variety rotation rather than
  // the numbered A–F slots, which is why they read as strange.
  //
  // What remains are PARSER ARTIFACTS. Every one is a name no clip can fix.
  // 🔴 Not a movement — a fragment emitted as a core row.
  "Core from rotation",
  // 🔴 Not a movement either — a HALF of one. Every occurrence is authored
  // "Side Plank + Leg Abduction"; coreMovements splits on the "+" and leaves
  // this fragment behind, so the member gets two rows where Derek wrote one.
  // Briefly aliased to lateral-plate-raise on 2026-08-10 (standing plate
  // abduction) and reverted within the hour when Derek asked to see the source
  // lines — that would have shown a standing plate raise on a side-plank row,
  // which is the wrong-demo defect, not a gap. Left dark until the SPLITTER is
  // fixed to keep the row whole as "Side Plank with Leg Abduction", which
  // already resolves.
  //
  // The "(reps)"/"(static)" spellings lived on pull_optimal W6 Sat / W8 Thu
  // before #83. The v3 timed rebuild writes the same fragment without the
  // qualifier ("Side Plank + Leg Abduction"), so those two names no longer
  // parse. Keeping them here would hide a further collapse behind a dead pin
  // — same vacuum rule as deleting a renamed gap after an embed.
  "Leg Abduction",
]);

/** Names above that carry a trailing " ." — cosmetic, and separate from demo
 * coverage: norm() strips punctuation, so the dot never blocks a lookup. It
 * DOES reach the member as a card title. Listed so the parser fix has a target
 * and so nobody "fixes" it by adding dotted aliases. */
const TRAILING_DOT = ["Cable Crunch .", "Hanging Oblique Leg Raise .", "Russian Twist ."];

/** All three RESOLVE as of wave 7 — the dot never blocked the lookup, because
 * norm() strips punctuation. What survives is purely cosmetic: the member sees
 * "Cable Crunch ." as the card title. Kept as a live target for the parser fix
 * rather than deleted, since nothing else records that the bug exists. */

function collectCore() {
  const dark = new Map<string, string[]>();
  let rows = 0;
  let resolved = 0;
  for (const [blockKey, weeks] of CLASSIC) {
    for (const tier of TIERS) {
      const key = sourceKeyFor(blockKey, tier);
      const src = key ? BLOCK_SOURCES[key] : null;
      if (!src) continue;
      for (let w = 1; w <= weeks; w++) {
        const weekText = sliceWeek(src, absWeekFor(blockKey, w));
        for (const d of listDays(weekText)) {
          for (const e of parseDay(sliceDay(weekText, d.id)).exercises) {
            if (e.role !== "core") continue;
            // NOTE the field name. parseDay emits `cue`; classicSegments reads
            // `coachingCue`, because the renderer renames it on the way through.
            // Reaching for `coachingCue` here silently yields zero rows and
            // every assertion below passes vacuously — which is why the row
            // count is pinned as its own test above.
            for (const m of coreMovements(e.cue ?? "", 0)) {
              if (!m.name) continue;
              rows++;
              if (findDemoUrl(m.name)) {
                resolved++;
                continue;
              }
              const tag = `${blockKey}/${tier} wk${w} d${d.id}`;
              const at = dark.get(m.name) ?? [];
              if (at.length < 3) at.push(tag);
              dark.set(m.name, at);
            }
          }
        }
      }
    }
  }
  return { dark, rows, resolved };
}

describe("core rows resolve to a clip or a known gap", () => {
  it("the core cue still splits into movements at all", () => {
    // If parseSession or coreMovements changes shape, this collapses to ~0 and
    // every assertion below passes vacuously. Pin the volume first.
    const { rows } = collectCore();
    // Vacuum guard: if the splitter returns ~0, later coverage asserts pass
    // for free. Was >200 when Balance Efficient had standalone Core cards.
    // v3.0 timed rebuild (#56/#57) moved that core into supersets
    // (role=superset, not core). Pin the authored remainder exactly so a
    // further collapse cannot hide behind a lowered floor.
    // #78 pull_efficient v3.0: W6 Wed core Side Plank + Rear Delt Fly +
    // Ab Wheel (3) → Deadbug + Kazakhstan Crunch (2). 195 → 194.
    expect(rows, "core rows stopped splitting — coreMovements or parseSession changed").toBe(194);
  });

  it("finds no NEW dark core movement", () => {
    const { dark } = collectCore();
    expect(
      [...dark.entries()].filter(([n]) => !CORE_NO_CLIP.has(n)).map(([n, at]) => `${n}  (${at.join(", ")})`),
      "A core movement a member can tap has no video. Add the alias to exerciseVideos.ts, or list it in CORE_NO_CLIP with a reason.",
    ).toEqual([]);
  });

  it("carries no dead entries — a filmed or aliased movement must be deleted from the list", () => {
    const { dark } = collectCore();
    expect([...CORE_NO_CLIP].filter((n) => !dark.has(n)), "listed as a core gap but now resolves — delete these").toEqual([]);
  });

  it("core coverage does not regress below the 2026-08-10 baseline", () => {
    const { rows, resolved } = collectCore();
    // Baseline the day this path was first measured: 223 rows, 185 resolved =
    // 83.0%, 18 dark names. Aliases added the same day — Tuck-Ups = Rocking
    // Chairs (Derek), plus Kazakhstan and Leg & Hip Lift, which had been listed
    // as "clip exists, code fix" and never actually wired, plus Hanging SL
    // Raise — bring it to 197 resolved = 88.3%, 13 dark names. No filming.
    //
    // It briefly read 91.5% with the three "Leg Abduction" fragments mapped to
    // the standing plate raise. That was wrong and is reverted; the floor is
    // set below the HONEST number on purpose. Coverage that counts a wrong clip
    // is worse than coverage that admits a gap.
    //
    // 2026-08-11, wave 7: 215/223 = 96.4%, 4 dark names — and all four are
    // parser artifacts ("Core from rotation" and the three "Leg Abduction"
    // fragments). **Every real core movement now has a video.** The ceiling
    // here is the splitter, not the camera.
    expect(resolved / rows, "core demo coverage dropped below the Aug 11 baseline").toBeGreaterThanOrEqual(0.96);
  });

  it("the trailing-dot names are a display bug only, never an alias problem", () => {
    // norm() strips punctuation, so a dotted name resolves exactly as well as a
    // clean one. Proven with a name that HAS a clip, so if someone ever "fixes"
    // this by adding dotted aliases the redundancy is visible here.
    expect(findDemoUrl("Kazakhstan Crunch .")).toBe("/demos/kazakhstan-crunch.mp4");
    expect(findDemoUrl("Tuck-Ups .")).toBe(findDemoUrl("Tuck-Ups"));
    for (const n of TRAILING_DOT) expect(n.endsWith(" ."), `${n} no longer has the trailing dot — update the list`).toBe(true);
  });

  it("holds Derek's 2026-08-10 core rulings", () => {
    // Each of these was a dark row that needed no clip — only a name.
    expect(findDemoUrl("Tuck-Ups")).toBe("/demos/rocking-chairs.mp4"); // "labeled rocking chairs in the folder already"
    expect(findDemoUrl("Kazakhstan")).toBe("/demos/kazakhstan-crunch.mp4");
    expect(findDemoUrl("Leg & Hip Lift")).toBe("/demos/side-hip-lift.mp4");
    expect(findDemoUrl("Hanging SL Raise /leg")).toBe("/demos/hanging-leg-raise.mp4");
    // …and the side-plank family still does not cross-match, which is the rule
    // the leg-abduction aliases came closest to breaking.
    expect(findDemoUrl("Side Plank with Leg Abduction")).toBe("/demos/side-plank-abduction.mp4");
    expect(findDemoUrl("Side Plank")).toBe("/demos/side-plank.mp4");
  });
});
