# SFY Program Design — TODO

**Scope:** program content only — `programs/v2-timed/*.md` in `sfy-app` and what it embeds into,
plus **the demonstration clips in `public/demos/`** (Derek’s own footage and coaching, added 2026-09-20).
App code, content/marketing and business admin are deliberately out of scope.
**Last updated:** 2026-10-08 (Week 0/22 tasks moved to Notion; #187/#188 merged). Earlier: 2026-10-07 (Week 0 and Week 22 remodeled, PRs #187/#188; block celebration spec; maintenance cardio plan). Earlier: 2026-09-28 (captions for the whole demo library; the unfinished trims fixed; four stacked demo PRs #133–#136). Earlier: 2026-09-20 (Engine review; Pull recorded live; warm-up rule settled; demo video library reviewed).

## How this file works

- Living doc. Update it at the end of each program session.
- **A `docs(todo)` PR closes every working session** (Derek, 2026-09-20). We are catching up on months of undocumented work, and a finding that lives only in a commit message or an email is a finding nobody can act on — that is exactly how the Sep 2 warm-up discovery sat unread for sixteen days while four blocks were "audited and passed" against it. The PR is the session's last step, not an optional tidy-up.
- Done items stay, with date and commit, so settled work doesn't get re-litigated.
- Anything under "Decisions waiting on you" blocks work below it.

## Done

### Duration remediation (Aug 26 to Aug 29)

- [x] Audited all 124 authored sessions against tier caps. 82 were over, worst by 37 minutes. Every duration in every block file had been asserted, never calculated.
- [x] Built the Python toolchain in `SFY Training Blocks/tools/`: `sfy_md.py` (mirrors the app's `parseDay` grammar), `sfy_md_lint.py`, `sfy_cost.py`, `sfy_session_timer.py`.
- [x] Wrote the authoring contract as audit v1.5 item 22, plus amendments to items 1, 7, 14, 16.
- [x] Found and fixed 4 real parser bugs against the live parser: the `·`-before-`rest` superset collapse, the W17 Thursday orphaned sub-bullet, prose parsed as a prescription, and Drive Efficient prescribing no rest at all.
- [x] Drive Efficient v3.0: 12/12 sessions under 45 min *by the Aug 26 Python model*. **No longer true, see "Time re-audit (Sep 18)".**
- [x] Drive Optimal v3.0: 16/16 sessions under 60 min *by the Aug 26 Python model*. **No longer true, see below.**
- [x] Shipped as `bbc6c2f`, merged to `main` 2026-08-29. Merge was not independently verified (the bridge has no GitHub credentials).

### Engine parity check (Sep 8)

- [x] Verified `blocks/engine_efficient.md` matches what `src/data/engineBlock.ts` serves, all 4 weeks x 3 days. Content matches; representation does not.
- [x] Fixed a real defect: `setsReps` picks the highest set count on a line, so 4 Engine lift lines mentioning the Norwegian 4x4 in their prose parsed as 4x4 instead of the authored 2x6 / 2x10. Prose rewritten, key re-embedded, 627/627 tests pass.
- [x] Scanned all 10 live block keys for the same trap. Clean, apart from two harmless ramping schemes in `push_efficient`.

### Workflow foundation (Sep 10 onward)

- [x] Judging holds lifted. SFY missed the XPRIZE top 100, so every "wait until September 16" freeze is released.
- [x] Review rule settled: Derek authors program content, Marcella approves and merges. App code stays Derek-reviewed.
- [x] `REVIEW.md` is committed, tracked and actively maintained. Latest change is PR #55, `docs(review): add Workflow-B spec-before-fix sub-case`, so it now carries named workflows rather than a single procedure.
- [x] A working two-PR convention is established and in use. Verified on Balance Efficient.

### Balance block (Sep)

- [x] **Balance Efficient v3.0** timed rebuild. Program PR #56 (`programs/v2-timed/balance_efficient.md`, every session under 45 min), then embed PR #58 (`src/lib/blockData.ts` plus `workout/page.tsx`, `demoCoverage.test.ts`, `restTimer.test.ts`). Both merged.
- [x] **Balance Optimal v3.0** timed rebuild, every session under 60 min. Program `2c05945`, embed `f58064a` (#76). Both merged.

### Push block (Sep 7, recorded Sep 18)

- [x] **Push, both tiers, v1.5-audited timed rebuild.** Landed in `programs/v2-timed/push_{efficient,optimal}.md` in the Sep 7 bulk upload (`a6bfa3f`, "Add files via upload"), not through a `program/push-*` branch. That's why this file never recorded it. The embedded `push_efficient` / `push_optimal` in `blockData.ts` match the files exactly (after line-ending normalization). Live.
- [x] Push Optimal: 16/16 sessions ≤60 min (cost_block, 2026-09-18).
- [x] Push Efficient W2–W4: 9/9 ≤45 min.
- [ ] **Push Efficient W1 timing is unverified.** cost_block says Mon 45.5, Wed 45.8, Fri 43.0, but it costs W1's A1/A2 power+core circuit as two back-to-back blocks (≈9.4 min) where W2's one-line circuit costs ≈6.8. Interleaved, W1 is probably ≈43. On a CRLF checkout the same layout costs as 11 min. **Do not "fix" this by rewriting W1 into the W2 layout.** In the app, W1's layout is the *better* one: KB Clean parses as `power-primary` (protected from time-trim) and W1 has a warm-up row, while W2–W4 parse the power lift as `superset` and have no warm-up row. Header line 2 ("35–54 min/session") and Wed's own "· 46 min" claim are stale either way.
- [x] **Push Efficient W3 Mon/Wed: ramp schemes lost sets in the app** (2026-09-18, `program(push_efficient)` PR, awaiting merge + embed). `Back Squat — 1×8, 2×5` rendered as 1 set of 8, and `Bench — 1×8, 2×5, 1×3` as 1×8, so the PR day had no 5RM attempt sets. The Sep 8 scan had called these "harmless". Re-authored to the Pull v3 ramp convention (working `N×M` on the line, ramp in an italic note): Squat `2×5 · *One ramp set ×8 first.*`, Bench `3×3–5 · *One ramp set ×8 first, then two working sets ×5 and one heavier ×3.*` Parsed diff: those 2 rows only, 97/97 otherwise identical. W3 re-costs 43.8 / 44.3 / 41.5.
- [x] Header line 2 → "34–46 min/session". W1 Wed at 46 accepted as close enough (Derek, 2026-09-18).

### Pull block (Sep 16)

- [x] **Pull, both tiers, v3.0 timed rebuild. LIVE** (merged and embedded 2026-09-19). Programs `3044583` (#78, ≤45) and `6400667` (#83, ≤60); embeds `ae998a6` (#98) and `4c9dabe` (#99). The app parser gets ≥3 lifts on all 28 days of both. This was the single biggest remaining win — it cleared 14 of the 23 live over-cap sessions.

## 🔴 Time re-audit (Sep 18): "passed" was not passing

**What happened.** Blocks were timed once, by hand, and recorded as passing. On **Sep 2** the cost model was corrected (`88f9ec3`): the app throws away each file's authored warm-up and serves its standard routine (authored cardio + a fixed ~5-min mobility block, about 9 min). That commit found Drive 5 + 4 sessions over and asked Derek to time the mobility routine (`PUSH_HANDOFF_2026-09-03.md` Q3), **but the finding never reached this file**, and nothing re-checked. Separately, the documented CLI usage had no tier argument, so it printed "0 OVER" for any file. Pull hand-corrected the tool's flat ramp charge and the other blocks didn't, so passes weren't even measured the same way.

**Fixed so it can't recur (PR #96):**
- [x] `programTime.test.ts` (C-time) costs every live session on every PR (CI runs `npm test`). Sessions over today are listed in `tools-node/time_baseline.json`, a list that **can only shrink**.
- [x] Ramps costed as written on the lift (60 s per ramp set; a warm-up ramp is charged at the lift).
- [x] `cost_block.mjs` refuses to run without a tier, exits 1 when anything is over, and handles CRLF.
- [ ] **CI on `main` has been red since #92** (pricing copy: `testimonials.test.ts`, `stripe.test.ts`). While it stays red, a real alarm looks like the usual noise. Builder ticket, UI/copy layer.

**Update Sep 19: most of the 53 were the tool misreading the files, not the programming.** Derek suspected it and was right. Three model bugs, fixed in #96:
1. Dumbbell lifts costed as barbell lifts. "bench press|deadlift|ohp" were matched before "DB", so SA DB Bench Press, Suitcase Deadlift and Single-Leg DB OHP each got a phantom 150 s rack setup + 4-min barbell ramp. That was all of Balance's "overs".
2. Ramp notes read from a clipped cue. parseDay cuts cues at 150 chars, so "Deload load, no ramp sets this week" arrived as "Deload lo" and 4 min was charged against the note.
3. Warm-up at the studio video's length (5.0 min, with demonstration) instead of a member's pace. **Marcella timed it at about 3 min** → `MOBILITY_MIN = 3`, `DEFAULT_CARDIO_MIN = 3`.

**Result:** Push, Pull v3 and Balance fit on both tiers, every session. **Only Drive had a real gap**: its ramps lived inside the authored warm-up, which the app replaces, so members never saw them and nothing costed them. PRs **#102** (Efficient, 10 → 4 over, all ≤46.0) and **#103** (Optimal, 4 → 2 over, one of them the sanctioned W17 Sat 3RM day) move each ramp onto its lift, set cardio to 3 min, and mark jump lunges/box jumps "No ramp needed". Parsed output is unchanged. Both open for review.
- [x] **Derek's three calls, all answered 2026-09-19/20.** Drive Eff W15 Fri: no ramp note there — the one remaining hinge ramp is **W17** Fri, which does carry a Conventional Deadlift 2×6 @ 65%, so it stays. Drive Opt W14 Sat: Front Squat 2×10 @ 60% needs no ramp (`ef2e3b6`). Drive Eff's remaining Mondays at 45.1–46.0: **accepted**, no core trim — along with Drive Opt W17 Sat at 60.5, which the file already marks sanctioned for the 3RM attempts.
- [ ] **Builder ticket: parseDay clips every cue at 150 chars, and members see the clipped text** (`parseSession.ts` `.slice(0, 150)`). About 50 authored lines lose their ending, including two Pull Optimal ramp notes ("…Deload lo"). Parser/UI layer.

*Superseded, kept for the record:* **Live sessions over cap on Sep 18 (53), under the old model.** Push Eff 2 (≤45.8) · Push Opt 0 · Pull Eff 9 and Pull Opt 9 (**live Pull is still v1.4**; the v3 branches cut that to 1 and 5) · Drive Eff 9 (≤51.1) · Drive Opt 11 (≤64.5) · Balance Eff 8 (≤49.1) · Balance Opt 6 (≤65.0).

**Next, in order:**
- [x] **Stopwatch the standard warm-up.** Done 2026-09-19 — **Marcella, who knows the routine, timed it at about 3 minutes**, and she is named in the code as the source. `MOBILITY_MIN = 5 → 3` and `DEFAULT_CARDIO_MIN = 4 → 3` in #96. The old 5.0 was the studio video's length, which includes demonstration — a ceiling, not a member doing it.
- [x] Decide the warm-up length. Settled by the measurement above; no `mobilityRoutine.ts` change needed. **Standing rule that follows from it:** the authored warm-up header is decorative — the app replaces the whole warm-up with `standardWarmupItems()` and keeps only the cardio phrase, so editing "(8 min)" to "(7 min)" changes the markdown and nothing else. The only warm-up lever in any block file is the **cardio minutes inside the cue**. Never trim a header to make a cap.
- [x] Merge + embed Pull v3 (removed most of Pull's 18). Done 2026-09-19, #78/#83 + #98/#99.
- [x] Trim whatever is still over. Done: Drive via #102/#103, and once the tool was corrected Balance and Pull Opt had nothing left to trim. Everything still on the list is a deliberate acceptance, recorded above.
- [ ] **Engine is the only block never costed.** See Stage 2 → Engine, step 2b: the cost model cannot read it yet, so its day headers remain assertions.

## 🔴 Demo video library review (Sep 20)

All 149 clips in `public/demos/` reviewed frame by frame, plus every clip's audio transcribed.
Full findings: **`DEMO_VIDEO_REVIEW_2026-09-20.md`**. Verbatim speech: **`DEMO_TRANSCRIPTS_2026-09-20.md`**.

**The headline: the text over a demo has never been Derek's speech.** `DemoPlayer.tsx` paints
`ex.cues` — the authored program cue text — shortened to 10 words and rotated every 4s. No `<track>`,
no `.vtt`, nothing burned into the footage. So 100% of the subtext is added information, by design.
`cueText.ts`'s own header records the same complaint from two 2026 beta passes; the text was
shortened then, never replaced. Derek's call 2026-09-20: **replace it with real captions of his speech.**

**The trim is not what it looks like.** Every clip is a *narrated* demonstration. **22 of the 44 head
trims a purely visual review would have proposed would have cut Derek talking** — what reads as
"standing around before the first rep" is him explaining the movement. `dead-hang` is the clearest:
~9s of standing, but speech runs 0.0→17.0s. Every proposed in/out point in the report is constrained
so no cut crosses a spoken word. Tail trims mostly survive; the walk back to the phone is silent.

- [ ] **`sa-db-bench` is the wrong section of its raw.** Published clip shows no dumbbell and no press —
      it is the swiss-ball transition. The raw (84.7s) holds the flat-bench single-arm press first, then
      the ball version; narration at 1.53s confirms it ("Single arm bench press. Grab one dumbbell…").
      **Re-cut from raw, in ≈1.2s, out ≈28s.** Also serves *Hanging Band Bench Press* / *Hanging Band
      Barbell Bench*. Awaiting Derek's go-ahead (he asked to approve the list before any re-trim).
- [ ] **`hack-squat` and `leg-press` are the same machine**, filmed from opposite sides. Both names are
      separately aliased and both reach members. Derek's call: re-shoot, or re-point the alias.
- [ ] **`dead-hang` reshoot** — bar and hands above frame for the whole clip. `SHOOT_LIST` already said
      so; this confirms it and adds that the audio is the entire coaching, so do NOT trim it.
- [ ] **`mobility/ankle` framing** — right movement, but shot at whole-body distance, so an ankle drill
      is a few percent of a phone screen. Same framing on `mobility/shoulder-wrist` (wrist half unreadable).
- [ ] **Five clips have no coaching audio**: `lateral-lunge-plate-slide`, `lateral-plate-raise`,
      `leg-extension`, `nordic-leg-curls`, `rotational-cable-row`. Verified against their raws — genuinely
      un-narrated, not bad cuts. Under a speech-caption system they show no text. Voice-over or re-shoot
      if a caption everywhere matters.
- [ ] **Five to confirm** (could not be settled from footage): `kb-fly` (no fly motion visible),
      `heel-drags` (reads as a straight-leg raise), `clap-push-up` (no clap in any frame; alias covers
      "plyo push up" so may be fine), and whether `bench-press`/`full-depth-bench-press`/`pin-bench` and
      `overhead-press`/`overhead-press-full` are meant to be distinct clips.
- [ ] **75 clips proposed for trimming, ≈176s of dead footage**, per-clip in/out in the report. Six were
      never trimmed at all (served length = raw length): `kb-swing`, `med-ball-chest-pass`,
      `medicine-ball-slam`, `copenhagen-plank`, `db-hammer-curl`, `side-plank-abducted`.
      **Blocked on Derek approving the list**, then ships as one PR touching only `public/demos/**`.


### 🔴 Sep 20 evening — the trim step cut into the narration

Derek read the transcripts and flagged ten clips. Nine are the same defect and the raws confirm all
nine: **the trim removed the opening of the narration** — the movement's name and its setup cue —
leaving the served clip starting mid-sentence. `hanging-leg-raise` holds only *"Can be performed with
elbow straps"*; `heel-drags` starts at *"...in tuck"*; `clap-push-up` starts at *"Regression"*, which
means **the clap itself was cut**. `bench-press` is cut at the other end, mid-word on *"Pause at"*.
Full take is intact in `exercise-videos/` for all of them — nothing needs re-filming.
Details and per-clip in-points: **`DEMO_TRANSCRIPT_CORRECTIONS_2026-09-20.md`**.

**This is a defect the frame-by-frame review missed**, because it judged trim from pictures and the
missing words are audible, not visible. It also inverts the earlier conclusion: the review warned
that trimming further would cut speech; in fact trimming already DID cut speech on at least nine clips.

- [ ] **Re-cut nine clips from their raws** to restore the full narration: `ab-wheel-rollout`,
      `backwards-bear-walk`, `bench-press`, `bulgarian-split-squat`, `clap-push-up`, `hack-squat`,
      `hanging-leg-raise`, `heel-drags` (+ `depth-jump` below). In-points are in the corrections doc.
      **`bench-press` has a length trade-off**: the full explanation makes it a ~50s clip, more than
      double the library median. Derek's call whether to take all of it or stop after the pause cue.
- [ ] **`bulgarian-split-squat` is a transcript fix, not a footage fix.** The audio already says
      *"**Weight** can be added"*; the transcriber misheard it as *"We can be added"*. (The clip is
      separately missing its opening.)
- [ ] **`depth-jump` has no narration at all** — the raw is 45.5s of gym music. Nothing to recover.
      The un-narrated list is now **six**, not five. Needs a voice-over or re-shoot.
- [x] **Overnight sweep done** (143 raws transcribed, 0 failures). **72 of 140 comparable clips lost
      narration in the trim** — Derek found 9 of them by reading. Breakdown: 32 lost the name AND the
      setup cue, 17 lost the name plus part of the instruction, 3 lost instruction only, 20 lost just the
      opening name announcement. Worst are near-total: `rolling-french-press` keeps 7% of what was said,
      `windshield-wipers` 11%, `kb-fly` 23%. Per-clip re-cut in-points:
      **`DEMO_NARRATION_SWEEP_2026-09-20.md`**. Nothing needs re-filming; every lost word is in the raws.
- [x] **Voice-over recorded and LIVE (2026-09-23).** All seven clips with unusable audio now carry
      Derek's narration: `depth-jump`, `lateral-lunge-plate-slide`, `lateral-plate-raise`,
      `leg-extension`, `nordic-leg-curls`, `rotational-cable-row`, `step-down`. Audio replaced only —
      video stream copied bit-for-bit, every duration preserved exactly. Originals are in git if a
      revert is ever needed. New transcripts are in `DEMO_TRANSCRIPTS_2026-09-20.md`.
      **Not yet shipped.** Per `REVIEW.md` this goes out as a PR for Marcella to approve, not a
      commit + `vercel --prod` from here — that would bypass the review gate. **Open question for
      Marcella: `public/demos/**` is not in REVIEW.md's layer table.** It is Derek's own footage and
      coaching, so it reads as the Method layer, but nothing says so. Worth settling before the first
      video PR, since one-PR-one-layer depends on knowing which layer this is.
      Also note the **filenames are unchanged**, so a cached `.mp4` may keep serving the old audio
      after merge — check in a private window. No cache-version exists for static assets.
- [x] **No clip announces the exercise name** (Derek, 2026-09-23): *"it will be listed in the workout
      right where they click it."* This retires a tier of the sweep — the **20** clips that lost only
      the spoken name are correct as they stand. **The real count is 52, not 72.** Matches the UI rule
      in CLAUDE.md ("Don't repeat the exercise name") and the existing `watchChipHidesName` behaviour.
- [x] **All five "to confirm" clips from the review are closed by the audio** — each announces itself:
      *"Kettlebell chest fly"* (so `kb-fly` is the right movement; the published clip cut the fly),
      *"Bench press with Seidman pause"* / *"Full depth bench press"* / *"Pin press or pin bench press"*,
      and *"Overhead press Seedman pause"* / *"Overhead press full range of motion"*. All distinct.
      `back-squat` opens *"Barbell squat"*, confirming the stills were just foreshortened.
- [x] **Withdrawn: `hack-squat` / `leg-press` are NOT the same machine.** Their audio names them
      (*"Hack squat machine... under the shoulder pad"* vs *"Leg press. Feet high, wide, and parallel"*).
      Two similar plate-loaded machines misjudged from a low camera angle. My error, not a defect.
- [x] **Explained: `clap-push-up`'s missing clap.** The review flagged that no clap appears in any
      frame. It was cut — the published clip is the regressions only.

**Root-cause hypothesis for the 72 (2026-09-21):** the served durations cluster hard — 11 clips at
exactly 28.00s and 48 between 22.2 and 22.9s. That looks like the compress step trimming to a TARGET
LENGTH rather than to the content, which would explain why narration was cut so widely. Not proven —
the original script is not in the repo — but it fits, and it is the reason no re-cut should be made to
hit a number.

**Transcripts read so far:** alphabetically through `heel-drags`. Everything after that is NOT yet
approved — Derek reads the rest 2026-09-21.

### Round 2 of the transcript read (Derek, 2026-09-23)

Read through `mobility/shoulder-wrist`; the rest is still unread. Every note checked out. Details in
**`DEMO_TRANSCRIPT_CORRECTIONS_2026-09-20.md`**. They sort into five fixes, and the split matters:

- [ ] **Transcript-only (3)** — my transcription was wrong, audio is fine, no video change:
      `landmine-rainbow` "Wait up" → **"weight up"**, `mobility/neck` "server was fine" →
      **"Cervical spine"**, `mobility/fish-eyed-baby` "fly" → **"Lie on your side"**.
- [ ] **Re-cut recovers his own words (6)** — nothing to record: `hyperextension` (the raw already
      says *"drive your heels backwards, drive your hips into the pad"*), `kb-fly` (the whole fly, as
      he spotted — the published clip is modifications only), `landmine-clean-to-press`,
      `landmine-rainbow`, `lat-pulldown`, `med-ball-scoop-throw`.
- [ ] **Trim a fragment off the front (2)** — both open mid-word on a name he does not want spoken:
      `landmine-rotation` (*"my rotation"*), `med-ball-rotational-throw` (*"player"*). He said the rest
      of that one is fine, so do NOT restore the fuller raw opening — per-clip judgement, not a rule.
- [ ] **Needs recording (2–3)** — these words exist on no take: `inverted-row` (*"squeeze upper back
      for a count, lower under control, minimize assistance from your legs"* — note this clip is NOT
      truncated, served and raw are identical, so it is new coaching, not a restoration); the
      *"squeeze your glutes"* half of `hyperextension`; and `med-ball-scoop-throw` only if the literal
      word *"perpendicular"* is wanted over the raw's *"stand with your side to a wall"*.
- [ ] **The mobility routine was split at the wrong boundaries.** All 7 come from one 5m17s source
      (`exercise-videos/mobility-routine.mp4`). True starts vs published: `neck` is **7.6s short**
      (loses "Cervical spine"), `shoulder-wrist` runs **3.9s long** into the next movement — which is
      why it ends on *"Leg kicks, find your balance"*, Derek's exact observation — and `cat-cow`,
      `shin-box` and `fish-eyed-baby` all start late enough to clip their first word. Re-cutting all
      seven at the true boundaries fixes every mobility note in one pass.
- [x] **`mobility/hip-knee` stays ONE clip** (Derek, 2026-09-24). It holds three movements — Leg kicks
      (1:40.6), Hip circles (2:30.2), Hip sway (2:52.7) — and splitting it was considered and rejected:
      *"splitting it would make the workout screens overlong and annoying to scroll."* That is the UI
      density rule in CLAUDE.md applied to the warm-up, not a one-off. Three rows where one will do is
      the clutter the density pass exists to remove. **Do not re-propose the split.**
- [x] **`mobility/neck` keeps "Cervical spine"** (Derek, 2026-09-24). Derek originally asked to remove
      *"server was fine"* when it read as nonsense in the transcript; it is actually **"Cervical spine"**,
      the anatomical name that introduces the drill, and the name is fused into the first instruction
      (*"Cervical spine, looking left and right"*). Cutting it would create the mid-sentence start the
      whole re-cut exists to fix. This is the one documented exception to the no-titles rule, and it is
      exempt because the name is not a standalone announcement.

### Round 3 of the transcript read (Derek, 2026-09-24)

Read through `push-press`. Twelve notes, all confirmed against the raws. Details in
**`DEMO_TRANSCRIPT_CORRECTIONS_2026-09-20.md`**. Two of these are fix types rounds 1–2 did not have.

- [ ] **Transcript-only (2)**: `one-arm-landmine-row` "cropped" → **"propped"** (my raw transcript
      repeats the same error); `plank` "reproach" → **"approach"**.
- [ ] **Trim a leading fragment (4)**: `overhead-carry` (*"heavy"*), `overhead-press` (*"and pause"*),
      `pogo-hop` (*"Go your high"*), `power-clean` (the name). All garbled scraps of the movement name.
- [ ] **Re-cut recovers his words (5)**: `pike-push-up` (keeps 33%, Derek called it "incomplete" and is
      right), `pin-bench`, `pin-squat` (both ends), `plyo-step-up`, `push-press`. **`pin-bench` also
      loses its ENDING** — Derek has not reached that part of the transcript yet.
- [ ] 🆕 **`power-clean` needs a MID-CLIP edit, a new fix type.** Derek: *"remove 'drop the chest'
      since I correct it immediately after."* Every fix so far has been a cut at one end; these words
      are in the middle. Three options — **silence that span only** (keeps perfect A/V sync, nothing
      jumps, ~1s of quiet), cut both streams (clean removal but a ~1s jump cut mid-rep), or leave it
      (he corrects himself and the member hears the correction). **Recommended: silence the span.**
      Needs Derek's call before any batch re-cut, because it sets the pattern for any future misspeak.
- [ ] 🆕 **`prone-overhead-reach` wants wording that exists on no take.** He asked to add *"lie prone on
      the floor with your forehead and legs in contact with the ground."* The re-cut recovers *"Tuck
      your chin. Press your forehead to the ground. Tight core, long lower back…"* — most of it, but
      **not "legs in contact with the ground."** That is now **three clips waiting on a short second
      recording session**, with `inverted-row` and the *"squeeze your glutes"* half of `hyperextension`.

**Pattern worth keeping:** `pogo-hop`'s opening transcribes as *"Go your high"* in the served clip and
*"Hello there, hi"* in the raw — two different mishearings of the same words. Together with
*"server was fine"* (= "Cervical spine"), "Wait"/"weight", "fly"/"Lie", "cropped"/"propped" and
"reproach"/"approach", **a line that reads as nonsense in these documents is usually a transcription
error, not something Derek said.** Check the audio before cutting anything on the strength of one.

### Round 4 of the transcript read (Derek, 2026-09-24)

Twenty-two notes, all confirmed. **The read is now complete except `vacuum` and `walking-lunge`.**
Details in **`DEMO_TRANSCRIPT_CORRECTIONS_2026-09-20.md`**.

- [ ] **Transcript-only (2)**: `side-plank` "Form" → **"forearm"**; `trx-inverted-row` "grab" →
      **"drive your chest forward"**.
- [ ] **Trim a leading name fragment (4)**: `reverse-grip-ez-curl`, `seedman-deadlift`,
      `single-leg-calf-raise`, `side-plank`. Note `seedman-deadlift`'s **raw also opens mid-name**
      (*"man deadlift"*), so there is nothing cleaner to recover — trim to *"Feet wider than shoulder
      width."*
- [ ] **Re-cut recovers his words (14)**: worst first — `windshield-wipers` (11%), `reverse-crunch`
      (9%), `rolling-french-press` (7%), `single-leg-delt-triple-raise`, `self-assisted-pullup`,
      `reverse-nordic` (Derek: *"wrong part of the description"* — the clip is the regression only),
      `v-ups`, `single-leg-hip-thrust`, `side-plank-db-lateral-raise`, `trx-reverse-fly`,
      `skater-bound`, `push-up`, `side-hip-lift`, `suitcase-deadlift`. On the last, the clipped G is
      why it reads *"Rip it in the center"* — the re-cut restores *"Grip"*, no transcript fix needed.
- [ ] **A second clip cut at the END**: `swiss-ball-sa-db-press` loses *"Bench press as usual."* After
      `pin-bench` in round 3, that is two. **Check the tail on every re-cut**, not just the opening —
      the sweep counted these as opening losses only.
- [x] **`sa-db-bench` confirmed independently by Derek** (*"wrong clip, only shows set up"*), matching
      the review's finding. Re-cut in ≈1.2s, out ≈28s from the raw.

**🔴 REVERSED 2026-09-24. The rule is: restore to the EARLIEST SPOKEN WORD, unless Derek says**
**otherwise.** Round 4 inferred the opposite from `rocking-chairs` and `med-ball-rotational-throw` —
that he wanted the later start. He does not: *"restore to earliest spoken word unless I say otherwise.
Those two examples are better in the full video version."* Both of those clips get their full opening
after all. The in-points in `DEMO_NARRATION_SWEEP_2026-09-20.md` are the default, and the named
exceptions below are the only overrides.

**Standing exception:** no clip announces the exercise name, so a first cue that is only the name is
skipped. Where the name is fused into the first instruction it stays (`mobility/neck`).

**Named overrides:**
- `seedman-deadlift` — cut the title (Derek, 2026-09-24). Its raw opens mid-name (*"man deadlift"*),
  so the earliest spoken word IS a name fragment; start at *"Feet wider than shoulder width."*
- `med-ball-rotational-throw` — round 2 recorded "the rest is fine", read then as declining the fuller
  opening. Superseded: it gets the full opening.

**⚠️ Two raws sit under pre-rename filenames** and a slug→raw match by name will silently miss them:
`reverse-grip-ez-curl` → `reverse-grip-easy-curl.mp4`, and `cable-woodchop` → `cable-woodchop-high-low.mp4`.
Both renames are recorded in `SHOOT_LIST.md`.

### Derek's decisions, 2026-09-24 (these unblock the re-cut batch)

- [x] **Restore to the earliest spoken word**, unless he names an exception. Reverses the round-4 rule.
- [x] **`seedman-deadlift`: cut the title.** The one named exception so far.
- [x] **No re-recording.** *"no rerecording, do your best."* So the three clips wanting words that exist
      on no take get whatever the raw provides and nothing more: `inverted-row` keeps its current
      (complete) narration, `hyperextension` gets the heels/hips cue but not *"squeeze your glutes"*,
      and `prone-overhead-reach` gets *"Tuck your chin. Press your forehead to the ground…"* but not
      *"legs in contact with the ground."* **These three are closed, not deferred.**
- [x] **`power-clean` mid-clip edit: silence the span** (Derek delegated the call). *"Drop the chest."*
      runs 9.60–10.40s in the raw, which is 5.80–6.60s in the new cut. Audio muted across that window;
      **not a frame of video is touched and A/V stays in sync.** Chosen over cutting both streams
      because that would put a jump cut mid-rep, and over leaving it because the wrong cue is the
      first thing a member hears about bar position.

### ✅ The re-cut batch shipped as PR #116 (2026-09-24)

72 clips re-cut from their raws: the 52 that lost coaching, plus 20 carrying a garbled name
fragment. Verified by transcribing all 72 outputs against the raws.

**Two traps, both caught before shipping — record them, because a redo will hit both:**

1. **Cutting at "last spoken word + 2.5s" makes 40 clips SHORTER.** The demonstration continues
   silently after the talking stops, so that rule throws away reps — `db-push-press` would have gone
   22.5s → 10.2s. The out-point must never be earlier than the current clip's end; restored speech is
   added at the FRONT only.
2. **The name detector misses a garbled or split name cue.** Five needed explicit overrides:
   `backwards-bear-walk` (*"Backward fair"*), `pogo-hop` (*"Hello there, hi"*), `power-clean` and
   `db-row` (name split across two cues), `reverse-crunch` (empty leading cue). Left alone all five
   would have shipped with a garbled title.

**Also worth keeping:** the first `power-clean` mute used the raw's cue timestamps (9.60–10.40s) and
clipped *"Drop the"*, leaving *"chest."* orphaned. Gemini's timestamps are approximate — widen the
window to the next real cue and verify by re-transcribing. Three clips (`lateral-raise`,
`db-push-press`, `calf-raise`) are shorter on purpose: they already ended at the raw's end, so
dropping the name shortens them by exactly that much. No demonstration lost.

Encoded CRF 28, calibrated against the originals (371 vs 356 kbps) — quality-neutral, not the 13%
heavier CRF 27 the first pass produced. Each clip scaled to ITS OWN published dimensions (59 are
406x720, 13 are 720x1280).

- [x] **🔴 Firebase Storage move — ticket raised with Marcella by email, 2026-09-25.** `/public/demos` `SHOOT_LIST.md` flags 210 MB as
      the point to move to Firebase Storage ("no app change beyond the URL base"). #109 took it to
      ~209 MB; #116 crosses the line. The growth is +14% runtime, and that runtime is coaching members
      were not hearing — the cost of the fix, not waste. Builder layer.
      Email also carried the two decisions that belong with it: `public/demos/**` is still missing from
      REVIEW.md's layer table, and static assets have no cache-version mechanism — a re-cut keeps its
      filename, so a cached `.mp4` serves the old audio. If the Firebase move introduces a versioned
      URL it closes the second one too, which is an argument for doing them together.

**Open PRs:** #109 (voice-over + mobility boundaries, 14 files) · #116 (this, 72 files) · #110 (the
review record). No file overlap between #109 and #116, so they can merge in either order.

### ✅ Transcript read complete (2026-09-25)

- [x] **`vacuum` — already fixed.** Derek asked to add *"hold for time"* to the end. **#116 had already
      restored it** (*"Hold for time, taking small, shallow breaths"*) — he was reading the 2026-09-20
      transcripts file, which shows the audio BEFORE the re-cut. No new work.
- [x] **`walking-lunge` — passed.** Name dropped by #116, instruction intact.

**🔴 The lesson, and it will recur:** `DEMO_TRANSCRIPTS_2026-09-20.md` went stale the moment #116 was
built — it is now wrong for **86 of 149 clips**. Derek's whole read was against it, so some of his
earlier notes may also already be fixed. **`DEMO_TRANSCRIPTS_2026-09-25.md` regenerates the whole
library from the post-re-cut audio**, tags each entry with the PR that changed it, and the old file
is marked superseded rather than deleted (his four rounds of notes were written against it).

Any future audio change must regenerate this file in the same PR, or the next read repeats the
`vacuum` round-trip.

### 🆕 Captions + the rest of the trims: four stacked PRs (2026-09-27 → 28)

**What we found (2026-09-27):**
- **No clip had ever been captioned.** No `.vtt` or `<track>` existed on any branch, PR or the live site, and
  the "real captions" work below was still only a ticket. Confirmed on 2026-09-28 across every PR in any state
  and every branch: the only commit in history that adds a `.vtt` is #133.
- **The earlier trim work wasn't finished.**
  - Six fixes Derek approved never reached a PR.
  - Two #116 clips were cut inside the name.
  - Dozens of clips still opened by announcing the name.
- **Nothing had gone live.** #109, #110 and #116 were all still open, so members still heard the pre-fix cuts
  (8 of 8 sampled live files matched `main` byte for byte).

**Merge order: #109 → #116 → #133 → #134 → #135 → #136.** Each PR is stacked on the one before it.
Retarget each to `main` once its base merges.

- [x] **#109, #116 merged to `main` 2026-09-29** (Marcella, regular merges: `51d7a5a`, `e8c92a5`). Prod live.
      **#148** (`fb0acfd`) fixed the timing test that kept #133/#134 red, using fake timers with nothing loosened.
      `public/demos` is now **~222 MB on main**, past the Firebase line. The move still waits until after #136.
- [ ] **#133 content: wave 9.** 20 new raws from `exercise-videos/`:
  - 16 new clips, plus 4 re-shoots under existing names (`squat-jump`, `pogo-hop`, `pike-push-up` = the
    unnamed `PXL_…` raw, `swiss-ball-sa-db-press`)
  - 20 `.vtt`, and `DEMO_TRANSCRIPTS_WAVE9_2026-09-27.md`
  - **Conflicts with #116 on `pike-push-up.mp4` / `pogo-hop.mp4`: the wave-9 take wins.**
  - [x] **Conflict resolved 2026-09-30** as merge commit `f9c90b5`, pushed as treesize-sketch with no force.
        `--ours` on both MP4s. The resulting blobs are pike `6bd51ba076d3` and pogo `5e1a59403840`, and the
        `.vtt` files are unchanged from #133. No other file conflicted. Next, the Builder brings #133 into
        #134 and reruns CI, and Marcella approves.
        `DEMO_TRANSCRIPTS_2026-09-25.md` still describes #116's pike/pogo audio. The wave-9 transcript
        is now the true one for those two.
- [x] **Derek's six caption answers (2026-09-28), applied in #133:** "Hip-width apart", "weight's taken" and
      "Sit on" confirmed. **Corrected:** pogo-hop "a little **room** over your head", air-bench "**against**
      the wall", snap-down "**Have the intent of** cocking your hips".
- [ ] **#134 lookup: aliases + `CAPTIONED`.** Four ladder rungs a home member could be served with no video now
      have one (Archer / Incline / Feet-Elevated Push-Up, Feet-Elevated Inverted Row).
- [x] **Contralateral SL Arnold Press / DB Curl → the new contralateral clips.** Confirmed by Derek on 2026-09-28.
- [ ] **#135 UI: the player shows Derek's live words** in the existing overlay (a hidden `<track>` +
      `cuechange`). Any clip not in `CAPTIONED` keeps the rotating program cues. Also matches
      `/demos/mobility/<slug>.mp4`.
- [ ] **#136 content: the rest of the library.**
  - **61 clips no longer announce the exercise name**, re-cut from their raws like #116:
    - the 6 approved trims that reached no PR
    - the 2 #116 misses (`ab-wheel-rollout`, `single-leg-hyperextension`)
    - 53 more that opened on the name or a scrap of it
  - **145 `.vtt`** for every clip outside wave 9, so **all 165 clips now show Derek's own words**.
  - A test fails if a clip ever lands without its `.vtt`.
  - `DEMO_TRANSCRIPTS_2026-09-28.md` regenerates the whole library's transcript (it supersedes the 09-25 file).
  - [x] **#133, #134, #135 merged 2026-10-01** (`3ffe5ac`, `35024aa`, `812a470`). Prod is live on `812a470`.
  - [x] **Main merged into #136 on 2026-10-01** as `d766dd5`, pushed as treesize-sketch with no force. Marcella
        expected 5 binary conflicts (`ab-wheel-rollout`, `bana-leg-curl`, `bodyweight-squat`, `kb-clean`,
        `single-leg-hyperextension`). **Git reported none.** The stack left three merge bases, so the virtual base
        saw the five clips as changed on one side only. Verified afterwards: all five blobs are #136's
        re-cuts, and every `public/demos` file that differs from main is #136's own version.
        **Trap: no conflict does not mean the right side won.** Check the blobs after every merge in this stack.
  - [x] **#136's caption test floor is "1 or more cues per clip" on purpose** (Derek, 2026-10-01). The only clip
        under the old "more than 2" is `decline-db-pullover` (two lines).
- [x] **#146 acknowledged** (Derek, 2026-10-01, PR comment). It merged as `99d70b3` before the ack.
      `public/demos/**`, the versioned Firebase copies and `demoAssets.ts` are Method (demo media).
      Open follow-ups: a REVIEW.md row for `src/lib/exerciseVideos.ts` (the lookup layer) and one for the
      `DEMO_TRANSCRIPTS_*.md` records.
- [x] **Derek read `DEMO_TRANSCRIPTS_2026-09-28.md` in full on 2026-09-30.** All 39 flagged lines passed as written.
      Separately, **29 corrections in 27 clips** went onto #136 as `0090f96` (caption text only; no audio or video change).
      The full list is at the top of the transcript doc. The flagged lines were the wrong place to look: none of the
      29 errors was among them. The mistakes sat in lines BOTH transcribers agreed on ("lap", "fist object",
      "four reps", "Since a power exercise"). **Next time, read every line, not just the disagreements.**
      Two caption-only changes leave the captions saying something different from the audio, on purpose:
      `bana-leg-curl` opens "Bana means…", which isn't spoken, and `overhead-press-full` drops the caption for
      the spoken self-correction "a third".
- [x] **Marcella briefed by email (2026-09-28)** for the Builder: the audit, the missing captions and edits, and
      the merge order, so she can tell us if any of this was already done somewhere we couldn't see.
- [ ] **Near-miss aliases left dark on purpose**: `High Inverted Row`, `B-Stance Chair Squat`,
      `Glute Bridge`, `Split Squat`. Each is a one-line alias if Derek says a wave-9 clip fits.
- Kept as they are, on purpose:
  - `rocking-chairs` and `med-ball-rotational-throw`: Derek chose those openings
  - `mobility/neck`: "Cervical spine" is fused into the first instruction
  - `broad-jump`, `clap-push-up`, `cable-crunch`: open on an instruction, not a name

**Traps, for next time:**
1. **A child is audible on about half the wave-9 raws.** Voices outside the demo are cut away; voices inside it
   are muted (the `power-clean` precedent). Transcribe with **speaker labels** and re-check every output.
   `bent-knee-inverted-row`'s "Hey!" was missed by the first pass. Check frames too: `glute-marches` ends
   0.1 s before a toy truck enters.
2. **Caption TEXT from Gemini, TIMING from local Whisper.**
   - Gemini's timestamps drift up to 11 s, and several came back as 0.0–0.0.
   - Whisper word timestamps come from `@huggingface/transformers` (`whisper-base.en_timestamped`); it runs in
     Node, since there's no Python on this machine.
   - Align the two word by word.
3. **Whisper's own chunker stamps words past the end of the clip** on 10 of 165 clips, even short ones.
   Run it in **manual windows** (24 s, step 18) and check `max word time <= duration`.
4. **Whisper reports the first word at 0.00 s** on almost every clip, so it can't show whether a head cut is
   clean. **Two identical phrases in a row** confuse the aligner, because Whisper drops one: `glute-marches`
   needed its four "right foot / left foot" cues timed by hand.
5. **A name scanner misses names.**
   - It missed `half-kneeling-cable-chop` (*"cable wood shop"* ≠ "chop") and `overhead-press-full`
     (*"full range of motion"*), plus 53 others #116's classifier never flagged.
   - **Read the first line of every clip.** 165 lines is a five-minute read, and it caught what two scripts didn't.
6. **Finding a served clip inside its raw:** correlate 10 ms RMS envelopes. It reproduced #116's in-points to
   within 0.02 s.
7. **Verify a head trim by audio, not by transcript.** Correlate the old clip from the cut point against the
   new clip (all 61: ≥ 0.98, ≤ 50 ms, same length). Transcribers heard the same tails differently on 17 clips
   and dropped a spoken "Good." once.
8. **"lap pull down" is always "lat pulldown"** when Derek says it. Both transcribers get it wrong every time.

### Builder ticket — real captions (UI layer): ✅ done in #135 + #136

Implemented differently from the original ticket, on purpose:
- The `<track>` is **hidden**, and the live cue is painted in the existing overlay pill, so iOS never takes
  captions fullscreen and every demo looks the same.
- A clip's captions are found from the **clip that is playing** (`src`), not the display name, so a swap option
  or warm-up row can't pick up another clip's words.
- For a captioned clip, the authored cues move behind "Form cues ▾", as the ticket asked.

Handled as the ticket required: a clip with no speech gets no `.vtt` (none remain after the #109 voice-overs),
and exertion sounds, filler and rep counting are filtered out.

### Correction, for the record

`CLAUDE.md` invariant 21's list of movements "currently unfilmed and therefore unreachable as swaps"
is **stale**. `Pogo Hop`, `Sit-to-Stand Jump`, `Squat Jump`, `Bodyweight Squat`, `DB Overhead Press`,
`DB Romanian Deadlift`, `DB Clean`, `DB Fly`, `Band Woodchop` and `Doorway Lat Stretch` all have both a
clip and an alias today — `substituteOptions.test.ts` already asserts it ("there is no unfilmed rung
left"). The only name on that list with no alias is `Plank Shoulder Tap`, which `SHOOT_LIST.md` records
as a *banned* movement that should never have been listed. Update the invariant.

## 🆕 Week 0, Week 22, celebrations, maintenance cardio (Oct 7)

**Why.** Marcella finished Balance (weeks 18–21) and got no celebration. None exists: the app has only per-set PR confetti and norm-bracket badges, and the badges never fire in Drive or Balance (invariant 13).

Week 22 was served from a prose file the parser can't read. Week 0 had the same problem, which is why it was pulled from the Workout tab on Jul 27 (`workout/page.tsx` ~L154 sends the member to `/longevity` instead). Both files also had:
- 6 Snapshot tests (the app scores 5)
- a 20-minute time trial (invariant 14 refuses it)
- body comp and an "Aggressive" tier
- the wrong block order

After Week 22 the app stays on Week 22 forever (`program.ts` clamps at 22).

### Week 22 Wednesday, Cooper entry, Week 0 embed, cycle restart (Oct 11, second pass)
Derek's review of the merged v4 stack:
- **Wednesday** is the Cooper test alone: normal warm-up + mobility, the 12 minutes, then Dead Hang, Deep Squat Hold, Box Breathing 8 rounds. It is one of the week's two cardio sessions. #220 (md) → #221 (embed, `sfy_sess_v16`).
- **Bodyweight Thursday** showed Single-Leg Hip Thrust twice. #222: a swap that lands on a movement already on the day as a standalone card is dropped; superset halves are never removed (that re-paired 15 Pull/Drive days in a first draft); an authored row is never the one removed; a smaller earlier swap gives way to the bigger slot. Every other authored day is unchanged at home/bodyweight.
- **Week 0 v3 (#187) was never embedded either.** The live key was the v1 prose: one "Core" row Mon/Wed, screen headings as rows on Fri. #223 embeds it (`sfy_sess_v17`). The Workout tab still never serves Week 0 (it opens Push W1 and the browser sends Week 0 to Youthspan), so no member has ever had an in-app Week 0 Cooper distance. Making Week 0 reachable is Derek's call.
- **Cooper distance → VO2 → compare to Week 0.** #224 (draft, screenshots): distance box on the Cooper card, `cooperVO2` conversion (on foot, 800–5000 m guard), `users/{uid}.cooperResults`, compared with the standards file's 2.5 MDC. Week 22 offers "add your Week 0 distance" for members who wrote it down.
- **Week 23 restarts the cycle at Push Week 1.** #225 (storage) → #226 (UI, draft, screenshots). Home runs the Change jump to absolute week 1 once 23 weeks have passed, shelving every week ≥ 1 session (half-logged ones too) to `sessionHistory`. "Last time" in each box prefers last cycle's same day. PRs carry over. Week 0 is not repeated.
- Answer to "how are the workouts the same at all equipment levels": they aren't. The #213 claim was that the parser change left every authored day identical to before at each equipment level. Swaps still apply (Goblet Squat, DB OHP, Bulgarian, Pike Push-Up, etc.).

### Week 22 v4 replaces v3 (Oct 11)
Marcella hit Week 22 and the sessions were invented. The `retest` key was still the v1 prose file. It parsed to 0–1 lifts a day, so `/api/session` sent every day to Gemini (invariant 1). v3 (#188) was never embedded. Embedding it would not have helped either: Monday had 1 lift, and on a Windows checkout the file's CRLF endings make `parseDay` see only the warm-up.

Derek redesigned the week (supersedes the Oct 7 Week 22 bullets below):
- **Schedule:** Mon lift (Snapshot first, Squat, Barbell OHP, Pull-Ups max). Wed Cooper run/walk + easy movement. Thu lift (Deadlift, Bench, Hip Thrust). Sat fun movement.
- **Lifts:** each one is 12 easy → 8 moderate → 5RM PR attempt. One light power move per lift day, one core move, no primary power.
- **The week:** NEAT all week, and the whole week laid back.

The stack, merge in order:
1. **#212** `program(retest)`: v4 markdown.
2. **#213** `fix(parser)`: `servesParsed()` so Week 0/22 never go to the model; per-set ladders (`ParsedExercise.setReps`); tick-off checklist slots; the equipment swap keeps a ladder; cooldown "N rounds" dose. 112-day diff: 0 lines.
3. **#214** `embed(retest)`: one line + `sfy_sess_v15` + `retestWeek.test.ts` (no `\r` in any block).
4. **#215** (draft) UI: Week 22 card in the Workout browser; the retest action card opens Week 22 Monday. Needs 375 px screenshots.

Open from this:
- Bodyweight Week 22 Thursday shows Single-Leg Hip Thrust twice: deadlift and hip thrust both swap to it (Derek's call).
- Cooper distance still has nowhere to be entered; that waits on the VO2 entry screen task.

### Program files (Derek's layer): merged Oct 8
- **#187 `program(assessment): v3 remodel`**: `programs/assessment_week.md`.
- **#188 `program(retest): v3 celebration week`**: `programs/week22_retest_celebration.md`.
- Merged as markdown only. Members see no change until the `assessment` and `retest` keys are embedded.
- Both are v4 from `draft/week0-week22-v2` (`a18c230`). The only edit is that the "DRAFT v4" header label is gone.
- One file per PR, so each embed is a one-line rollback. The Google Docs in Drive > Handoffs are stale v2.
- **Checks, re-run locally on the committed blobs, 2026-10-07:**
  - `cost_block` 0 OVER on both tiers:
    - Week 0: Mon 26.2 + 15 Snapshot, Wed 28.2, Fri 15.1.
    - Week 22: Mon 20.6 + 15 Snapshot, Wed 25.1, Fri 15.1.
  - `silent_drops`: Week 0 has 2 flags, both false positives ("or Lat Pulldown" is an alternative in a note; Plank reaches the member via the core row). Week 22 has 0.
  - `parseDay`: every authored lift becomes a row. Week 0 PR flags are all off. Week 22 Squat, Bench and Deadlift are 3×5, rest 3 min, PR-tracked.

### Derek's decisions (Oct 6–7). Settled, don't re-open
- **Week 0** is Derek's file, remodeled to the current program. Its goal is a baseline for performance and for skill level. No max lifting: Push Week 1 sets the 8RM/10RM baselines.
- **Week 22 tests:**
  - It reruns the Week 0 tests: 5 Snapshot tests and the Cooper 12-minute run/walk.
  - The movement screen is Week 0 only, because the blocks train every pattern it checks.
  - Lifts are Back Squat, Bench and Deadlift at 5RM @ RPE 8–9; the estimated 1RM still scores against the norms. Deadlift is paired with Bench on Wednesday.
- **Week 22 framing:** a celebration week. Use your fitness: hike, dance, etc.
- **12-minute test:** run, walk or a mix, scored on distance. Walk-only accuracy is a known limitation, left alone for now.
- **Celebrations:**
  - At the end of every block and at the end of Week 22, with a shareable card.
  - Numbers are shown as weight × reps, Week 1 vs the test week. If the test week was missed, show the best set of the block.
  - The Balance L/R comparison is dropped: L/R isn't recorded separately.
  - The Engine (week 12) celebration shows sessions and PRs only, until the VO2 entry screen exists.
- **Cut for now:** goals, one per pillar (the app can't store them), and Strength Level norms (see "Not in scope").
- **After Week 22:** restart at Push Week 1. Week 0 does not rerun. Lift variety across cycles is a separate project.

### Builder work: spec reference
The tasks live in Notion (SFY Tasks, assigned to Overlord, project SFY App), one task per PR. The order: land #186, embed `assessment`, embed `retest`, serve Week 0 in the Workout tab, block-complete celebration, then the VO2 entry screen, scorecard, cycle restart, cardio and retest-path tasks. This section keeps the spec those tasks point to.

1. **Copy:** embed `assessment`, then `retest`, one key per PR, after #187/#188 merge. Bump the session cache (C-cache; currently `sfy_sess_v14`).
2. **UI:** serve Week 0 in the Workout tab again.
   - Remove the fallback to Push W1 D0 (`workout/page.tsx` ~L154–163) once `assessment` parses.
   - The Snapshot stays on `/longevity`. Monday's card tells the member to do it first.
   - **Also:** Week 0's `why` line in `program.ts:29` still says "five life tests plus lift baselines". v3 has no lift baselines in Week 0, so the line needs to change.
3. **Parser:** names over 42 characters are silently dropped. **Reproduced 2026-10-07:** 43 characters drops the row, 42 parses.
   - This is the "3–42 chars" rule in the authoring contract below, enforced with no error, which violates C-lifts.
   - The fix is **draft PR #186** (`fix(parser): keep long bold lift names`). It also makes `1×12 min` a 12-minute dose; today the Cooper row parses as `1×12` **reps**.
   - When #186 merges, update the authoring-contract line.
4. **UI:** the block-complete celebration (phone screenshots). Spec:
   - **Trigger:** `isSessionFinished` flips on the last authored day of the test week. That's Push wk 4, Pull wk 8, Engine wk 12, Drive wk 17, Balance wk 21. **Not week 13** (flex).
   - **Shown once** per block per cycle. Reuse the `PRCelebration` styling.
   - **Content, in this order:**
     1. "<Block> complete".
     2. Each primary lift, Week 1 vs the test week, as weight × reps ("Squat 135 × 8 → 175 × 3"). If the test was missed, the best set of the block.
     3. PRs set this block, and sessions done out of 12.
     4. An age-bracket line, only where `bracketCelebration.ts` already returns one (squat, bench, deadlift, VO2).
     5. Derek's "what you built" line (below).
     6. The next block's name, its `why` line, and "starts Monday".
     7. A share card via `app/api/og/route.tsx`.
   - **Derek's "what you built" lines, verbatim:**
     - Push: "You built your base. Squat, bench and hip thrust all moved, and you owned every pause."
     - Pull: "You built your back and your grip. Deadlifts and pull-ups are what keep you lifting real things for decades."
     - Engine: "You built your engine. Four weeks of intervals raised the ceiling on everything that leaves you out of breath."
     - Drive: "You built strength through your hips and shoulders. Those are the foundation of every movement you do."
     - Balance: "You built stability, symmetry, and control across every joint in your body. Any weak links have been systematically strengthened before they had time to progress."
5. **UI + storage:** VO2 entry screen. Log a Cooper 12-minute run/walk as distance + unit, on foot only.
   - Uses `cooperVO2()` in `vo2Estimate.ts` unchanged, with the 800–5000 m window and the refusals intact.
   - Needed by Week 0 Fri, Week 22 Fri, the Engine celebration and the scorecard.
   - C-history fixture test required.
6. **UI:** Week 22 scorecard + share card, Week 0 vs Week 22.
   - The 5 Snapshot tests (`improvementDelta`).
   - Squat/Bench (Week 4) and Deadlift (Week 8) vs the Week 22 5RM, as weight × reps.
   - Pull-ups, plus Cooper distance and VO2.
   - Pull the Drive (wk 17) and Balance (wk 21) test results; don't re-max them.
   - The card shows no body data and no "AI" wording (invariant 7).
7. **Program logic:** restart at Week 1. When Week 22 is finished, cycle 2 starts at Push Week 1.
   - Keep all history. Week 22 numbers become the new baseline.
   - Storage, with a fixture test, if a cycle field is added.
8. **UI:** one retest path. `actionItems.ts` "Week 22: time for your retest" links straight to `/longevity`. Point it at Week 22 Monday, so the Snapshot is done once, inside the week.
9. **Maintenance cardio:** make it unmissable. Build order **3, 1, 2, 4** (approved Oct 7); details below.
10. **Storage, optional, flag only:** keep each block's test results and bracket outcomes per cycle, as inputs for Derek's future functional-age score.

### Maintenance cardio: why members miss it
Marcella saw the cardio card "occasionally". She didn't realize it was weekly, or part of the program at all. The causes, from `CardioCard.tsx` / `cardioMaintenance.ts`:
- The card hides once the week's cardio is logged and only gets louder late in the week, so the weekly rhythm is never visible.
- Nothing says up front that a lifting-block week is 3 lifts + 1 interval session + 1 easy session.
- It lives on Home only (plus a mention in Spotter's Today brief). The Workout tab, where members look for "what do I do today", never shows it.
- The log is device-local (`sfy_cardio_<uid>`, invariant 11). Logging on a phone and opening on a laptop shows nothing done.

The fix, by item number (build order 3, 1, 2, 4):
1. The block intro card states the week plainly: "Each week: 3 lifting sessions, 1 interval session (about 20 minutes), 1 easy walk, ride or swim (30+ minutes)."
2. A persistent week strip on Home and the Workout tab: Lift / Lift / Lift / Intervals / Easy cardio, ticked as done. Always visible, never hidden.
3. The interval session opens as a real guided session in the Workout tab, using the existing `IntervalTimer` and this week's protocol from `hiitProtocolFor()`.
4. Sync the cardio log to Firestore (storage, fixture test).

What stays: LISS never nags (invariant 11), and intervals stay standalone, never inside a lifting day.

### Found while checking (2026-10-07)
Tracked as Overlord tasks in Notion. The facts:
- **The 12-minute test isn't costed.** Both Fridays cost 15.1 min, but the real figure is about 27–30. `sfy_cost.mjs` doesn't charge the Cooper line at its length. It's the same hole as Engine step 2b (interval line not costed), so fix both in that PR. Both Fridays are under cap either way.
- **The 150-char cue clip hits Week 22.** The three retest lifts lose "compare to Week 4 / Week 8" at the end of their cue. This is the existing parseDay cue-clip ticket (Time re-audit section).
- **C-reps test case.** Week 22 writes its ramps inline (`warm-up 1×8 @ 50%, 1×5 @ 70%; work to 5RM`). That parses as 3×5 today. Add those lines to the C-reps fix's tests, so "first N×M after the name" never makes the warm-up `1×8` the working set.

### Not in scope here
- **Strength Level norms:** skipped (Derek, Oct 7).
  - Their tables come from self-submitted lifts by people using a strength calculator (a trained population).
  - The site is "All rights reserved" with no reuse terms, so a paid app needs written permission first.
  - Any new norms source goes through `performance_standards_v2.json` (invariant 13).
- **Marcella's team items:** weekly progress email, stored goals, a "your 22 weeks so far" screen, share cards, referral. Pending her sign-off on the Agent Log suggestion card, answer by Oct 14.
- **The functional-age score:** Derek is still planning it.

## Next up, in order

### How a program change actually works today

Read from the commit history, not from a plan doc. This is the live process.

1. **Program PR.** Branch `program/<key>-v3-timed`. Touches exactly one file, `programs/v2-timed/<key>.md`. Commit message `program(<key>): ...`. Marcella approves and merges.
2. **Embed PR.** Separate branch. Touches `src/lib/blockData.ts` and whatever tests move with it. Commit message `embed(<key>): ... from #<program PR>`. This is the step that actually reaches members.

Nothing is live until the embed PR merges. A merged program PR alone changes no member's app.

### 🔴 Corrections to the project docs

- **`claude/program-change-workflow.md` (Sep 10) is wrong about the authoring location.** It states there is no `programs/` or `v2-timed/` folder and that `blocks/*.md` is the authored source. The repo disagrees: `programs/v2-timed/` exists and is where Balance was authored. Treat that doc's file-path claims as superseded.
- **The `blocks/` to `blockData.ts` direction flip described in that doc was never adopted.** `embed_blocks.mjs`, `check_block.mjs`, `blockData.embed.test.ts`, `PROGRAM_CHANGES.md`, `.gitattributes`, `hooks/`, `.claude/settings.json` and the PR template are all absent from the repo. Of the nine zip artifacts only `REVIEW.md` landed, and REVIEW.md has since evolved on its own.
- **Marcella's worked example is still uncorrected**, and is now stale twice over. It puts Suitcase Deadlift on Monday at a flat 12/side; the Sep 10 verification found it on Wednesday and already a progression. Balance Efficient has since been rewritten to v3.0, so the "you should see 12 → 8, 12 → 8, 12 → 6, 12 → 4" check still cannot be satisfied. Do not run it as written. It also predates `programs/v2-timed/` being the path, which it happens to get right.

### The one gap that still matters

The embed is a manual second PR with nothing checking it. If a program PR merges and its embed PR does not, the markdown and `blockData.ts` drift apart silently, which is the mechanism that hid 82 over-cap sessions for months. Pull (both tiers) is in exactly that state right now, deliberately, but nothing would tell you if it were an accident. Push went the other way: it went live through an upload with no program PR, and the drift was in this file instead.

- [ ] Port `blockData.embed.test.ts` from the zip, retargeted at `programs/v2-timed/` rather than `blocks/`, so `npm test` fails when the markdown and the embed disagree. This is the single highest-value item on the list and the only zip artifact that still clearly earns its place.
- [ ] `.gitattributes` with `* text=auto eol=lf`, then `git add --renormalize .`, in its own PR. Still absent, still making CRLF diffs balloon.
- [ ] Decide whether the rest of the zip (hooks, deny rules, PR template, `embed_blocks.mjs`) is still wanted, or whether REVIEW.md plus the two-PR convention is enough. It has held up in practice so far. If the answer is no, say so in `claude/TODO.md` and stop carrying it.
- [ ] Confirm the zip still exists (probably `~/Downloads`) before assuming any of it can be committed rather than rebuilt.

### Stage 1: finish Balance ✅

- [x] Balance Optimal merged and embedded (`2c05945`, `f58064a` #76).

### Stage 2: remaining block rebuilds

Push, Pull, Drive and Balance are all live and all costed. Engine is the only block left — and the only one never costed.

- [x] **Push**, both tiers. Live since the Sep 7 upload. One loose end: Efficient W1 over cap, see Done → Push block.
- [x] **Pull**, both tiers. Live since 2026-09-19 — programs #78/#83, embeds #98/#99.
- [ ] **Engine**, moving to markdown (decided 2026-09-18). Four one-layer PRs:
  1. [x] Method: `programs/v2-timed/engine_efficient.md`, a straight transcription of `engineBlock.ts` v3.1.1 plus five paren-free renames. PR #95. Parser-verified: 24 core + 48 superset rows match. **Do not embed yet.**
  2. [ ] Parser (Builder): interval-line grammar + parity test (markdown segments == engineBlock.ts segments, all 12 days). Ticket drafted in #95.
  2b. [ ] **Tools (Builder): teach the cost model Engine** — the step-4 rebuild has no instrument without it, and #95's ticket does not cover this. Three holes: `CAPS` in `sfy_cost.mjs` has only `efficient: 45` / `optimal: 60`, so no argument yields the 55-min cap (and `cost_block.mjs` requires a tier); `costDay` ends with a flat `DEFAULT_HOLDS_MIN` 2-min "Holds / cooldown" charge where Engine authors 5; and the interval line is not costed at all, so even once `parseDay` reads it the 28-min peak 4×4 scores as zero. **Run today and `cost_block` would report all 12 sessions comfortably under 55 — under-counting by roughly the whole interval block.** Same PR shape as #96: `engine` tier at cap 55, interval line charged at its stated total, cooldown costed as authored when a block authors one.
  3. [ ] Switch (Builder): Engine reads `BLOCK_SOURCES` like every block, C-cache bump, map old→new names in history, retire `engineBlock.ts`, fix REVIEW.md Engine paths.
  4. [ ] Method (Derek): timing rebuild to the **55-min Engine cap**. **Blocked on 2b — do not start against today's numbers.** The day headers are the TS file's own `total_duration_min`, asserted and never calculated (PR #95 says so itself), which is the condition that hid 82 over-cap sessions in the other blocks. As asserted, 7 of 12 are over: 56 ×3 (W9), 57 ×2 (W10 Mon/Fri), 61 ×2 (W11 Mon/Fri, the full Norwegian 4×4), worst gap 6 min.
     **The trim plan recorded here earlier was mostly decorative — two of its three levers save nothing:**
     - warm-up 10→8: **0 min.** `sfy_cost.mjs`: *"the header number is decorative: editing '(8 min)' to '(7 min)' changes the markdown and nothing else."* The app replaces the authored warm-up with `standardWarmupItems()` and keeps only the cardio phrase. The one lever is the cardio minutes inside the cue — Engine's `4 min light bike` costs 4 + `MOBILITY_MIN` 3 = 7; dropping to 3 min (the Drive convention, #102/#103) makes it 6. Worth 1 minute.
     - cooldown 5→3: **0 min.** Flat 2-min charge, see 2b. Note the file declares box breathing "part of the program, not optional", so this was never a free trim anyway.
     - core 6→4: real, but it is costed from the movements in the cue (rounds × reps × tempo + rest), not the `(6 min)` label. Cutting sets or reps works; cutting the label does not.
     **Real levers:** cardio minutes, core sets/reps, superset sets/rest/station choice, and the interval total once 2b makes it visible. Keep the full Norwegian 4×4.

### Stage 3: Block 1 (Push) re-audit

The original findings were against `sfy_program_audit_v1_2.md`. The Push files were since rebuilt and say "Audited against SFY Program Audit v1.5", so each item below is now **"confirm the rebuild resolved it"**, not open work.

- [ ] Optimal: finalize edits once landmine equipment availability and the W4 Monday power slot are confirmed.
- [ ] Efficient, 3 FAILs: power placement and co-equal weighting; multi-planar / transverse / coil coverage gap; a plane mislabel masking a real gap.
- [ ] Efficient, 5 FLAGs: session time over cap (W2–W4 now pass; W1 unverified, see Done → Push block); exercise count over cap; warmup at 5 min against a required 10 with athleticism component; intensity-technique rotation absent; isolation staples missing.
- [ ] Decide whether FAILs 1 and 3 plus FLAGs 4 and 5 are really one session-template restructure.

### Stage 4: file cleanup

The drift between copies is how the duration problem hid for months.

- [ ] Add `rpe_hr_reference.md` before or simultaneously with deleting the framework summary.
- [ ] Delete `Training_Framework_summary.md` and `HANDOFF_MASTER.md` (pre-v1.2 stale structural data).
- [ ] Apply the surgical replacement for Handoff §6 and the one-line `vo2MaxBlock_v3.ts` frequency correction.
- [ ] Archive the stale `.md` copies. There are three or four copies of each block file.

## Decisions waiting on you

- [x] ~~Which authoring location is canonical.~~ **Answered by practice: `programs/v2-timed/*.md` in the repo.** Balance was authored there. The Aug 29 `SFY Training Blocks/v2-timed/` path and the Sep 10 `blocks/` path are both superseded.
- [ ] **Are the loose `blocks/*.md` files now dead?** If `programs/v2-timed/` is the source, `blocks/` is a third stale copy and should be deleted or clearly marked generated. Three or four copies of each block file is how the duration problem hid.
- [x] ~~Does Engine's interval work count inside the cap?~~ **Yes, it counts. Engine cap is 55 min** (Derek, 2026-09-18): over 45 is acceptable, but not by so much that Efficient members get frustrated. One Engine program serves both tiers.
- [x] ~~Engine sourcing.~~ **Markdown, same process as every other block** (Derek, 2026-09-18: "one system to handle everything the same way"). Path: transcribe first with no content changes, then parser + parity test, then switch, then the timing rebuild. That keeps the guided timer: it only needs protocol, work/rest seconds, rounds, sets and intensity text, and all of that fits on one markdown line.
- [ ] **Does audit v1.5 replace v1.2 / v1.4?** v1.5 is drafted and adopted nowhere. Two audit versions are being cited as governing.
- [ ] **Suitcase deadlift rep change.** Efficient and Optimal as separate PRs, numbers decided only after you read the four Wednesday lines, the PR-tracking table and the 6RM carve-out note (Note 9, both tiers). A rep change that leaves the PR table alone leaves the file contradicting itself.
- [ ] **Which heavy power variation locks for the Block 1 Efficient lower day.**
- [ ] **Branch protection on `main`.** Now possible post-judging via an org move or a paid plan. Would make Marcella's approval a required review rather than a convention. Enforcement has been by process only.

## Open, lower priority

- [ ] Marcella's stopwatch number, one full session door to door (the warm-up alone is now measured at ~3 min, above — this is the whole session). The setup constants are commercial-gym estimates and this is the only calibration data. Every cap verdict is internally consistent and unvalidated until it exists.
- [ ] Week 13 trap: `engine_efficient.md` has no `# WEEK 13` header, so `sliceWeek` falls back to the whole file and returns all 12 days. Unreachable today, bites the day Engine moves to the markdown path. **#95's body claims its `# WEEK 9–12` headers close this; they do not** (checked 2026-09-20). Absolute numbering does fix a larger problem — the old file numbered weeks 1–4, so an absolute lookup would have returned the whole file for *every* Engine week — but week 13 is untouched: `sliceWeek` falls back to the whole file on no match (`sessionPlan.ts:38`), `blockForWeek(13)` resolves to Engine as the most recently started block (`program.ts:166`), and `absWeekFor("engine", 5)` = 13. Either Derek authors a `# WEEK 13` section for the flex week or the Builder guards it; correct the parenthetical in #95 either way.
- [ ] `blocks/engine_block.md` is not markdown at all. It is a stale copy of the old TypeScript file with a `.md` extension.
- [ ] `demoCoverage.test.ts:collect()` counts warmup/core/cooldown pseudo-rows in its coverage ratio, so authoring a warmup lowers the number. Exclude those roles in a separate change.
- [ ] Re-run the multi-match `setsReps` scan after any block rewrite.
- [ ] Delete from Windows (the bridge cannot): `_to_delete/`, `COMMIT_MSG_drive_v3.txt`, `.git/index.lock.stale-20260828`, `.stale2`. All still present and untracked as of 2026-09-15.
- [ ] `scripts/count-longevity-users.js` is untracked. Decide whether it belongs in the repo or in `_to_delete/`.

## Locked constraints, for reference

- Time is the binding constraint. Exercise count is guidance, not a gate.
- Caps: Efficient 45 min, Optimal 60 min.
- Setup constants, commercial gym: barbell 150s, machine/cable 45s, DB 30s, transition 15s, side switch 10s. Home gyms run about 60% of these; the margin is deliberate.
- Trim order: core sets, then warmup, then working sets, then heavier supersetting.
- Floors: warmup 5 min, core 3 min.
- One contested station per pair. The partner is floor, bodyweight or a loose implement.
- Preserve day count, order and weekday labels. Marcella is the only live member and the index is part of her saved log ids.
- Constrained to the existing filmed movement vocabulary. No new exercise names.
- Sessions get built dense and then trimmed. Trimming core and warmup buys about 4 minutes; supersetting buys about 8.
- Unilateral work costs roughly 1.8x its bilateral equivalent.
- Four working sets cannot fit a 45-minute Efficient session. Best case with perfect supersetting is 53.5 min.

## Authoring contract, violations are silent

A line `parseDay` doesn't recognise is discarded with no error. The member simply never does that exercise.

- Week headers carry the absolute program week 1-22, not week-in-block. Push 1-4, Pull 5-8, Engine 9-12, Drive 14-17, Balance 18-21.
- Day headers are positional. Do not reorder or renumber.
- Rest must use the literal word: `· rest 90s`.
- On a shared-prescription superset (`A + B — 2×12 / 2×12`), use a comma before rest, never `·`. A top-level `·` collapses the two movements into one row and emits a phantom exercise named "rest 60s". When both halves carry their own `N×M`, the dot is fine.
- Core lines take `/side` only. Never `/leg`, `/arm` or `/ea`.
- Movement names: no spaced em dash, no opening parenthesis (both truncate the name), 3-42 chars, must already exist in the filmed vocabulary.
- `Heavy Power`, `Primer`, `SS1`, `Superset`, `Closing`, `Finisher` and uppercase `PR` are load-bearing vocabulary. They set role, PR tracking and protection from the app's time-trim.
- Minimum 3 real lifts per day or the session silently falls through to Gemini. Maximum 6 PR-tracked lifts per day.
- En dash or hyphen for rep ranges, never em dash. Never "3 sets of 12".

## Repo gotchas

- Canonical repo is `C:\App\SFY Xprize\app\sfy-coach`. The `.git` lives there, not in the parent. Running git from the parent gives "not a git repository", which has already silently eaten one commit.
- Claude does the file edits, Derek does the git. The bridge has no git identity and no GitHub credentials, so `origin/*` refs seen from the bridge can be weeks stale.
- `.git/index.lock` goes stale and silently fails every subsequent commit. One sat there for 17 hours. Check for it if commits mysteriously don't land.
- `npm test` will not run on the device: `node_modules` holds Windows binaries and the bridge VM is Linux. Working method is to tar the `src` tree plus `package.json`, `vitest.config.ts` and `tsconfig.json`, stage that one file, extract in the cloud container, `npm i vitest`, run. About two minutes for the full 627-test suite.
- If `device_bash` fails with "no Plan9 drive shares mounted", stage files into the container and work there rather than concluding the device is unreachable.
- localStorage caches sessions under `sfy_sess_v14_{block}_w{week}_d{day}_{tier}…` (version bumps with every C-cache change; check `workout/page.tsx`) and short-circuits before `/api/session`, so a content change cannot reach a session you already opened. Use a private window to preview.
- Deep link to any session: `/workout?block=drive&week=2&day=0`. `week` is week-in-block, `day` is the positional index.
- App fixes are flowing through `cursor/*` branches on GitHub issues (#32, #59, #62, #64, #65, #66) with PRs into the 60s. Out of program scope, but it means `main` moves fast and a local branch goes stale quickly.
- Timing check on a single file: `node tools-node/cost_block.mjs <file> <efficient|optimal>`. That tool is real and committed. **The tier argument is required.** Without it the cap is `NaN`, the summary prints `cap NaN min, 0 OVER`, and nothing is ever flagged.
- **Line endings change what parses.** On this Windows checkout the `.md` files are CRLF, and the Push Efficient W1 layout (bare `**B. …**` slot lines, `- A1:` sub-bullets) parses to just "Warm-up" under CRLF, in both the app's `parseDay` and cost_block. The embedded strings are LF, so members are fine, but costing or parsing the raw file lies. Normalize to LF before checking, until `.gitattributes` lands.
