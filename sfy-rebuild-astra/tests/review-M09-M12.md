# M09–M12 review

Compared F1.12, F2.01/03/08 and the profile boundary for F3.08/F4.03 against the reference, lessons 10, 11 and 19, invariants 12–14 and DATA_MODEL lines 11–14.

- M09. firestore.rules lines 6–13 deny changes to five billing fields. Only local rules were tested. The source console policy is unavailable, so the M57 comparison remains open (M09-rules.md).
- M10. src/stores/history.ts lines 32–55 preserve legacy observations, reconcile unadjusted sessions and keep adjusted snapshots. integration/rules.mjs lines 46–76 exercise the real fixture and merge over a device-specific field. src/lib/sessionCache.ts line 8 intentionally leaves v25 behind.
- M11. src/lib/weightUnits.ts line 139 and reference/src/app/workout/page.tsx lines 720–722 preserve typed weights, with pounds for untagged history. Pound normalization applies to comparisons. src/lib/lastSetsStore.ts lines 40–58 include archived work, matching reference/src/lib/lastSetsStore.ts line 43. Exercise the archive write at M14 and UI at M27.
- M12. reference/src/app/workout/page.tsx lines 706–725 computes completion from structure alone when saving, and advances its local stamp before persistence. A corrected prescription or interrupted write could lose completion. src/stores/saveSession.ts lines 13–47 preserves the stamp on additions and advances state after commit. tests/saveRace.test.ts covers both. Explicit undo remains available for a combined edit. The workout screen still needs to pass undo intent and handle stale writes. Cross-tab Change protection belongs to M14.

No remaining regressions found in these adapter checks. Screen-level progress, sign-out wiring and phone acceptance remain open.
