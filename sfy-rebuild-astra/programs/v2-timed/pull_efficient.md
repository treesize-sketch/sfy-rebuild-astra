# Pull Block — Deadlift / Pull-Up Emphasis — Efficient Tier
# Weeks 5–8 | Full Body ×3/Week (Mon / Wed / Fri) | Every session ≤45 min

*Re-audited against SFY Program Audit v1.5 (item 22, Time Budget Verification). Decisions inherited from the Optimal Pull block; tier-specific calls locked separately.*

**Durations:** every session below was costed with `tools-node/cost_block.mjs` on 2026-09-16. The minute figure in each day header is computed, not asserted. Three honest corrections are applied on top of the tool's raw figure, because the tool's own assumptions are wrong in known ways:

1. **Push Press** is read as a bodyweight movement, so every Wednesday figure adds **+2.25 min** for the barbell station it actually needs.
2. **Ramp sets.** The tool charges a flat 4 min ramp on any barbell strength primary and 1 min on any power primary. Derek's actual prescription is what the lift lines say: **no deadlift ramp in W5, one set in W6, two sets in W7–W8, and none on the depth jump.** Each Monday therefore subtracts the tool's 5 min of assumed ramp and adds back the real 0–2 min. The ramp is still costed where it happens, immediately before its lift — it is never moved into the warmup.
3. **"rest 3–5 min"** is unreadable to the tool, so the Week 8 tests are costed at **180s**, the low end of what is written.

---

## What changed in v3.0

The v1.4 sessions measured 43–64 min against a 45-minute cap, and eight of twelve ran over. This rebuild fits the clock without losing a movement.

- **Two rounds per superset, never more than three working sets.** W6 Mon depth jump 4→3, W6/W7 Fri clap push-up 4→3, W7 Wed push press 4×4→3×4.
- **Ramp sets stay with their lift**, never hidden in the warmup: none in W5, one set in W6, two in W7–W8. The depth jump needs none.
- **Per-side work costs roughly double.** Mondays carry the barbell deadlift, so Monday now runs bilateral core and a bilateral quad slot, and the per-side movements sit on the days with room.
- **Step-Up and Goblet Squat trade days.** Goblet (bilateral) leads Monday, Step-Up (per side) moves to Wednesday. Same quad pattern, same weekly coverage.
- **Explicit rest on every slot.** v1.4 wrote rest on some lines only, so the app silently applied 90s elsewhere — including supersets meant to run at 60.
- **Warmup 8 min, core 4 min, cooldown 2 min**, written on every day. W6–W8 previously had no warmup or cooldown line at all.
- **Three PR tests now reach the member.** The W8 depth jump, pull-up and clap push-up tests were written in a shape the app does not parse, so it silently dropped all three.
- **Prescriptions the app was misreading are fixed.** `1×5, 2×3` showed as a single set and is now one 3×3–5 prescription with the ramp written as a note; `3×(8/8/8)` on the triple raise was rendering as 3×12 and is now `2×8` with the three directions as a note.
- Day count, day order and weekday labels are unchanged, so saved logs keep resolving.

---

## Block Architecture

**Position in cycle:** Weeks 5–8 (renumbered from legacy "Weeks 9–12").
**Split:** Full Body A — Deadlift (Mon) / Full Body B — Pull-Up (Wed) / Full Body C — Integration (Fri).
**Strength primaries (PR tracked):** Conventional → Seedman Hybrid Deadlift, Pull-Ups (Seedman short ROM). Close-grip underhand pulldown = secondary pull (Fri).
**Power primaries (PR tracked):** Depth Jump (Mon, rebound jump height) · Push Press (Wed, load × reps) · Clap / Plyo Push-Up (Fri, quality reps / clap-tier).
**Progression:** W5 deload/intro (~60%) → W6 build (75–80%) → W7 peak (85–90%) → W8 max test.

### Frequency & Power Logic
- **Deadlift 1×** (Mon, higher CNS cost); **pull pattern 2×** (Wed pull-ups + Fri underhand pulldown).
- **Strength pull → power push (complementary, non-competing).** Both pull days pair a push-pattern power lift — push press (Wed, loaded) and clap/plyo push-up (Fri, grip-free, no equipment) — splitting loaded and plyometric stimulus across the week and keeping pressing-power recovery light.
- **Depth jump 1×** (Mon) keeps landing impact low for the time-crunched tier.
- **Hip thrust = light maintenance**, fixed on W5 + W7 Fridays only (deadlift covers hip extension).

---

## Tier-Specific Decisions (Efficient)

| Decision | Resolution |
|---|---|
| **Power slots** | One dedicated heavy-power slot; the light plyometric primer folds into the athletic warmup (covers item-16 athletic component + item-5 primer role) — buys time within the cap. |
| **Coil placement** | In the **resistance** work, not core (planes live in working sets — item 3). One rotational move per session, rotating so none repeats >2×/block. Monday's coil is a rotational *row* (coil + back volume, multi-box). |
| **Pull-day power** | One loaded (push press, Wed) + one plyometric (clap/plyo push-up, Fri) — both complementary to the pull; splits stimulus, keeps pressing-power recovery light. |
| **Hip thrust** | Fixed light slot, W5 + W7 Fridays, displacing the triceps slot those weeks. |
| **Quad isolation** | Dropped to make room for coil-in-resistance; quads covered by goblet squat (Mon) + step-up (Wed) compounds. |
| **Ramp sets (v3.0)** | Written on the lift, never in the warmup: deadlift none (W5), one set (W6), two sets (W7–W8). Depth jump needs none. |
| **Per-side cost (v3.0)** | A per-side set is two sets plus a switch, ~1.8× its bilateral equivalent. Monday carries the barbell deadlift, so its core and quad slot are bilateral and the per-side work sits on Wed/Fri. |

Shared with Optimal: depth jump = ~18″ box (no escalation), PR = rebound jump height · back/hyperextension removed, hamstring isolation = leg curls only (one Seedman bana) · pec fly weekly · delt multi-box (single-leg triple raise) · lateral band walk → warmup activation · core-variety rules.

---

## Session Template

```
Warmup 8 min — 3 min rotating athletic primer (jump / bound / agility) + mobility
              + lower-day band-walk / glute activation + dead hang
Core 4 min — 2 moves, 2 sets (pure core; see Core Rotation)
1. Heavy power primary   (locked; PR-tracked)
2. Strength primary      (Seedman; PR-tracked; ramp sets written here, not in the warmup)
3. Superset 1            (coil move + mobile, 2 rounds)
4. Superset 2            (stationary + mobile, 2 rounds)
Cooldown 2 min — dead hang / passive squat hold
```

**Rest:** power 90–120s · strength primary 150s (to 180s at peak, 3–5 min on tests) · supersets 60s.
**Coil rotation (SS1, leads transverse):** Mon rotational row (cable / single-arm landmine) · Wed woodchop / cable chop · Fri landmine rotation / woodchop — band or cable interchangeable by equipment; none repeats >2×/block.
**Rules:** Seedman short-ROM pull-up · Seedman hybrid deadlift · single-limb lifts capped 8RM · rows never PR-tracked · full-body supersets pair upper + lower, no bicep conflict.

---

## Core Rotation (4 min, pure core, 2 sets per move)

| Week | Mon *(bilateral)* | Wed | Fri |
|---|---|---|---|
| **5** | Hanging Leg Raise · Reverse Crunch | Copenhagen Plank · Hanging Oblique Leg Raise | Hollow Hold · V-Up |
| **6** | Ab Wheel Rollout · V-Up | Deadbug · Kazakhstan Crunch | Tuck-Ups · Windshield Wipers |
| **7** | Hanging Leg Raise · Tuck-Ups | Side Plank · Bicycle Crunch | Hollow Hold · Deadbug |
| **8** | Ab Wheel Rollout · Reverse Crunch | Side Plank + Leg Abduction · Bicycle Crunch | Kazakhstan Crunch · Windshield Wipers |

*Side-plank family ≤2×/week; no variety >2×/block; abduction kept off Mon/Fri (band-walk activation days). Monday runs bilateral core (v3.0, item 22 — the deadlift day has the least room). Every week keeps anti-extension, flexion and rotation covered.*

---

# WEEK 5 — DELOAD / INTRODUCTION (~60%)

## Monday — Full Body A: Deadlift Emphasis · 44 min

**Warmup (8 min):** 3 min athletic primer (box jump / agility) · hip mobility · lateral band walk activation · dead hang
**Core (4 min):** Hanging Leg Raise 2×10 · Reverse Crunch 2×12 · rest 30s
1. **Depth Jump** — *heavy power, PR: rebound jump height* — 3×5, ~18″ box · rest 90s. *W5 intro — low box, landing mechanics. No ramp needed.*
2. **Conventional Deadlift** — *full ROM, PR: 5RM baseline* — 3×8 @ 60% · rest 150s. *Hybrid stance begins W6. Deload load — no ramp sets this week.*
3. **Superset 1** (coil + mobile): Rotational Cable Row 2×12/side *(coil lead + back)* + Goblet Squat 2×12 · rest 60s
4. **Superset 2** (stationary + mobile): Seedman Bana Leg Curl 2×12 *(2-up / 1-down)* + Single-Leg DB OHP 2×8/arm · rest 60s

**Cooldown (2 min):** dead hang 60s · passive squat hold 60s

## Wednesday — Full Body B: Pull-Up Emphasis · 45 min

**Warmup (8 min):** 3 min athletic primer · shoulder mobility · scap pull-ups / band pull-aparts · dead hang
**Core (4 min):** Copenhagen Plank 2×20s/side · Hanging Oblique Leg Raise 2×8/side · rest 30s
1. **Push Press** — *heavy power, PR: load × reps* — 3×6 @ 60% · rest 90s. Quarter dip, explosive drive, relaxed grip. *W5 intro — baseline.*
2. **Pull-Ups** — *Seedman SHORT ROM (pause 3s), PR* — 3×8 @ 60% BW or assisted · rest 150s · tempo 3-0-X-0
3. **Superset 1** (coil + mobile): Cable Woodchop 2×12/side *(high→low, coil lead)* + Step-Up 2×10/leg · rest 60s
4. **Superset 2** (stationary + mobile): KB Fly 2×12 *(pec staple, weekly)* + Single-Leg Triple Raise 2×8 *(8 front, 8 lateral, 8 rear — delt staple)* · rest 60s

**Cooldown (2 min):** dead hang 60s · passive squat hold 60s

## Friday — Full Body C: Integration · *hip-thrust week* · 45 min

**Warmup (8 min):** 3 min athletic primer · full-body flow · lateral band walk activation · dead hang
**Core (4 min):** Hollow Hold 2×30s · V-Up 2×10 · rest 30s
1. **Clap / Plyo Push-Up** — *heavy power, PR: quality reps / clap-tier* — 3×6 · rest 90s. Explode off floor, soft landing, reset. *Foundation: incline plyo push-up. Regression: push press.*
2. **Close-Grip Underhand Lat Pulldown** — *secondary pull* — 3×10 @ RPE 6–7 · rest 60s. Underhand; complements Wed's pull-ups.
3. **Superset 1** (coil + mobile): Landmine Rotation 2×10/side *(coil lead)* + Single-Leg Calf Raise 2×15/side *(calf staple)* · rest 60s
4. **Superset 2** (stationary + mobile): Hip Thrust 2×12 @ RPE 6 *(light maintenance)* + Single-Leg DB Curl 2×12/arm *(biceps staple)* · rest 60s

**Cooldown (2 min):** dead hang 60s · passive squat hold 60s

---

# WEEK 6 — BUILD (75–80%)

## Monday — Deadlift Emphasis · 45 min

**Warmup (8 min):** 3 min athletic primer (box jump / agility) · hip mobility · lateral band walk activation · dead hang
**Core (4 min):** Ab Wheel Rollout 2×8 · V-Up 2×10 · rest 30s
1. **Depth Jump** — *heavy power, PR: jump height* — 3×4, ~18″ box · rest 90s
2. **Seedman Hybrid Deadlift** — *Seedman pause 3s, PR: 5RM* — 3×5 @ 80% · rest 150s · tempo 3-0-X-0. *New variation → fresh PR. One ramp set before the first working set.*
3. **Superset 1** (coil + mobile): Single-Arm Landmine Row 2×10/side *(coil + back)* + Goblet Squat 2×10 · rest 60s
4. **Superset 2** (stationary + mobile): Seedman Bana Leg Curl 2×10 + Single-Leg DB OHP 2×8/arm · rest 60s

**Cooldown (2 min):** dead hang 60s · passive squat hold 60s

## Wednesday — Pull-Up Emphasis · 45 min

**Warmup (8 min):** 3 min athletic primer · shoulder mobility · scap pull-ups / band pull-aparts · dead hang
**Core (4 min):** Deadbug 2×10/side · Kazakhstan Crunch 2×10/side · rest 30s
1. **Push Press** — *heavy power, PR: 5RM* — 3×5 @ 75% · rest 120s
2. **Pull-Ups** — *Seedman, PR: 6RM* — 3×6 @ 75–80%, load if needed · rest 150s · tempo 3-0-X-0
3. **Superset 1** (coil + mobile): Half-Kneeling Cable Chop 2×10/side *(coil lead)* + Step-Up 2×8/leg · rest 60s
4. **Superset 2** (stationary + mobile): KB Fly 2×12 + Single-Leg Triple Raise 2×8 *(8 front, 8 lateral, 8 rear)* · rest 60s. *Intensity-technique slot this week: one lengthened-partials set on the KB fly.*

**Cooldown (2 min):** dead hang 60s · passive squat hold 60s

## Friday — Integration · *triceps week* · 43 min

**Warmup (8 min):** 3 min athletic primer · full-body flow · lateral band walk activation · dead hang
**Core (4 min):** Tuck-Ups 2×12 · Windshield Wipers 2×8/side · rest 30s
1. **Clap / Plyo Push-Up** — *heavy power, PR: reps / tier* — 3×5 · rest 120s
2. **Close-Grip Underhand Pulldown** — *secondary pull* — 3×10 @ RPE 7 · rest 90s
3. **Superset 1** (coil + mobile): Cable Woodchop 2×10/side *(low→high, coil lead)* + Single-Leg Calf Raise 2×15/side · rest 60s
4. **Superset 2** (stationary + mobile): Rolling French Press 2×12 *(triceps staple)* + Single-Leg DB Curl 2×10/arm · rest 60s

**Cooldown (2 min):** dead hang 60s · passive squat hold 60s

---

# WEEK 7 — PEAK (85–90%)

## Monday — Deadlift Emphasis · 43 min

**Warmup (8 min):** 3 min athletic primer (box jump / agility) · hip mobility · lateral band walk activation · dead hang
**Core (4 min):** Hanging Leg Raise 2×10 · Tuck-Ups 2×12 · rest 30s
1. **Depth Jump** — *heavy power, PR: jump height* — 3×3, ~18″ box, max reactive intent · rest 90s
2. **Seedman Hybrid Deadlift** — *Seedman, PR: 3–4RM* — 3×3–5 @ 87–90% · rest 180s · tempo 3-0-X-0. *Two ramp sets, then first working set ×5 and two heavier ×3.*
3. **Superset 1** (coil + mobile): Rotational Cable Row 2×8/side *(coil lead + back)* + Goblet Squat 2×8 · rest 60s
4. **Superset 2** (stationary + mobile): Seedman Bana Leg Curl 2×8 + Single-Leg DB OHP 2×6/arm · rest 60s

**Cooldown (2 min):** dead hang 60s · passive squat hold 60s

## Wednesday — Pull-Up Emphasis · 45 min

**Warmup (8 min):** 3 min athletic primer · shoulder mobility · scap pull-ups / band pull-aparts · dead hang
**Core (4 min):** Side Plank 2×30s/side · Bicycle Crunch 2×12/side · rest 30s
1. **Push Press** — *heavy power, PR: 4–5RM* — 3×4 @ 85% · rest 150s. Quarter dip, explosive drive, relaxed grip.
2. **Pull-Ups** — *Seedman SHORT ROM (pause 3s), PR: 4RM* — 3×4–6 @ 85–90% weighted · rest 180s · tempo 3-0-X-0. *First set ×6, then two heavier ×4.*
3. **Superset 1** (coil + mobile): Cable Woodchop 2×8/side *(high→low, coil lead)* + Step-Up 2×6/leg · rest 60s
4. **Superset 2** (stationary + mobile): KB Fly 2×10 *(pec staple, weekly)* + Single-Leg Triple Raise 2×6 *(6 front, 6 lateral, 6 rear — delt staple)* · rest 60s

**Cooldown (2 min):** dead hang 60s · passive squat hold 60s

## Friday — Integration · *hip-thrust week* · 44 min

**Warmup (8 min):** 3 min athletic primer · full-body flow · lateral band walk activation · dead hang
**Core (4 min):** Hollow Hold 2×40s · Deadbug 2×10/side · rest 30s
1. **Clap / Plyo Push-Up** — *heavy power, PR: reps / tier* — 3×4 · rest 150s
2. **Close-Grip Underhand Pulldown** — *secondary pull* — 2×8 @ RPE 8 · rest 90s
3. **Superset 1** (coil + mobile): Landmine Rotation 2×8/side *(coil lead)* + Single-Leg Calf Raise 2×12/side · rest 60s
4. **Superset 2** (stationary + mobile): Hip Thrust 2×10 @ RPE 6–7 *(light maintenance)* + Single-Leg DB Curl 2×8/arm · rest 60s

**Cooldown (2 min):** dead hang 60s · passive squat hold 60s

---

# WEEK 8 — MAX TEST

## Monday — Deadlift Test · 39 min

**Warmup (8 min):** 3 min athletic primer (box jump / agility) · hip mobility · lateral band walk activation · dead hang
**Core (4 min):** Ab Wheel Rollout 2×8 · Reverse Crunch 2×12 · rest 30s
1. **Depth Jump — TEST** — *heavy power, PR: jump height* — 3×1, ~18″ box, best rebound height · rest 120s. *Three quality attempts, full rest between.*
2. **Conventional/Seedman Hybrid Deadlift — TEST** — *PR: 3RM* — work to 3RM @ RPE 10 · rest 3–5 min. *Two ramp sets, then build to the attempt.*
3. **Superset 1** (reduced): Single-Arm Landmine Row 2×10/side *(coil lead + back)* + Goblet Squat 2×8 · rest 60s
4. **Seedman Bana Leg Curl** — 2×12 · rest 60s

**Cooldown (2 min):** dead hang 60s · passive squat hold 60s

## Wednesday — Pull-Up / Power Test · 41 min

**Warmup (8 min):** 3 min athletic primer · shoulder mobility · scap pull-ups / band pull-aparts · dead hang
**Core (4 min):** Side Plank + Leg Abduction 2×10/side · Bicycle Crunch 2×12/side · rest 30s
1. **Push Press — TEST** — *heavy power, PR: load × reps* — work to 3–5RM @ RPE 9–10 · rest 3–5 min
2. **Pull-Ups — TEST** — *Seedman, PR: 3RM and max reps* — 1×max reps BW or work to 3RM weighted · rest 3–5 min
3. **Superset 1** (reduced): Half-Kneeling Cable Chop 2×10/side *(coil lead)* + Step-Up 2×8/leg · rest 60s
4. **Superset 2** (reduced): KB Fly 2×12 + Single-Leg Triple Raise 2×8 *(8 front, 8 lateral, 8 rear)* · rest 60s

**Cooldown (2 min):** dead hang 60s · passive squat hold 60s

## Friday — Integration (deload into next block) · *triceps week* · 45 min

**Warmup (8 min):** 3 min athletic primer · full-body flow · lateral band walk activation · dead hang
**Core (4 min):** Kazakhstan Crunch 2×10/side · Windshield Wipers 2×8/side · rest 30s
1. **Clap / Plyo Push-Up — TEST** — *heavy power, PR: reps / tier* — 2×max quality reps · rest 120s. *Low-stakes on the deload day — best clap-tier counts.*
2. **Close-Grip Underhand Pulldown** — *secondary pull, maintenance* — 2×10 @ RPE 6 · rest 60s
3. **Superset 1** (coil + mobile): Cable Woodchop 2×10/side *(low→high, coil lead)* + Single-Leg Calf Raise 2×15/side · rest 60s. *Optional 15RM bonus on the calf.*
4. **Superset 2** (stationary + mobile): Rolling French Press 2×12 *(triceps staple)* + Single-Leg DB Curl 2×10/arm · rest 60s
5. **Single-Leg DB OHP** — 2×8/arm · rest 60s. *Moved here from Monday's test day — light, this is the deload.*

**Cooldown (2 min):** dead hang 60s · passive squat hold 60s

---

## Multi-Planar Audit

| Plane | Mon (Deadlift) | Wed (Pull-Up) | Fri (Integration) |
|---|---|---|---|
| **Sagittal** | Depth jump, deadlift, goblet squat, leg curl, SL OHP | Push press, pull-up, step-up | Plyo push-up, pulldown, hip thrust/French press, calf |
| **Frontal** | SL OHP, band-walk activation | Step-up (SL), single-leg triple raise (SL) | SL calf, SL DB curl, band-walk activation |
| **Transverse (coil-led, in resistance)** | Rotational row | Woodchop / cable chop | Landmine rotation / woodchop |

*v3.0: the step-up moved to Wednesday and the goblet squat to Monday (per-side cost, item 22). Frontal coverage is weekly at this tier (item 14) and is carried by the step-up, triple raise, SL calf/curl and the band-walk activation.*

## Isolation Staples (weekly coverage — item 2)

| Staple | Placement |
|---|---|
| Biceps | Single-leg DB curl (Fri) + bicep-heavy pulls (pull-ups, underhand pulldown) |
| Triceps | Rolling French press (Fri, W6/W8) |
| Deltoids (lat/rear) | Single-leg triple raise (Wed) |
| Pecs | KB fly (Wed) — every week |
| Quads | Goblet squat (Mon) + step-up (Wed) compounds — no standalone iso (tier concession) |
| Hamstrings | Seedman bana leg curl (Mon) — leg curls only this block |
| Calves | Single-leg calf raise (Fri) |

## PR Tracking Summary

| Lift | W5 | W6 | W7 | W8 |
|---|---|---|---|---|
| Depth Jump (power) | jump-height baseline | jump height | jump height | jump-height **test** |
| Push Press (power) | load × reps baseline | 5RM | 4–5RM | 3–5RM **test** |
| Clap/Plyo Push-Up (power) | reps/tier baseline | reps/tier | reps/tier | reps / clap-tier **test** |
| Deadlift | 5RM baseline (conv.) | 5RM (Seedman hybrid) | 3–4RM | 3RM **test** |
| Pull-Ups (Seedman) | reps baseline | 6RM | 4RM | 3RM / max reps **test** |

*Pulldown = quality/secondary (untracked). Goblet squat, step-up, SL OHP, leg curl, calf = accessories with optional bonus PRs (single-limb 8RM cap; high-rep bonuses on low-fatigue moves per HIGH_REP_PR_SPEC). Rows never PR-tracked.*

---

**Document status:** v3.0 timed rebuild (2026-09-16), audit v1.5 item 22. Supersedes v1.4-aligned rev 2.
**v3.0 changes:** every session costed ≤45 min; supersets 2 rounds; max 3 working sets; ramp sets written on the lift (none W5, one W6, two W7–W8); Monday core bilateral; step-up ⟷ goblet squat between Mon and Wed; per-side core moved to the days with room; explicit rest on every slot; warmup 8 / core 4 / cooldown 2 written on every day; W8 SL DB OHP moved to Friday; the three W8 PR tests, the W7 top-set prescriptions and the triple-raise reps rewritten into shapes the app parses.
**Tier calls:** one power slot (primer in warmup) · push press (Wed) + clap/plyo push-up (Fri) on pull days · hip thrust fixed W5/W7.
**Open follow-ups:** power-PR rules formalize in HIGH_REP_PR_SPEC v2. Side Plank + Rear Delt Fly left the core rotation in v3.0 (its W6 Wed slot now holds deadbug + Kazakhstan) — restore it if Derek wants the variant kept.
