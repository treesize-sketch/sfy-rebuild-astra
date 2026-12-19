# M13–M15 review

Reviewed F1.04, F1.12–14, F2.08 and the progress portion of F3.01 against lessons 9–11, 19 and 25c and invariants 10–14.

- M13. src/stores/progress.ts lines 14–54 follows reference/src/app/dashboard/page.tsx lines 581–647. It holds the cursor for owed intervals, counts completed sessions only and checks the saved position before updating. The map uses each week's effective tier to avoid retroactively adding a fourth day after the beginner track. Tests distinguish the four Week 13 contexts. UI integration is due at M30.
- M14. reference/src/lib/sessionArchiveStore.ts lines 90–112 read the profile outside the final write. src/lib/sessionArchiveStore.ts lines 44–76 recheck the position and both documents inside each transaction. The emulator proves single-winner restart and rollback. Like the reference, the initial list cannot lock an as-yet nonexistent workout. M28 must also check shelf markers before saving, especially when a workout tab opened without a saved document. See M14-coverage.md for the remaining checks.
- M15. src/lib/deviceProgress.ts lines 23–44 preserves the all-sets rule at reference/src/app/workout/page.tsx lines 659–688. Tests exercise device reload and account separation. F1.14 remains open for M17 equipment lookup. The unchanged cardio tests include the beginner walk exception at src/lib/cardioMaintenance.test.ts lines 152–191.
- Upcoming decision for M17. Lesson 25c asks for DB Hip Thrust and a new bodyweight sequence. reference/src/lib/equipmentTier.ts lines 315–325, equipmentTier.test.ts lines 218–222 and equipmentSwapsDerek.test.ts lines 196–198 specify a unilateral default and the shared hinge ladder. Resolve the conflicting defaults and legacy rung semantics before changing delivery.

No production checks or phone walkthroughs. Live rules parity remains open by agreement.
