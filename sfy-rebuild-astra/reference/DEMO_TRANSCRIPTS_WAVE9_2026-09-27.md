# Demo transcripts — wave 9 (2026-09-27)

Twenty new raws in `exercise-videos/`, cut and captioned in PR "content(demos): wave 9". This
is the record the captions were built from: **every `.vtt` below is Derek's own speech and nothing else**.
When #110 merges, fold this into `DEMO_TRANSCRIPTS_2026-09-25.md` (kept separate here so the two
open PRs don't conflict on one file).

## How these were cut (same rules as #116)

- **In-point:** the first coaching word after the name. No clip announces its name.
- **Out-point:** where the demonstration ends, before the walk back to the phone. Silent reps after the talking stops are kept. Every first and last frame was checked by eye.
- **No spoken word is cut at either end.** Verified by re-transcribing every output.
- **Other voices.** A child is audible off-camera on 11 of the 20 raws. Outside the demonstration, the cut leaves them out. Inside it, the audio is **muted** over that span (audio only, video untouched, A/V in sync), the same treatment as the `power-clean` misspeak. Every output was then re-transcribed with speaker labels, and **none has a second voice left in it**.
- Encode: h264 CRF 28, 406×720, 30 fps, AAC stereo 48 kHz 96k, faststart (the library standard).

## How the captions were made

- **Text:** Gemini 2.5 Flash verbatim transcript of the raw, only the cues between the in and out points. Name cue, muted spans, other voices and filler ("uh", "no", "stop") are removed.
- **Timing:** local Whisper (`whisper-base.en`, word timestamps) on the *published* clip. Each caption is aligned to it word by word. Gemini's own timestamps drifted by up to 11 s on long clips, which TODO.md already warns about, so they're used only to choose the text.
- Cues are about 10 words or fewer, never overlap, and show for at least 1.2 s.

## Caption wording: confirmed by Derek (2026-09-28)

Six lines were best guesses when this was first written. Derek's answers:

- `b-stance-hip-thrust`: "Hip-width apart" ✔
- `bent-knee-inverted-row`: "so that your weight's taken more in your legs" ✔
- `swiss-ball-sa-db-press`: "Sit on an exercise ball" ✔
- `pogo-hop`: "a little **room** over your head" (the transcribers all heard "roof")
- `air-bench`: "Put your back **against** the wall"
- `snap-down`: "**Have the intent of** cocking your hips as hard as possible" (no transcriber got this)

## Per clip

### `air-bench` (new)

Raw `exercise-videos/air-bench.mp4` · in 3.6s · out 18.5s · **14.9s**

```
00:00  Put your back against the wall.
00:02  Walk your feet out in front of you
00:03  so that when you drop down,
00:04  and your knees are 90 degrees,
00:06  your heels are directly under your knees.
00:08  Keep good posture.
00:09  Sit against the wall and hold for time.
```

### `archer-push-up` (new)

Raw `exercise-videos/archer-push-up.mp4` · in 2.8s · out 19.8s · **17.0s**

```
00:00  Put your hands extra wide in a push-up form.
00:04  Lower yourself to one side
00:05  while keeping the other arm straight.
00:08  Come up to the center
00:09  and then go to the other side.
```

### `b-stance-hip-thrust` (new)

Raw `exercise-videos/b-stance-hip-thrust.mp4` · in 3s · out 47.5s · **44.5s**

```
00:00  This is a slightly harder variation than a body weight hip thrust.
00:03  Plant your feet as you would a regular hip thrust.
00:06  Hip-width apart, out from your body.
00:08  Shoulder blades are on the edge of a piece of furniture.
00:11  Now I'm going
00:12  to take the leg that I'm not trying to isolate.
00:17  I'm going to slide it forward one foot length.
00:19  A little past the toes of my working leg.
00:21  So both feet are on the ground.
00:23  One leg is just about a foot farther forward than the other.
00:25  Go down as normal.
00:27  Tuck your hips,
00:27  thrust as high as you can, squeeze and down.
00:30  Squeeze and down.
00:33  Keep your chin tucked and your hips tucked,
00:35  squeeze your glutes.
00:36  And then when you're done,
00:37  bring that foot back, move this foot forward.
00:39  Repeat on the other leg.
```

### `bent-knee-inverted-row` (new)

Raw `exercise-videos/bent-knee-inverted-row.mp4` · in 5.3s · out 28.6s · **23.3s** · muted (raw time) 26.7–28.6s

```
00:00  Grab a bar or
00:01  suspension trainer that you can hang from.
00:06  Walk your feet forward
00:07  just far enough for your knees to be bent
00:09  so that your weight's taken more in your legs.
00:12  Lower yourself down,
00:14  big chest on the way up, squeeze
00:15  at the top by pinching your shoulder blades.
```

### `chair-squat` (new)

Raw `exercise-videos/chair-squat.mp4` · in 2.5s · out 26.6s · **24.1s**

```
00:00  Stand in front of a chair.
00:01  Good posture, feet shoulder width apart and parallel.
00:04  Reach your hips back, come down to the chair,
00:07  touch it gently,
00:08  stand all the way up, squeeze your glutes.
00:11  Repeat.
00:13  Control the down stroke.
00:15  Stand up with some force.
```

### `contralateral-arnold-press` (new)

Raw `exercise-videos/contralateral-arnold-press.mp4` · in 6.2s · out 33.8s · **27.6s**

```
00:00  Contralateral means opposite side.
00:02  So, we're going to stand on one leg,
00:04  foot flexed.
00:05  Bring the weight in front of us, front racked,
00:07  palm facing in.
00:09  On the opposite side.
00:11  So, I'm standing on my right leg,
00:12  I'm pressing with my left arm.
00:14  You go around and up,
00:15  just like a standard Arnold press,
00:17  down and in.
00:18  Around and up.
00:20  Down and in.
00:22  Repeat reps on both sides.
```

### `contralateral-bicep-curl` (new)

Raw `exercise-videos/contralateral-bicep-curl.mp4` · in 3.9s · out 25.6s · **21.7s**

```
00:00  Contralateral means opposite side.
00:02  So if I'm going to stand on my right foot,
00:03  I'll be curling with my left arm.
00:05  With good posture, turn my palm up.
00:08  Bring the weight to my shoulder.
00:10  Return to start, pause,
00:12  repeat.
00:14  Complete reps on both sides of your body.
```

### `decline-push-up` (new)

Raw `exercise-videos/decline-push-up.mp4` · in 3.2s · out 24.8s · **21.6s**

```
00:00  Place your hands on the floor near a piece of furniture like a sofa or bed.
00:04  Walk your feet up onto the furniture
00:06  so they're higher than your head.
00:08  With good posture, braced core,
00:10  lower yourself to the ground, push up.
00:13  As you go down, your chest should jut out.
00:16  Your shoulder blades should draw together.
```

### `elevated-push-up` (new)

Raw `exercise-videos/elevated-push-up.mp4` · in 2s · out 27.3s · **25.3s** · muted (raw time) 18.8–20.3s

```
00:00  Put your hands on an elevated surface,
00:01  like the edge of a bed
00:02  or a counter top.
00:03  Get your body walked back until
00:05  it's a straight line.
00:06  Core is braced, so our lower back doesn't sag.
00:09  Shoulders back.
00:11  Drive your chest towards the surface
00:13  as you go down.
00:14  Return to neutral as you come up.
00:16  Ideally, the edge of the surface
00:19  will come to your mid chest.
00:20  Not up to your neck or higher.
```

### `feet-elevated-inverted-row` (new)

Raw `exercise-videos/feet-elevated-inverted-row.mp4` · in 4.9s · out 27.5s · **22.6s** · muted (raw time) 20.6–27.5s

```
00:00  Grab a bar you can hang from.
00:02  Put something your feet could go up on
00:04  to elevate your legs and put
00:06  more resistance into your arms.
00:08  Now with good posture,
00:09  keep your body in a straight line.
00:11  Bring your chest up towards the bar,
00:14  lower down.
```

### `glute-marches` (new)

Raw `exercise-videos/glute-marches.mp4` · in 3.4s · out 20.4s · **17.0s**

```
00:00  Lie on your back, feet planted shoulder width,
00:02  a foot or two from your hips.
00:04  Tuck your hips, thrust up.
00:06  Hold the contraction in your glutes without arching your back.
00:09  Lift your right foot,
00:10  lift your left foot.
00:12  Lift your right foot,
00:13  lift your left foot.
00:14  Don't let your hips rock side to side.
```

### `hamstring-slide` (new)

Raw `exercise-videos/hamstring-slide.mp4` · in 3.5s · out 55.4s · **51.9s**

```
00:00  Lie on a smooth surface
00:02  with something to slide your feet on.
00:04  You can have a polished wood floor
00:06  and use a towel under your feet.
00:08  Or if you're on carpet,
00:09  you can put something like furniture sliders under your feet.
00:11  Lie on your back.
00:14  Slide your feet out.
00:16  And then curl them in,
00:19  contract those hamstrings to come out.
00:21  Curl them in, reach out.
00:23  To make this more difficult, you can
00:26  curl in, bridge up, hold those glutes.
00:29  Go down slow, curl in.
00:32  Bridge up, down slow.
00:37  Curl in, bridge up.
00:39  Down slow.
00:41  To make it the most difficult,
00:43  you would bridge up as you curl, lower down.
00:46  Bridge up and down.
00:49  This is very challenging on your hamstrings.
```

### `squat-jump` (replaces existing clip)

Raw `exercise-videos/jump-squat.mp4` · in 2.8s · out 15s · **12.2s** · #116 does not touch it

```
00:00  Stand with good posture.
00:03  Drop down to a squat.
00:05  Jump for height.
00:06  Land softly.
00:07  Repeat.
00:08  Jump for height.
```

### `pogo-hop` (replaces existing clip)

Raw `exercise-videos/pogo-hops.mp4` · in 2.7s · out 22.6s · **19.9s** · **#116 also re-cuts this file**

```
00:00  Stand somewhere where
00:01  you're comfortable jumping and you have a little
00:02  room over your head.
00:04  Keeping your knees pretty stiff,
00:05  start bouncing.
00:07  Build up to your maximum
00:08  height bounce
00:09  with very little bend in the knees.
00:13  You can add your arms for momentum
00:16  and more hang time.
```

### `pike-push-up` (replaces existing clip)

Raw `exercise-videos/PXL_20260927_195045225.mp4` · in 3.2s · out 30.6s · **27.4s** · **#116 also re-cuts this file**

```
00:00  Position yourself in a downward dog position.
00:03  So your body makes the shape of an A-frame
00:06  with your face pointed at your toes.
00:08  Bend your elbows,
00:09  bring the top of your head towards the ground,
00:11  and then push up so that your chest goes towards your knees,
00:14  as if you're pushing the ground behind your head.
00:19  This simulates an overhead press using your body weight as resistance.
```

### `rebounder` (new)

Raw `exercise-videos/rebounder.mp4` · in 2.6s · out 29s · **26.4s**

```
00:00  Stand on a small rebounder,
00:02  making sure if you struggle with balance to be nearby something
00:05  you can steady yourself on and then bounce.
00:08  As you get more comfortable,
00:10  try and move around.
00:12  Try and shift your position or cross your feet or do whatever
00:15  you can to make it a little bit more engaging
00:18  for your balance and coordination.
00:20  But at first, if this is challenging,
00:22  keep your hand right where you need to stay safe and steady.
```

### `single-leg-rdl` (new)

Raw `exercise-videos/single-leg-rdl.mp4` · in 3s · out 26.8s · **23.8s**

```
00:00  Stand with good posture.
00:02  One leg up.
00:03  Reach this foot back, keeping your knee pretty straight.
00:07  Pause.
00:09  Return to standing, raise the knee.
00:11  From the side,
00:12  good posture.
00:13  I'm reaching my hips back, keeping my spine straight.
00:16  Pause when I feel a stretch.
00:18  Drive my hip forward, raise the knee.
```

### `snap-down` (new)

Raw `exercise-videos/snap-down.mp4` · in 2.3s · out 25.6s · **23.3s** · muted (raw time) 10.5–11.2s, 13.3–16.3s

```
00:00  Stand.
00:01  Feet shoulder width and parallel.
00:03  Explosively drive your hips back
00:04  as if you were going to broad jump.
00:06  Hold at the bottom.
00:08  Pause, return to standing.
00:14  Have the intent of cocking your hips as hard as possible
00:17  to really get your muscle power working in those hip flexors.
```

### `split-squat-iso-hold` (new)

Raw `exercise-videos/split-squat-iso-hold.mp4` · in 3.3s · out 18.7s · **15.4s**

```
00:00  Position your feet.
00:01  Long wide stance, up on your back toe.
00:06  Drop down until both knees are at 90 degrees,
00:09  torso's at 45.
00:10  Hold for time.
```

### `swiss-ball-sa-db-press` (replaces existing clip)

Raw `exercise-videos/swiss-ball-sa-bench-press.mp4` · in 6.2s · out 28.6s · **22.4s** · #116 does not touch it

```
00:00  Sit on an exercise ball holding one dumbbell.
00:02  Roll forward until your shoulder blades are supported by the ball.
00:06  Lift your hips up, so your body's straight and tight.
00:09  Bring the weight out, press up.
00:12  Big chest on the down stroke, pause, and press up.
00:16  Keep your whole body tight to avoid excess movement.
```
