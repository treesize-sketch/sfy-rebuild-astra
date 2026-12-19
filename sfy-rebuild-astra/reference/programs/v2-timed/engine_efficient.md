# Engine Block — VO2 Max Building — Efficient Tier (served to both tiers)
# Weeks 9–12 | Hybrid Total Body ×3/Week (Mon / Wed / Fri) | Lift first → Intervals

*Straight transcription of `src/data/engineBlock.ts` v3.1.1 (2026-09-18), step 1 of moving Engine onto the same markdown → embed process as every other block. **No content changes** apart from the movement renames listed below — every set, rep, rest, interval and cue is copied from the TS data so a parity test can prove the switch changes nothing for members. The timing rebuild (Engine cap 55 min) is a separate, later program PR. Day-header minutes are the TS file's own `total_duration_min`, asserted, not costed.*

---

## Block Architecture

**Top objective:** improve VO2 max. **Secondary:** maintain strength and power. Movement-quality elements (balance, frontal, rotation, single-leg) need to be present, not maximized.
**Position in cycle:** Weeks 9–12 (4 programmed weeks, locked). The Weeks 9–13 slot carries one unprogrammed flex week.
**Session order:** warmup → core → 2 upper/lower supersets (power move in one slot) → interval protocol → cooldown. Lifting first protects strength and primes HR for the intervals.

### Key Progressions
- BLOCK TYPE: 3×/week hybrid total body sessions (Efficient tier)
- SESSION TEMPLATE: Push + Pull + Hinge + (Squat or Single-Leg) + Core
- SESSION ORDER: Lift FIRST → Intervals SECOND (protects strength, primes HR)
- UPPER/LOWER SUPERSET PAIRINGS: manage fatigue, each set pushes 75–80%
- SESSION A: Push Press (power/v.press) + BB Squat / Pull-Up (v.pull) + Hip Thrust or Machine Iso
- SESSION B: DB Bench (h.press) + DB Snatch (power/hinge) / DB Row (h.pull) + Leg Press (squat)
- SESSION C: DB Jump Lunge (power/SL) + DB OHP on 1 Leg (v.press/balance) / Decline Pullover (pull) + Seedman DL (hinge)
- POWER MOVES DO TRIPLE DUTY: power stimulus + movement pattern + HR driver
- STRENGTH-BASED POWER: push press, snatch, jump lunges > box jumps/plyo
- SEEDMAN DL: only Seedman exercise in block, heavy loading, fewer reps, efficient maintenance
- DECLINE PULLOVER: lats/chest/triceps via shoulder extension, zero grip/back conflict with DL
- LEG PRESS: heavy squat maintenance with zero spinal load
- OHP ON 1 LEG: both arms simultaneously, faster, still challenges balance
- SESSION A LOWER SS2 ROTATION: Hip Thrust (W1+W3) / Machine Iso (W2: leg curl, W4: leg ext light)
- MACHINE ISO provides targeted maintenance without spinal load or grip demand
- VOLUME INVERSE: 3 sets (W1) → 2 sets (W2–3) → 2 sets deloaded (W4)
- INTERVAL PROGRESSION: Tempo/Fartlek (W1) → 4-by-4+30-20–10 (W2) → 4-by-4+Tabata (W3) → Benchmark (W4)
- CORE A: Side Plank + Leg Abduction (frontal) + Ab Wheel (anti-extension)
- CORE B: Reverse Crunch (sagittal) + Side Plank + DB Lat Raise (frontal)
- CORE C: Hanging Leg Raise (sagittal) + Windshield Wipers (transverse)
- Every session = multi-planar core coverage
- WEEKLY: squat ×2, hinge ×2, h.press ×1, h.pull ×1, v.press ×2, v.pull ×1, pull (pullover) ×1
- WEEKLY: single-leg ×1, balance ×1, frontal ×2–3, rotation ×1, power ×3
- WEEKLY: hip thrust ×1 (W1+W3) or machine iso ×1 (W2+W4)
- ZERO grip/back conflict: pullover pairs with Seedman DL, pull-ups after press/squat
- Jump lunge grip recovered before pull-ups (different supersets in Session C)
- 3 HIIT sessions/week = research-supported dose, same across ALL tiers
- Tiers scale LIFTING around fixed 3× conditioning core
- OPTIMAL TIER ADD-ON: 4th lifting-only session for movement quality work

### Benchmark Testing (Week 12 Wednesday)
- **Cooper 12-Minute Test:** Cover maximum distance in 12 minutes. Metric: Total distance (meters or miles). Modalities: treadmill, outdoor run, track.
- **20-Minute Time Trial:** Maximum average output for 20 minutes. Metric: Average watts (bike/rower) or average pace (run). Modalities: bike, rower, treadmill, outdoor run.
- Choose ONE test and ONE modality, use it every time
- Test at end of each VO2 block (Week 4) and monthly during maintenance
- Record: score, date, RPE, HR data, how you felt
- Decline >3% = add maintenance HIIT, >5% = consider early VO2 block

### Renamed movements (the only deliberate change from the TS)

A `(` in a movement name truncates it in the parser, and "last time" history is looked up by exact name. These are renamed to existing filmed names, with the qualifier moved into the note. **At the switch, the Builder maps each old name to the new one once, so logged history carries over.**

| engineBlock.ts name | Markdown name | Qualifier now in the note |
|---|---|---|
| Pull-Up (or Chin-Up) | Pull-Up | or chin-up |
| Dumbbell Overhead Press on One Leg (Both Arms) | Single-Leg DB OHP | both arms |
| Leg Extension (Light) | Leg Extension | light |
| Windshield Wipers (Bent Knee) | Windshield Wipers | bent knee |
| Windshield Wipers (Bent or Straight Knee) | Windshield Wipers | bent or straight knee |

### Interval line format (for the parser ticket)

```
N. **Intervals: <protocol name>** — <shape> · <total> min · work: <intensity> (<HR>, RPE <x>) · recover: <intensity> (<HR>) · any of: <modalities> *(cues)*
shape: <R> rounds · <work> work / <rest> recover [· <x> between sets]   (tempo, Norwegian 4×4, Tabata; optional '<S> sets × ' prefix)
       <S> sets × <R> rounds · 30s easy / 20s moderate / 10s sprint · <x> between sets   (30-20-10)
       <T> min continuous   (fartlek)
       1 × <T> test   (benchmark)
protocol type is read from the name: Tempo | Fartlek | 4×4 | 30-20-10 | Tabata | Benchmark
```

---

# WEEK 9 — FOUNDATION

## Monday — Session A: Total Body + Tempo Intervals (Foundation) · 56 min

**Warmup (10 min):** 4 min light bike or brisk walk @ RPE 3–4 *(or stationary bike, treadmill walk, elliptical, jump rope)* · 90/90 hip stretch 60s each side · World's greatest stretch 5 reps/side · Cat/cow 10 reps · Thoracic rotations 8/side · Passive deep squat hold 60s · Passive dead hang 60s
**Core (6 min):** Side Plank with Leg Abduction 2×30s/side *(hold + 8 abductions per side; Side plank position, lift top leg and hold; Squeeze glute med at top of each abduction; Hips stay stacked, no rolling forward; FRONTAL PLANE, obliques + glute med + hip stability)* · Ab Wheel Rollout 2×8 *(Kneeling, roll forward maintaining neutral spine; Go as far as you can control, don't collapse; Squeeze abs to pull back to start; Breathe out on return, brace on extension; SAGITTAL PLANE, anti-extension)* · rest 45s
1. **Superset 1** (upper + lower): Push Press 3×6 @ 70–75% effort, moderate, explosive *(POWER MOVE, dip and drive with legs, press overhead; Quick dip, quarter squat depth, explosive extension; Lock out overhead, controlled lower to shoulders; HR driver, should feel athletic, not grindy; Stay at the rack with your squat; Fulfills: POWER + VERTICAL PRESS. HR primer for intervals.)* + Barbell Back Squat 3×6 @ 70–75% of recent max, maintenance *(MAINTENANCE, familiar weight, quality reps; Full depth, hip crease below knee; Same rack as push press, no equipment change; Controlled tempo, no grinding; Fulfills: SQUAT pattern. Same rack as push press.)* · rest 75s *(SAME RACK: push press → squat, no equipment change; Upper (press) rests while lower (squat) works; Grip: push press = overhead press grip, squat = bar on back. No grip conflict with pull-ups in SS2.)*
2. **Superset 2** (upper + lower): Pull-Up 3×6–8 @ 70–75% effort *(or chin-up; GRIP IS FRESH, push press and squat don't tax grip; Dead hang at bottom, chin over bar at top; Full ROM, no kipping, no half reps; Band-assisted or lat pulldown sub if needed; Fulfills: VERTICAL PULL. Grip fresh, no prior grip demand.)* + Barbell Hip Thrust 3×10 @ 70–75% effort *(Back against bench, feet flat, drive through heels; Full hip extension, squeeze glutes HARD for 1 second at top; Controlled lower, don't just drop; Shortened-position glute contraction that no other exercise in the block provides; Week 1 + Week 3: hip thrust for glute maintenance in shortened position)* · rest 75s *(Pull-up bar + hip thrust bench setup nearby; ZERO fatigue overlap: pull-up = lats/biceps, hip thrust = glutes; Grip: pull-ups use hanging grip, hip thrust = barbell on hips. Zero conflict.; W1 + W3: Hip Thrust / W2 + W4: Machine Iso)*
3. **Intervals: Tempo Intervals (Foundation)** — 4 rounds · 3 min work / 2 min recover · 20 min · work: Comfortably hard, short phrases only (80–85% max HR, RPE 7/10) · recover: Easy movement, full sentences (60–70% max HR) · any of: bike, rower, treadmill, elliptical, ski erg, outdoor run, swimming *(NOT all-out, "comfortably hard"; Find your rhythm, don't push limits; Week 1 = establish baseline effort levels; HR should hit target by 2nd minute of each interval; Foundation protocol, Week 1 only)*

**Cooldown (5 min):** 2 min walk / light pedal *(Continue on interval modality at very easy pace; Let heart rate drift down naturally; RPE 2–3, conversational, relaxed)* · 3 min box breathing *(Sit or stand comfortably; Inhale through nose: 4 seconds; Hold: 4 seconds; Exhale through mouth: 4 seconds; Hold: 4 seconds; Repeat 8–10 cycles; Activates parasympathetic system, initiates recovery; Breathwork is part of the program, not optional)*

## Wednesday — Session B: Total Body + Easy Fartlek (Foundation) · 56 min

**Warmup (10 min):** 4 min light bike or brisk walk @ RPE 3–4 *(or stationary bike, treadmill walk, elliptical, jump rope)* · 90/90 hip stretch 60s each side · World's greatest stretch 5 reps/side · Cat/cow 10 reps · Thoracic rotations 8/side · Passive deep squat hold 60s · Passive dead hang 60s
**Core (6 min):** Reverse Crunch 2×15 *(Supine, curl hips off floor bringing knees toward chest; LOWER ABS, hips do the work, not momentum; Slow eccentric, control legs back down; SAGITTAL PLANE, lower abdominal emphasis)* · Side Plank with DB Lateral Raise 2×10/side *(Side plank position, light DB in top hand; Raise DB from hip to overhead in lateral raise arc; Hips stay stacked and lifted, don't sag; Dual benefit: obliques + deltoids + balance; FRONTAL PLANE, core + shoulder in one move)* · rest 45s
1. **Superset 1** (upper + lower): Dumbbell Bench Press 3×8 @ 70–75% effort *(MAINTENANCE, moderate weight, quality reps; BIG CHEST DRIVES TOWARDS THE WEIGHT; Full ROM, DBs to chest, full lockout; Chest rests completely during snatches; Fulfills: HORIZONTAL PRESS)* + Dumbbell One-Arm Snatch 3×5/arm @ 70% effort, explosive but controlled *(POWER MOVE, explosive hip extension drives DB overhead; Start from floor or hang position; Hip snap, arm guides, don't muscle it up; Catch with arm locked out, absorb with soft knees; MASSIVE HR driver, full body explosive movement; Fulfills: POWER + HINGE. Pairs perfectly with bench.)* · rest 75s *(Bench is stationary; snatch uses open floor next to bench; ZERO fatigue overlap: bench = horizontal push, snatch = hip extension + power)*
2. **Superset 2** (upper + lower): Single-Arm Dumbbell Row 3×8/arm @ 70–75% effort *(MAINTENANCE, clean reps, full ROM; Hand and knee on bench, pull DB to hip; Squeeze shoulder blade at top, full stretch at bottom; "Last rep = best rep", no body english; Fulfills: HORIZONTAL PULL)* + Leg Press 3×10 @ 70–75% effort, can load heavy safely *(ZERO spinal load, perfect for this block; Full depth, knees track over toes; Can load heavy for real maintenance stimulus; Fulfills: SQUAT with heavy loading, zero spinal load)* · rest 75s *(Row at any bench; leg press is the machine station; ZERO overlap: row = upper back/lats, leg press = quads/glutes)*
3. **Intervals: Easy Fartlek (Foundation)** — 20 min continuous · 20 min · work: Pickup surges when you feel like it, 20–40 seconds faster (80–90% max HR during surges, RPE 7–8/10 during surges) · recover: Easy base pace between surges (65–75% max HR) · any of: outdoor run, bike, treadmill, elliptical, rower *("Speed play", no wrong way to do this; Alternate faster surges with easy recovery at YOUR discretion; No clock-watching, go by feel; Aim for 6–10 surges across 20 minutes; "Fun fast" not "gasping for air"; Outdoor: use landmarks as surge targets; Fartlek = Swedish for "speed play". Psychologically accessible, no rigid structure.)*

**Cooldown (5 min):** 2 min walk / light pedal *(Continue on interval modality at very easy pace; Let heart rate drift down naturally; RPE 2–3, conversational, relaxed)* · 3 min box breathing *(Sit or stand comfortably; Inhale through nose: 4 seconds; Hold: 4 seconds; Exhale through mouth: 4 seconds; Hold: 4 seconds; Repeat 8–10 cycles; Activates parasympathetic system, initiates recovery; Breathwork is part of the program, not optional)*

## Friday — Session C: Total Body + Tempo Intervals (Foundation) · 56 min

**Warmup (10 min):** 4 min light bike or brisk walk @ RPE 3–4 *(or stationary bike, treadmill walk, elliptical, jump rope)* · 90/90 hip stretch 60s each side · World's greatest stretch 5 reps/side · Cat/cow 10 reps · Thoracic rotations 8/side · Passive deep squat hold 60s · Passive dead hang 60s
**Core (6 min):** Hanging Leg Raise 2×10 *(Dead hang from pull-up bar; Raise legs to parallel, or higher if able; CONTROL the descent, no swinging; Bend knees to regress, straight legs to progress; SAGITTAL PLANE, high-intensity anti-extension)* · Windshield Wipers 2×8/side *(bent knee; Supine, arms out to sides, knees bent at 90°; Rotate knees side to side with CONTROL; Shoulders stay flat on floor throughout; Straight leg progression available for advanced; TRANSVERSE PLANE, rotational core control)* · rest 45s
1. **Superset 1** (upper + lower): Single-Leg DB OHP 3×8 @ 65–70% effort, balance is the challenge *(both arms; 4 per leg stance; Stand on one leg, press BOTH dumbbells overhead simultaneously; Both arms = faster than single-arm, still challenges balance; Switch standing leg halfway, 4 reps each; Core braced, don't lean, balance IS the stimulus; Use lighter weight than bilateral, balance limits load; Fulfills: VERTICAL PRESS + BALANCE)* + Dumbbell Jump Lunge 3×6/leg @ Week 1: BODYWEIGHT ONLY, learn the pattern *(WEEK 1: NO DUMBBELLS, bodyweight only, learn landing mechanics; Lunge position, jump and switch legs in the air; Land SOFTLY, absorb through the whole foot; If jump feels unstable, do alternating reverse lunges instead; Add DBs starting Week 2; Fulfills: POWER + SINGLE-LEG. Bodyweight W1, loaded W2+.)* · rest 75s *(Both use open floor, no equipment conflict; Jump lunges = explosive legs → OHP on 1 leg = stability legs. Different demand.)*
2. **Superset 2** (upper + lower): Decline Dumbbell Pullover 3×10 @ 70–75% effort, can go moderately heavy safely *(Decline bench, DB held with both hands over chest; Lower behind head with slight elbow bend, feel the stretch; Pull back using lats and chest, not arms; ZERO grip or back fatigue, perfect pairing with Seedman DL; Breathe: exhale on pull, inhale on stretch; Fulfills: PULL, shoulder extension vector, lats, chest, triceps; Counts as pull, lats loaded through different vector than rows/pull-ups)* + Seedman Deadlift 3×5 @ 75–80% of recent max, heaviest exercise in the block *(Seedman stretched pause 3s, short ROM; HEAVIEST MAINTENANCE LIFT IN THE BLOCK; Eccentric isometric: 3-second pause in stretched position; Short ROM, lower to mid-shin, not full floor; The pause REDUCES total reps needed for maintenance stimulus; Grip the bar hard, brace core, control the eccentric; Only Seedman exercise in the entire VO2 block; Fulfills: HINGE with heavy loading; Seedman pause = heavier loading, fewer reps = efficient strength maintenance)* · rest 75s *(Decline bench nearby; DL barbell on floor; ZERO fatigue overlap: pullover = shoulder extension, DL = hip extension; Grip: pullover = single DB cupped in hands, DL = barbell. Different demand.; This is THE zero-conflict pairing, built the session around it)*
3. **Intervals: Tempo Intervals (Foundation)** — 4 rounds · 3 min work / 2 min recover · 20 min · work: Comfortably hard, short phrases only (80–85% max HR, RPE 7/10) · recover: Easy movement, full sentences (60–70% max HR) · any of: bike, rower, treadmill, elliptical, ski erg, outdoor run, swimming *(NOT all-out, "comfortably hard"; Find your rhythm, don't push limits; Week 1 = establish baseline effort levels; HR should hit target by 2nd minute of each interval; Foundation protocol, Week 1 only)*

**Cooldown (5 min):** 2 min walk / light pedal *(Continue on interval modality at very easy pace; Let heart rate drift down naturally; RPE 2–3, conversational, relaxed)* · 3 min box breathing *(Sit or stand comfortably; Inhale through nose: 4 seconds; Hold: 4 seconds; Exhale through mouth: 4 seconds; Hold: 4 seconds; Repeat 8–10 cycles; Activates parasympathetic system, initiates recovery; Breathwork is part of the program, not optional)*

# WEEK 10 — BUILD

## Monday — Session A: Total Body + Norwegian 4×4 (Build) · 57 min

**Warmup (10 min):** 4 min light bike or brisk walk @ RPE 3–4 *(or stationary bike, treadmill walk, elliptical, jump rope)* · 90/90 hip stretch 60s each side · World's greatest stretch 5 reps/side · Cat/cow 10 reps · Thoracic rotations 8/side · Passive deep squat hold 60s · Passive dead hang 60s
**Core (6 min):** Side Plank with Leg Abduction 2×35s/side *(hold + 10 abductions per side; Progression: longer hold + 2 more abductions than Week 1)* · Ab Wheel Rollout 2×10 *(Rep increase, 8 → 10; Extend further if Week 1 felt comfortable)* · rest 45s
1. **Superset 1** (upper + lower): Push Press 2×6 @ 75% effort *(2 sets, Norwegian 4-by-4 is the priority this week; Same or slightly heavier than Week 1; Explosive dip-and-drive)* + Barbell Back Squat 2×6 @ 75% of recent max *(2 sets, save legs for 4-by-4 intervals; Quality depth, controlled tempo)* · rest 60s
2. **Superset 2** (upper + lower): Pull-Up 2×6–8 @ 75% effort *(or chin-up; Grip fresh from pressing and squatting; 2 clean sets, full ROM)* + Leg Curl 2×12 @ 70% effort *(Full contraction at top, controlled extension; Hamstring maintenance, complements snatch and DL from other sessions; Slow eccentric, 3 seconds down; Week 2 machine isolation rotation)* · rest 60s *(W2: Leg curl, hamstring maintenance. Hip thrust returns Week 3.)*
3. **Intervals: Norwegian 4×4 (Build — 3 Rounds)** — 3 rounds · 4 min work / 3 min recover · 21 min · work: Hard, no talking, legs burning, breathing heavy (90–95% max HR, RPE 8–9/10) · recover: Active recovery, easy movement, catch breath (65–75% max HR) · any of: bike, rower, treadmill, elliptical, ski erg, outdoor run, swimming *(THE gold standard VO2 max protocol; 3 rounds this week, building to 4 next week; HR should reach 90%+ by minute 2–3 of each interval; Lifting primed your HR, you'll reach zone faster; If you can talk in full sentences, push harder; Active recovery = keep moving, don't stop; 2024 meta-analysis, 34 studies: ~7% VO2 improvement in 8 weeks at 2×/week)*

**Cooldown (5 min):** 2 min walk / light pedal *(Continue on interval modality at very easy pace; Let heart rate drift down naturally; RPE 2–3, conversational, relaxed)* · 3 min box breathing *(Sit or stand comfortably; Inhale through nose: 4 seconds; Hold: 4 seconds; Exhale through mouth: 4 seconds; Hold: 4 seconds; Repeat 8–10 cycles; Activates parasympathetic system, initiates recovery; Breathwork is part of the program, not optional)*

## Wednesday — Session B: Total Body + 30-20-10 (Build) · 53 min

**Warmup (10 min):** 4 min light bike or brisk walk @ RPE 3–4 *(or stationary bike, treadmill walk, elliptical, jump rope)* · 90/90 hip stretch 60s each side · World's greatest stretch 5 reps/side · Cat/cow 10 reps · Thoracic rotations 8/side · Passive deep squat hold 60s · Passive dead hang 60s
**Core (6 min):** Reverse Crunch 2×18 *(Rep increase, 15 → 18; Slow eccentric)* · Side Plank with DB Lateral Raise 2×12/side *(Rep increase, 10 → 12; Same light DB, hips stacked and lifted)* · rest 45s
1. **Superset 1** (upper + lower): Dumbbell Bench Press 2×8 @ 75% effort *(BIG CHEST DRIVES TOWARDS THE WEIGHT; 2 sets, interval intensity increasing)* + Dumbbell One-Arm Snatch 2×5/arm @ 75% effort, explosive *(Same weight as Week 1, reduced sets; Explosive hip snap, MASSIVE HR driver before 30-20–10)* · rest 60s
2. **Superset 2** (upper + lower): Single-Arm Dumbbell Row 2×8/arm @ 75% effort *("Last rep = best rep"; 2 sets, maintenance)* + Leg Press 2×10 @ 75% effort *(Zero spinal load, full depth; 2 sets, enough for maintenance)* · rest 60s
3. **Intervals: 30-20-10 (Bangsbo Protocol)** — 3 sets × 5 rounds · 30s easy / 20s moderate / 10s sprint · 2 min between sets · 16 min · work: 30s EASY (RPE 4) → 20s MODERATE (RPE 7) → 10s ALL-OUT SPRINT (RPE 10) (RPE 4 → 7 → 10) · recover: Complete rest or very easy movement · any of: bike, rower, treadmill, outdoor run, ski erg *(Only 10 seconds of sprinting per minute, you can do ANYTHING for 10 seconds; Each block = 5 rounds of 30-20–10, 5 min work; 3 blocks with 2 min rest between; 30s easy = genuinely EASY, use it to recover; 20s moderate = steady push, tempo effort; 10s sprint = MAXIMUM, empty the tank; Bangsbo et al.: ~4% VO2 improvement in trained runners in 7 weeks; SIT-type: drives peripheral/muscular adaptations complementary to 4-by-4)*

**Cooldown (5 min):** 2 min walk / light pedal *(Continue on interval modality at very easy pace; Let heart rate drift down naturally; RPE 2–3, conversational, relaxed)* · 3 min box breathing *(Sit or stand comfortably; Inhale through nose: 4 seconds; Hold: 4 seconds; Exhale through mouth: 4 seconds; Hold: 4 seconds; Repeat 8–10 cycles; Activates parasympathetic system, initiates recovery; Breathwork is part of the program, not optional)*

## Friday — Session C: Total Body + Norwegian 4×4 (Build) · 57 min

**Warmup (10 min):** 4 min light bike or brisk walk @ RPE 3–4 *(or stationary bike, treadmill walk, elliptical, jump rope)* · 90/90 hip stretch 60s each side · World's greatest stretch 5 reps/side · Cat/cow 10 reps · Thoracic rotations 8/side · Passive deep squat hold 60s · Passive dead hang 60s
**Core (6 min):** Hanging Leg Raise 2×12 *(Rep increase, 10 → 12; Control the descent)* · Windshield Wipers 2×10/side *(bent knee; Rep increase, 8 → 10; Controlled rotation, shoulders flat)* · rest 45s
1. **Superset 1** (upper + lower): Single-Leg DB OHP 2×8 @ 70% effort *(both arms; 4 per leg stance; Same or slight increase from Week 1; Balance should feel more natural)* + Dumbbell Jump Lunge 2×6/leg @ Week 2: ADD LIGHT DUMBBELLS *(Light DBs, 10–15 lbs to start; Same landing mechanics as Week 1; Stay bodyweight if balance is shaky with DBs)* · rest 60s
2. **Superset 2** (upper + lower): Decline Dumbbell Pullover 2×10 @ 75% effort *(2 sets, preserve energy for 4-by-4; Same weight, focus on stretch and contraction)* + Seedman Deadlift 2×5 @ 75–80% of recent max *(Seedman stretched pause 3s, short ROM; 2 sets of 5 with 3-second pause, sufficient maintenance; Same weight as Week 1, peak INTERVALS not peak lifting)* · rest 60s
3. **Intervals: Norwegian 4×4 (Build — 3 Rounds)** — 3 rounds · 4 min work / 3 min recover · 21 min · work: Hard, no talking, legs burning, breathing heavy (90–95% max HR, RPE 8–9/10) · recover: Active recovery, easy movement, catch breath (65–75% max HR) · any of: bike, rower, treadmill, elliptical, ski erg, outdoor run, swimming *(THE gold standard VO2 max protocol; 3 rounds this week, building to 4 next week; HR should reach 90%+ by minute 2–3 of each interval; Lifting primed your HR, you'll reach zone faster; If you can talk in full sentences, push harder; Active recovery = keep moving, don't stop; 2024 meta-analysis, 34 studies: ~7% VO2 improvement in 8 weeks at 2×/week)*

**Cooldown (5 min):** 2 min walk / light pedal *(Continue on interval modality at very easy pace; Let heart rate drift down naturally; RPE 2–3, conversational, relaxed)* · 3 min box breathing *(Sit or stand comfortably; Inhale through nose: 4 seconds; Hold: 4 seconds; Exhale through mouth: 4 seconds; Hold: 4 seconds; Repeat 8–10 cycles; Activates parasympathetic system, initiates recovery; Breathwork is part of the program, not optional)*

# WEEK 11 — PEAK

## Monday — Session A: Total Body + Norwegian 4×4 PEAK · 61 min

**Warmup (10 min):** 4 min light bike or brisk walk @ RPE 3–4 *(or stationary bike, treadmill walk, elliptical, jump rope)* · 90/90 hip stretch 60s each side · World's greatest stretch 5 reps/side · Cat/cow 10 reps · Thoracic rotations 8/side · Passive deep squat hold 60s · Passive dead hang 60s
**Core (6 min):** Side Plank with Leg Abduction 2×40s/side *(hold + 10 abductions per side; Peak core: 40s hold)* · Ab Wheel Rollout 2×10 *(Consistent from Week 2; Extend further if comfortable, peak week)* · rest 45s
1. **Superset 1** (upper + lower): Push Press 2×6 @ 75% effort, same as Week 2 *(Same weight as Week 2, peak INTERVALS not peak lifting; Save legs for full 4-round 4-by-4)* + Barbell Back Squat 2×6 @ 75%, same as Week 2 *(NO increase from Week 2; Quality reps, controlled depth)* · rest 60s
2. **Superset 2** (upper + lower): Pull-Up 2×6–8 @ 75% effort *(or chin-up; Full ROM, controlled; Save everything for 4 full rounds of 4-by-4)* + Barbell Hip Thrust 2×10 @ 75% effort *(2 sets, peak interval week, conserve for 4-by-4; Same weight as Week 1, full squeeze at top; Week 3: reduced sets for peak interval week)* · rest 60s *(W3: Hip thrust returns. Same weight as W1, 2 sets.)*
3. **Intervals: Norwegian 4×4 (Peak — Full 4 Rounds)** — 4 rounds · 4 min work / 3 min recover · 28 min · work: Very hard, maximum sustainable effort for 4 minutes (90–95% max HR, RPE 9/10) · recover: Active recovery (65–75% max HR) · any of: bike, rower, treadmill, elliptical, ski erg, outdoor run, swimming *(Full protocol, peak week stimulus; You've done 3 rounds. One more. You can do this.; Don't blow up on round 1, save gas for round 4; CONSISTENT effort across all 4 rounds; Most important single session of the block; Peak stimulus, maximum time above 90% VO2max in one session)*

**Cooldown (5 min):** 2 min walk / light pedal *(Continue on interval modality at very easy pace; Let heart rate drift down naturally; RPE 2–3, conversational, relaxed)* · 3 min box breathing *(Sit or stand comfortably; Inhale through nose: 4 seconds; Hold: 4 seconds; Exhale through mouth: 4 seconds; Hold: 4 seconds; Repeat 8–10 cycles; Activates parasympathetic system, initiates recovery; Breathwork is part of the program, not optional)*

## Wednesday — Session B: Total Body + Tabata Variant (PEAK) · 53 min

**Warmup (10 min):** 4 min light bike or brisk walk @ RPE 3–4 *(or stationary bike, treadmill walk, elliptical, jump rope)* · 90/90 hip stretch 60s each side · World's greatest stretch 5 reps/side · Cat/cow 10 reps · Thoracic rotations 8/side · Passive deep squat hold 60s · Passive dead hang 60s
**Core (6 min):** Reverse Crunch 2×18 *(Consistent from Week 2)* · Side Plank with DB Lateral Raise 2×12/side *(Consistent from Week 2; Enjoy this, Tabata is coming)* · rest 45s
1. **Superset 1** (upper + lower): Dumbbell Bench Press 2×8 @ 75% effort *(BIG CHEST DRIVES TOWARDS THE WEIGHT; Same weight as Week 2, peak intervals not peak pressing)* + Dumbbell One-Arm Snatch 2×5/arm @ 75% effort, explosive *(Same weight as Week 2; Prime the system for Tabata)* · rest 60s
2. **Superset 2** (upper + lower): Single-Arm Dumbbell Row 2×8/arm @ 75% effort *(Clean reps, enjoy the calm before Tabata)* + Leg Press 2×10 @ 75% effort *(Same weight as Week 2, full depth)* · rest 60s
3. **Intervals: Tabata Variant** — 3 sets × 8 rounds · 20s work / 10s recover · 3 min between sets · 16 min · work: MAXIMUM effort, absolutely everything (95–100% max HR, RPE 10/10) · recover: Complete rest (stay on equipment) · any of: bike, rower, ski erg *(BIKE OR ROWER ONLY, form degrades on treadmill at max effort; Each set = 8 rounds of 20s on / 10s off, 4 min; 3 sets with 3 min rest between; Set 1 feels manageable. Set 3 will be brutal. That's the point.; If you're not seeing stars by round 6, push harder; Original Tabata study, 1996: 15% VO2 improvement in 6 weeks; Drives anaerobic capacity + VO2 max simultaneously; ONLY prescribed in Week 3, peak week)*

**Cooldown (5 min):** 2 min walk / light pedal *(Continue on interval modality at very easy pace; Let heart rate drift down naturally; RPE 2–3, conversational, relaxed)* · 3 min box breathing *(Sit or stand comfortably; Inhale through nose: 4 seconds; Hold: 4 seconds; Exhale through mouth: 4 seconds; Hold: 4 seconds; Repeat 8–10 cycles; Activates parasympathetic system, initiates recovery; Breathwork is part of the program, not optional)*

## Friday — Session C: Total Body + Norwegian 4×4 PEAK · 61 min

**Warmup (10 min):** 4 min light bike or brisk walk @ RPE 3–4 *(or stationary bike, treadmill walk, elliptical, jump rope)* · 90/90 hip stretch 60s each side · World's greatest stretch 5 reps/side · Cat/cow 10 reps · Thoracic rotations 8/side · Passive deep squat hold 60s · Passive dead hang 60s
**Core (6 min):** Hanging Leg Raise 2×12 *(Consistent from Week 2, show your progress)* · Windshield Wipers 2×10/side *(bent or straight knee; Option to progress to straight legs; Consistent from Week 2)* · rest 45s
1. **Superset 1** (upper + lower): Single-Leg DB OHP 2×8 @ 70% effort *(both arms; 4 per leg stance; Balance should feel natural by Week 3; Consistency during peak week)* + Dumbbell Jump Lunge 2×6/leg @ Same DB weight as Week 2 *(Same weight as Week 2, peak INTERVALS not peak lunges; Explosive, soft landings)* · rest 60s
2. **Superset 2** (upper + lower): Decline Dumbbell Pullover 2×10 @ 75% effort *(Consistent, big stretch, controlled pull)* + Seedman Deadlift 2×5 @ 75–80% of recent max *(Seedman stretched pause 3s, short ROM; Same weight as Week 2, don't push DL during peak interval week; 3-second pause, controlled)* · rest 60s
3. **Intervals: Norwegian 4×4 (Peak — Full 4 Rounds)** — 4 rounds · 4 min work / 3 min recover · 28 min · work: Very hard, maximum sustainable effort for 4 minutes (90–95% max HR, RPE 9/10) · recover: Active recovery (65–75% max HR) · any of: bike, rower, treadmill, elliptical, ski erg, outdoor run, swimming *(Full protocol, peak week stimulus; You've done 3 rounds. One more. You can do this.; Don't blow up on round 1, save gas for round 4; CONSISTENT effort across all 4 rounds; Most important single session of the block; Peak stimulus, maximum time above 90% VO2max in one session)*

**Cooldown (5 min):** 2 min walk / light pedal *(Continue on interval modality at very easy pace; Let heart rate drift down naturally; RPE 2–3, conversational, relaxed)* · 3 min box breathing *(Sit or stand comfortably; Inhale through nose: 4 seconds; Hold: 4 seconds; Exhale through mouth: 4 seconds; Hold: 4 seconds; Repeat 8–10 cycles; Activates parasympathetic system, initiates recovery; Breathwork is part of the program, not optional)*

# WEEK 12 — TEST WEEK / BLOCK FINISHER

## Monday — Session A: Total Body + Moderate Fartlek (Test Week) · 50 min

**Warmup (10 min):** 4 min light bike or brisk walk @ RPE 3–4 *(or stationary bike, treadmill walk, elliptical, jump rope)* · 90/90 hip stretch 60s each side · World's greatest stretch 5 reps/side · Cat/cow 10 reps · Thoracic rotations 8/side · Passive deep squat hold 60s · Passive dead hang 60s
**Core (6 min):** Side Plank with Leg Abduction 2×30s/side *(hold + 8 abductions per side; Back to Week 1 volume, test week = recovery)* · Ab Wheel Rollout 2×8 *(Back to Week 1 volume, stay fresh for Wednesday)* · rest 45s
1. **Superset 1** (upper + lower): Push Press 2×5 @ 70% effort, lighter *(TEST WEEK DELOAD, lighter, fewer reps; Wake up the system, don't fatigue it)* + Barbell Back Squat 2×5 @ 70% of recent max, lighter *(TEST WEEK, go lighter, move well)* · rest 75s
2. **Superset 2** (upper + lower): Pull-Up 2×5–6 @ 65–70% effort *(or chin-up; Light, save energy for Wednesday benchmark)* + Leg Extension 2×10 @ 60% effort, test week deload *(light; Light, save everything for benchmark test Wednesday; Controlled, full ROM, easy effort; Week 4, test week deload, light quad maintenance)* · rest 75s *(W4: Light leg extension, test week deload. Hip thrust not needed before benchmark.)*
3. **Intervals: Moderate Fartlek (Recovery)** — 15 min continuous · 15 min · work: Gentle pickups, 15–30 seconds at moderate effort (80–85% max HR during surges, RPE 6–7/10 during surges) · recover: Easy base pace (65–75% max HR) · any of: outdoor run, bike, treadmill, elliptical, rower, swimming *(Test week, RECOVERY session, not a push; 4–6 gentle pickups across 15 minutes; Save energy for benchmark test)*

**Cooldown (5 min):** 2 min walk / light pedal *(Continue on interval modality at very easy pace; Let heart rate drift down naturally; RPE 2–3, conversational, relaxed)* · 3 min box breathing *(Sit or stand comfortably; Inhale through nose: 4 seconds; Hold: 4 seconds; Exhale through mouth: 4 seconds; Hold: 4 seconds; Repeat 8–10 cycles; Activates parasympathetic system, initiates recovery; Breathwork is part of the program, not optional)*

## Wednesday — Session B: Total Body + BENCHMARK ASSESSMENT · 53 min

**Warmup (10 min):** 5 min light bike or brisk walk — slightly longer for test @ RPE 3–4, building to 5 in final minute *(or stationary bike, treadmill walk, elliptical)* · 90/90 hip stretch 45s each side · World's greatest stretch 5 reps/side · Cat/cow 8 reps · Thoracic rotations 6/side · Passive deep squat hold 30s (shortened for test day)
**Core (4 min):** Reverse Crunch 1×12 *(Single set, activation only. Every ounce goes to benchmark.)* · Side Plank with DB Lateral Raise 1×8/side *(Single set, light, quick)* · rest 30s
1. **Superset 1** (upper + lower): Dumbbell Bench Press 2×6 @ 65% effort, LIGHT *(TEST DAY, lighter than any other week)* + Dumbbell One-Arm Snatch 2×4/arm @ 65% effort, activation only *(Reduced reps, lighter weight; Just enough to activate CNS and prime HR)* · rest 60s
2. **Superset 2** (upper + lower): Single-Arm Dumbbell Row 2×6/arm @ 65% effort *(Light, smooth pulls)* + Leg Press 2×8 @ 65% effort *(LIGHT, then head to your test modality)* · rest 90s *(Extra rest before benchmark, let HR settle to 70–75%)*
3. **Intervals: Benchmark Assessment** — 1 × 12 min test · 18 min · work: Best sustainable effort for 12 min (Cooper) OR 20-min time trial (85–95% max HR, climbs throughout, RPE 8–9/10 avg, building to 9–10/10 final 2 min) · recover: N/A, continuous effort · any of: bike, rower, treadmill, outdoor run, ski erg *(CHOOSE YOUR TEST, same modality every time:;   Option A: Cooper 12-Min Test, max distance in 12 min;   Option B: 20-Min Time Trial, max avg pace/watts for 20 min; Pacing: start 85%, build to 90% by min 4, finish at max; RECORD YOUR RESULT, this tracks VO2 progress all year; Per Galpin: Cooper test is accessible, research-validated, equipment-agnostic; Score tracked monthly during maintenance, decline >5% triggers early VO2 block)*

**Cooldown (6 min):** 3 min extended walk-down *(Continue moving at very easy pace on test modality; Let HR drift down, don't stop abruptly; Hydrate)* · 3 min box breathing *(Inhale 4s → Hold 4s → Exhale 4s → Hold 4s; 8–10 cycles; RECORD YOUR BENCHMARK SCORE before you forget; This number tracks VO2 progress for the next 12 weeks)*

## Friday — Session C: Total Body + Light Tempo (Block Finisher) · 50 min

**Warmup (10 min):** 4 min light bike or brisk walk @ RPE 3–4 *(or stationary bike, treadmill walk, elliptical, jump rope)* · 90/90 hip stretch 60s each side · World's greatest stretch 5 reps/side · Cat/cow 10 reps · Thoracic rotations 8/side · Passive deep squat hold 60s · Passive dead hang 60s
**Core (6 min):** Hanging Leg Raise 2×10 *(Back to Week 1 volume, easy finish)* · Windshield Wipers 2×8/side *(bent knee; Back to Week 1 volume, block finisher)* · rest 45s
1. **Superset 1** (upper + lower): Single-Leg DB OHP 2×8 @ 65% effort *(both arms; 4 per leg stance; Light, block finisher; Notice how much your balance improved over 4 weeks)* + Dumbbell Jump Lunge 2×5/leg @ Light DBs, reduced volume *(Reduced reps, 6 → 5, block finisher; Light, explosive, fun)* · rest 75s
2. **Superset 2** (upper + lower): Decline Dumbbell Pullover 2×8 @ 65–70% effort *(Light, enjoy the stretch, block almost done)* + Seedman Deadlift 2×4 @ 70–75% of recent max *(Seedman stretched pause 3s, short ROM; Reduced reps, 5 → 4 and lighter load; Last Seedman DL of the block, maintain the pattern)* · rest 75s
3. **Intervals: Light Tempo (Block Finisher)** — 4 rounds · 2 min work / 2 min recover · 15 min · work: Moderate, conversational but purposeful (75–80% max HR, RPE 6/10) · recover: Easy movement (60–70% max HR) · any of: bike, rower, treadmill, elliptical, ski erg, outdoor run, swimming *(Block finisher, COOLDOWN session for the entire block; Lower intensity than Week 1 tempo; Celebrate finishing the block, you earned it)*

**Cooldown (5 min):** 2 min walk / light pedal *(Easy movement, VO2 block COMPLETE)* · 3 min box breathing (block closer) *(Inhale 4s → Hold 4s → Exhale 4s → Hold 4s; 10 cycles, take your time; Reflect: favorite interval protocol? Best modality?; Note your test modality and score, the monthly maintenance benchmark must match it; NEXT WEEK: Drive block. Fresh shoulders, OHP and hip thrust emphasis. Get excited.)*

