// exerciseVideos.ts — maps exercise names → demo clip URLs (Derek's own videos,
// served from /public/demos). ONE lookup used by every renderer (engine days,
// classic single exercises, classic supersets) so demos are uniform across all
// blocks — per Derek's rule that UI features land everywhere at once.
//
// Matching is CONSERVATIVE: normalized-exact against curated alias lists only.
// No fuzzy containment — "Leg Curl" must never pick up the Nordic clip, and
// abduction work must never pick up the delt plate raise.

/** Lowercase, parentheticals and punctuation stripped — same normalization the
 * adjust engine uses for target matching. */
function norm(s: string): string {
  return (s || "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** slug (filename in /public/demos) → exercise-name aliases it demonstrates. */
const DEMOS: Record<string, string[]> = {
  "back-squat": ["back squat", "barbell back squat", "bb back squat"],
  // "bench" (bare) is NOT loose matching — lookup is normalized-exact, so it
  // only ever matches an exercise literally named "Bench". Push weeks 2-4 are
  // authored "**Bench (Seedman)**", and parseSession's cleanName strips the
  // parenthetical to "Bench"; without this alias those three weeks resolved to
  // no slug at all, which cost them the demo video AND every bracket
  // comparison (invariant 13) while week 1's "Bench Press" scored fine.
  // "flat barbell bench" is the authored name on 5 days AND the expansion the
  // superset-header fix (b13b791) now produces from the shorthand "Bench". That
  // fix restored the real name and, in doing so, walked those days OUT of the
  // bare-"bench" alias added above — demo and bracket both went dark again by a
  // different route. Reported 2026-08-05.
  "bench-press": [
    "bench press",
    "barbell bench press",
    "bb bench press",
    "bench",
    "flat barbell bench",
    "flat barbell bench press",
  ],
  "pin-squat": ["pin squat"],
  "pin-bench": ["pin bench", "pin bench press"],
  "front-squat": ["front squat"],
  "depth-jump": ["depth jump", "low depth jump"],
  "step-down": ["step down", "step downs"],
  "leg-extension": ["leg extension", "sl leg extension", "single leg leg extension", "leg extension light"],
  "lateral-lunge-plate-slide": ["lateral lunge plate slide", "lateral lunge w plate slide"],
  // Derek authors this glute-med movement under three names across the blocks —
  // "Standing Plate Hip Abduction" (6), "Standing Plate Abduction" (3),
  // "Standing Lateral Plate Raise" (3) — and the alias list carried only a
  // fourth spelling, so the clip was dark on every occurrence. Reported
  // 2026-08-05. The two ABDUCTION spellings are unambiguous and map here.
  //
  // "Standing Lateral Plate Raise" was held back as ambiguous between the
  // glute-med raise and the delt raise. **Derek confirmed 2026-08-05: it is the
  // standing glute-med abduction**, so all four spellings now map to one clip.
  // The delt raise keeps its own `lateral-raise` slug — the header warning still
  // holds, the two must never cross-match, and the cross-match test pins that.
  "lateral-plate-raise": [
    "lateral plate raise",
    "glute medius lateral plate raise",
    "standing plate hip abduction",
    "standing plate hip abductions",
    "standing plate abduction",
    "standing plate abductions",
    "standing lateral plate raise",
    "standing lateral plate raises",
    // 🔴 DO NOT add bare "leg abduction" here. It was added 2026-08-10 on the
    // strength of Derek's "leg abduction is standing plate abduction" and
    // REVERTED the same day when he asked to see the source lines. Every one of
    // the seven occurrences is authored "**Side Plank + Leg Abduction**" — the
    // bare name only exists because classicSegments.coreMovements splits that
    // row on the "+". It is the SIDE-PLANK leg abduction, and pointing it here
    // would have put a standing plate raise on a side-plank row. See the
    // side-plank-abduction entry below.
  ],
  // NOT the cooldown's passive hold. The "deep squat hold / passive squat hold
  // / bottom squat hold / squat hold" spellings were mapped here on 2026-08-06
  // on the theory that it's the same bottom position; Derek rejected it
  // 2026-08-07 — this clip is the LOADED BARBELL squat, and showing a member a
  // barbell under a cooldown row called "Deep Squat Hold" teaches the wrong
  // movement. The cooldown row now carries its written description and no
  // video until `deep-squat-hold.mp4` is filmed (on the shoot list). A missing
  // demo is a gap; a wrong demo is a defect.
  "full-squat": ["full squat", "full depth squat", "deep squat"],
  "full-depth-bench-press": ["full depth bench press", "full depth bench"],
  "nordic-leg-curls": ["nordic leg curl", "nordic leg curls", "nordic curl", "nordic hamstring curl"],
  // ---- wave 2 (Jul 17) ----
  "deadlift": ["deadlift", "barbell deadlift", "conventional deadlift"],
  // "conventional/seedman hybrid deadlift" is pull/efficient week 4 — the TEST
  // week, where the real 1RM attempt happens. It mapped nowhere. Pointed at the
  // Seedman slug rather than plain `deadlift` on purpose: the metric map treats
  // seedman-deadlift as progression_only, so this restores the demo video
  // without inventing a percentile for a lift the norm tables don't cover.
  "seedman-deadlift": ["seedman deadlift", "deadlift seedman pause", "seedman pause deadlift", "seedman hybrid deadlift", "hybrid deadlift", "conventional seedman hybrid deadlift"],
  "romanian-deadlift": ["romanian deadlift", "rdl", "rdls", "barbell rdl"],
  "pull-up": ["pull up", "pull ups", "weighted pull up", "chin up", "chin ups", "pull up or chin up"],
  "push-press": ["push press", "barbell push press"],
  "overhead-press": ["overhead press", "ohp", "barbell overhead press", "standing overhead press", "military press"],
  "overhead-press-full": ["full overhead press", "full rom overhead press", "overhead press full rom"],
  "db-bench-press": ["db bench", "db bench press", "dumbbell bench press", "dumbbell bench"],
  "incline-db-press": ["incline db press", "incline dumbbell press", "incline db bench", "incline db bench press"],
  "close-grip-bench": ["close grip bench", "close grip bench press", "cgbp"],
  "barbell-hip-thrust": ["hip thrust", "barbell hip thrust", "hip thrusts"],
  "box-jump": ["box jump", "box jumps", "low box jump"],
  "jump-lunge": ["jump lunge", "jump lunges", "split squat jump", "db jump lunge", "dumbbell jump lunge", "bodyweight jump lunge", "bw jump lunge"],
  "db-one-arm-snatch": ["db snatch", "db one arm snatch", "dumbbell one arm snatch", "sa db snatch", "single arm db snatch", "one arm db snatch", "kb sa snatch", "kb single arm snatch"],
  // The last spelling is the ENGINE block's, taken verbatim from
  // `data/engineBlock.ts` (`superset_1.upper_exercise`), where it is authored
  // "Dumbbell Overhead Press on One Leg (Both Arms)". Engine days are a third
  // render path that no coverage sweep touched until 2026-08-11 — the "db"
  // spelling was aliased and the "dumbbell" one wasn't, so this row was dark on
  // every Engine resistance day.
  "single-leg-arnold-press": ["single leg arnold press", "sl arnold press", "arnold press, single-leg", "arnold press single-leg", "db ohp, single-leg", "db ohp single-leg", "single-leg db ohp", "arnold press on one leg", "overhead press on one leg", "overhead press on one leg both arms", "db ohp on one leg", "sl ohp on one leg", "db overhead press on one leg", "dumbbell overhead press on one leg"],
  "single-leg-db-curl": ["single leg db curl", "sl db curl", "db curl on one leg", "single leg dumbbell curl", "db curl mobile"],
  // ---- wave 3 (Jul 20) ----
  "med-ball-rotational-throw": ["med ball rotational throw", "medicine ball rotational throw", "mb rotational throw", "rotational throw", "med ball rotation throw", "rotational medicine ball throw", "rotational throw coil lead"],
  "med-ball-scoop-throw": ["med ball scoop throw", "medicine ball scoop throw", "mb scoop throw", "scoop throw"],
  "med-ball-shotput-throw": ["med ball shotput throw", "medicine ball shotput throw", "mb shotput throw", "shotput throw", "shot put throw"],
  "med-ball-chest-pass": ["med ball chest pass", "medicine ball chest pass", "mb chest pass", "chest pass"],
  "medicine-ball-slam": ["medicine ball slam", "med ball slam", "mb slam", "ball slam", "overhead slam"],
  "clap-push-up": ["clap push up", "plyo push up", "clap plyo push up", "clapping push up", "clap or plyo push up"],
  // "lateral bound": Derek signed off on the skater-bound clip, 2026-10-13.
  "skater-bound": ["skater bound", "skater jump", "skater hop", "lateral skater bound", "skater bounds", "lateral bound", "lateral bounds"],
  "broad-jump": ["broad jump", "standing broad jump", "broad jump submaximal", "broad jumps"],
  "box-step-up": ["box step up", "step up", "step ups", "box step ups", "knee step up"],
  "kb-swing": ["kb swing", "kettlebell swing", "kb swings", "russian kb swing", "kettlebell swings"],
  "kb-clean": ["kb clean", "kettlebell clean", "goblet clean", "hang power clean", "clean to shoulder", "kb hang clean", "single arm clean", "kb single arm clean"],
  "landmine-clean": ["landmine clean"],
  "landmine-clean-to-press": ["landmine clean to press", "landmine clean and press", "landmine clean-to-press"],
  "landmine-rainbow": ["landmine rainbow", "landmine rainbows"],
  "sa-landmine-press": ["sa landmine press", "single arm landmine press", "landmine press", "1 arm landmine press", "one arm landmine press"],
  "decline-db-pullover": ["decline db pullover", "db pullover", "dumbbell pullover", "decline dumbbell pullover", "pullover"],
  "bulgarian-split-squat": ["bulgarian split squat", "bulgarian", "bulgarians", "rear foot elevated split squat", "rfe split squat", "bulgarian split squats"],
  "walking-lunge": ["walking lunge", "walking lunges"],
  "db-hammer-curl": ["db hammer curl", "hammer curl", "hammer curls", "dumbbell hammer curl"],
  // The "Half-Kneeling DB OHP" interim lived here from 2026-08-06 (single-arm
  // and standing against an authored movement that is both arms from a
  // half-kneeling stance). Derek filmed a both-arms standing DB press on
  // 2026-08-10 and confirmed the move: those three spellings now point at
  // `db-overhead-press` below. Still not half-kneeling — one wrong axis instead
  // of two — and still on the shoot list for its own clip.
  "sa-db-overhead-press": ["sa db overhead press", "sa db ohp", "single arm db overhead press", "single arm db ohp", "1 arm db press", "single arm db press"],
  "db-push-press": ["db push press", "dumbbell push press", "db push-press"],
  "leg-curl": ["leg curl", "seated leg curl", "lying leg curl", "hamstring curl", "machine leg curl", "leg curls"],
  "bana-leg-curl": ["bana leg curl", "seedman bana leg curl", "sl bana leg curl", "bana curl", "seedman bana", "single leg bana leg curl"],
  "leg-press": ["leg press", "single leg press", "sl leg press", "machine leg press"],
  "hack-squat": ["hack squat", "hack squats"],
  "hyperextension": ["hyperextension", "hyperextensions", "back extension", "45 degree hyperextension", "45° hyperextension"],
  "single-leg-hyperextension": ["single leg hyperextension", "sl hyperextension", "single-leg hyperextension"],
  // One clip covers every DB row variant (Derek, 2026-07-26). The "dumbbell"
  // spellings matter as much as the "db" ones: the equipment substitution engine
  // emits "1-Arm DB Row", but Spotter's adjust flow writes names in prose and
  // says "Dumbbell" — so a home member's row silently had no demo.
  "db-row": [
    "db row", "db rows", "dumbbell row", "dumbbell rows",
    "sa db row", "single arm db row", "1 arm db row", "one arm db row",
    "sa dumbbell row", "single arm dumbbell row", "1 arm dumbbell row", "one arm dumbbell row",
    "chest supported db row", "chest-supported row", "chest supported dumbbell row",
    "db plank row", "plank row", "bent over db row", "bent over dumbbell row",
  ],
  "rolling-french-press": ["rolling french press", "rolling db french press", "french press", "rolling tricep extension", "rolling db french press triceps"],
  // ---- wave 4 (Jul 20 PM): core, quad-iso, home/BW subs ----
  // Core — each authored in blockData core rows. NOTE: side plank has several
  // authored variants (abduction / DB lateral raise / standard / Copenhagen) that
  // each get their OWN clip — so map ONLY the leg-abduction variant here, never
  // plain "Side Plank" or the DB-lateral-raise/rear-delt-fly version.
  "side-plank-abduction": ["side plank with leg abduction", "side plank leg abduction", "side plank with abduction", "side plank w leg abduction", "side plank abduction", "side plank plus leg abduction"],
  // "Leg & Hip Lift" (pull/optimal W3 core) — also listed in the Aug 10
  // don't-film table and never aliased. norm() turns the ampersand into a space.
  "side-hip-lift": ["side hip lift", "side hip lifts", "side lying hip lift", "side-lying hip lift", "leg hip lift", "leg and hip lift"],
  // The bare "Kazakhstan" spelling is how balance/efficient authors it in the
  // core row (3 days). It was in the Aug 10 "don't film, clip exists" table and
  // then never actually aliased — a dark row for want of one word.
  "kazakhstan-crunch": ["kazakhstan crunch", "kazakhstan crunches", "kazakhstan"],
  "v-ups": ["v up", "v ups", "vup", "vups"],
  // "Tuck-Ups" is Derek's other name for this movement — confirmed 2026-08-10
  // ("tuck ups are labeled rocking chairs in the folder already"), which
  // cancels the tuck-ups.mp4 shoot. Authored in pull W2 + W4, both tiers. The
  // "Tuck-Ups ." spelling the parser emits normalizes to the same key.
  "rocking-chairs": ["rocking chair", "rocking chairs", "tuck up", "tuck ups", "tuckup", "tuckups"],
  "vacuum": ["vacuum", "vacuums", "stomach vacuum", "ab vacuum"],
  "reverse-crunch": ["reverse crunch", "reverse crunches"],
  // Quad isolation — lengthened-bias; distinct from the nordic hamstring curl clip.
  "reverse-nordic": ["reverse nordic", "reverse nordics", "reverse nordic curl"],
  "ab-wheel-rollout": ["ab wheel rollout", "ab wheel", "ab wheel roll out", "wheel rollout", "ab rollout"],
  // Equipment-tier subs (home / bodyweight members).
  "goblet-squat": ["goblet squat", "goblet squats"],
  // "pec fly" moved OFF this clip 2026-08-10 (Derek's call). The authored "Pec
  // Fly" rows are a weekly staple and were resolving to the kettlebell version
  // because it was the only fly filmed; the dedicated DB fly on a bench now
  // exists and is the standard demonstration. The KB spellings stay here.
  "kb-fly": ["kb fly", "kettlebell fly", "kb pec fly", "kb chest fly", "kb flye"],
  "pike-push-up": ["pike push up", "pike pushup", "pike push ups"],
  "backwards-bear-walk": ["backwards bear walk", "backward bear walk", "straight leg backwards bear walk", "straight-leg backwards bear walk", "bear walk", "backwards bear crawl"],
  // ---- filmed ahead of the program (Jul 20) — no authored row yet; these will
  // surface automatically once the movement is added to a core/mobility block. ----
  "heel-drags": ["heel drag", "heel drags"],
  "ceiling-kicks": ["ceiling kick", "ceiling kicks"],
  "bear-plank": ["bear plank", "bear plank hold"],
  "prone-overhead-reach": ["prone overhead reach", "prone overhead reaches"],
  // ---- wave 5 (Jul 21): box/plyo split, P3 accessories, P4 core, P5 subs ----
  // Power: the plyometric step-up is its OWN clip now — Derek re-shot a true
  // strength box step-up (box-step-up above) and relabeled the old footage here.
  "plyo-step-up": ["plyo step up", "plyo step ups", "plyometric step up", "plyo box step up"],
  // P3 accessories.
  "lateral-raise": ["lateral raise", "lateral raises", "db lateral raise", "dumbbell lateral raise", "single leg lateral raise", "sl lateral raise", "db lateral raise single leg stance", "db lateral raise sl stance"],
  "single-leg-delt-triple-raise": ["single leg triple raise", "sl triple raise", "triple raise", "single leg delt triple raise", "delt triple raise", "delt multi box"],
  "sa-preacher-curl": ["sa preacher curl", "single arm preacher curl", "preacher curl", "preacher curls", "preacher"],
  "suitcase-carry": ["suitcase carry", "suitcase carries", "suitcase walk"], // suitcase only — the overhead carries have their own clips now (wave 7)
  "suitcase-deadlift": ["suitcase deadlift", "suitcase deadlifts", "suitcase dl"],
  "swiss-ball-sa-db-press": ["swiss ball sa db press", "swiss ball single arm db press", "swiss ball sa db bench", "swiss ball db press"],
  "lat-pulldown": ["lat pulldown", "lat pulldowns", "cable lat pulldown", "wide grip lat pulldown"],
  "sa-lat-pulldown": ["sa lat pulldown", "single arm lat pulldown", "close grip underhand pulldown", "underhand pulldown", "close grip pulldown", "underhand lat pulldown"],
  "sa-db-bench": ["sa db bench", "sa db bench press", "single arm db bench", "single arm db bench press", "1 arm db bench", "hanging band bench"],
  // P4 core.
  "dead-bug": ["dead bug", "deadbug", "dead bugs", "dead-bug"], // clip shipped earlier but was never aliased
  // "Hanging SL Raise" (balance/efficient W1–3 core) reaches the renderer as
  // "Hanging SL Raise /leg" — the "/leg" is leaking out of the rep scheme into
  // the NAME, which is a parser bug and still open. norm() strips the slash, so
  // the alias below rescues the demo regardless; the cosmetic "/leg" in the
  // card title is the part still to fix.
  "hanging-leg-raise": ["hanging leg raise", "hanging leg raises", "hanging knee raise", "single leg hanging leg raise", "sl hanging leg raise", "hanging sl raise", "hanging sl raise leg", "hanging single leg raise"],
  "hollow-hold": ["hollow hold", "hollow holds", "hollow body hold", "hollow"],
  "bicycle-crunch": ["bicycle crunch", "bicycle crunches", "bicycles", "bicycle"],
  "windshield-wipers": ["windshield wipers", "windshield wiper", "windshield wipers bent knee", "windshield wipers straight", "windshield wipers bent or straight"],
  "copenhagen-plank": ["copenhagen plank", "copenhagen planks", "copenhagen", "copenhagen side plank"],
  // Side plank — each variant its OWN clip (Derek's rule). Standard hold, DB
  // lateral-raise variant, leg-abduction (dynamic, wave 4), and abducted (static/easier).
  "side-plank": ["side plank", "side plank standard", "standard side plank", "side plank hold"],
  "side-plank-db-lateral-raise": ["side plank with db lateral raise", "side plank db lateral raise", "side plank plus db lateral raise", "side plank db lat raise", "side plank with db lat raise", "side plank rear delt fly", "side plank plus rear delt fly", "side plank with lateral raise"],
  "side-plank-abducted": ["side plank abducted", "side plank abducted hold", "abducted side plank", "static side plank abduction", "side plank leg abducted"],
  // P5 equipment-tier subs.
  "inverted-row": ["inverted row", "inverted rows", "inverted row under something sturdy", "bodyweight row", "bw row"],
  "band-row": ["band row", "band rows", "banded row", "resistance band row"],
  "band-lat-pulldown": ["band lat pulldown", "banded lat pulldown", "band assisted lat pulldown", "band pulldown", "band assisted pulldown"],
  "single-leg-hip-thrust": ["single leg hip thrust", "sl hip thrust", "single leg hip thrust db on hips", "single leg db hip thrust", "sl db hip thrust", "one leg hip thrust"],
  "push-up": ["push up", "push ups", "pushup", "pushups"],
  // NARROWED 2026-08-11, as promised when this became the interim. Derek filmed
  // a dedicated dumbbell version, so the plain "Rear Delt Fly" rows and the
  // cable spellings moved to `db-reverse-fly` below. This slug is now TRX-only
  // — which is what it always showed. **The last interim stand-in in the
  // library is gone**; every alias in this table now points at footage of the
  // movement it names.
  "trx-reverse-fly": ["trx reverse fly", "trx rear delt fly", "suspension reverse fly", "trx y raise"],
  // Filmed ahead / off-program (no authored row yet) — wired future-ready.
  "trx-inverted-row": ["trx inverted row", "trx row", "trx rows", "suspension row"],
  "self-assisted-pullup": ["self assisted pull up", "self assisted pullup", "self-assisted pull up", "assisted pull up", "assisted pullup", "feet assisted pull up"],
  "sprinter-crunch": ["sprinter crunch", "sprinter crunches"],

  // ---- wave 6 (2026-08-10): 18 clips off the Aug 10 shoot list ------------
  // Filmed against the coverage audit rather than by feel, so these are the
  // names with the most days behind them. Everything here is Derek's own
  // footage of the authored movement — no stand-ins in this batch.

  // Cable rotation. Derek shot the two DIRECTIONS as two clips, and they are
  // two different movements in the program, so they stay two slugs:
  //   cable-woodchop            — high anchor, pulling DOWN across (two
  //                               variations in one clip: single-arm square
  //                               stance, then two-handed split stance)
  //   half-kneeling-cable-chop  — LOW anchor, lifting UP across from a
  //                               half-kneeling stance
  // Authored as "Cable Woodchop" and "Cable Woodchop (high→low)"; norm() drops
  // the parenthetical so one alias serves both spellings.
  //
  // "Band Woodchop" is the home-tier substitute equipmentTier.ts emits, and
  // Derek's instruction 2026-08-10 was to reuse the cable clip for it rather
  // than shoot a second version — the line of pull is identical, and the
  // substitution's own cue tells the member where to anchor the band.
  "cable-woodchop": [
    "cable woodchop", "cable wood chop", "cable woodchops",
    "woodchop", "wood chop", "woodchops",
    "band woodchop", "banded woodchop", "band wood chop",
    "high to low cable chop", "high to low woodchop",
  ],
  "half-kneeling-cable-chop": [
    "half kneeling cable chop", "half kneeling chop", "half kneeling cable lift",
    "kneeling cable chop", "low to high cable chop", "low to high woodchop",
  ],

  // Barbell / cable accessories. "Barbell Row" was asserted UNFILMED in both
  // test files until today.
  "barbell-row": ["barbell row", "barbell rows", "bb row", "bent over row", "bent over barbell row", "bb bent over row", "pendlay row"],
  // Authored bare as "Pushdown" inside the superset "Hammer Curl + Cable
  // Pushdown", and as "Cable Pushdown" elsewhere.
  "cable-pushdown": ["cable pushdown", "cable pushdowns", "pushdown", "pushdowns", "tricep pushdown", "triceps pushdown", "rope pushdown", "cable tricep pushdown", "cable triceps pushdown"],
  "barbell-curl": ["barbell curl", "barbell curls", "bb curl", "straight bar curl"],
  "reverse-grip-ez-curl": ["reverse grip ez curl", "reverse grip ez bar curl", "reverse grip curl", "reverse curl", "ez bar reverse curl", "reverse grip easy curl"],
  // Authored "Power Clean (from floor)". kb-clean keeps "hang power clean" —
  // lookup is normalized-exact, so the two never cross.
  // "hang clean" is Drive Optimal's barbell HEAVY POWER lift. It showed the KB
  // clean clip until Derek signed off on the power clean clip, 2026-10-13.
  "power-clean": ["power clean", "power cleans", "barbell power clean", "clean from floor", "power clean from floor", "hang clean", "hang cleans"],
  "banded-hip-thrust": ["banded hip thrust", "banded hip thrusts", "band hip thrust", "band resisted hip thrust"],

  // Cooldown holds — both rows have carried a written description and no video
  // since the shoot list was written.
  "dead-hang": ["dead hang", "dead hangs", "deadhang", "bar hang", "passive hang"],
  // The clip Derek rejected `full-squat` for on 2026-08-07: this is the passive
  // bottom-of-squat hold, unloaded, heels flat. NOTE the bare spelling "deep
  // squat" is deliberately NOT here — it still belongs to `full-squat`, which
  // is the loaded barbell version, and moving it would repeat the exact defect
  // that comment warns about.
  "deep-squat-hold": ["deep squat hold", "deep squat holds", "passive squat hold", "bottom squat hold", "squat hold"],

  // Dumbbell. db-biceps-curl carries the week's high-rep PR on push W1–4.
  "db-biceps-curl": ["db biceps curl", "db bicep curl", "db biceps curls", "dumbbell biceps curl", "dumbbell bicep curl", "db curl", "dumbbell curl"],
  // Both arms, standing. It briefly carried the "Half-Kneeling DB OHP"
  // spellings as a one-day stand-in; Derek filmed the real thing 2026-08-11 and
  // they moved to `half-kneeling-db-ohp` below.
  "db-overhead-press": [
    "db overhead press", "dumbbell overhead press", "db ohp", "dumbbell ohp",
    "db shoulder press", "dumbbell shoulder press", "standing db overhead press",
  ],
  // Two variations in one clip: both-dumbbell cleans, then single-arm. The bare
  // "hang clean" spellings stay with kb-clean.
  "db-clean": ["db clean", "db cleans", "dumbbell clean", "db hang clean", "dumbbell hang clean", "sa db clean", "single arm db clean"],
  // Takes "pec fly" over from kb-fly (Derek, 2026-08-10). "DB Fly (on bench)"
  // is the string equipmentTier.ts emits for the home-tier KB-fly substitute;
  // norm() drops the parenthetical.
  "db-fly": ["db fly", "db flye", "db flys", "dumbbell fly", "dumbbell flye", "db chest fly", "dumbbell chest fly", "db pec fly", "pec fly", "incline db fly", "flat db fly"],

  // Bodyweight power ladder. These have NO authored row — they are what
  // adjustFallback.ts and equipmentTier.ts offer when a member refuses or can't
  // load a jump or throw. Since the swap engine stopped offering substitutions
  // a member can't watch first, an unfilmed rung is a rung that disappears, and
  // all four were dark. `bodyweight-squat` is the ladder's terminal rule — the
  // option that is always available no matter what has been refused — and is
  // emitted as "Bodyweight Squat (max acceleration)".
  "pogo-hop": ["pogo hop", "pogo hops", "pogo jump", "pogo jumps"],
  "sit-to-stand-jump": ["sit to stand jump", "sit to stand jumps", "chair jump", "sit to stand"],
  "squat-jump": ["squat jump", "squat jumps", "jump squat", "jump squats", "bodyweight squat jump"],
  "bodyweight-squat": ["bodyweight squat", "bodyweight squats", "body weight squat", "bw squat", "air squat"],

  // ---- wave 7 (2026-08-11): 17 clips ------------------------------------
  // Shot against the measured gaps rather than a guess, including the CORE
  // rows that no coverage check could see until 2026-08-10. `dead-hang.mp4`
  // was overwritten in place with a reshoot — the first take never showed the
  // hands or the bar. Filenames are Derek's own; nothing renamed this round.

  // Core rows. All five of the movements Derek queried on 2026-08-10 as
  // unfamiliar are here — they were his, buried in the core-variety rotation.
  "cable-crunch": ["cable crunch", "cable crunches", "kneeling cable crunch"],
  "hanging-oblique-raise": ["hanging oblique leg raise", "hanging oblique raise", "hanging oblique leg raises", "oblique leg raise"],
  "heel-touches": ["heel touch", "heel touches", "alternating heel touch", "lying heel touch"],
  "russian-twist": ["russian twist", "russian twists", "seated russian twist"],
  "stir-the-pot": ["stir the pot", "stir the pots", "swiss ball stir the pot", "stability ball stir the pot"],
  "medball-pass-back": ["med ball pass back", "medball pass back", "medicine ball pass back", "mb pass back", "pass back"],
  "plank": ["plank", "planks", "front plank", "forearm plank", "standard plank"],
  // ONE clip for two authored names, per Derek 2026-08-11: "side plank reach
  // and side plank rotation are the same so I only filmed one." The Drive block
  // authors it "Side Plank with Rotation (reach-through)" and Push W1 authors
  // it "Side Plank w/ reach" — norm() reduces those to the two keys below.
  // This does NOT loosen the side-plank family rule: standard, abduction,
  // abducted and Copenhagen all keep their own clips, and the cross-match test
  // pins that.
  "side-plank-rotation": [
    "side plank with rotation", "side plank rotation", "side plank w rotation",
    "side plank w reach", "side plank with reach", "side plank reach",
    "side plank reach through", "side plank with reach through",
  ],

  // Carries — both were dark, and the balance-block one only became visible to
  // a member at all when the parser stopped titling that slot "Carry".
  "overhead-carry": ["overhead carry", "overhead carries", "overhead walk", "db overhead carry", "kb overhead carry"],
  "one-arm-overhead-carry": ["sa overhead carry", "single arm overhead carry", "one arm overhead carry", "1 arm overhead carry", "sa overhead carries"],

  // Accessories.
  "one-arm-landmine-row": ["single arm landmine row", "sa landmine row", "one arm landmine row", "1 arm landmine row", "landmine row"],
  "landmine-rotation": ["landmine rotation", "landmine rotations"], // Derek 2026-08-11: its OWN move, not the rainbow
  "lateral-lunge": ["lateral lunge", "lateral lunges", "side lunge", "side lunges"],
  "db-romanian-deadlift": ["db romanian deadlift", "dumbbell romanian deadlift", "db rdl", "db rdls", "dumbbell rdl"],
  // Takes the plain "Rear Delt Fly" rows and the cable spellings off the TRX
  // stand-in above. The cable rows get the dumbbell clip rather than nothing:
  // same movement and same plane, one implement away, where the TRX version
  // was a different body position entirely.
  "db-reverse-fly": [
    "db reverse fly", "dumbbell reverse fly", "db rear delt fly", "dumbbell rear delt fly",
    "rear delt fly", "reverse fly", "rear delt flys", "reverse flys",
    "cable rope rear delt fly", "cable rear delt fly", "bent over reverse fly",
  ],
  // Retires the last near-miss in the library: both arms, half-kneeling, which
  // is what the program actually authors. Reported dark by Derek 2026-08-06 and
  // served by two different stand-ins before this clip existed.
  "half-kneeling-db-ohp": ["half kneeling db ohp", "half kneeling db overhead press", "half kneeling dumbbell ohp", "half kneeling dumbbell overhead press", "half kneeling ohp"],

  // ---- wave 8 (2026-08-11 PM): the last five ----------------------------
  // This closes the shoot list. Every movement the app can serve a member now
  // has footage of that movement, on all three render paths.

  // The biggest single gap in the library's history: Pull, all four weeks,
  // both tiers — 18 days with no video. NOTE it must not collide with the
  // cable-chop family; equipmentTier's woodchop rule is deliberately ordered
  // and worded so a cable ROW never becomes a woodchop, and the alias below is
  // normalized-exact, so neither can reach the other.
  "rotational-cable-row": ["rotational cable row", "rotational cable rows", "rotational row", "cable rotational row", "rotation cable row"],

  // The oldest gap on the list — on it since July, six authored spellings
  // across ~15 days, and two clips cover all six. The split is bilateral vs
  // single-leg; the loaded "w/ DB" spelling is the single-leg clip, which is
  // the one Derek filmed holding a kettlebell.
  "calf-raise": ["calf raise", "calf raises", "standing calf raise", "standing calf raises"],
  "single-leg-calf-raise": [
    "single leg calf raise", "single leg calf raises",
    "sl calf raise", "sl calf raises",
    "sl calf raise w db", "sl calf raise with db", "single leg calf raise w db",
    "standing sl calf raise", "standing single leg calf raise",
  ],

  // Cooldown items — these reach members through cooldownRoutine.ts rather than
  // the exercise slots, which is a path nothing measured until 2026-08-11.
  // "Box Breathing (Block Closer)" is the Engine block's spelling; norm() drops
  // the parenthetical. At 56s this is the longest clip in the library on
  // purpose: it is a timed breathing drill, so a member follows along with it
  // rather than watching a rep and looking away.
  "box-breathing": ["box breathing", "box breath", "box breathing block closer"],
  // The home-tier substitute for a dead hang, emitted by equipmentTier when a
  // member has no pull-up bar.
  "doorway-lat-stretch": ["doorway lat stretch", "door frame lat stretch", "doorway lat hang", "door frame stretch"],

  // ---- wave 9 (2026-09-27) --------------------------------------------------
  // Twenty raws: sixteen new slugs below, plus four re-shoots that kept their
  // filenames (squat-jump, pogo-hop, pike-push-up, swiss-ball-sa-db-press) and
  // so need no alias change. Every wave-9 clip ships a .vtt of Derek's speech.

  // Rungs on the bodyweight ladders in equipmentTier.ts that a home member
  // could be served with no video at all. "Incline" = hands raised — Derek films
  // it on a counter / bed edge and calls it "elevated"; the feet-elevated
  // push-up is the decline — feet on furniture, "higher than your head".
  "archer-push-up": ["archer push up", "archer push ups"],
  "elevated-push-up": ["elevated push up", "elevated push ups", "incline push up", "incline push ups", "hands elevated push up"],
  "decline-push-up": ["decline push up", "decline push ups", "feet elevated push up", "feet elevated push ups"],
  "feet-elevated-inverted-row": ["feet elevated inverted row", "feet elevated inverted rows", "inverted row feet elevated"],

  // The two CONTRALATERAL moves Derek programs in Balance. Until now both names
  // borrowed the same-side single-leg clip (single-leg-arnold-press /
  // single-leg-db-curl): right stance, WRONG arm. Moved here; the plain
  // single-leg spellings stay on the old clips.
  "contralateral-arnold-press": ["contralateral arnold press", "contralateral sl arnold press", "contralateral single leg arnold press", "contra arnold press"],
  "contralateral-bicep-curl": ["contralateral bicep curl", "contralateral biceps curl", "contralateral sl db curl", "contralateral single leg db curl", "contralateral db curl"],

  // Filmed ahead of the program: no authored day or playbook rung uses these
  // names yet (2026-09-27), so nothing reaches them today. Wired under their own
  // spelling so the day Derek writes one into a block, the video is already
  // there. NOT aliased to near-misses — "High Inverted Row" is not the bent-knee
  // row, "B-Stance Chair Squat" is not the chair squat, "Glute Bridge" is not
  // glute marches. Those stay dark until Derek says otherwise.
  "air-bench": ["air bench", "wall sit"],
  "b-stance-hip-thrust": ["b stance hip thrust", "b stance hip thrusts"],
  "bent-knee-inverted-row": ["bent knee inverted row", "bent knee inverted rows", "inverted row knees bent"],
  "chair-squat": ["chair squat", "chair squats"],
  "glute-marches": ["glute march", "glute marches"],
  "hamstring-slide": ["hamstring slide", "hamstring slides", "slider leg curl", "sliding leg curl"],
  "rebounder": ["rebounder", "rebounder bounce"],
  "single-leg-rdl": ["single leg rdl", "sl rdl", "single leg romanian deadlift", "sl romanian deadlift"],
  "snap-down": ["snap down", "snap downs"],
  "split-squat-iso-hold": ["split squat iso hold", "split squat isometric hold", "split squat hold"],

  // ---- wave 10 (2026-09-28) -------------------------------------------------
  // Regression rungs for the skill layer. Like the filmed-ahead group above, no
  // authored day or ladder names these yet; they light up when the ladders do.
  //
  // knee-push-up is cut from the SAME raw as push-up.mp4 (the regression Derek
  // demonstrates at the end of it), so the bottom push rung plays the knee
  // version from frame one instead of the full push-up. "Modified push-up" is
  // deliberately NOT an alias: people use it for the incline version too.
  "knee-push-up": ["knee push up", "knee push ups", "kneeling push up", "kneeling push ups", "push up on knees", "push ups on knees", "push up from knees"],
  // Bodyweight ONLY. A barbell good morning is a different loading problem
  // (it is the one Derek's audit item 15 removed), so the bare name stays dark.
  "bodyweight-good-morning": ["bodyweight good morning", "bodyweight good mornings", "bw good morning", "bw good mornings"],
  "bird-dog": ["bird dog", "bird dogs", "birddog"],
  // Not an inchworm: this starts in a plank on the floor, the inchworm starts standing.
  "plank-walkout": ["plank walkout", "plank walkouts", "plank walk out", "plank walk outs"],
  "prone-y-t-raise": ["prone y t raise", "prone y t raises", "prone yt raise", "prone yt raises", "y t raise", "y t raises"],
};

/** Clips that ship a WebVTT file of Derek's own speech next to the .mp4
 * (public/demos/<slug>.vtt; the warm-up clips live one folder down, as "mobility/<slug>").
 * Listed explicitly, never probed, so the player never requests a .vtt that
 * isn't there. A test pins that every slug here has both files on disk.
 * Wave 9 (2026-09-27) was captioned first; the rest of the library followed on
 * 2026-09-28 once Derek asked for every clip to carry his words. */
export const CAPTIONED = new Set<string>([
  // wave 9
  "air-bench", "archer-push-up", "b-stance-hip-thrust", "bent-knee-inverted-row", "chair-squat",
  "contralateral-arnold-press", "contralateral-bicep-curl", "decline-push-up", "elevated-push-up",
  "feet-elevated-inverted-row", "glute-marches", "hamstring-slide", "pike-push-up", "pogo-hop",
  "rebounder", "single-leg-rdl", "snap-down", "split-squat-iso-hold", "squat-jump",
  "swiss-ball-sa-db-press",
  // the rest of the library
  "ab-wheel-rollout", "back-squat", "backwards-bear-walk", "bana-leg-curl", "band-lat-pulldown",
  "band-row", "banded-hip-thrust", "barbell-curl", "barbell-hip-thrust", "barbell-row",
  "bear-plank", "bench-press", "bicycle-crunch", "bodyweight-squat", "box-breathing", "box-jump",
  "box-step-up", "broad-jump", "bulgarian-split-squat", "cable-crunch", "cable-pushdown",
  "cable-woodchop", "calf-raise", "ceiling-kicks", "clap-push-up", "close-grip-bench",
  "copenhagen-plank", "db-bench-press", "db-biceps-curl", "db-clean", "db-fly", "db-hammer-curl",
  "db-one-arm-snatch", "db-overhead-press", "db-push-press", "db-reverse-fly",
  "db-romanian-deadlift", "db-row", "dead-bug", "dead-hang", "deadlift", "decline-db-pullover",
  "deep-squat-hold", "depth-jump", "doorway-lat-stretch", "front-squat", "full-depth-bench-press",
  "full-squat", "goblet-squat", "hack-squat", "half-kneeling-cable-chop", "half-kneeling-db-ohp",
  "hanging-leg-raise", "hanging-oblique-raise", "heel-drags", "heel-touches", "hollow-hold",
  "hyperextension", "incline-db-press", "inverted-row", "jump-lunge", "kazakhstan-crunch",
  "kb-clean", "kb-fly", "kb-swing", "landmine-clean", "landmine-clean-to-press",
  "landmine-rainbow", "landmine-rotation", "lat-pulldown", "lateral-lunge",
  "lateral-lunge-plate-slide", "lateral-plate-raise", "lateral-raise", "leg-curl", "leg-extension",
  "leg-press", "med-ball-chest-pass", "med-ball-rotational-throw", "med-ball-scoop-throw",
  "med-ball-shotput-throw", "medball-pass-back", "medicine-ball-slam", "mobility/ankle",
  "mobility/cat-cow", "mobility/fish-eyed-baby", "mobility/hip-knee", "mobility/neck",
  "mobility/shin-box", "mobility/shoulder-wrist", "nordic-leg-curls", "one-arm-landmine-row",
  "one-arm-overhead-carry", "overhead-carry", "overhead-press", "overhead-press-full", "pin-bench",
  "pin-squat", "plank", "plyo-step-up", "power-clean", "prone-overhead-reach", "pull-up",
  "push-press", "push-up", "reverse-crunch", "reverse-grip-ez-curl", "reverse-nordic",
  "rocking-chairs", "rolling-french-press", "romanian-deadlift", "rotational-cable-row",
  "russian-twist", "sa-db-bench", "sa-db-overhead-press", "sa-landmine-press", "sa-lat-pulldown",
  "sa-preacher-curl", "seedman-deadlift", "self-assisted-pullup", "side-hip-lift", "side-plank",
  "side-plank-abducted", "side-plank-abduction", "side-plank-db-lateral-raise",
  "side-plank-rotation", "single-leg-arnold-press", "single-leg-calf-raise", "single-leg-db-curl",
  "single-leg-delt-triple-raise", "single-leg-hip-thrust", "single-leg-hyperextension",
  "sit-to-stand-jump", "skater-bound", "sprinter-crunch", "step-down", "stir-the-pot",
  "suitcase-carry", "suitcase-deadlift", "trx-inverted-row", "trx-reverse-fly", "v-ups", "vacuum",
  "walking-lunge", "windshield-wipers",
  // wave 10 (2026-09-28)
  "bird-dog", "bodyweight-good-morning", "knee-push-up", "plank-walkout", "prone-y-t-raise",
]);

// Build the reverse index once.
const BY_NAME = new Map<string, string>();
for (const [slug, aliases] of Object.entries(DEMOS)) {
  for (const a of aliases) BY_NAME.set(norm(a), slug);
}

/** Spaces removed and words singularized, so "Plyo Push-Ups", "plyo push up"
 * and "plyo pushups" all collapse to one key. Same transform `declineKey` in
 * adjust.ts uses — the alias lists above are written singular and spaced, while
 * authored names are plural and users type neither. */
function looseKey(s: string): string {
  return norm(s)
    .split(" ")
    .map((w) => (w.length > 2 && w.endsWith("s") ? w.slice(0, -1) : w))
    .join("");
}

// Second index for IDENTITY lookups only (see demoSlugFor). Deliberately not
// used by findDemoUrl — showing the wrong clip is worse than showing none, so
// that lookup stays exact. First alias wins on the rare collision.
const BY_LOOSE = new Map<string, string>();
for (const [slug, aliases] of Object.entries(DEMOS)) {
  for (const a of aliases) {
    const k = looseKey(a);
    if (k && !BY_LOOSE.has(k)) BY_LOOSE.set(k, slug);
  }
}

/** URL of Derek's demo clip for this exercise, or null if we don't have one. */
export function findDemoUrl(exerciseName: string): string | null {
  const slug = BY_NAME.get(norm(exerciseName));
  return slug ? `/demos/${slug}.mp4` : null;
}

/** URL of the speech captions for this exercise's clip, or null when the clip
 * has none (see CAPTIONED). Same exact lookup as findDemoUrl, so a caption can
 * only ever belong to the clip that is actually playing. */
export function findCaptionUrl(exerciseName: string): string | null {
  const slug = BY_NAME.get(norm(exerciseName));
  return slug && CAPTIONED.has(slug) ? `/demos/${slug}.vtt` : null;
}

/**
 * Slug two names share when they are the SAME movement, or null if unknown.
 *
 * The alias lists above are Derek's own judgment about movement identity — one
 * clip demonstrates every name in its list. That makes this table the only
 * curated "these are the same exercise" source in the codebase, so the adjust
 * engine reuses it instead of inventing a second one.
 *
 * Live bug it fixes (2026-08-02): a member refused "plyo pushups" and was handed
 * "clap pushups". She said "which looks like the same thing?" — and line 59 here
 * already agreed with her: both are aliases of `clap-push-up`. The name-string
 * guard couldn't see it because "clappushup" doesn't contain "plyopushup".
 *
 * Note `push-up` is deliberately its OWN slug, so refusing the plyo variant
 * still leaves ordinary push-ups available as a substitute.
 */
export function demoSlugFor(exerciseName: string): string | null {
  return BY_NAME.get(norm(exerciseName)) ?? BY_LOOSE.get(looseKey(exerciseName)) ?? null;
}
