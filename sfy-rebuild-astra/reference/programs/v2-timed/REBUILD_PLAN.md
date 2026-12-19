# SFY Timed Blocks — Rebuild Plan

**Goal:** every session in every block and tier fits its stated time, passes the program audit, and ships to the live app.
**Working folder:** `SFY Training Blocks/v2-timed/`
**Companion tool:** `SFY Training Blocks/tools/sfy_session_timer.py`
**Prior work:** `workout_duration_remediation_plan.md` (diagnosis and validated templates)
**Status:** plan, awaiting go-ahead

## 0. Decisions locked

| Decision | Setting |
|---|---|
| Binding constraint | Time. Exercise count is guidance, not a gate. More exercises are fine if the clock allows; volume gets cut when it doesn't. |
| Setup constants | Commercial gym (barbell station 150s, machine/cable 45s, DB 30s, transition 15s, side switch 10s). Home gym runs ~60% of these; the margin is deliberate. |
| Trim order | Warmup and core sets first, then working sets, then heavier supersetting. Derek's live-coaching triage. |
| Floors | Warmup 5 min, core 3 min. Below that we cut sets instead. |
| Pairing rule | One contested station per pair. The partner is floor, bodyweight, or a loose implement. Survives a packed gym. |
| Scope | Block files, plus the app's duration estimator, plus surfacing a computed session length to the member. |
| Source of truth | Author in `v2-timed/`, then embed into `blockData.ts` one `BLOCK_SOURCES` key at a time. |
| Migration | Marcella is the only live member. Preserve day count, order and weekday labels. Update everything as fast as safety allows. |
| Movements | Constrained to the existing filmed vocabulary. No new exercise names. |

## 1. What changed after looking at the app

The app does not read a database of workouts. It reads the markdown.

```
BLOCK_SOURCES[key]      blockData.ts — raw .md embedded as string literals
  -> sliceWeek()        regex on "^#{1,4} WEEK <absolute n>"
  -> listDays()         regex on "^#{2,4} .*(Monday|...|Day N|Session N)"
  -> parseDay()         seven recognised line shapes, everything else discarded
  -> applyEquipmentTier()
  -> exercisesToSegments()
  -> EngineSession.tsx
```

Three consequences that shape this whole rebuild:

1. **Rewriting a block file is a production change.** A line the parser does not recognise is silently dropped, and the member never does that exercise. There is no error, no warning.
2. **`blockData.ts` is the only live copy.** The `.md` files on the Desktop and in the app repo are both already stale relative to it. Editing markdown alone changes nothing.
3. **The member-visible session length is the hand-typed `· ~52 min` in the day header.** `WorkoutBrowser.tsx` renders that string verbatim. `Segment.durationMin` is hard-coded `0` for every classic segment. Nothing computes it.

### The app's own arithmetic already disagrees with the headers

`adjust.ts:estimateExerciseMinutes` computes `sets × (45 + restSec)`, plus a warmup read from its cue. It runs only inside the Spotter "short on time" flow, never on session load.

| Session | Header says | App estimator | Full model |
|---|---|---|---|
| Drive Eff W15 Mon | 40 | 71.0 | 80.1 |
| Drive Eff W16 Wed | 40 | 73.0 | 69.5 |
| Balance Eff W19 Mon | 44 | 64.0 | 71.8 |
| Drive Opt W14 Mon | 54 | 69.2 | 76.2 |

The app has known these sessions run 64 to 73 minutes the whole time. It just never says so. And because the Spotter's fit test is `estimatedMinutes <= requested × 1.15`, a member who asks for 30 minutes gets a session the app scores at 30 and the clock delivers at ~50.

The estimator is closer to reality than the headers but still low: it uses a flat 45s per set regardless of tempo or reps, and counts no station setup, no per-side doubling, no superset transitions, no ramp sets.

## 2. The authoring contract

Every rebuilt session must obey this. Violations are silent.

**Structure**

- Week header: `### WEEK <absolute week 1-22>` — absolute program week, not week-in-block. Drive is 14-17, Balance 18-21.
- Day header: `###` plus text containing a weekday name. Must not contain the words audit, summary, rotation, template or architecture.
- Day order is positional and baked into saved log ids. Same days, same order, same labels.
- All block-overview prose stays above the first `WEEK` header.
- Minimum 3 real lifts per day or the session silently falls through to Gemini. Maximum 6 PR-tracked lifts per day.

**Line shapes the parser recognises** (anything else is discarded)

- `**Warmup ...**` / `**Core ...**` / `**Cooldown ...**`
- `**A. Title**` lettered sections
- `N. ` numbered slots
- `- **A.** ` dash-lettered items

**Prescriptions**

- Sets and reps: `N×M`, `N×M–M`, `N×Ns`, `N×M/side`, `N×M/leg`, `N×M/arm`. Use `×` or `x`. En dash or hyphen for ranges, never em dash. Never "3 sets of 12", never `/ea`.
- **Rest must be written with the literal word:** `· rest 90s` or `· rest 2–2.5 min`. Otherwise the app defaults to 90s for weights, 45s for core, or worse, mistakes a `30s` hold for the rest interval.
- Core lines take `/side` only. `/leg` and `/arm` are not parsed in core and corrupt the movement name.
- Core rest needs its own `· rest 45s` chunk inside the core line.
- Warmup mobility lists are discarded. Only a cue starting `<N> min <modality>` survives, as the cardio row.

**Names**

- No spaced ` — ` and no `(` inside a movement name. Both truncate it.
- Bold the name, before the sets token.
- 3 to 42 characters.
- Must already exist in the current blocks' movement vocabulary, so `equipmentTier.ts` substitution and `demoCoverage.test.ts` both still resolve.

**Vocabulary that carries meaning**

- `Heavy Power`, `Primer` / `Light Power`, `SS1` / `Superset` / `Closing` / `Finisher` set the exercise's role.
- `PR` in uppercase makes a lift PR-tracked. `no PR` / `not PR` opts out.
- Role protects a lift from the Spotter's time-trim. Rename `Heavy Power` and a heavy compound becomes a cuttable accessory.

A linter enforcing all of the above is a Phase 0 deliverable, so no rebuilt file reaches review with a silent drop in it.

## 3. The trim ladder

Applied in order until the session fits. This is the coaching triage, codified.

| Step | Lever | Buys | Floor |
|---|---|---|---|
| 1 | Core sets | ~2 min | 3 min / one pair at 2 sets |
| 2 | Warmup and mobility | ~2-3 min | 5 min, pattern priming and ramp sets protected |
| 3 | Working sets on accessories | ~4 min per slot | 2 sets |
| 4 | Working sets on the primary | ~4 min | 3 sets |
| 5 | Pairing, one contested station per pair | ~8 min | n/a |
| 6 | Drop an accessory slot | ~8-11 min | audit coverage requirements |

Steps 1 and 2 together buy about 4 minutes. Step 5 alone buys 8. That inversion is why pairing is designed in from the start rather than reached for last: the reliable levers are small, so the session has to be built dense and then trimmed, not built loose and then rescued.

Power and strength primaries are never the trim target. They are what the block is for.

## 4. Per-session rebuild recipe

1. Read the existing session. Record its day label, its exercise list, and its audit coverage (planes, isolation staples, power, balance, PR slots).
2. Keep the same day count, order and labels.
3. Rebuild as paired blocks: power pair, primary pair, then accessory supersets. One contested station per pair, partner on the floor or with a loose implement.
4. Fold the primary's ramp sets into the warmup's pattern-priming segment.
5. Fold core into the power and primary pairings.
6. Write explicit rest on every slot.
7. Cost it with `sfy_session_timer.py`. Apply the trim ladder until it passes.
8. Run the audit checklist. If coverage and the clock genuinely conflict, escalate rather than run long.
9. Write the computed duration into the day header, with the date it was computed.

## 5. Audit amendments (v1.4 to v1.5)

The rebuilt blocks cannot pass the audit as currently written, because the audit mandates the fixed overhead that breaks the time budget. These changes come first.

| Item | Change |
|---|---|
| 1 | Core "programmed (6 min)" becomes **3-6 min**. |
| 7 | Session duration caps become the **primary** constraint. Exercise counts (5 / 6) become guidance under the cap, not gates. Add: a per-side exercise costs roughly 1.8× its bilateral equivalent. |
| 14 | Balance Block lens: plane coverage in resistance becomes a **weekly** requirement rather than per-session, for the Efficient tier only. Without this, Balance Efficient is unsatisfiable. |
| 16 | Warmup "Duration: 10 min" becomes **5-10 min**. The pattern-priming segment is the primary's ramp sets. Athletic and coordination work compresses first; item 20's stack is carried by power and HIIT. |
| 22 | **New — Time Budget Verification.** No session ships with an asserted duration. Every session is costed with the timer and the computed figure is written into the file with its date. The cap covers the whole session. A block whose audit requirements cannot fit its cap is a conflict to escalate. |

Calf raises move to warmup ankle priming in both tiers, as already flagged in the Drive Efficient file.

## 6. App changes

| Change | File | Why |
|---|---|---|
| Port the validated model into `estimateExerciseMinutes` | `src/lib/adjust.ts` | Stops the Spotter promising 30 and delivering 50. Needs station setup, tempo, per-side doubling, transitions, ramp sets. |
| Populate `durationMin` on classic segments | `src/lib/classicSegments.ts` | Currently hard-coded 0. Blocks the UI from showing anything real. |
| Show computed session length | `src/app/api/session/route.ts`, `WorkoutBrowser.tsx` | Replaces the hand-typed header string with arithmetic. This is the honesty fix. |
| Keep the timer and the app model in sync | both | One shared constant table, or a test that asserts the two agree within a tolerance. |

The Python timer stays the authoring-time gate; the TypeScript port is the runtime one.

## 7. Phases

**Phase 0 — Prep**
- `v2-timed/` folder, created.
- `tools/sfy_md_lint.py` — validates a block file against the authoring contract in section 2. Fails loudly on anything the parser would silently drop.
- Extend `sfy_session_timer.py`: parse a block `.md` directly rather than hand-encoding sessions, and add an `--app-model` cross-check.
- Audit v1.5 amendments drafted for approval.

**Phase 1 — Drive, both tiers (the reference implementation)**
- Rebuild `drive_efficient` and `drive_optimal`, all four weeks, all sessions.
- Lint, cost, audit, then Derek reviews the actual sessions.
- **Gate: Derek approves the pattern before anything else is built.**

**Phase 2 — The remaining eight**
- Balance both tiers (next block in the cycle after Drive).
- Push both tiers, Pull both tiers.
- Engine, assessment and retest last. Engine is a different shape: hybrid lift-plus-interval, sourced from `src/data/engineBlock.ts`, and short-circuited before `parseDay` ever runs. It needs its own decision about whether interval time counts inside the cap.

**Phase 3 — App**
- Estimator port, `durationMin`, and surfacing the computed length.

**Phase 4 — Ship**
- Re-embed one `BLOCK_SOURCES` key at a time. The documented whole-map embed command is destructive and stale; it silently deletes keys it can't find files for.
- After each key: `npm test`, then verify the key list is still 15 entries.

## 8. Marcella

She is in Drive Efficient now, and Drive Efficient is Phase 1. Two things need to hold:

- Her Monday, Wednesday and Friday stay Monday, Wednesday and Friday, in that order, so her saved logs keep resolving.
- Her in-flight PRs stay tracked. Hip thrust and OHP keep their rep-scheme ladder and their `PR` markers.

Until Phase 1 ships she has the three-rule patch: three working sets not four, coil move inside the primary's rest interval, ramp during the warmup.

Worth asking her to stopwatch one session door to door. It is the only real calibration data we have for the setup constants.

## 9. Verification gates

Nothing ships without all four passing.

1. `python3 tools/sfy_md_lint.py <file>` — no silently dropped lines.
2. `python3 tools/sfy_session_timer.py --failures-only` — no session over cap.
3. Audit v1.5 checklist, per session.
4. `npm test` — `programAudit.test.ts` (no authored lift goes missing, ≥3 lifts/day, ≤6 PR lifts/day), `restTimer.test.ts` (every weighted row has a rest ≥10s), `demoCoverage.test.ts` (every movement resolves to a filmed clip).

Test 4 is the strongest of the four. It walks the real authored markdown end to end and catches exactly the failure mode that makes this rebuild risky.

## 10. Risks

| Risk | Mitigation |
|---|---|
| A rebuilt line the parser drops silently | Phase 0 linter, plus `programAudit.test.ts` |
| A movement name that breaks equipment substitution or demo clips | Constrained vocabulary, `demoCoverage.test.ts` |
| The destructive embed command deleting `BLOCK_SOURCES` keys | Surgical one-key embed, key count checked after each |
| Marcella's saved logs breaking | Day count, order and labels preserved |
| Timer constants being wrong for home-gym users | Commercial-gym margin is deliberate. Marcella's stopwatch is the first calibration point; revisit once there's real data. |
| Audit and clock genuinely conflicting in a block | Escalate as a decision, never absorb by running long |

## 11. Open items

- Engine Block: does interval work count inside the 45-minute cap? Needed before Phase 2 finishes.
- Whether the Desktop `.md` copies and the app-repo `.md` copies get archived once `v2-timed/` is the authoring source. Three stale copies is how this drifted in the first place.
