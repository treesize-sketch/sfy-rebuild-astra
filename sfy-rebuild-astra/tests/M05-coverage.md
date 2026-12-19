# M05 program selection

The program, on-ramp, label and tier rules use the reference interfaces. Assessment, retest and tier suites run unchanged. The classic cue and audit walks now use the actual source and week selectors. The independent snapshot and scanner coordinates remain separate.

The trackParity suite checks both time tiers across all three equipment choices and recorded skill levels. Equipment passes through to later adaptation. Saved onRamp wins over training status. Push and Pull select separate beginner files, then Efficient applies through Engine. A valid cursor selects the requested position. Missing and invalid cursors use the profile for position display.

R18 keeps the displayed week at 13. Direct lookup serves only the three sessions of Engine week four (absolute week 12). There is no authored fifth Engine week. M13 owns Flex on the map and the Next Up jump to Drive.

## Reference assertions still requiring later surfaces

Paths below are relative to reference/src/lib. Keep these checks when the corresponding consumers land.

| Milestone | Reference suite lines | Remaining coverage |
|---|---|---|
| M06 | programLabels.test.ts 318–324 | Run the duplicate-title guard on assembled Engine segments. Engine headings already run in M05. |
| M14, M30 | program.test.ts 206–213 | Verify cycle restart membership at the archive and dashboard callers. |
| M27, M30–31 | onRamp.test.ts 414–425 | Verify the Workout, Home and Today callers. M05 exercises program position fallback directly. |
| M30, M43 | onRamp.test.ts 211–226 | Save membership once at onboarding and first Home load. Check Home uses beginner session counts. |
| M31 | programLabels.test.ts 199–225 | Add Today and fallback brief outputs to the same all-week label guards. |
| M44 | onRamp.test.ts 178–208 | Check Day 1 preview, plan chips and Snapshot copy. |
| M45 | onRamp.test.ts 257–265 | Check Week 1 email against the assigned track. |

F1.01, F1.04 and F1.05 remain open until their remaining proofs in PLAN.md pass.
