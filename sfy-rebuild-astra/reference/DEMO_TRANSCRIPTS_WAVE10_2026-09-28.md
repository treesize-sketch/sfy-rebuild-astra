# Demo transcripts — wave 10 (2026-09-28)

Five clips in PR "content(demos): wave 10". Stacked on #136 (`content/demos-library-fixes-2026-09-28`, top of the wave 9 stack); when the stack merges, fold this into the main transcripts file. Every `.vtt` below is Derek's own speech and nothing else.

## How these were cut (same rules as wave 9)

- **In-point:** the first coaching word after the name. No clip announces its name.
- **Out-point:** where the demonstration ends, before getting up or walking to the phone. First and last frames checked by eye.
- **No spoken word is cut at either end.** Verified by re-transcribing every output.
- **knee-push-up** is the regression segment at the end of the `push-up.mp4` raw, so the bottom push rung opens on the knee version instead of the full push-up.
- Encode: h264 CRF 28, 406×720, 30 fps, AAC stereo 48 kHz 96k, faststart (the library standard).

## How the captions were made (differs from wave 9)

- Transcribed offline with Whisper medium.en (sherpa-onnx) plus Silero VAD, on the raw for wording and again on the **published** clip for timing. Wave 9's Gemini + whisper-base.en pipeline wasn't available in this session.
- Timing is per speech segment, split into lines of 10 words or fewer in proportion to their length. Cues never overlap and show for at least 1.2 s.
- **Second voices:** the transcriber found no speech other than Derek's inside any cut. That is a transcription check, not a speaker-labelled one like wave 9's, so a quiet background voice could still be present. Worth one listen per clip.

## Caption wording: confirmed by Derek (2026-09-28)

Four lines were best guesses when this was first written. Derek confirmed all four, and chose "your" over the verbatim "our" on the plank walkout.

- `bird-dog`: "or your body **tip**" ✔
- `bodyweight-good-morning`: "Stand **with** your feet hip-width apart" ✔
- `bodyweight-good-morning`: "**Reach** back, pause, drive forward" ✔ (the unintelligible word after "forward" stays out of the caption; audio untouched)
- `prone-y-t-raise`: "straight **out to** the sides" ✔
- `plank-walkout`: "so that **your** lower back" (Derek's call; he says "our")

## Per clip

### `bird-dog` (new)

Raw `exercise-videos/bird-dog.mp4` · in 4.85s · out 26.7s · **21.9s**

```
00:00  Hands and knees.
00:01  Straight posture.
00:02  Hips tucked, core braced.
00:05  Raise your opposite arm and leg
00:06  without letting your back arch
00:08  or your body tip.
00:10  Bring it back, switch sides.
00:12  Avoid rocking side to side,
00:15  twisting, or arching your back.
```

### `bodyweight-good-morning` (new)

Raw `exercise-videos/bodyweight-goodmorning.mp4` · in 4.35s · out 34.4s · **30.0s**

```
00:00  Stand with your feet hip-width apart, parallel.
00:03  Good posture.
00:04  Drive your hips back as far as you can,
00:07  keeping your spine straight.
00:09  Letting your chest come down.
00:11  Now pull from the back of your legs,
00:13  push your hips forward to return to standing.
00:16  Make sure you feel this
00:17  in the back of your legs.
00:18  Not in your small of your back.
00:23  Reach back, pause, drive forward.
```

### `knee-push-up` (new, cut from the push-up raw)

Raw `exercise-videos/push-up.mp4` · in 17.45s · out 27.0s · **9.6s**

```
00:00  To regress, drop to your knees.
00:02  Lower down.
```

### `plank-walkout` (new)

Raw `exercise-videos/plank-walkout.mp4` · in 4.2s · out 28.5s · **24.3s**

```
00:00  Start in a high plank, straight arms.
00:02  Keeping your hips tucked
00:03  so that your lower back doesn't arch.
00:07  Walk forward as far as you can.
00:10  Walk back.
00:11  So your hands are under your shoulders.
00:13  Keeping your abs engaged the whole time.
00:16  If this is too challenging,
00:18  regress by going from your knees.
```

### `prone-y-t-raise` (new)

Raw `exercise-videos/prone-y-t-raise.mp4` · in 5.95s · out 28.7s · **22.8s**

```
00:00  Lie on the mat, forehead on the ground.
00:02  Put your arms out in a Y shape.
00:05  Raise up overhead,
00:06  back to the ground.
00:11  For the T,
00:12  bring your arms palms down,
00:13  straight out to the sides.
00:15  Arms up. And down.
```

