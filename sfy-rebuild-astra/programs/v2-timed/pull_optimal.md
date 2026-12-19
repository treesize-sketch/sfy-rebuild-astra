# Pull Block — Deadlift / Pull-Up Emphasis — Optimal Tier
## Weeks 5–8 | Upper/Lower Split | 4 Sessions/Week | Every session ≤60 min

*Re-audited against SFY Program Audit v1.5 (item 22, Time Budget Verification). Source-of-truth base: the shipped v1.4 block; this pass is the timed rebuild.*

**Durations:** every session below was costed with `tools-node/cost_block.mjs` on 2026-09-16. The minute figure in each day header is computed, not asserted. Three corrections are applied on top of the tool's raw figure, because the tool is wrong in known ways:

1. **Push Press** is read as a bodyweight movement, so Monday and Thursday figures add **+2.25 min** for the barbell station it actually needs.
2. **Ramp sets.** The tool charges a flat 4 min ramp on a barbell strength primary and 1 min on a power primary. The real prescription is on the lift lines: **no deadlift or RDL ramp in W5, one set in W6, two sets in W7–W8, and none on the depth jump.** Lower days therefore subtract the tool's 5 min of assumed ramp and add back the real 0–2 min. Ramp sets are costed where they happen, immediately before their lift — never moved into the warmup.
3. **"rest 3–5 min"** is unreadable to the tool, so the Week 8 tests are costed at **180s**, the low end of what is written.

---

## What changed in v3.0

The v1.4 sessions measured 33–76 min against a 60-minute cap, and nine of sixteen ran over. This rebuild fits the clock with every primary set count intact.

- **Primary volume is untouched.** Push Press 4×6 / 4×5 / 5×4, Pull-Ups and Chin-Ups 4×10 / 4×6 / 4×4–6, Deadlift 4×8 / 4×5 / 4×3–5, RDL 4×10 / 3×8 / 3×6, Depth Jump 3×5 / 4×4 / 4×3. Nothing was cut from the lifts the block exists for.
- **Depth jump rest is 90s** through the training weeks (was 120–180s). It is a reactive-quality lift, not a grinding one, and the shorter rest is what bought the clock back on every lower day. The Week 8 test keeps full rest between attempts.
- **Supersets run 2 rounds**, except Week 7 Tuesday's finisher, which still fits at 3.
- **The light primer drops to 2 sets** on W5 Tue, W6 Tue, W7 Mon and W7 Thu — the four days that needed one more minute. It is a priming job, not a PR slot.
- **Tuesday pairs Hip Thrust with Step-Up.** One contested station, stationary plus mobile. The hip thrust was paying 2.75 min of its own barbell setup for six light sets.
- **Reverse Nordic moves and thins.** It was on all three training Saturdays; it now runs 2×10 on W5 Tue, W7 Sat and W8 Sat. That is quad isolation in three weeks of four instead of three of three — a deliberate reduction, not an oversight. See the open question at the foot of this file.
- **Explicit rest on every slot**; warmup 8 / core 4 / cooldown 2 written on every day. W6–W8 previously had no warmup or cooldown line at all.
- **Four PR tests now reach the member.** The W8 Pull-Up, Depth Jump, Chin-Up and Bulgarian TESTs were written in shapes the app silently discards — Week 8 Monday, the *Pull-Up Test day*, had no pull-up row at all.
- **Prescriptions the app was misreading are fixed.** `1×6, 3×4` (W7 pull-ups and chin-ups) and `1×5, 2×3, 1×3` (W7 deadlift) each showed a single set; they are now one range prescription with the scheme as a note. The triple raise's `3×(8/8/8)` rendered as 3×8 or inherited its partner's reps; it is now `2×8` with the three directions as a note.
- Day count, day order and weekday labels are unchanged, so saved logs keep resolving.

---

## Block Architecture

**Position in cycle:** Weeks 5–8 (second block, follows Push, precedes Engine).
**Split:** Upper 1 (Mon) / Lower 1 (Tue) / Upper 2 (Thu) / Lower 2 (Sat).
**Strength primaries (PR tracked):** Pull-Up (Seedman short ROM), Chin-Up (Seedman short ROM), Seedman Hybrid Deadlift, Romanian Deadlift.
**Power primaries (PR tracked):** Depth Jump (lower days, rebound jump height), Push Press (upper days, load × reps).
**Progression:** W5 deload/intro (~60%, higher reps) → W6 build (75–80%) → W7 peak (85–90%) → W8 max test.

### Frequency & Pattern Logic
- **Pull 2×:** Pull-ups (Mon) + Chin-ups (Thu) — vertical pull twice weekly, grip-biased.
- **Deadlift pattern 2×:** Seedman Hybrid Deadlift (Tue, heavy) + RDL (Sat, volume) — hinge load distributed, with a rest day after the heavier Saturday combination.
- **Knee + hip each lower day:** Tue = deadlift (hip) + step-up (knee); Sat = RDL (hip) + Bulgarian (knee). Two distinct knee moves, hip covered by the deadlift-pattern primary each day.
- **Hip thrust = maintenance only** (2–3× light) — deadlift and RDL already own hip extension, so hip thrust is not a weekly fixture. It is paired with the step-up on Tuesdays.
- **Power 2× per pattern:** depth jump (Tue + Sat) and push press (Mon + Thu) each get two progression exposures per week, mirroring the strength primaries.

---

## Power Scheme (locked for the block)

| Day | Heavy power primary (locked, PR) | Light primer (rotates weekly) |
|---|---|---|
| **Mon — Upper 1** | Push Press — load × reps | Lateral bound → skater jump → box jump → lateral bound (light) |
| **Tue — Lower 1** | Depth Jump — rebound jump height | MB rotational throw → MB scoop throw → MB shotput throw → MB rotational (light) |
| **Thu — Upper 2** | Push Press — load × reps | Box jump → lateral bound → skater jump → box jump (light) |
| **Sat — Lower 2** | Depth Jump — rebound jump height | MB scoop throw → MB rotational throw → MB shotput throw → MB scoop (light) |

Lower-day primers are rotational/diagonal throws — they carry the coil-led transverse slot (item 4). Upper-day primers are jumps/bounds (non-push, so they don't compete with the push-press heavy lift, item 5d).

**Skill tiers (power):**
- *Push Press* — Foundation: DB push press from rack / light load · Intermediate: BB push press · Advanced: push jerk.
- *Depth Jump* — box capped ~18″ all tiers. Foundation: ~12″ box, drop and stick / small rebound · Intermediate: ~18″, drop to a fast rebound jump · Advanced: ~18″, maximal reactive rebound, minimal ground contact. Tier difference is reactive demand, not box height.

---

## Session Template

```
Warmup (8 min)   — 3 min athletic primer + mobility
                   (lower days: lateral band walk / glute-med activation here)
Core (4 min)     — 2 moves, 2 sets (see Core Rotation)
1. Light power primer    (rotates weekly; 2-3 sets)
2. Heavy power primary   (locked; PR-tracked; depth jump rests 90s)
3. Strength primary      (Seedman; PR-tracked; ramp sets written here, not in the warmup)
4. Accessory / pair      (Tue: hip thrust + step-up · Sat: Bulgarian · upper days: coil superset)
5. Finisher superset     (stationary + mobile, 2 rounds, isolation staples)
Cooldown (2 min) — dead hang · deep squat hold
```

**Standing rules:** Seedman short-ROM pull/chin-up (eyes to bar, pause 3s short of dead hang) · Seedman hybrid deadlift (hybrid stance, 3s floor pause, explode) · Seedman RDL (3s stretch pause) · single-limb lifts capped 8RM (no 3RM) · rows never PR-tracked · rest: depth jump 90s / push press 120–180s / strength primary 150–180s / accessory 90s / superset 75–90s.

---

## Core Rotation (4 min, 2 moves/session, 2 sets each)

| Week | Mon | Tue | Thu | Sat |
|---|---|---|---|---|
| **5** | Hanging Leg Raise · Windshield Wipers | Bicycle Crunch · Deadbug | Side Plank + Lateral Raise · Ab Wheel Rollout | Copenhagen Plank · Hollow Hold |
| **6** | Side Plank + Rear Delt Fly · Reverse Crunch | Kazakhstan Crunch · Tuck-Ups | Hanging Leg Raise · Russian Twist | Side Plank + Leg Abduction · Deadbug |
| **7** | Side Plank + Leg & Hip Lift · Cable Crunch | Windshield Wipers · Deadbug | Side Hip Lift · Bicycle Crunch | Kazakhstan Crunch · Hanging Oblique Leg Raise |
| **8** | Reverse Crunch · V-Up | Side Plank · Tuck-Ups | Side Plank + Leg Abduction · Ab Wheel Rollout | Hollow Hold · Cable Crunch |

*Side-plank family ≤2×/week; no variety repeats more than twice in the block; leg-abduction variants kept off Tuesday (band-walk activation day). Unchanged from v1.4 except that each move now runs 2 sets in a 4-minute block.*

---

# WEEK 5 — DELOAD / INTRODUCTION (~60%, higher reps)

## Monday — Upper 1: Pull-Up Priority · 58 min

**Warmup (8 min):** 3 min athletic primer (rope / ladder) · shoulder mobility · scap pull-ups · band pull-aparts
**Core (4 min):** Hanging Leg Raise 2×8 · Windshield Wipers 2×8/side · rest 30s
1. **Lateral Bound** — *light primer* — 3×6/side · rest 90s. Push off the outside leg, stick the landing.
2. **Push Press** — *heavy power, PR: load × reps* — 4×6 @ 60% · rest 120s. Quarter dip, explosive drive, soft catch, grip relaxed. *Week 5 baseline.*
3. **Pull-Ups** — *Seedman SHORT ROM (pause 3s), PR* — 4×10 @ 60% BW or assisted · rest 150s · tempo 3-0-X-0. Eyes to bar; pause short of dead hang.
4. **Superset 1** (stationary + mobile): Rotational Cable Row 2×12/side *(transverse coil lead + back)* + Single-Leg Triple Raise 2×8 *(8 front, 8 lateral, 8 rear — delt staple)* · rest 90s
5. **Finisher Superset** (stationary + mobile): KB Fly 2×12 *(pec staple, weekly)* + Single-Leg DB Curl 2×12/arm *(biceps staple)* · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

## Tuesday — Lower 1: Deadlift Priority · 60 min

**Warmup (8 min):** 3 min athletic primer · hip mobility · lateral band walk · glute activation
**Core (4 min):** Bicycle Crunch 2×12/side · Deadbug 2×10/side · rest 30s
1. **MB Rotational Throw** — *light primer, coil lead* — 2×8/side · rest 90s
2. **Depth Jump** — *heavy power, PR: rebound jump height* — 3×5 · rest 90s. ~18″ box; minimal ground contact, explode up. *Week 5 — low box, landing mechanics.*
3. **Conventional Deadlift** — *full ROM, PR: 5RM baseline* — 4×8 @ 60% · rest 150s. Neutral spine, push the floor away. *Hybrid stance begins Week 6. Deload load — no ramp sets this week.*
4. **Superset 1** (stationary + mobile): Hip Thrust 3×12 @ RPE 6 *(glute maintenance)* + Step-Up 3×10/leg *(knee-dominant, balance)* · rest 90s
5. **Reverse Nordic** — *quad staple, lengthened bias* — 2×10 · rest 90s. Kneel tall, lean back controlled, return. Assist as needed.
6. **Finisher Superset**: Leg Curl 2×12 *(hamstring staple)* + Suitcase Carry 2×40 yd/side *(grip + anti-rotation)* · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

## Thursday — Upper 2: Back / Arms / Shoulders · 57 min

**Warmup (8 min):** 3 min athletic primer · thoracic mobility · scap work · band dislocations
**Core (4 min):** Side Plank + Lateral Raise 2×30s/side · Ab Wheel Rollout 2×6 · rest 30s
1. **Box Jump** — *light primer* — 3×6 · rest 90s. Soft landing, full extension.
2. **Push Press** — *heavy power, PR: load × reps* — 4×6 @ 60% · rest 120s. Second weekly exposure.
3. **Chin-Ups** — *Seedman SHORT ROM (pause 3s), PR* — 4×10 @ 60% BW or assisted · rest 150s · tempo 3-0-X-0. Underhand; bicep-emphasised.
4. **Superset 1** (stationary + mobile): Cable Woodchop 2×12/side *(high→low, transverse coil lead)* + DB Hammer Curl 2×12 *(biceps staple)* · rest 90s
5. **Finisher Superset**: Rolling French Press 2×15 *(triceps staple, long-head)* + Suitcase Carry 2×40 yd/side · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

## Saturday — Lower 2: Deadlift Volume · 59 min

**Warmup (8 min):** 3 min athletic primer · hip / hamstring mobility · lateral band walk
**Core (4 min):** Copenhagen Plank 2×20s/side · Hollow Hold 2×30s · rest 30s
1. **MB Scoop Throw** — *light primer, coil lead* — 3×6 · rest 90s
2. **Depth Jump** — *heavy power, PR: rebound jump height* — 3×5 · rest 90s. ~18″ box. Second weekly exposure.
3. **Romanian Deadlift** — *Seedman stretched pause 3s, PR* — 4×10 @ 60% · rest 150s · tempo 3-0-X-0. Hinge to mid-shin, 3s stretch, explosive hip drive. *No ramp sets this week.*
4. **Bulgarian Split Squat** — *Seedman pause 3s, cap 8RM* — 3×10/leg · rest 120s · tempo 3-0-X-0. Hip back to 45° torso, pause, drive the front heel.
5. **Finisher Superset**: Seedman Bana Leg Curl 2×12 *(2-up / 1-down, hamstring staple)* + Single-Leg Calf Raise 2×15/side *(calf staple)* · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

---

# WEEK 6 — BUILD (75–80%)

## Monday — Upper 1: Pull-Up Priority · 59 min

**Warmup (8 min):** 3 min athletic primer (rope / ladder) · shoulder mobility · scap pull-ups · band pull-aparts
**Core (4 min):** Side Plank + Rear Delt Fly 2×30s/side · Reverse Crunch 2×12 · rest 30s
1. **Skater Jump** — *light primer* — 3×6/side · rest 90s
2. **Push Press** — *heavy power, PR: 5RM* — 4×5 @ 75% · rest 150s
3. **Pull-Ups** — *Seedman, PR: 6RM* — 4×6 @ 75–80%, load if needed · rest 180s · tempo 3-0-X-0
4. **Superset 1** (stationary + mobile): Rotational Cable Row 2×10/side + Single-Leg Triple Raise 2×8 *(8 front, 8 lateral, 8 rear)* · rest 90s
5. **Finisher Superset**: KB Fly 2×12 + Single-Leg DB Curl 2×10/arm · rest 75s. *Intensity-technique slot this week: one lengthened-partials set on the KB fly.*

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

## Tuesday — Lower 1: Deadlift Priority · 58 min

**Warmup (8 min):** 3 min athletic primer · hip mobility · lateral band walk · glute activation
**Core (4 min):** Kazakhstan Crunch 2×10/side · Tuck-Ups 2×12 · rest 30s
1. **MB Scoop Throw** — *light primer* — 2×6 · rest 120s
2. **Depth Jump** — *heavy power, PR: jump height* — 4×4 · rest 90s. ~18″ box.
3. **Seedman Hybrid Deadlift** — *Seedman pause 3s, PR: 5RM* — 4×5 @ 80% · rest 180s · tempo 3-0-X-0. Hybrid stance, 3s floor pause, explode. *New variation → fresh PR. One ramp set first.*
4. **Superset 1** (stationary + mobile): Hip Thrust 3×10 @ RPE 6 *(glute maintenance)* + Step-Up 3×8/leg *(knee/quad)* · rest 90s
5. **Finisher Superset**: Leg Curl 2×10 + Suitcase Carry 2×40 yd/side *(heavier)* · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

## Thursday — Upper 2: Back / Arms / Shoulders · 58 min

**Warmup (8 min):** 3 min athletic primer · thoracic mobility · scap work · band dislocations
**Core (4 min):** Hanging Leg Raise 2×10 · Russian Twist 2×12/side · rest 30s
1. **Lateral Bound** — *light primer* — 3×6/side · rest 90s
2. **Push Press** — *heavy power, PR: 5RM* — 4×5 @ 75% · rest 150s
3. **Chin-Ups** — *Seedman, PR: 6RM* — 4×6 @ 75–80% · rest 180s · tempo 3-0-X-0
4. **Superset 1** (stationary + mobile): Cable Woodchop 2×10/side *(low→high)* + DB Hammer Curl 2×10 · rest 90s
5. **Finisher Superset**: Rolling French Press 2×12 + Suitcase Carry 2×40 yd/side · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

## Saturday — Lower 2: Deadlift Volume · 59 min

**Warmup (8 min):** 3 min athletic primer · hip / hamstring mobility · lateral band walk
**Core (4 min):** Side Plank + Leg Abduction 2×25s/side · Deadbug 2×10/side · rest 30s
1. **MB Rotational Throw** — *light primer* — 3×8/side · rest 90s
2. **Depth Jump** — *heavy power, PR: jump height* — 4×4 · rest 90s. ~18″ box.
3. **Romanian Deadlift** — *Seedman pause 3s, PR: 8RM* — 3×8 @ 75% · rest 150s · tempo 3-0-X-0. *One ramp set first.*
4. **Bulgarian Split Squat** — *Seedman, cap 8RM* — 3×8/leg · rest 120s · tempo 3-0-X-0
5. **Finisher Superset**: Seedman Bana Leg Curl 2×10 + Single-Leg Calf Raise 2×15/side · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

---

# WEEK 7 — PEAK (85–90%)

## Monday — Upper 1: Pull-Up Priority · 58 min

**Warmup (8 min):** 3 min athletic primer (rope / ladder) · shoulder mobility · scap pull-ups · band pull-aparts
**Core (4 min):** Side Plank + Leg & Hip Lift 2×30s/side · Cable Crunch 2×12 · rest 30s
1. **Box Jump** — *light primer* — 2×5 · rest 90s
2. **Push Press** — *heavy power, PR: 4–5RM* — 5×4 @ 85% · rest 180s
3. **Pull-Ups** — *Seedman, PR: 4RM* — 4×4–6 @ 85–90% weighted · rest 180s · tempo 3-0-X-0. *First set ×6, then three heavier ×4.*
4. **Superset 1** (stationary + mobile): Rotational Cable Row 2×8/side + Single-Leg Triple Raise 2×6 *(6 front, 6 lateral, 6 rear)* · rest 90s
5. **Finisher Superset**: KB Fly 2×10 + Single-Leg DB Curl 2×8/arm · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

## Tuesday — Lower 1: Deadlift Priority · 59 min

**Warmup (8 min):** 3 min athletic primer · hip mobility · lateral band walk · glute activation
**Core (4 min):** Windshield Wipers 2×8/side · Deadbug 2×10/side · rest 30s
1. **MB Shotput Throw** — *light primer* — 3×5/side · rest 120s
2. **Depth Jump** — *heavy power, PR: jump height* — 4×3 · rest 90s. ~18″ box, max reactive intent.
3. **Seedman Hybrid Deadlift** — *Seedman, PR: 3–4RM* — 4×3–5 @ 87–90% · rest 180s · tempo 3-0-X-0. *Two ramp sets, then first working set ×5 and three heavier ×3.*
4. **Step-Up** — *knee/quad* — 3×8/leg · rest 90s
5. **Finisher Superset**: Leg Curl 3×8 + Suitcase Carry 3×40 yd/side *(heavy)* · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

## Thursday — Upper 2: Back / Arms / Shoulders · 59 min

**Warmup (8 min):** 3 min athletic primer · thoracic mobility · scap work · band dislocations
**Core (4 min):** Side Hip Lift 2×10/side · Bicycle Crunch 2×12/side · rest 30s
1. **Skater Jump** — *light primer* — 2×5/side · rest 90s
2. **Push Press** — *heavy power, PR: 4–5RM* — 5×4 @ 85% · rest 180s
3. **Chin-Ups** — *Seedman, PR: 4RM* — 4×4–6 @ 85–90% · rest 180s · tempo 3-0-X-0. *First set ×6, then three heavier ×4.*
4. **Superset 1** (stationary + mobile): Cable Woodchop 2×8/side *(high→low)* + DB Hammer Curl 2×8 · rest 90s
5. **Finisher Superset**: Rolling French Press 2×10 + Suitcase Carry 2×40 yd/side · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

## Saturday — Lower 2: Deadlift Volume · 60 min

**Warmup (8 min):** 3 min athletic primer · hip / hamstring mobility · lateral band walk
**Core (4 min):** Kazakhstan Crunch 2×10/side · Hanging Oblique Leg Raise 2×8/side · rest 30s
1. **MB Shotput Throw** — *light primer* — 3×5/side · rest 90s
2. **Depth Jump** — *heavy power, PR: jump height* — 4×3 · rest 90s. ~18″ box.
3. **Romanian Deadlift** — *Seedman, PR: 6RM* — 3×6 @ 85% · rest 150s · tempo 3-0-X-0. *Two ramp sets first.*
4. **Bulgarian Split Squat** — *Seedman, cap 8RM* — 3×8/leg · rest 120s · tempo 3-0-X-0
5. **Reverse Nordic** — *quad staple, lengthened bias* — 2×10 · rest 90s. Kneel tall, lean back controlled, return. Assist as needed.
6. **Finisher Superset**: Seedman Bana Leg Curl 2×8 + Single-Leg Calf Raise 2×12/side · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

---

# WEEK 8 — MAX TEST

*Heavy tests get fresh-CNS placement first. Single-limb lifts test at 8RM (never 3RM). RDL caps at 5RM (lumbar safety). Depth jump is tested as rebound jump height, with full rest between attempts. Rows untracked.*

## Monday — Upper 1: Pull-Up Test · 42 min

**Warmup (8 min):** 3 min athletic primer (rope / ladder) · shoulder mobility · scap pull-ups · band pull-aparts
**Core (4 min):** Reverse Crunch 2×12 · V-Up 2×10 · rest 30s
1. **Box Jump** — *light primer, not a max* — 2×4 · rest 90s
2. **Push Press — TEST** — *heavy power, PR: load × reps* — work to 3–5RM @ RPE 9–10 · rest 3–5 min
3. **Pull-Ups — TEST** — *Seedman, PR: 3RM and max reps* — 1×max reps BW or work to 3RM weighted · rest 3–5 min
4. **Superset 1** (reduced): Rotational Cable Row 2×10/side + Single-Leg Triple Raise 2×8 · rest 90s
5. **Finisher Superset** (reduced): KB Fly 2×12 + Single-Leg DB Curl 2×10/arm · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

## Tuesday — Lower 1: Deadlift Test · 51 min

**Warmup (8 min):** 3 min athletic primer · hip mobility · lateral band walk · glute activation
**Core (4 min):** Side Plank 2×30s/side · Tuck-Ups 2×12 · rest 30s
1. **MB Rotational Throw** — *light primer* — 2×6/side · rest 90s
2. **Depth Jump — TEST** — *heavy power, PR: jump height* — 3×1, best rebound height off ~18″ box · rest 120s. *Three quality attempts, full rest between.*
3. **Seedman Hybrid Deadlift — TEST** — *PR: 3RM* — work to 3RM @ RPE 10 · rest 3–5 min. *Two ramp sets, then build to the attempt.*
4. **Superset 1** (maintenance): Hip Thrust 2×10 @ RPE 6 + Step-Up 2×10/leg @ RPE 6–7 · rest 90s
5. **Finisher Superset** (reduced): Leg Curl 2×12 + Suitcase Carry 2×40 yd/side · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

## Thursday — Upper 2: Chin-Up / Press Test · 35 min

**Warmup (8 min):** 3 min athletic primer · thoracic mobility · scap work · band dislocations
**Core (4 min):** Side Plank + Leg Abduction 2×10/side · Ab Wheel Rollout 2×6 · rest 30s
1. **Lateral Bound** — *light primer* — 2×4 · rest 90s
2. **Push Press** — *maintenance, tested Monday* — 2×6 @ RPE 6–7 · rest 90s
3. **Chin-Ups — TEST** — *Seedman, PR: 3RM and max reps* — 1×max reps BW or work to 3RM weighted · rest 3–5 min
4. **Superset 1** (reduced): Cable Woodchop 2×10/side *(low→high)* + DB Hammer Curl 2×10 · rest 90s
5. **Finisher Superset** (reduced): Rolling French Press 2×12 + Suitcase Carry 2×40 yd/side · rest 75s

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

## Saturday — Lower 2: RDL / Unilateral Test · 52 min

**Warmup (8 min):** 3 min athletic primer · hip / hamstring mobility · lateral band walk
**Core (4 min):** Hollow Hold 2×40s · Cable Crunch 2×12 · rest 30s
1. **MB Scoop Throw** — *light primer* — 2×6 · rest 90s
2. **Depth Jump** — *maintenance, tested Tuesday* — 2×3 · rest 90s
3. **Romanian Deadlift — TEST** — *PR: 5RM, capped — no 3RM on RDL* — work to 5RM @ RPE 9 · rest 3–5 min. *Two ramp sets first.*
4. **Bulgarian Split Squat — TEST** — *PR: 8RM, single-limb cap* — work to 8RM/leg @ RPE 9 · rest 150s
5. **Reverse Nordic** — *quad staple, lengthened bias* — 2×10 · rest 90s
6. **Finisher Superset**: Seedman Bana Leg Curl 2×12 + Single-Leg Calf Raise 2×15/side · rest 75s. *Optional 15RM bonus PRs — low fatigue.*

**Cooldown (2 min):** dead hang 60s · deep squat hold 60s

---

## Multi-Planar Audit

| Plane | Mon (Upper 1) | Tue (Lower 1) | Thu (Upper 2) | Sat (Lower 2) |
|---|---|---|---|---|
| **Sagittal** | Push press, pull-up, KB fly, curl | Depth jump, deadlift, hip thrust, step-up, leg curl | Push press, chin-up, French press, curl | Depth jump, RDL, leg curl |
| **Frontal** | Triple raise (SL), SL DB curl | Step-up (SL), suitcase carry, band-walk activation | Suitcase carry | Bulgarian (SL), SL calf raise |
| **Transverse (coil-led)** | Rotational cable row | MB throw (primer) | Cable woodchop | MB throw (primer) |

Coil leads transverse every session (item 4); carries supplement as anti-rotation.

## Isolation Staples (weekly coverage — item 2)

| Staple | Placement |
|---|---|
| Biceps | Single-leg DB curl (Mon) · DB hammer curl (Thu) |
| Triceps | Rolling French press (Thu) |
| Deltoids (lat/rear) | Single-leg triple raise (Mon) |
| Pecs | KB fly (Mon) — every week |
| Quads | Reverse Nordic — W5 Tue, W7 Sat, W8 Sat (2×10) · step-up carries the pattern on Tuesdays |
| Hamstrings | Leg curl (Tue) · Seedman bana leg curl (Sat) — leg curls only this block |
| Calves | Single-leg calf raise (Sat) |

## PR Tracking Summary

| Lift | W5 | W6 | W7 | W8 |
|---|---|---|---|---|
| Push Press (power) | load × reps baseline | 5RM | 4–5RM | 3–5RM **test** |
| Depth Jump (power) | jump-height baseline | jump height | jump height | jump-height **test** |
| Pull-Ups (Seedman) | reps baseline | 6RM | 4RM | 3RM / max reps **test** |
| Chin-Ups (Seedman) | reps baseline | 6RM | 4RM | 3RM / max reps **test** |
| Seedman Hybrid Deadlift | — (conventional W5) | 5RM | 3–4RM | 3RM **test** |
| Romanian Deadlift | 10RM baseline | 8RM | 6RM | 5RM **test** (capped) |
| Bulgarian Split Squat | — | 8RM range | 8RM range | 8RM **test** (single-limb cap) |
| Hip Thrust | maintenance | maintenance | — | maintenance |

*Rows never PR-tracked. First-introduced exercises (W5) not PR-tracked. Step-up untracked accessory. Power PRs follow Week-1 fatigue gating per HIGH_REP_PR_SPEC.*

---

**Document status:** v3.0 timed rebuild (2026-09-16), audit v1.5 item 22. Supersedes v1.4-aligned rev 2.
**v3.0 changes:** every session costed ≤60 min (was 33–76, nine of sixteen over); primary set counts untouched; depth jump rest 120–180s → 90s in the training weeks; supersets 2 rounds except W7 Tue's finisher; light primer 2 sets on W5 Tue, W6 Tue, W7 Mon, W7 Thu; hip thrust paired with step-up on Tuesdays; reverse Nordic moved to W5 Tue / W7 Sat / W8 Sat at 2×10; explicit rest on every slot; warmup 8 / core 4 / cooldown 2 written on every day; the four W8 PR tests, the W7 top-set prescriptions and the triple-raise reps rewritten into shapes the app parses.
**Open follow-ups:** power-PR rules formalize in HIGH_REP_PR_SPEC v2.
**Open question for Derek:** quad isolation is now three weeks of four at 2×10, down from every training Saturday at 3×10. The step-up carries the knee pattern on Tuesdays and the Bulgarian on Saturdays, but if the reverse Nordic should hold its old volume, something else on the lower days has to give — say which and it goes back.
