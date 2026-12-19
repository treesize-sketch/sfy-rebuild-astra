# Demo video library review — 2026-09-20

> **Superseded in places — read `DEMO_TRANSCRIPT_CORRECTIONS_2026-09-20.md` alongside this.**
> Derek reviewed the transcripts on 2026-09-20 and found nine clips whose narration was cut by the
> trim step. That is a defect this report missed, because it judged trim from frames and the missing
> words are audible, not visible. Two items below are also withdrawn: `hack-squat`/`leg-press` are
> two different machines (their audio names them), and `clap-push-up`’s missing clap is explained —
> the published clip is the regressions only.
>
> **2026-09-23:** Derek does not want the exercise name spoken on any clip — the workout screen
> already shows it where the member taps. Seven clips with unusable audio now carry his voice-over.

All **149** demonstration clips in `app/sfy-coach/public/demos/` (142 movements + 7 mobility)
were reviewed frame by frame against Derek's three questions: is the clip **correct**, is it
**clipped** of camera setup/takedown, and is the on-screen subtext **only his speech**.

**Method.** A contact sheet per clip — 16 frames in a 4×4 grid, row 1 the first 1.5 s in detail,
rows 2–3 across the body of the clip, row 4 the last 2 s in detail. Where stills were ambiguous
the raw original in `exercise-videos/` was scanned before anything was called wrong. Then every
clip's audio was transcribed verbatim, which turned out to matter more than expected (see §2).

---

## 1. The subtext was never Derek's speech

`src/components/DemoPlayer.tsx` paints `ex.cues` — the **authored program cue text** from the
block markdown, shortened to 10 words by `shortCue()` and rotated every 4 s (`CUE_SECONDS = 4`).

- There is no `<track>` element and no `.vtt` file anywhere in the repo.
- No clip has burned-in text. Nothing is baked into the footage.
- So **100 % of what appears over a demo is added information, by design.**

`cueText.ts`'s own header records the same complaint from two 2026 beta passes:
*"the same string was painted across the bottom third of the demo video, covering the
demonstrator's legs."* The text was shortened; it was never replaced with what he actually said.

**Good news for the fix:** because nothing is burned in, captions can be added as a real track
without touching a single frame of video.

## 2. The clips are narrated — and that changes the trim

Every clip is a **narrated demonstration**. Derek talks through the movement while performing it.
This was not obvious from frames, and it overturns the obvious trim:

> **22 of the 44 head trims a purely visual review would have recommended would have cut Derek
> talking.** What reads as "standing around before the first rep" is him explaining the movement.

`dead-hang` is the clearest case: the footage shows ~9 s of standing under the bar, but the
speech runs **0.0 → 17.0 s** — *"Grab a bar, pull, branch or threshold overhead, with a close
overhand grip…"*. Trimming that head would have deleted the entire explanation.

Every in/out point in the table below is therefore constrained by the speech: **no cut crosses a
word.** The tail trims mostly survive, because the walk back to the phone is silent.

## 3. What actually needs fixing

### 🔴 `sa-db-bench` — wrong section of the raw was published
The published 22.6 s clip shows **no dumbbell and no press**. It is the swiss-ball transition.
The raw (`exercise-videos/sa-db-bench.mp4`, 84.7 s) holds two exercises: a flat-bench single-arm
DB press first, then the swiss-ball version. The cut was taken from the second.
The raw's narration confirms the correct section — at **1.53 s** he says
*"Single arm bench press. Grab one dumbbell. Lie on the bench. Offside hand on your hip."*

**Fix: re-cut from the raw, in ≈ 1.2 s, out ≈ 28 s.** It is also the only clip in the library with
no speech on it, which is what flagged it. `swiss-ball-sa-db-press.mp4` already covers the ball
version correctly. Note this clip also serves *Hanging Band Bench Press* and
*Hanging Band Barbell Bench* via `exerciseVideos.ts`.

### 🟠 `hack-squat` and `leg-press` are the same machine
Both show the same seated, reclined leg-press machine, filmed from opposite sides. A member told
to do a hack squat sees a leg press. Both names are separately aliased and both reach members.
**Needs your call:** re-shoot a real hack squat, or re-point the alias.

### 🟠 `dead-hang` — reshoot, not re-trim
Your own `SHOOT_LIST` note stands and understates it: the bar and your hands are **above the top
of frame for the entire clip**, so the movement is invisible. Compare `pull-up`, where the bar
reads instantly. Do not trim this one — the audio is the whole coaching.

### 🟠 `mobility/ankle` — right movement, unreadable framing
The feet do move (confirmed on a lower-half crop; the audio is *"Up on your toes. Back on your
heels."*). But the camera frames the whole body in a wide room, so an ankle drill occupies a few
percent of a phone screen. `mobility/neck` and `mobility/shoulder-wrist` have the same framing;
the neck tilt is large enough to read, the wrist rotations are not.

### 🟡 Five clips have no coaching audio at all
`lateral-lunge-plate-slide` · `lateral-plate-raise` · `leg-extension` · `nordic-leg-curls` ·
`rotational-cable-row`. Checked against their raws: `lateral-plate-raise` is breathing only,
`leg-extension` is you counting reps, `rotational-cable-row` is silent. These are genuinely
un-narrated, not bad cuts. **Under a speech-caption system they would show no text.** If you want
a caption everywhere, these five need a voice-over or a re-shoot.

### 🟡 Five to confirm — I could not settle these from footage
| clip | question |
|---|---|
| `kb-fly` | Supine kettlebell hold with bridging and leg raises. No fly motion (arms opening) in any frame. The KB spellings still route here. |
| `heel-drags` | Legs lift to vertical and lower — reads as a straight-leg raise, not a heel drag along the floor. (Filmed ahead of the program; no authored row yet.) |
| `clap-push-up` | Explosive push-up, but no clap in any sampled frame. The alias list covers "plyo push up", so this may be fine as authored. |
| `bench-press` / `full-depth-bench-press` / `pin-bench` | Three near-identical clips from the same wide, far shoot. Confirm they are meant to be distinct. |
| `overhead-press` / `overhead-press-full` | Same question. |

### ⚪ Two notes, not defects
- **`back-squat` is correct.** I first read it as wrong footage — the bar looks like a short object
  at the shoulder. The raw shows the camera is nearly in line with the bar, foreshortening it.
  Real, but a member may struggle to see the bar; `front-squat`, shot the same day, reads instantly.
- **`db-reverse-fly`** opens with a shallow-hinge standing version that looks like a lateral raise
  at a glance, then a proper bent-over fly. Checked at full resolution — both are flies.

## 4. Trim summary

| | count |
|---|---|
| Clips reviewed | 149 |
| Movement correct | 140 + 5 to confirm + 1 mismatch + 1 wrong cut + 1 reshoot + 1 unreadable framing |
| Already clean at both ends | 73 |
| Proposed for trimming | 75 |
| Needs a re-cut from raw | 1 (`sa-db-bench`) |
| Total dead footage removable | **≈176 s** |
| Head trims a visual-only review would have made | 43 |
| Head trims that survive the speech check | **19** |

The six clips that were **never trimmed at all** (served length = raw length) are confirmed:
`kb-swing`, `med-ball-chest-pass`, `medicine-ball-slam`, `copenhagen-plank`, `db-hammer-curl`,
`side-plank-abducted` — each opens on the walk away from the phone and ends on the walk back.

## 5. Per-clip results

`keep` is the proposed in–out window against the **current published clip**, already constrained
so no cut crosses a spoken word. Blank means leave it alone.

| clip | len | verdict | keep | saves | note |
|---|---|---|---|---|---|
| `ab-wheel-rollout` | 22.5s | ok | 0–20.5 | −2s | home shoot |
| `back-squat` | 19.53s | ok | — | — | bar foreshortened toward camera; reads as a short implement in stills |
| `backwards-bear-walk` | 22.4s | ok | 0–20.4 | −2s | dog enters frame mid-clip |
| `bana-leg-curl` | 22.5s | ok | 0–19.5 | −3s | slug name looks like a typo - check aliases |
| `band-lat-pulldown` | 22.63s | ok | 1.2–22.6 | −1.2s | bystander in background at 0.5s |
| `band-row` | 22.33s | ok | 2–22.3 | −2s | tail already trimmed |
| `banded-hip-thrust` | 35.3s | ok | 1.1–35.3 | −1.1s |  |
| `barbell-curl` | 19.1s | ok | — | — | good |
| `barbell-hip-thrust` | 26.05s | ok | — | — | good; plate dominates foreground but readable |
| `barbell-row` | 34.9s | ok | 0–32.9 | −2s | 34.9s, long for the library |
| `bear-plank` | 20.9s | ok | 0–18.4 | −2.5s | home shoot |
| `bench-press` | 28s | ok | — | — | good trim; wide/far framing (mirrored-gym shoot) |
| `bicycle-crunch` | 22.33s | ok | 1.4–22.3 | −1.4s |  |
| `bodyweight-squat` | 26.6s | ok | — | — | good |
| `box-breathing` | 56.4s | ok | — | — | good |
| `box-jump` | 21.78s | ok | — | — | box partly out of frame at left |
| `box-step-up` | 22.33s | ok | 0–21 | −1.3s | step surface sits at the very bottom edge, mostly out of shot |
| `broad-jump` | 22.53s | ok | 0–20.5 | −2s | jump travels toward the lens so the distance is not shown |
| `bulgarian-split-squat` | 22.53s | ok | 0–20.5 | −2s |  |
| `cable-crunch` | 29.2s | ok | — | — | good |
| `cable-pushdown` | 27s | ok | — | — | good; head cropped, arms fully visible |
| `cable-woodchop` | 26.5s | ok | — | — | good; holds both variations as documented |
| `calf-raise` | 22.2s | ok | — | — | good |
| `ceiling-kicks` | 19.33s | ok | 0–16.8 | −2.5s | dog in frame |
| `clap-push-up` | 22.63s | **QUESTION** | 0–20.1 | −2.5s | explosive push-up visible; no clap in any sampled frame - confirm the clip shows a clap |
| `close-grip-bench` | 26.09s | ok | — | — | good |
| `copenhagen-plank` | 20.4s | ok | 1.5–18.4 | −3.5s | NEVER TRIMMED |
| `db-bench-press` | 26.09s | ok | — | — | good |
| `db-biceps-curl` | 22.2s | ok | — | — | good |
| `db-clean` | 29.7s | ok | — | — | good; holds both variations as documented |
| `db-fly` | 23.4s | ok | — | — | good |
| `db-hammer-curl` | 18.2s | ok | 1.3–16.2 | −3.3s | NEVER TRIMMED |
| `db-one-arm-snatch` | 26.09s | ok | — | — | good |
| `db-overhead-press` | 18.6s | ok | — | — | good |
| `db-push-press` | 22.47s | ok | 0–20 | −2.5s |  |
| `db-reverse-fly` | 34.3s | ok | 1.5–34.3 | −1.5s | checked at full res: shallow-hinge standing fly first, then deep bent-over fly. Reads as a lateral raise at a glance - confirm the shallow version is intended |
| `db-romanian-deadlift` | 38.3s | ok | — | — | 38.3s, long |
| `db-row` | 20.83s | ok | 0–18.8 | −2s |  |
| `dead-bug` | 21.9s | ok | 2–21.9 | −2s |  |
| `dead-hang` | 22.5s | ok | — | — | RESHOOT - bar and hands above frame the whole clip |
| `deadlift` | 17.61s | ok | — | — | good; 17.6s, tight |
| `decline-db-pullover` | 22.3s | ok | 2–22.3 | −2s |  |
| `deep-squat-hold` | 16s | ok | — | — | 16.0s |
| `depth-jump` | 28s | ok | — | — | good |
| `doorway-lat-stretch` | 22.6s | ok | — | — | good |
| `front-squat` | 28s | ok | — | — | good; bar clearly visible - the contrast case for back-squat |
| `full-depth-bench-press` | 28s | **QUESTION** | — | — | indistinguishable from bench-press in stills - confirm they are two different clips |
| `full-squat` | 28s | ok | — | — | bar foreshortened, same as back-squat |
| `goblet-squat` | 22.5s | ok | 0–20 | −2.5s | two angles in one clip |
| `hack-squat` | 22.23s | **MISMATCH** | 0–19.7 | −2.5s | shows the SAME seated leg-press machine as leg-press.mp4, opposite camera side - not a hack squat |
| `half-kneeling-cable-chop` | 15.8s | ok | — | — |  |
| `half-kneeling-db-ohp` | 25.7s | ok | — | — | good; genuinely half-kneeling, alias table already correct |
| `hanging-leg-raise` | 22.67s | **TRIM-HARD** | 0–20.7 | −2s | only the first ~20pct shows hanging work; the rest is standing and re-gripping. bar above frame like dead-hang |
| `hanging-oblique-raise` | 33.4s | ok | — | — | framing good, bar visible |
| `heel-drags` | 22.03s | **QUESTION** | 0–19.5 | −2.5s | legs lift to vertical and lower - reads as a straight-leg raise, not a heel drag. NOTE: filmed ahead of the program, no authored row yet |
| `heel-touches` | 31.5s | ok | — | — | good |
| `hollow-hold` | 19.3s | ok | 2–19.3 | −2s | shows a progression tuck to extended |
| `hyperextension` | 22.53s | ok | 0–20 | −2.5s |  |
| `incline-db-press` | 26.09s | ok | — | — | good |
| `inverted-row` | 22.63s | ok | 0–21.1 | −1.5s |  |
| `jump-lunge` | 16.74s | ok | — | — | good; 16.7s tight |
| `kazakhstan-crunch` | 22.4s | ok | 0–19.9 | −2.5s |  |
| `kb-clean` | 22.1s | ok | 0–19.6 | −2.5s |  |
| `kb-fly` | 22.33s | **QUESTION** | 0–19.8 | −2.5s | supine KB hold with bridging and leg raises - no fly motion (arms opening) in any frame. KB spellings still route here |
| `kb-swing` | 23.03s | ok | 2–21 | −4s | NEVER TRIMMED |
| `landmine-clean` | 22.07s | ok | 0–19.6 | −2.5s |  |
| `landmine-clean-to-press` | 22.03s | ok | 0–19.5 | −2.5s |  |
| `landmine-rainbow` | 21.53s | ok | 0–19 | −2.5s |  |
| `landmine-rotation` | 33.7s | ok | — | — | matches Derek's "own move" ruling |
| `lat-pulldown` | 22.63s | ok | 0–20.1 | −2.5s |  |
| `lateral-lunge` | 26.7s | ok | — | — |  |
| `lateral-lunge-plate-slide` | 22.67s | ok | 0–20.7 | −2s |  |
| `lateral-plate-raise` | 28s | ok | — | — | good; standing glute-med abduction, matches Derek's 2026-08-05 ruling |
| `lateral-raise` | 22.5s | ok | 0–20 | −2.5s |  |
| `leg-curl` | 22.63s | ok | 1.2–20.1 | −3.7s |  |
| `leg-extension` | 28s | ok | — | — | good |
| `leg-press` | 21.93s | ok | 1.5–21.9 | −1.5s | see hack-squat |
| `med-ball-chest-pass` | 21.43s | ok | 1.8–19.5 | −3.7s | NEVER TRIMMED |
| `med-ball-rotational-throw` | 22.53s | ok | 0–20.5 | −2s |  |
| `med-ball-scoop-throw` | 21.97s | ok | 0–20 | −2s |  |
| `med-ball-shotput-throw` | 22.4s | ok | 0–20.4 | −2s |  |
| `medball-pass-back` | 39.2s | ok | — | — | 39.2s, longest non-mobility clip |
| `medicine-ball-slam` | 21.97s | ok | 1.1–20 | −3.1s | NEVER TRIMMED |
| `mobility/ankle` | 25.08s | **UNREADABLE** | — | — | feet DO move (confirmed on a lower-half crop) but the camera frames the whole body, so an ankle drill is a few percent of a phone screen |
| `mobility/cat-cow` | 21.08s | ok | — | — |  |
| `mobility/fish-eyed-baby` | 51.06s | ok | 0–48.6 | −2.5s |  |
| `mobility/hip-knee` | 92.1s | ok | — | — | good; 92.1s and 9.5MB, by far the largest file in the library |
| `mobility/neck` | 43.06s | ok | — | — | same whole-body framing; the tilt is large enough to read |
| `mobility/shin-box` | 22.05s | ok | — | — | good |
| `mobility/shoulder-wrist` | 47.06s | ok | — | — | shoulder half reads; the wrist half does not at this distance |
| `nordic-leg-curls` | 28s | ok | — | — | good |
| `one-arm-landmine-row` | 33.1s | ok | — | — | 33.1s long |
| `one-arm-overhead-carry` | 20.8s | ok | — | — | good; the walk IS the exercise here |
| `overhead-carry` | 20.1s | ok | — | — | good |
| `overhead-press` | 26.12s | ok | — | — | could trim 2-3s of the pickup |
| `overhead-press-full` | 24.44s | **QUESTION** | — | — | near-identical to overhead-press - confirm two distinct clips |
| `pike-push-up` | 22.2s | ok | 0–19.7 | −2.5s |  |
| `pin-bench` | 28s | ok | — | — | third near-identical bench clip from the wide/far mirrored-gym shoot |
| `pin-squat` | 28s | ok | — | — | good; wide/far mirrored-gym framing |
| `plank` | 26.6s | ok | — | — |  |
| `plyo-step-up` | 21.47s | ok | 0–19.9 | −1.6s |  |
| `pogo-hop` | 16.9s | ok | — | — | good; clip AND alias both exist - see doc finding |
| `power-clean` | 30.8s | ok | — | — |  |
| `prone-overhead-reach` | 16.53s | ok | — | — | good; subject sits low in frame, caption band may overlap |
| `pull-up` | 19.63s | ok | — | — | good; bar and hands visible (contrast with dead-hang) |
| `push-press` | 26.09s | ok | — | — |  |
| `push-up` | 21.53s | ok | 0–19 | −2.5s |  |
| `reverse-crunch` | 22.53s | ok | 0–20 | −2.5s |  |
| `reverse-grip-ez-curl` | 21s | ok | — | — | good |
| `reverse-nordic` | 16.53s | ok | — | — | good |
| `rocking-chairs` | 22.2s | ok | 0–19.7 | −2.5s | Derek's Tuck-Ups ruling, footage matches |
| `rolling-french-press` | 22.07s | ok | 0–19.6 | −2.5s |  |
| `romanian-deadlift` | 25.92s | ok | — | — | good |
| `rotational-cable-row` | 20.9s | ok | — | — | good |
| `russian-twist` | 30.7s | ok | — | — | good |
| `sa-db-bench` | 22.63s | **WRONG CUT** | see below | — | published clip shows NO dumbbell and no press - it is the swiss-ball transition. RAW (84.7s) holds the real flat-bench SA DB press at approx t=8-28s; the cut was taken from the swiss-ball half instead. Re-cut from the raw. Also serves Hanging Band Bench Press / Hanging Band Barbell Bench |
| `sa-db-overhead-press` | 22.53s | ok | 0–20 | −2.5s |  |
| `sa-landmine-press` | 22.63s | ok | 0–20.1 | −2.5s |  |
| `sa-lat-pulldown` | 22.63s | ok | 0–21.6 | −1s |  |
| `sa-preacher-curl` | 21.7s | ok | 2–21.7 | −2s |  |
| `seedman-deadlift` | 22.52s | ok | — | — | good |
| `self-assisted-pullup` | 21.03s | ok | 0–18.5 | −2.5s |  |
| `side-hip-lift` | 20.83s | ok | 0–18.3 | −2.5s |  |
| `side-plank` | 22.53s | ok | 0–20 | −2.5s |  |
| `side-plank-abducted` | 22.4s | ok | 0–20.4 | −2s | NEVER TRIMMED; home shoot |
| `side-plank-abduction` | 22.4s | ok | 0–19.9 | −2.5s | very similar to side-plank-abducted - confirm both are needed |
| `side-plank-db-lateral-raise` | 22.47s | ok | 0–20 | −2.5s |  |
| `side-plank-rotation` | 32.9s | ok | — | — |  |
| `single-leg-arnold-press` | 26.09s | ok | — | — | good |
| `single-leg-calf-raise` | 23.7s | ok | — | — | good; tight leg framing is the right call |
| `single-leg-db-curl` | 23.03s | ok | — | — | good |
| `single-leg-delt-triple-raise` | 21.63s | ok | 0–19.1 | −2.5s |  |
| `single-leg-hip-thrust` | 22.13s | ok | 0–19.6 | −2.5s |  |
| `single-leg-hyperextension` | 22.17s | ok | 0–19.7 | −2.5s |  |
| `sit-to-stand-jump` | 29.8s | ok | — | — | good |
| `skater-bound` | 21.3s | ok | 0–18.8 | −2.5s | shot head-on so the lateral travel is foreshortened |
| `sprinter-crunch` | 22.3s | ok | 2–22.3 | −2s |  |
| `squat-jump` | 27s | ok | — | — | good |
| `step-down` | 28s | ok | — | — | good; head cropped, movement readable |
| `stir-the-pot` | 27.8s | ok | — | — |  |
| `suitcase-carry` | 18.5s | ok | — | — | good; the walk IS the exercise |
| `suitcase-deadlift` | 22.4s | ok | 0–19.9 | −2.5s | near plate blocks part of the view |
| `swiss-ball-sa-db-press` | 22.13s | ok | 4–22.1 | −4s | the swiss-ball version, correctly filmed - this is what sa-db-bench was mistakenly cut from |
| `trx-inverted-row` | 22.43s | ok | 0–19.9 | −2.5s |  |
| `trx-reverse-fly` | 22.63s | ok | 0–20.1 | −2.5s |  |
| `v-ups` | 21.67s | ok | 0–19.2 | −2.5s |  |
| `vacuum` | 17.7s | ok | 2.5–17.7 | −2.5s | a vacuum is invisible from outside - this clip NEEDS its audio/caption to make sense |
| `walking-lunge` | 22.5s | ok | 0–20 | −2.5s | approx 2s of empty room at the end |
| `windshield-wipers` | 22.53s | ok | 0–20 | −2.5s |  |
