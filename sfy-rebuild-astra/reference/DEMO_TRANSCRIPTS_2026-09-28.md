# Demo clip transcripts: whole library, captioned (2026-09-28)

What every one of the 165 demo clips says **once #109, #116, #133 and this PR have all merged**, which is
also exactly what its caption file shows. **Supersedes `DEMO_TRANSCRIPTS_2026-09-25.md`** (on #110), which
predates the name trims below. This file must be regenerated whenever a clip's audio changes.

Each entry is tagged with where its audio comes from: `wave 9 (#133)`, `re-cut here`, `#116`, `#109`, or `unchanged`.
The timestamp on each line is when the caption appears.

## What this PR changed

**61 clips no longer announce the exercise name** (Derek, 2026-09-23: *"it will be listed in the workout right where they click it"*).
Each was re-cut **from its raw**, the same way #116 was: start just after the last name word, end point untouched.
Verified by audio: for every clip, the new file matches the old one from the cut point onward (correlation ≥ 0.98, within 50 ms, same length).
- 6 Derek approved in his transcript read that never reached a PR: `landmine-rotation`, `overhead-carry`, `overhead-press`, `reverse-grip-ez-curl`, `seedman-deadlift`, `side-plank`
- 2 that #116 cut inside the name cue: `ab-wheel-rollout`, `single-leg-hyperextension`
- 53 that still opened on a name or name fragment and were never in scope before

**145 caption files** for every clip not in wave 9 (#133 carries the other 20). Every clip in the library now shows Derek's own words.

## How the captions were made

- **Text:** Gemini 2.5 Flash, verbatim, on the final clip, with **speaker labels** (only the coach's voice is captioned), and filler / rep counts dropped.
- **Derek's own transcript corrections from rounds 1–4 are applied:** weight up, Cervical spine, Lie on your side, propped, approach, forearm, drive your chest forward, Weight can be added.
- **Corrected in this pass** (each checked against a second transcriber or #116's cut list): Stand with your feet (power-clean), Step forward (walking-lunge), Pad in the middle (barbell-hip-thrust), Walk up to the bar (front-squat), Bench at about 35 degrees (incline-db-press), Grip the bar wide (full-squat), Use a single handle (sa-lat-pulldown), rotate at your waist (half-kneeling-cable-chop), and "lat pulldown" everywhere the transcribers wrote "lap".
- **Timing:** local Whisper word timestamps on the same clip, aligned word by word. Ten clips' timestamps from Whisper's own chunker ran past the clip's end; those were re-run in manual windows.

## ✅ Derek's read: complete (2026-09-30)

Derek read every clip. All 39 lines flagged below passed as written. Separately, he made **29 corrections in 27 clips**, which are applied to the `.vtt` files and to the per-clip text below:

- Mishearings: on the descent (bench-press), Pause, stand (back-squat), pads for the shoulders (calf-raise), shoulder and lat (doorway-lat-stretch), pole (dead-hang), big chest (front-squat), Drive ×2 (hyperextension), Uncrossed leg (kazakhstan-crunch), Lie face down (leg-curl), stand facing the wall (med-ball-shotput-throw), fixed object (nordic-leg-curls), straight spine (pin-squat), for reps (side-plank-abduction), turned (sa-preacher-curl), EZ bar (reverse-grip-ez-curl), This is a power exercise (sit-to-stand-jump), with a straight knee (single-leg-calf-raise), in the hand on the side (step-down)
- Missing words: knees to your chest (hollow-hold), Lower to your shoulder (landmine-clean-to-press), relax at the bottom (pull-up), Step to the side (skater-bound)
- Derek's wording: **Bana means** up with two, down with one (bana-leg-curl). These words are not spoken; the caption stands alone so the opening makes sense after the name trim. Arms above your **chest** (db-fly). Feet parallel hip width, with the stray "Hip" dropped (deadlift). No bending, **good posture** (one-arm-overhead-carry).
- `overhead-press-full`: the caption for the spoken self-correction "about shoulder width and a third" is **removed**, and the next cue reads "about shoulder width and a quarter." The audio is untouched, so the caption is silent for about 1.3 s while the corrected-away words play.

## ⚠️ For Derek: 39 caption lines where the two transcribers disagreed

These are the lines most likely to hold a mishearing. Most are short cues one transcriber missed ("Press.", "Down"), and the text comes from the transcriber that heard it.

- `band-lat-pulldown` @ 4.1s: Drive your elbows down, drive your chest up.
- `barbell-curl` @ 3.7s: braced core
- `bicycle-crunch` @ 0.7s: Lie on your back.
- `bodyweight-squat` @ 18s: Down
- `bodyweight-squat` @ 20s: down
- `bodyweight-squat` @ 22.1s: down
- `box-breathing` @ 27.2s: Exhale for a count of four.
- `box-breathing` @ 47s: Hold, two, three, four.
- `broad-jump` @ 21.6s: stand with some tension,
- `bulgarian-split-squat` @ 4.7s: Hip square.
- `cable-crunch` @ 0.7s: Grab cable with a rope attachment.
- `clap-push-up` @ 20.2s: Next regression.
- `close-grip-bench` @ 21.1s: Press.
- `db-bench-press` @ 5.8s: Hands out.
- `db-biceps-curl` @ 9.6s: Up, squeeze.
- `db-push-press` @ 1.7s: Drop your knees into a quarter of a squat.
- `full-squat` @ 0s: Grip the bar wide
- `full-squat` @ 3.9s: Perfect posture, brace core.
- `half-kneeling-cable-chop` @ 6.4s: pull up and across, rotate at your waist.
- `landmine-clean` @ 4.6s: Pull up,
- `landmine-rotation` @ 20s: Toss and catch it rhythmically, pulling and twisting your hips.
- `lat-pulldown` @ 7s: Return start.
- `lateral-lunge` @ 3.3s: sink deep.
- `mobility/fish-eyed-baby` @ 1.7s: hands stacked.
- `mobility/fish-eyed-baby` @ 26s: Lie on your side,
- `mobility/shoulder-wrist` @ 10.1s: Crisscross.
- `overhead-press` @ 19.8s: Down slow.
- `power-clean` @ 0.1s: Stand with your feet,
- `push-up` @ 9s: And press.
- `push-up` @ 13.6s: To regress,
- `reverse-grip-ez-curl` @ 3.8s: palm shoulder width
- `reverse-nordic` @ 13.2s: Pause, push your feet into the ground to come back up.
- `reverse-nordic` @ 15.6s: For regression,
- `reverse-nordic` @ 29.2s: you can hook a band to something
- `rolling-french-press` @ 6.7s: Lower the bar to your forehead.
- `sa-landmine-press` @ 12.1s: Press up
- `sit-to-stand-jump` @ 13.1s: you add a jump at the top.
- `trx-reverse-fly` @ 0.7s: Stand holding the handles,
- `walking-lunge` @ 1.3s: all your weight in your front leg.

## Per clip

### `ab-wheel-rollout` · **re-cut here**

*Dropped:* “Ad wheel rollout.” · new length 30.71s (was 31.78s)

```
00:01  You got the ab wheel, kneeling on a pad.
00:04  Hips are tucked
00:05  so that your back does not arch.
00:08  Stay tucked.
00:10  Roll out as far as you're able to,
00:13  lowering the hips.
00:15  Pause, two, three.
00:17  Crunch back to the beginning.
00:19  Don't go so far that you sit back and relax.
00:23  Out.
00:25  Crunch the belly back in.
```

### `air-bench` · wave 9 (#133)

```
00:00  Put your back against the wall.
00:02  Walk your feet out in front of you
00:03  so that when you drop down,
00:04  and your knees are 90 degrees,
00:06  your heels are directly under your knees.
00:08  Keep good posture.
00:09  Sit against the wall and hold for time.
```

### `archer-push-up` · wave 9 (#133)

```
00:00  Put your hands extra wide in a push-up form.
00:04  Lower yourself to one side
00:05  while keeping the other arm straight.
00:08  Come up to the center
00:09  and then go to the other side.
```

### `b-stance-hip-thrust` · wave 9 (#133)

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

### `back-squat` · #116

```
00:00  Wide grip on the bar.
00:02  Place the bar on the upper edge of the scapula.
00:06  Lift the chest, pull the elbows down.
00:09  Tight core, good posture.
00:11  Feet are shoulder width and parallel.
00:14  Drop down as if you're preparing for a high jump.
00:18  As if you're going to jump for height.
00:21  Pause at a natural depth where you feel strong,
00:24  stable and explosive.
00:26  Stand up with force.
00:27  Squeeze your glutes,
00:29  not your back.
00:31  Pause, stand.
```

### `backwards-bear-walk` · #116

```
00:00  Get into a downward dog position.
00:03  Legs straight but soft.
00:05  Arms reaching over your head.
00:08  Walk backwards, keeping your knees straight.
00:11  Push with the hands.
00:13  Step with the ankles.
00:16  Walk forward to return to start.
```

### `bana-leg-curl` · **re-cut here**

*Dropped:* “(fragment Whisper didn't hear)” · new length 21.91s (was 22.5s)

```
00:00  Bana means up with two, down with one.
00:02  Curl up with both legs.
00:05  Go down slow with one leg.
00:08  Up with both legs, down slow with the other leg.
00:15  Alternate which leg each rep.
```

### `band-lat-pulldown` · **re-cut here**

*Dropped:* “Band and lat pull down.” · new length 19.54s (was 22.59s)

```
00:00  Hook the band over something tall.
00:02  Take a half knee.
00:04  Drive your elbows down, drive your chest up.
```

### `band-row` · **re-cut here**

*Dropped:* “Band cable row,” · new length 15.37s (was 22.31s)

```
00:00  Sit with good posture.
00:02  Drive your elbows back.
00:03  Lift your chest.
```

### `banded-hip-thrust` · **re-cut here**

*Dropped:* “Bandit hip thrust.” · new length 32.47s (was 35.3s)

```
00:00  Place the band across your hips.
00:05  You can anchor it in a device like this or using heavy
00:07  dumbbells or something else heavy to attach it to.
00:10  Feet shoulder width.
00:12  Pad in the middle of your back.
00:14  With your ribs down, core tight.
00:16  Thrust up, high as you can.
00:19  And down.
00:20  Squeeze at the top.
```

### `barbell-curl` · #116

```
00:00  Stand with your hands
00:01  shoulder width apart
00:02  feet planted
00:03  braced core
00:04  Keeping your hips slightly back
00:06  curl up to your chest
00:08  down with control.
```

### `barbell-hip-thrust` · #116

```
00:00  Pad in the middle of your back.
00:03  Bar in your hips.
00:05  Feet close,
00:07  thrust as high as you can
00:09  without arching your back.
00:11  Touch the ground,
00:12  squeeze at the top for three seconds.
```

### `barbell-row` · **re-cut here**

*Dropped:* “(fragment Whisper didn't hear)” · new length 33.47s (was 34.9s)

```
00:00  Grab the bar shoulder width.
00:02  You can do overhand or underhand.
00:03  I prefer an underhand grip.
00:05  Either one is fine.
00:07  Feet are shoulder width and parallel.
00:09  I'm going to deadlift the bar all the way up.
00:12  I feel the tension right now hanging from my shoulders.
00:15  I'm going to slowly hinge back with good posture
00:17  until I feel the tension move to my lats.
00:20  And then push your elbows to your hips.
00:22  Squeeze
00:23  all the way down as low as you can
00:25  with good posture.
```

### `bear-plank` · #116

```
00:00  Hands and knees.
00:02  Tuck your toes under.
00:05  Flare your shoulder blades as wide
00:07  as you can get them.
00:08  Rounding your upper back and pushing into your hands.
00:11  Tuck your hips so that your lower back
00:13  rounds instead of arching.
00:15  Squeeze your abdominals, lift your knees
00:17  one inch off the ground,
00:19  hold for time.
```

### `bench-press` · #116

```
00:00  Lie down so your eyes are under the bar.
00:02  Feet planted, glutes tight,
00:05  shoulders roll back, nice strong posture.
00:08  Hands should be about shoulder width plus 20 to 40%.
00:13  Somewhere between pinky on the line
00:16  and middle finger on the line.
00:19  On the descent,
00:22  as you lower, reach your chest for the barbell.
00:27  Pause at a natural strong stopping point,
00:31  a couple inches above the chest.
00:33  And then drive your shoulder blades into the bench
00:36  on the upstroke,
00:37  letting your posture return to neutral.
00:40  Big, big chest on the downstroke, pause.
00:44  Neutral on the upstroke.
```

### `bent-knee-inverted-row` · wave 9 (#133)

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

### `bicycle-crunch` · **re-cut here**

*Dropped:* “Bicycle crunches.” · new length 19.03s (was 22.28s)

```
00:00  Lie on your back.
00:02  Hips tucked.
00:03  Feet up 90 degrees.
00:05  Hands behind your head, elbows wide.
00:08  Bring your opposite knee and elbow together,
00:10  extending the leg.
00:11  And switch.
```

### `bodyweight-squat` · **re-cut here**

*Dropped:* “maximum acceleration.” · new length 26.49s (was 28.18s)

```
00:00  This is a regular squat you can use to develop power.
00:04  Feet parallel, shoulder width, tight posture.
00:07  Sink down with your hips back
00:08  until you feel yourself in a nice powerful position.
00:11  Squat up as fast as you can.
00:13  Sink down with control,
00:15  pause at the bottom.
00:16  Stand up fast.
00:17  Down
00:20  down
00:22  down
```

### `box-breathing` · **re-cut here**

*Dropped:* “Box breathing.” · new length 53.97s (was 56.38s)

```
00:00  A breathing technique used to calm down your nervous system quickly,
00:03  popularized by US special forces.
00:06  Sit in a comfortable position, good posture.
00:09  You can have your eyes open or closed.
00:10  Do everything in a four count.
00:13  So inhale for a slow count of four.
00:18  Hold the inhale for a slow count of four.
00:27  Exhale for a count of four.
00:29  Hold for a count of four.
00:34  In, two, three, four.
00:38  Hold, two, three, four.
00:43  Out, two, three, four.
00:47  Hold, two, three, four.
00:50  You can repeat this for time or for repetitions.
```

### `box-jump` · unchanged

```
00:00  Plant your feet,
00:01  cock your hips back,
00:02  jump on the box,
00:03  stand all the way up, locked out.
00:05  Jump back, catch yourself.
00:09  Jump up.
00:14  Jump back.
00:17  Jump up.
00:17  Up.
00:18  Jump back.
```

### `box-step-up` · #116

```
00:00  Place the foot on the bench.
00:02  Minimal help with the back leg.
00:04  Stand up, raise the knee.
00:06  Return to start.
00:08  Repeat with the same leg.
```

### `broad-jump` · #116

```
00:00  Stand,
00:01  plant your feet,
00:02  cock your hips,
00:03  jump for distance.
00:08  A joint friendly progression.
00:14  This makes it both harder and more gentle on your joints.
00:18  Tie a band at hip height,
00:20  put it around your hips,
00:21  stand with some tension,
00:23  jump maximally.
```

### `bulgarian-split-squat` · #116

```
00:00  All your weight on front foot.
00:02  Back foot has only 15% of weight.
00:04  Hip square.
00:06  Hinge your hips back as you come down,
00:08  keep the back foot light.
00:09  Push with the front leg, stand up.
00:11  Don't arch your back.
00:12  Like that.
00:17  Weight can be added with dumbbells
00:19  or a bar on your shoulders.
```

### `cable-crunch` · unchanged

```
00:00  Grab cable with a rope attachment.
00:02  Kneel on your knees.
00:04  Bring the cable down near your chest.
00:09  And then flex your spine
00:10  to crunch your hands towards your knees.
00:14  Make sure you're not keeping your back flat
00:16  and pulling with your hips.
00:17  You want to actually round your spine
00:19  like you're doing a crunch.
```

### `cable-pushdown` · **re-cut here**

*Dropped:* “Push down.” · new length 26.4s (was 27.02s)

```
00:00  Set the cable in a high position
00:02  with a short bar, grab it
00:03  overhand, close grip. Step back slightly, hips back,
00:07  perfect posture. Bring your elbows tight to your ribs.
00:11  Push down all the way.
00:12  Come up as high as you can without relaxing.
00:15  Pause, two, three, push.
```

### `cable-woodchop` · **re-cut here**

*Dropped:* “Cable wood shop high to low.” · new length 24.5s (was 26.51s)

```
00:00  Stand in a split stance.
00:02  Hips facing slightly away from the cable.
00:06  Reach up and back to grab with two hands.
00:08  Rotate with your hips and feet first.
00:11  Follow through with your arms.
```

### `calf-raise` · #116

```
00:00  Find a step or a ledge.
00:02  Stand up on both feet, knees straight.
00:04  All the way down, all the way up.
00:09  If you're in a gym,
00:10  this can be weighted with a machine that has pads
00:12  for the shoulders or with a bar on a Smith rack.
```

### `ceiling-kicks` · #116

```
00:00  Hands under your hips.
00:02  Hips tucked.
00:03  Head and shoulders up, chin tucked.
00:06  Straight legs.
00:07  Lift the hips.
00:08  Lift the hips.
00:09  Lift the hips.
00:11  Push with your lower abs.
00:14  No swinging your legs.
```

### `chair-squat` · wave 9 (#133)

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

### `clap-push-up` · #116

```
00:00  Push up position,
00:01  tight core.
00:02  Drop to bottom position, pause.
00:05  Launch and clap.
00:06  Regression.
00:11  Plyo push up.
00:12  Drop down,
00:13  try and hop.
00:15  From the knees.
00:20  Next regression.
```

### `close-grip-bench` · **re-cut here**

*Dropped:* “Close grip bench press.” · new length 24.13s (was 26s)

```
00:00  Eyes under the bar,
00:02  heels planted,
00:03  very good posture,
00:05  glutes tight.
00:07  Index finger on the inner line.
00:09  Hands are shoulder width.
00:11  Elbows are in as you come down,
00:14  so that they scrape your ribs.
00:16  Big chest on the down stroke.
00:18  Press.
00:20  Elbows in.
00:21  Press.
```

### `contralateral-arnold-press` · wave 9 (#133)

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

### `contralateral-bicep-curl` · wave 9 (#133)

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

### `copenhagen-plank` · **re-cut here**

*Dropped:* “Copenhagen Plank” · new length 17.18s (was 20.28s)

```
00:00  Get into a side plank
00:01  with your upper leg supported on a bench,
00:04  chair or platform.
00:06  Lift,
00:08  hold for time.
```

### `db-bench-press` · **re-cut here**

*Dropped:* “Double bench press.” · new length 24.67s (was 26s)

```
00:00  Put the weight on your knees.
00:01  As you go back, bring your knee to your shoulder.
00:05  Hands out.
00:07  Press up.
00:08  Big chest on the down stroke.
00:11  Press up.
```

### `db-biceps-curl` · **re-cut here**

*Dropped:* “Dumbbell curl.” · new length 20.28s (was 22.2s)

```
00:00  Grab your two dumbbells.
00:01  Put them both together.
00:03  Up, squeeze.
00:04  Down, slow.
00:07  Can be performed alternating.
00:09  Up, squeeze.
00:10  Also on one foot.
```

### `db-clean` · **re-cut here**

*Dropped:* “Dumbbell clean.” · new length 28.14s (was 29.71s)

```
00:00  Holding two dumbbells.
00:01  Feet are shoulder width.
00:03  Drop down to a half squat.
00:06  Jump up, catch the weights on your shoulders.
00:10  Keep your arms loose the entire time.
00:12  So your body does the work.
00:16  This can be done one-armed as well.
00:20  Hold your arm in between your feet.
00:21  Jump and catch it.
```

### `db-fly` · #116

```
00:00  Lie back on the bench.
00:02  Arms above your chest, palms facing each other.
00:05  Reach out, chest big.
00:07  Pause when you're flush with the bench.
00:10  Squeeze your chest to bring your hands together.
```

### `db-hammer-curl` · **re-cut here**

*Dropped:* “Dumbbell hammer curl.” · new length 15.25s (was 18.18s)

```
00:00  Good posture, neutral grip, palms facing each other.
00:03  Curl up to your shoulder, squeeze.
00:05  Down with control, pause at the bottom.
```

### `db-one-arm-snatch` · unchanged

```
00:00  Feet shoulder width and parallel
00:01  as if you were going to high jump.
00:03  Grab the dumbbell with one hand, hips down, chest up.
00:06  Throw the weight as high as you can.
00:09  Catch it overhead.
00:11  Down, slow and controlled.
00:13  Reset.
00:14  Don't lift the weight, throw the weight.
00:17  Your arm should be loose like a rope.
```

### `db-overhead-press` · **re-cut here**

*Dropped:* “Downbell overhead press.” · new length 16.58s (was 18.6s)

```
00:00  Hold both dumbbells at
00:01  roughly chin height.
00:03  Drive them up, getting them over the back
00:04  of your head.
00:06  Down with control.
00:07  Pause, chest up.
```

### `db-push-press` · #116

```
00:00  Grab both weights.
00:01  Drop your knees into a quarter of a squat.
00:03  Throw the weights up.
00:05  Catch at the top.
00:06  Down with control.
```

### `db-reverse-fly` · **re-cut here**

*Dropped:* “Dumbbell reverse fly.” · new length 30.79s (was 34.32s)

```
00:00  Grab two light dumbbells
00:02  with good posture.
00:04  Bow until your back is approximately 45 degrees.
00:07  Palms facing each other.
00:09  Push your palms apart until they're flush with your back.
00:13  Careful not to shrug towards your ears.
00:16  From the side, should look like this.
00:22  Pushing back to the sides,
00:23  no shrugging.
```

### `db-romanian-deadlift` · **re-cut here**

*Dropped:* “Armenian deadlift.” · new length 37.27s (was 38.31s)

```
00:00  Grab two dumbbells.
00:02  Stand with your feet approximately hip width apart and parallel.
00:06  Good posture.
00:07  Keeping your knees straight but soft,
00:10  reach your hips back as far
00:11  as you can with your back staying flat.
00:15  Don't allow it to bend,
00:16  that means you went too far.
00:18  So with your back flat, reach back.
00:20  Drive your hips forward, squeeze your glutes.
00:22  Keeping the knees almost straight, reach back.
00:26  Drive forward, squeeze.
```

### `db-row` · #116

```
00:00  Good posture
00:01  head to toe.
00:02  One leg on the bench,
00:03  one leg on the floor.
00:06  Let the arm drop down as low as it can
00:07  without losing posture.
00:10  Push your elbow up and back
00:11  to your hip
00:12  without going past the plane of your back.
00:15  Big chest, eyes forward.
```

### `dead-bug` · **re-cut here**

*Dropped:* “Dead bug.” · new length 16.2s (was 21.89s)

```
00:00  Head and shoulders on the ground.
00:05  Hips tucked, so our lower back is pushed to the floor.
00:07  Keeping our hips tucked,
00:09  opposite arm and leg extend out,
00:11  lower back pushed to the floor.
00:13  Crunch your belly to bring them back together.
```

### `dead-hang` · #116

```
00:00  Grab a bar, pole, branch or threshold overhead,
00:04  with a close overhand grip,
00:06  put as much weight on your hands as possible,
00:08  and hang for time.
00:12  If you can lift your feet up, do so.
00:14  If not, rest them as lightly
00:16  as you're able to on the ground.
```

### `deadlift` · #116

```
00:00  Feet parallel hip width
00:02  Hands shoulder width
00:04  Hips back like you're going to broad jump
00:06  Stand up, shoulders back.
```

### `decline-db-pullover` · **re-cut here**

*Dropped:* “Decline pull over.” · new length 16.01s (was 22.3s)

```
00:00  Keep your arms bent but rigid.
00:09  Squeeze your torso to lift the weight.
```

### `decline-push-up` · wave 9 (#133)

```
00:00  Place your hands on the floor near a piece of furniture like a sofa or bed.
00:04  Walk your feet up onto the furniture
00:06  so they're higher than your head.
00:08  With good posture, braced core,
00:10  lower yourself to the ground, push up.
00:13  As you go down, your chest should jut out.
00:16  Your shoulder blades should draw together.
```

### `deep-squat-hold` · **re-cut here**

*Dropped:* “squat.” · new length 15.52s (was 16s)

```
00:00  Place your feet wherever's comfortable.
00:02  Squat as low as you possibly can
00:04  with your heels on the ground.
00:06  Letting all your weight rest,
00:07  you're allowed to be relaxed in this position.
00:10  Keep the hips low, keep the chest high.
00:12  Hold for time.
```

### `depth-jump` · #109

```
00:00  Step onto a box
00:03  between 12 and 16 inches.
00:07  Gently step off.
00:09  Land on the ground gently and jump
00:10  immediately as high as you possibly can.
00:13  Step back up onto the box and repeat.
00:15  Your goal here is to do whatever
00:16  you need to do to have your rebound
00:18  jump be as high as possible.
00:21  So land for as long and as softly
00:23  as you need to to get that big rebound.
```

### `doorway-lat-stretch` · **re-cut here**

*Dropped:* “stretch.” · new length 21.88s (was 22.59s)

```
00:00  Stand facing a doorway,
00:02  reach overhand,
00:03  thumb pointing down.
00:05  Sit your hips back
00:07  until your arm is roughly overhead,
00:10  and look under your armpit,
00:12  feeling a stretch through your shoulder and lat.
00:16  The other side is like this.
```

### `elevated-push-up` · wave 9 (#133)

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

### `feet-elevated-inverted-row` · wave 9 (#133)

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

### `front-squat` · #116

```
00:00  Walk up to the bar.
00:02  Place it just below the collar bone where it meets with your throat.
00:06  Reach one arm forward
00:08  so that the shoulder is in front of the bar
00:11  and the bar rests behind your deltoid.
00:13  Reach the other arm forward.
00:15  Put your hands gently on top of the bar.
00:19  Should be uncomfortable.
00:20  With a big chest and tight core, stand up.
00:23  The weight should be on your chest
00:25  and shoulders so that if you let go,
00:27  the bar remains in position.
00:30  From here, place your feet shoulder width, parallel.
00:33  Tight core and big chest.
00:35  Drop down until you feel a strong position
00:37  you could spring up from,
00:39  pause, stand up with force.
```

### `full-depth-bench-press` · #116

```
00:00  Place your eyes under the bar.
00:02  Perfect posture, head to toe, shoulders back.
00:05  Dig your heels in the ground and squeeze your glutes.
00:08  Grip the bar so it's shoulder width plus 20 to 40%.
00:13  Somewhere between pinky and middle finger on the line.
00:18  Lift the bar.
00:20  As you lower the bar, lift your chest towards it.
00:23  All the way down till the bar touches.
00:26  Pause, press up returning your posture to neutral.
00:30  Lift your chest on the down stroke.
00:32  Drive your shoulders into the bench on the up stroke.
```

### `full-squat` · unchanged

```
00:00  Grip the bar wide
00:01  place it on the upper end of the shoulder blades.
00:03  Perfect posture, brace core.
00:06  Stand up.
00:07  With your feet shoulder width and parallel.
00:10  Go as low as you can without relaxing or slouching.
00:14  Pause at the bottom, stand up with force.
```

### `glute-marches` · wave 9 (#133)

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

### `goblet-squat` · #116

```
00:00  Hold the weight against your chest.
00:02  I have a kettlebell here.
00:03  You can use a dumbbell, a plate,
00:05  or weight you have lying around like a backpack.
00:08  Feet are shoulder width and parallel.
00:11  Brace your core, good posture.
00:13  Weight tight against your chest.
00:16  Sink your hips down and back, pause.
00:18  Stand up.
00:19  Hips down and back, pause.
00:22  Stand up.
00:23  From the side.
00:24  I'm reaching my hips back, dropping straight down,
00:27  pausing, standing up with force.
```

### `hack-squat` · #116

```
00:00  Lie back with good posture
00:01  under the shoulder pads.
00:03  Feet shoulder width and parallel.
00:05  Stand up.
00:07  Unhook the weight.
00:09  Go down as low as you can,
00:10  keeping a flat back
00:12  and parallel feet.
00:14  Drive up.
```

### `half-kneeling-cable-chop` · **re-cut here**

*Dropped:* “(fragment Whisper didn't hear)” · new length 14.07s (was 15.82s)

```
00:00  Take a knee
00:01  with the cable set at a low setting to your side.
00:04  Reach across with both hands,
00:06  pull up and across, rotate at your waist.
```

### `half-kneeling-db-ohp` · **re-cut here**

*Dropped:* “calf kneeling dumbbell overhead press.” · new length 23.58s (was 25.72s)

```
00:00  Kneel on one knee,
00:02  good posture.
00:04  Bring the weights up to jaw height.
00:06  Drive up and get your head
00:08  underneath the weights.
00:10  Lower down, lifting your chest,
00:12  pause at the bottom.
00:14  Drive up.
```

### `hamstring-slide` · wave 9 (#133)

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

### `hanging-leg-raise` · #116

```
00:00  Grab the bar.
00:02  Contract your abdominals
00:04  to lift your legs.
00:06  Control the down stroke.
00:08  Can be performed
00:13  with elbow straps.
```

### `hanging-oblique-raise` · **re-cut here**

*Dropped:* “Hanging oblique rays.” · new length 31.68s (was 33.4s)

```
00:00  This can be done hanging from your hands
00:01  if your grip is strong enough
00:03  or from shoulder straps like I'm using here.
00:07  Hang on your elbows with knees bent.
00:11  Raise your hip towards your shoulder,
00:12  so your legs come to the side.
00:15  Raise your hip towards your other shoulder,
00:17  come to the side.
00:19  Don't think about your legs,
00:20  think about crunching your side.
```

### `heel-drags` · #116

```
00:00  Hands under your hips.
00:02  Head and shoulders up,
00:03  chin tucked.
00:04  Drag your heels in
00:05  to your hips.
00:07  Extend straight,
00:08  lift your hips.
00:10  Lower down straight,
00:12  staying tucked through the hips.
```

### `heel-touches` · **re-cut here**

*Dropped:* “heel touches.” · new length 30.72s (was 31.53s)

```
00:01  Lie on your back, feet planted.
00:03  Lift your head and shoulders, tuck your chin.
00:07  Tuck your hips so your lower back is pushed into the floor
00:10  and your core is tight.
00:11  Hold your hands above the ground.
00:13  Take your right arm, bend your side,
00:15  reach for your left heel.
00:17  And then switch,
00:18  reach for your right heel with your left hand.
00:21  Back and forth for reps.
```

### `hollow-hold` · **re-cut here**

*Dropped:* “Hollow hold.” · new length 15.73s (was 19.28s)

```
00:00  Lie on your back.
00:02  Hug your knees to your chest.
00:03  Lift your chest and shoulders.
00:04  So that your hips are fully tucked.
00:08  Belly drawn in.
00:09  Extend out as far as you can
00:12  with your arms and legs.
00:13  Keeping your belly tucked and pulled.
```

### `hyperextension` · #116

```
00:00  Good posture,
00:01  brace core.
00:02  Go down.
00:03  Drive your heels backwards,
00:06  drive your hips into the pad.
00:09  Use your legs.
00:11  Do not arch your lower back.
00:16  Weight can be added by holding a plate
00:18  against your chest.
```

### `incline-db-press` · #116

```
00:00  Bench at about 35 degrees.
00:02  Pulling the dumbbells back.
00:05  Drive up.
00:06  On the way down, lift your chest.
00:10  Pause.
00:12  Press.
```

### `inverted-row` · **re-cut here**

*Dropped:* “Inverted row on a bar.” · new length 20.36s (was 22.61s)

```
00:00  Place your hands slightly wider than shoulder width on the bar.
00:05  Walk forward until you're suspended.
00:07  Drive your elbows down, chest up.
```

### `jump-lunge` · #116

```
00:00  Lower yourself till your knee is
00:01  two inches off the ground.
00:03  Jump for height, plant, lower yourself, catch.
00:07  Jump from the bottom position, pause, catch, jump.
```

### `kazakhstan-crunch` · #116

```
00:00  Put one arm behind your head,
00:02  cross the opposite leg onto your knee.
00:06  Uncrossed leg straight.
00:08  Tuck your hips so your lower back is flat
00:10  and your head and shoulders are lifted.
00:14  Lift your leg,
00:14  reach your elbow across towards the knee.
00:17  Repeat.
```

### `kb-clean` · **re-cut here**

*Dropped:* “One arm,” · new length 25.63s (was 27.11s)

```
00:00  Hold the weight between your legs.
00:03  Jump up, catch the weight on your shoulder.
00:06  Keep the arm loose, use your body.
00:11  Regression, use two arms.
00:15  Jump up, catch it on your chest.
00:17  Keep the arms loose,
00:19  do not curl the weight.
00:21  Throw it and catch it.
```

### `kb-fly` · #116

```
00:00  This can be done lying on the bench or on the ground.
00:02  Grab a kettlebell in each hand.
00:07  Lie on your back.
00:09  Brace your core.
00:11  Big chest on the way down.
00:14  Neutral posture, squeeze your chest on the way up.
00:17  Big chest.
00:18  Up.
00:20  Chest and up.
00:23  Modification.
00:25  You can go into a glute bridge
00:27  to make it more of a decline chest fly.
00:31  You can go into a hollow hold, tucking your hips,
00:38  holding your legs off the ground to engage your core.
```

### `kb-swing` · **re-cut here**

*Dropped:* “Kettlebell Swing.” · new length 18.99s (was 22.82s)

```
00:00  Draw the hips back like you're going to broad jump.
00:03  Swing the bell at your hips,
00:06  drive forward with your hips.
00:08  Arms stay loose.
```

### `landmine-clean` · #116

```
00:00  Start parallel
00:01  to the bar.
00:02  Lunging stance, leaning into your back leg.
00:04  Pull up,
00:05  catch the weight on your shoulder.
00:07  Arm stays loose.
00:09  Throw the weight, catch the weight.
```

### `landmine-clean-to-press` · #116

```
00:00  Clean the weight up,
00:01  switch hands, drive through the back hand.
00:04  Lower to your shoulder,
00:07  return to start.
```

### `landmine-rainbow` · #116

```
00:00  Start with the weight extended, feet wide.
00:03  Pivot your hips, lower the weight to one knee.
00:07  Twist back to center, weight up.
00:09  Pivot your hips, lower the weight to the other knee.
00:11  Twist back to center.
00:13  Rotate your feet and hips every rep.
```

### `landmine-rotation` · **re-cut here**

*Dropped:* “on rotation,” · new length 32.81s (was 33.7s)

```
00:00  Bar propped in the corner, lightweight.
00:03  Face the bar.
00:04  Get a slight twist in your hips,
00:07  reach across towards your opposite leg.
00:09  Grab the bar.
00:10  And you're going to pull and toss the bar,
00:13  catch it with the opposite hand.
00:17  Like so.
00:17  And repeat.
00:20  Toss and catch it rhythmically, pulling and twisting your hips.
```

### `lat-pulldown` · #116

```
00:00  Grip the bar slightly wider than shoulder width.
00:03  Drive the elbows down, drive the chest up,
00:05  squeeze.
00:07  Return start.
00:08  And also be performed underhand
00:16  with a closer grip.
```

### `lateral-lunge` · **re-cut here**

*Dropped:* “lateral lunge.” · new length 25.29s (was 26.7s)

```
00:00  Stand with good posture.
00:01  Step out to the side as far as you can,
00:03  sink deep.
00:04  Drive with your planted leg back to center.
00:08  You can add load with dumbbells
00:16  or a bar on your shoulders.
```

### `lateral-lunge-plate-slide` · #109

```
00:00  Put a weight plate on the ground.
00:02  Put your inside edge of your foot against it,
00:04  step out laterally.
00:06  Lunge deep
00:07  and pull the plate towards your other foot
00:09  as you stand back up.
00:11  Lunge deep in the other direction,
00:12  pull the plate in.
00:14  Make sure the leg you're lunging away from
00:15  remains straight.
```

### `lateral-plate-raise` · #109

```
00:00  Stand next to a rail or wall,
00:02  something to hold on to.
00:04  Put a plate in the opposite hand.
00:06  Bend your knee and rest the weight
00:07  as low as you can against your knee.
00:09  Sink into your standing leg's hip for a stretch.
00:12  Push your legs apart,
00:14  get that knee high for a squeeze
00:15  in the hips.
00:17  Make sure the leg that is supporting
00:19  the weight does not turn outward.
00:21  Keep the two legs parallel to each other.
```

### `lateral-raise` · #116

```
00:00  Push arms out to the side
00:02  ear height, shoulders down and back.
00:07  Can be performed single leg.
```

### `leg-curl` · **re-cut here**

*Dropped:* “prone leg curl,” · new length 19.9s (was 22.61s)

```
00:01  Lie face down.
00:02  Feet flexed.
00:04  Curl up and over, squeeze.
00:06  And down.
```

### `leg-extension` · #109

```
00:00  Sit in a leg extension machine,
00:02  pads just above the ankles.
00:04  Extend your legs as high as you can,
00:06  try and get your knees all the way straight.
00:08  Squeeze at the top and control the down stroke.
00:10  Don't let the weight just fall down.
00:13  Return again, push yourself to keep the legs burning.
00:16  Try to avoid taking rest mid set if you can.
```

### `leg-press` · **re-cut here**

*Dropped:* “Leg press.” · new length 16.84s (was 21.89s)

```
00:00  Feet high, wide, and parallel.
00:03  Weight is on your heels.
00:05  Unrack the weight.
00:06  Keep your shoulders back.
00:09  Core braced.
00:10  Go as low as you can
00:11  with no change in posture.
00:14  Drive up.
```

### `med-ball-chest-pass` · **re-cut here**

*Dropped:* “Medicine ball chest pass.” · new length 17.06s (was 21.29s)

```
00:00  Stand facing the wall.
00:02  One foot slightly back, feet shoulder width.
00:04  Drive with both arms.
```

### `med-ball-rotational-throw` · #116

```
00:00  Grab heavy ball.
00:02  Get a stance that's lateral to the wall.
00:05  Sit back on your back leg.
00:07  Pushing with this leg.
00:10  Pause with the ball next to your hip.
00:12  Drive the ball forcefully by shifting with the back leg
00:16  while you twist and throw, like swinging a bat.
```

### `med-ball-scoop-throw` · #116

```
00:00  Stand with your side to a wall.
00:03  Wide stance.
00:03  Ball on the ground in front of you.
00:05  Sit back on your back leg.
00:08  Scoop the ball.
00:09  Throw it upwards to the wall.
00:12  From the ground.
```

### `med-ball-shotput-throw` · #116

```
00:00  Take a lighter ball,
00:01  stand facing the wall three quarter stance,
00:05  main foot back.
00:06  Ball up at shoulder height.
00:08  Rotate back,
00:09  push with the arm.
00:11  This is not a throw,
00:13  it is a push.
00:14  Elbow tight to your side.
00:19  Notice the rotation of my trunk.
```

### `medball-pass-back` · **re-cut here**

*Dropped:* “Medicine Ball Passback.” · new length 37.68s (was 39.21s)

```
00:00  This is a very challenging core exercise,
00:02  so choose a light weight.
00:05  You're going to lie on your back.
00:07  Hips tucked, feet up 90 degrees.
00:10  Take a medicine ball.
00:11  Place it on your shins.
00:14  Extend as far out as you can with control.
00:17  Bring it back, grab it with your hands.
00:20  Extend as far out as you can.
00:22  Bring it back, place it on your shins.
```

### `medicine-ball-slam` · **re-cut here**

*Dropped:* “Ball slam.” · new length 19.38s (was 21.77s)

```
00:00  Lift the ball overhead,
00:02  slam it to the ground as hard as you possibly can
00:04  using your whole body.
00:07  Take it up and repeat.
```

### `mobility/ankle` · #109

```
00:00  Up on your toes.
00:02  Back on your heels.
00:04  On your toes, back on your heels.
00:06  Don't let your hips rock.
00:10  Ankles in and out.
```

### `mobility/cat-cow` · #109

```
00:00  Hands and knees.
00:02  Arch your back, flare your shoulders.
00:05  Flex your back, pinch your shoulders.
```

### `mobility/fish-eyed-baby` · #109

```
00:00  Lie on your side,
00:01  hands stacked.
00:02  Top leg up.
00:05  Reach over and look over.
00:09  Other side.
00:26  Lie on your side,
00:27  hands stacked,
00:28  top leg
00:28  towards your hands.
00:30  Reach over, look over.
```

### `mobility/hip-knee` · #109

```
00:00  Find your balance.
00:01  On one foot.
00:03  Kick your leg as far as you can
00:05  without pain or losing your balance.
00:10  Other side.
00:15  Start small, build up.
00:20  Out to the side.
00:29  Start small, build up.
00:31  No twisting.
00:34  Other leg, out to the side.
00:41  Build up.
00:45  Hip circles.
00:50  Stand medium wide, feet straight ahead.
00:53  Circle the hips.
00:56  No bending the knees.
01:01  Other direction.
01:03  Circle the hips.
01:05  No bending the knees.
01:10  Hip sway, go as wide as you can.
01:14  Feet parallel.
01:16  Both heels planted, down to the left.
01:20  Up, down to the right, up.
```

### `mobility/neck` · #109

```
00:01  Cervical spine looking left and right.
00:04  Left and right.
00:11  Cervical spine now tilting right, tilting left.
00:21  Neck looking straight down, looking straight up.
00:24  Straight down, straight up.
00:30  Head circles.
00:33  Let the shoulders rock.
00:34  Draw a big circle with the top of your head.
00:40  Other direction.
```

### `mobility/shin-box` · #109

```
00:00  Feet wide, knees bent.
00:01  Tip both knees to the left, turn left.
00:05  Tip both knees to the right, turn right.
```

### `mobility/shoulder-wrist` · #109

```
00:00  Start small.
00:01  Work your way up to as far as you can go.
00:05  Reverse direction, palms up.
00:10  Crisscross.
00:19  Switch which arm goes on top.
00:24  Wrist circles.
00:28  Don't let your elbows move.
00:35  Other direction.
```

### `nordic-leg-curls` · #109

```
00:00  Hook your feet under a pad, bench or fixed object.
00:03  Put another pad under your knees.
00:05  Lower yourself slowly to the ground.
00:09  This is very, very challenging on the hamstrings.
00:11  Bend your hips more to make the load lighter,
00:14  so there's less resistance.
00:16  And use your arms to catch your fall at first
00:18  to lower the impact.
00:20  You can also push with your hands
00:21  to assist you on the way back up.
```

### `one-arm-landmine-row` · **re-cut here**

*Dropped:* “single arm landmine row.” · new length 31.34s (was 33.13s)

```
00:00  I have a bar propped in the corner
00:02  weighted at one end.
00:04  I'm going to take a lunging stance,
00:05  45 degrees from the end of the barbell.
00:08  Grab it overhand with my near hand,
00:11  and I'm going to with good posture,
00:13  bring my elbow to my hip.
00:14  Squeeze.
00:16  Reach as far as I can, keeping my posture.
00:18  As I pull, I jut my chest out
00:22  and then I return to neutral.
```

### `one-arm-overhead-carry` · **re-cut here**

*Dropped:* “arm overhead carry.” · new length 19.33s (was 20.8s)

```
00:00  Grab a weight, dumbbell, anything
00:01  that's enough weight for you.
00:03  Lock it out overhead using one arm,
00:05  make your body a straight line.
00:07  No bending, good posture.
00:09  Walk for distance.
```

### `overhead-carry` · **re-cut here**

*Dropped:* “(fragment Whisper didn't hear)” · new length 19.23s (was 20.11s)

```
00:00  Grab a weight.
00:01  It can be a barbell, dumbbell, plate,
00:03  anything you have that's heavy.
00:05  Try and lock it out overhead
00:07  with straight arms and good posture
00:09  and walk for distance.
```

### `overhead-press` · **re-cut here**

*Dropped:* “Even pause.” · new length 24.97s (was 26s)

```
00:00  Hold the bar at the same width you would hold bench press,
00:03  about shoulder width and a quarter.
00:06  Don't go below your chin.
00:08  As you lift up, get underneath the weight.
00:12  As you lower down, lift your chest,
00:14  get your head behind the weight.
00:16  Pause for three seconds at the bottom.
00:19  Down slow.
```

### `overhead-press-full` · **re-cut here**

*Dropped:* “Range of motion.” · new length 23.39s (was 24.38s)

```
00:00  Grab the bar with a bench press width grip,
00:03  about shoulder width and a quarter.
00:05  Start at your chest.
00:07  Push it up, get under it.
00:09  Lean your head back,
00:11  lift your chest on the way down, touch your chest.
00:13  Get under it.
```

### `pike-push-up` · wave 9 (#133)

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

### `pin-bench` · #116

```
00:00  Set the safety rails so that the bar will stop one
00:03  to three inches above your chest.
00:05  Place your eyes under the bar.
00:08  Really, really good posture.
00:10  Dig your heels in, squeeze your butt.
00:12  Grip the bar, shoulder width plus 20 to 40%.
00:16  Pinky or ring finger on the line.
00:19  From here, as you lower the bar,
00:24  reach your chest towards it.
00:26  When you hit the rails, let the weight rest,
00:29  but stay tight through your posture.
00:32  Drive the bar with force,
00:33  letting your posture return to neutral.
00:36  Big chest on the down stroke.
00:38  Stay tight as the bar rests.
00:41  Neutral posture on the up stroke.
```

### `pin-squat` · #116

```
00:00  Grip the bar wide.
00:02  Place it on the upper edge of the scapula.
00:05  Big chest, straight spine.
00:07  Adjust the rails on the squat rack
00:10  so that the bar rests at the bottom position of a squat.
00:13  Where you feel powerful and explosive.
00:17  Go all the way down.
00:18  Let the bar rest on the rails,
00:20  but do not relax your body.
00:23  Stay tight and braced.
00:24  Stand up with force.
00:26  Go down.
00:27  Let the weight rest,
00:29  but stay tight.
00:31  Stand up with force.
```

### `plank` · unchanged

```
00:00  Position yourself on your elbows and your toes.
00:03  Tuck your hips so that your abs are crunched
00:07  and your lower back is rounded.
00:09  Holding for time.
00:11  Avoid letting your lower back sink
00:12  or your hips and shoulders approach the ground.
00:17  You want to stay high and tucked tight.
00:20  A regression is position from your knees.
00:23  This is an easier version.
```

### `plyo-step-up` · #116

```
00:00  Lean
00:00  forward, drive your arms and back knee as hard as you can.
00:04  Catch at the top.
00:06  Regressed to a power step up.
00:14  Just come up as fast as you can,
00:16  catch at the top.
00:20  A lower box or bench is easier.
```

### `pogo-hop` · wave 9 (#133)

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

### `power-clean` · #116

```
00:00  Stand with your feet,
00:01  shoulder width, hands just outside.
00:04  Grab the bar overhand.
00:06  Drop the hips, chest up.
00:09  Grab the bar tight,
00:11  jump up, bringing the bar to your chest tight.
00:14  Catch with your hands.
00:16  Keep your arms loose the entire time.
```

### `prone-overhead-reach` · #116

```
00:00  Tuck your chin,
00:01  Press your forehead to the ground,
00:04  Tight core, long lower back.
00:07  Hands up as high as you can hold them off the ground.
00:11  Reach overhead,
00:13  Bring your elbows to your ribs.
00:16  Reach as far as you can,
00:19  keeping your hands high off the ground.
```

### `pull-up` · #116

```
00:00  Hands just outside shoulder width.
00:02  Big chest.
00:04  Drive your chest towards the bar.
00:06  Push your elbows down.
00:07  Pause.
00:08  Don't relax at the bottom.
```

### `push-press` · #116

```
00:00  Grab the bar
00:02  at about shoulder width,
00:03  maybe slightly wider.
00:06  Hold it at chest height.
00:09  Drop into a quarter of a squat,
00:11  Drive your legs like you're going to jump.
00:14  Throw the weight, catch it overhead,
00:16  lower with control.
00:19  It is not a lift, it is a throw.
00:22  Throw the weight upward,
00:23  like you're going to jump.
```

### `push-up` · #116

```
00:00  Plant your hands.
00:02  Brace core.
00:03  Large chest.
00:05  Drive down,
00:06  pause,
00:07  and press.
00:09  And press.
00:11  Big chest, brace core.
00:13  To regress,
00:14  drop to your knees,
00:16  lower down.
```

### `rebounder` · wave 9 (#133)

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

### `reverse-crunch` · #116

```
00:00  Find something heavy to grip onto.
00:03  Lie with your head facing it.
00:05  Grab with your arms gently.
00:08  Bring your knees to 90 degrees.
00:11  Using your arms as little as possible,
00:14  crunch your abs to bring your hips up and over.
00:17  And lower with control.
00:21  Make sure your knees stay far from your chest.
```

### `reverse-grip-ez-curl` · **re-cut here**

*Dropped:* “First grip, easy bar curl.” · new length 19.55s (was 21.01s)

```
00:00  Take an overhand
00:00  grip
00:01  on the EZ bar
00:03  palm shoulder width
00:04  hips slowly back
00:06  flex your wrist as you curl up
00:09  working the back of your forearms
```

### `reverse-nordic` · #116

```
00:00  Kneeling on a mat,
00:01  you could prop something under your ankles if you'd like.
00:04  Arms across your chest,
00:06  core tight, glutes tight.
00:08  Bend your knees to lean back as far as you can.
00:13  Pause, push your feet into the ground to come back up.
00:15  For regression,
00:29  you can hook a band to something
00:31  or hook a strap to something to hold
00:33  with your arms so that you can help yourself back up.
```

### `rocking-chairs` · #116

```
00:00  Start lying flat, arms over your head,
00:03  hips tucked.
00:05  Swing your arms, sit all the way up,
00:07  plant your feet, tight core.
00:10  Control your downstroke with your abdominals.
```

### `rolling-french-press` · #116

```
00:00  Lie with your head at the end of a bench.
00:03  Close grip on a bar,
00:05  elbows in.
00:06  Lower the bar to your forehead.
00:09  As it gets close,
00:10  overshoot,
00:10  run along the top of your head,
00:12  go as low as you can.
00:14  Bring it back to your forehead, press up.
00:17  Keep your elbows in.
```

### `romanian-deadlift` · #116

```
00:00  Feet narrow,
00:01  super parallel.
00:03  Stand up regular.
00:05  Keep the knees straight but soft.
00:07  Drive the hips back,
00:08  go as low as you can with a straight spine.
00:11  Drive the hips forward.
00:13  Hips back.
00:15  Knees are very soft but straight.
00:17  Hips forward.
```

### `rotational-cable-row` · #109

```
00:00  Use a rope attachment on a low cable.
00:03  Step back so you're reaching far to reach
00:05  the rope.
00:06  Pull it all the way to your hip.
00:08  Grab the front of the rope with your other hand
00:10  and pull that side all the way back
00:11  twisting your waist.
00:13  There should be a one two twist
00:14  as you pull the weight.
00:16  So that you're squeezing your right arm back,
00:18  then your left arm back or vice versa.
```

### `russian-twist` · **re-cut here**

*Dropped:* “Russian twists.” · new length 29.09s (was 30.72s)

```
00:00  Sitting upright, plant your feet.
00:04  With long, straight spine, good posture, tight core.
00:08  Lean back as far as you're able to,
00:10  keeping your feet in close.
00:13  Hands are directly out from your chest, 90 degrees.
00:16  Rotate as far as you can.
00:18  Turn the other direction.
```

### `sa-db-bench` · #116

```
00:00  Grab one dumbbell.
00:02  Lie on the bench, offside hand on your hip.
00:06  Bench press as normal, keeping posture perfectly square.
```

### `sa-db-overhead-press` · **re-cut here**

*Dropped:* “Single arm dumbbell over and press.” · new length 20.5s (was 22.52s)

```
00:00  Solid
00:00  foundation, good posture.
00:02  Don't let the weight tip you.
00:04  Drive up, get the weight over your shoulder.
00:06  Down with control, pause above the shoulder.
```

### `sa-landmine-press` · **re-cut here**

*Dropped:* “Single R, land, mind, press.” · new length 20.18s (was 22.59s)

```
00:00  One knee
00:01  Weight on your shoulder
00:03  Press up
00:05  Down slow, pause.
00:07  Stopping just above shoulder height.
00:09  Press up
00:10  Down slow, pause.
00:12  Press up
00:14  Down slow, pause.
```

### `sa-lat-pulldown` · **re-cut here**

*Dropped:* “Single arm lap pull down.” · new length 19.18s (was 22.61s)

```
00:00  Use a single handle on a lat pulldown.
00:03  Good posture, drive your arm down.
00:06  And up.
```

### `sa-preacher-curl` · **re-cut here**

*Dropped:* “Single arm preacher curl.” · new length 16.7s (was 21.67s)

```
00:00  Elbow on the bench,
00:04  torso turned slightly away,
00:06  All the way down, pause,
00:08  squeeze the bicep to come up.
```

### `seedman-deadlift` · **re-cut here**

*Dropped:* “(fragment Whisper didn't hear)” · new length 21.86s (was 22.44s)

```
00:00  Feet wider than shoulder width,
00:01  parallel, hands exactly shoulder width.
00:04  Hips back like you're going to broad jump,
00:06  tight core, stand up, squeeze your butt.
00:09  Three second pause on the ground without relaxing.
```

### `self-assisted-pullup` · #116

```
00:00  Find a bar, ledge or railing that's about chin height.
00:04  Grip it with a wider than shoulder width grip.
00:07  Drop straight down.
00:10  Keeping your legs relaxed,
00:12  drive your elbows down, chest towards the bar,
00:15  helping as little as possible with your legs
00:17  to reach your chin to the bar.
00:19  Pause.
00:20  Lower again.
00:22  The key is using as little leg help
00:26  as you possibly can.
```

### `side-hip-lift` · #116

```
00:00  Get into a side plank.
00:02  Lower your hip to the ground.
00:04  Lift it up as high as you can.
00:09  Regress by bending your knees.
```

### `side-plank` · **re-cut here**

*Dropped:* “I'm playing.” · new length 21.72s (was 22.5s)

```
00:01  Forearm on the ground, feet stacked.
00:04  Get up and long. Very good posture.
00:08  Vertically long neck, shoulders back.
00:11  Regression if this is too challenging,
00:14  bend bottom knees, hold for time.
```

### `side-plank-abducted` · **re-cut here**

*Dropped:* “Side plank with leg abducted.” · new length 19.08s (was 22.31s)

```
00:00  Get into a side plank.
00:02  Lift your upper leg, hold for time.
00:06  If this is too challenging, regress.
00:09  Bend the bottom knee.
00:12  Lift the upper leg.
00:14  Hold for time.
```

### `side-plank-abduction` · #116

```
00:00  Get into a side plank.
00:02  Lift the upper leg for reps.
00:05  Make sure the toe does not turn upward.
00:09  Regress by bending the bottom knee.
00:14  Lift the upper leg for reps.
```

### `side-plank-db-lateral-raise` · #116

```
00:00  Up in a side plank,
00:01  holding a dumbbell.
00:03  Lift across your chest.
00:05  Keeping posture.
00:07  10 repetitions across,
00:12  and then 10 repetitions from the hip straight up.
00:19  Regression, bend the knees.
```

### `side-plank-rotation` · **re-cut here**

*Dropped:* “Side plank with reach through. Also called side plank with rotation.” · new length 28.08s (was 32.89s)

```
00:00  Get up on your elbow, good posture,
00:03  long straight body.
00:04  Take your upper arm.
00:06  Reach below your armpit, twist
00:07  as far as you can.
00:09  Bring it back up, reach for the ceiling.
00:12  This is done for repetitions.
00:16  A regression, do it from
00:20  bent knees.
00:21  Same exercise.
```

### `single-leg-arnold-press` · **re-cut here**

*Dropped:* “Single leg, Arnold Press.” · new length 22.97s (was 26s)

```
00:00  Stay on one foot.
00:02  Toe pointed straight ahead.
00:03  Front rack the weights, palms in.
00:05  Rotate out, push up
00:07  with your shoulders, not your wrists.
00:09  Get underneath the weight at the top.
```

### `single-leg-calf-raise` · #116

```
00:00  Stand on a step or a ledge with one foot.
00:03  Hold the other foot back.
00:05  Stretch as low as you can with a straight knee.
00:08  Push all the way up.
00:12  Load this by holding a weight
00:14  in one hand.
```

### `single-leg-db-curl` · **re-cut here**

*Dropped:* “Single leg curl.” · new length 19.95s (was 22.93s)

```
00:00  Stand on one foot, toe pointed straight ahead.
00:02  Palms facing straight ahead.
00:06  Up, squeeze.
00:07  Down, slow, pause.
00:09  Up, squeeze.
00:10  Down, slow, pause.
00:12  You can also perform hammer curl
00:13  with your palms facing one another.
```

### `single-leg-delt-triple-raise` · #116

```
00:00  Stand on one foot.
00:02  Lift your arms up to the front.
00:04  Out to the side.
00:06  Down the side.
00:07  Reverse to complete one rep.
00:13  Keep your balance.
```

### `single-leg-hip-thrust` · #116

```
00:00  Plant one foot
00:01  back on a back rest.
00:03  Use the planted foot to drive the hips up,
00:06  bringing the opposite knee towards your chest.
00:08  Squeeze the glute of the planted leg.
00:14  This can be loaded contralaterally with a dumbbell on
00:21  the non-working leg.
```

### `single-leg-hyperextension` · **re-cut here**

*Dropped:* “leg 45 degree hyper extension.” · new length 19.71s (was 22.18s)

```
00:00  One leg in,
00:02  one leg out.
00:03  Go down,
00:05  lift by driving your heel backwards,
00:07  driving your hip forwards.
00:09  Only go as high as you can using your leg,
00:13  not your lower back.
```

### `single-leg-rdl` · wave 9 (#133)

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

### `sit-to-stand-jump` · **re-cut here**

*Dropped:* “Sit to stand, jump.” · new length 27.75s (was 29.82s)

```
00:00  This is a power exercise,
00:02  I'm going to sit,
00:03  letting my weight come to rest on the chair,
00:06  but staying tight, stand up quickly.
00:08  Sit, stand up quickly.
00:12  And to progress this,
00:13  you add a jump at the top.
00:16  Down with control, come to a complete stop.
00:19  Jump.
00:21  Down with control, complete stop.
00:23  Jump.
```

### `skater-bound` · #116

```
00:00  Step to the side, lift your knee,
00:02  come to a complete stop.
00:04  Step to the side, lift the knee,
00:05  come to a complete stop.
00:07  Progression, jump to the side,
00:10  come to a complete stop.
```

### `snap-down` · wave 9 (#133)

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

### `split-squat-iso-hold` · wave 9 (#133)

```
00:00  Position your feet.
00:01  Long wide stance, up on your back toe.
00:06  Drop down until both knees are at 90 degrees,
00:09  torso's at 45.
00:10  Hold for time.
```

### `sprinter-crunch` · **re-cut here**

*Dropped:* “Sprinter flush.” · new length 18.27s (was 22.31s)

```
00:00  Lie on the mat,
00:02  core tucked,
00:04  bring up the opposite arm
00:05  and knee as you sit fully up.
00:09  Alternate sides.
```

### `squat-jump` · wave 9 (#133)

```
00:00  Stand with good posture.
00:03  Drop down to a squat.
00:05  Jump for height.
00:06  Land softly.
00:07  Repeat.
00:08  Jump for height.
```

### `step-down` · #109

```
00:00  Stand on a 12 to 16 inch box with a weight
00:03  in the hand on the side of the leg you'll be stepping back with.
00:07  Reach back far with your leg.
00:10  Very gently touch the ground,
00:11  put no weight on the foot.
00:13  Pause.
00:14  Return to standing and lift the weight in your hand
00:16  using your knee rather than your arm
00:18  for a big glute contraction.
00:20  Keep all the work in that front leg.
00:23  Reach back.
00:24  Pause.
00:25  Stand up, raise the knee.
```

### `stir-the-pot` · **re-cut here**

*Dropped:* “the palm.” · new length 27.08s (was 27.81s)

```
00:00  This is a very challenging core exercise.
00:03  So be sure you're ready for it.
00:05  Gonna get a Swiss exercise ball.
00:07  Place your elbows wide on it like you're doing a plank on the floor.
00:11  Walk your feet back, keep your core tight, hips high.
00:14  Now try and stir the ball in the biggest circle you can.
00:18  Keeping your core braced and your hips still
00:21  so they don't rock or swing.
00:23  Repeat reps for both directions.
```

### `suitcase-carry` · **re-cut here**

*Dropped:* “Suitcase carry.” · new length 16.3s (was 18.49s)

```
00:00  Grab a large load in one hand,
00:02  as heavy as you can do
00:03  without your posture shifting away.
00:07  Stand tall square,
00:08  walk for distance.
```

### `suitcase-deadlift` · #116

```
00:00  Stand laterally to a bar.
00:03  Grip it in the center.
00:04  Deadlift as if you're holding weight on both
00:06  sides.
00:08  Try to keep your form perfectly symmetrical.
00:11  Chest up, knees out.
```

### `swiss-ball-sa-db-press` · wave 9 (#133)

```
00:00  Sit on an exercise ball holding one dumbbell.
00:02  Roll forward until your shoulder blades are supported by the ball.
00:06  Lift your hips up, so your body's straight and tight.
00:09  Bring the weight out, press up.
00:12  Big chest on the down stroke, pause, and press up.
00:16  Keep your whole body tight to avoid excess movement.
```

### `trx-inverted-row` · #116

```
00:00  Attach your suspension trainer,
00:01  walk your feet forward.
00:03  Lower yourself.
00:05  Pull your elbows back, drive your chest forward,
00:07  squeeze through your upper back.
```

### `trx-reverse-fly` · #116

```
00:00  Stand holding the handles,
00:01  lean back slightly
00:04  with good posture, push your arms apart.
00:07  Come up until just before the straps go slack.
```

### `v-ups` · #116

```
00:00  Start stretched out.
00:01  Arms overhead.
00:03  Legs extended straight.
00:06  Tucked hips, tight core.
00:08  Lift your legs, reach up for your toes
00:11  with your head and shoulders.
00:13  If this is too challenging, bend your knees,
00:20  don't go as low.
```

### `vacuum` · #116

```
00:00  Lie on your back,
00:02  neutral spine.
00:04  Exhale all your air.
00:06  Pull your belly in as hard as you can.
00:09  Hollowing out your ribs,
00:11  hollowing out your pelvis,
00:13  lifting your pelvic floor,
00:14  like you're trying to hold in going to the bathroom.
00:18  Belly button pulled towards your back.
00:21  Hold for time, taking small, shallow breaths.
```

### `walking-lunge` · #116

```
00:00  Step forward,
00:01  all your weight in your front leg.
00:02  Hinge the hips,
00:03  drop the back knee.
00:04  Step up with your front leg and through.
00:08  Load can be added with dumbbells
00:14  or a bar on your shoulder.
```

### `windshield-wipers` · #116

```
00:00  Hands out to the side.
00:02  Palms facing up.
00:04  Legs up at the ceiling.
00:06  Hips tucked and tight.
00:08  Inhale, lower your legs to one side.
00:11  Pushing down with your hand.
00:13  Exhale to center.
00:18  Regression.
00:25  Bend the knees.
```
