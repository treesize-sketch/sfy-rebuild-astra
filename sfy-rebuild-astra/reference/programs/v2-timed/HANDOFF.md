# Handoff — Workout Duration Remediation

The full handoff lives in the Claude project, which any new session in
"Stronger. Faster. Younger. App" can read directly:

    claude/workout-duration-handoff.md      <- start here
    claude/workout-duration-remediation.md  <- detail and history

## One-paragraph version

Every session duration in every block file was asserted, never calculated.
82 of 124 authored sessions ran over their tier caps, worst by 37 minutes.
Drive Efficient and Optimal have been rebuilt and shipped (commit bbc6c2f):
12/12 under 45 min and 16/16 under 60, with 627 app tests passing. Balance,
Push, Pull and Engine still need the same treatment, and the app-side fixes
in APP_PATCHES.md have not been started.

## In this folder

    drive_block_ohp_hip_thrust_efficient.md   v3.0, shipped
    drive_block_ohp_hip_thrust_optimal.md     v3.0, shipped
    sfy_program_audit_v1_5.md                 drafted, not yet adopted
    APP_PATCHES.md                            app-side work, Phase 3
    REBUILD_PLAN.md                           the framework

## Tools (../tools/)

    sfy_md.py             parser mirroring the app's parseDay grammar
    sfy_md_lint.py        errors on anything the app would silently drop
    sfy_cost.py           costs a block file; --stamp writes durations in
    sfy_session_timer.py  the time model and its constants

    python3 sfy_cost.py --all                 audit every block
    python3 sfy_md_lint.py --all --quiet      contract violations only

## Two things that will bite

1. The app PARSES these markdown files. A line it doesn't recognise is
   silently dropped and the member never does that exercise. Run the linter.
2. blockData.ts is the only live copy. Editing the .md alone changes nothing.
   Re-embed one BLOCK_SOURCES key at a time, then npm test, then check the
   key count is still 15.
