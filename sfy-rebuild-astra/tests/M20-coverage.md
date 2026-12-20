# M20 · Spotter adjustment proposals

F1.08 remains open through M21. The proposal function is pure. It has no model client, writes or member-facing route.

- `src/lib/adjust.test.ts`, `adjustPlaybook.test.ts` and `adjustFallback.test.ts` retain the reference assertions for matching, prescriptions, refusal history, referral, time cuts and deterministic substitutions.
- `tests/adjustProposal.test.ts` checks referral before any mode, malformed and invented changes, logged work, equipment restrictions, primary lifts, core, warm-up floors and interval costs. It checks that an infeasible proposal returns no edits. The raw trim helper can still describe a floor above the budget.
- Model substitutions must agree with the table. The table supplies the final dose and cues. Equipment screening covers common incompatible gear and the demo resolver. Exercise availability for a particular session still needs route and UI verification.

## Open for M21

The reference route at `reference/src/app/api/adjust/route.ts:122–129,169–174` allows a 15% overrun and can return a longer fallback. Invariant 8 requires a cut to fit. Confirm the member response for an infeasible budget before wiring the route. Confirm reset behavior after logging against PLAN.md line 167 and lesson 12. Test the first snapshot, refusal history, swap back, saved injuries and preservation of logged work through segment edits and reloads.
