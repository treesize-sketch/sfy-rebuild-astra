# App-side changes required by the Drive v3.0 blocks

Two edits to `app/sfy-coach/src/lib/demoCoverage.test.ts`. Without them the suite fails on the rebuilt blocks — both failures are the tests correctly noticing that something changed, not defects in the rebuild.

Verified 2026-08-26 by running the full suite against a container copy of the repo with the rebuilt blocks embedded: **36 files, 627 tests, all passing.**

## 1. Delete a now-dead allow-list entry

`PARSER_EMITS_NON_MOVEMENT` contains `"Incline per PR protocol / DB Row"`. That row existed because drive_optimal W17 Thursday had a sub-bullet under a slot header that already carried a prescription, so `parseDay` closed the section and titled the row with the fragment. Members saw a card called "Incline per PR protocol / DB Row".

v3.0 splits that slot into two sub-bullets, so the fragment is gone. The file's own "no dead entries" assertion then fails until the entry is removed.

```diff
   "lower-unilateral",
-  "Incline per PR protocol / DB Row",
+  // "Incline per PR protocol / DB Row" was here and is FIXED (2026-08-26).
+  // drive_optimal W17 Thursday had a sub-bullet under a slot header that already
+  // carried a prescription, so parseDay closed the section and titled the row
+  // with the fragment. The slot is now two sub-bullets. Removed rather than left
+  // behind, which the "no dead entries" assertion below enforces.
 ]);
```

## 2. Re-baseline the coverage floor

`coverage does not regress below the 2026-08-05 baseline` fails at 0.7340 against a 0.75 floor. **This is not a coverage loss.**

| | Baseline | Drive v3.0 |
|---|---|---|
| parsed instances | 917 | 940 |
| resolved to a clip | 691 | 690 |
| ratio | 0.7535 | 0.7340 |
| structural rows counted as unmapped | 178 | 202 |
| **ratio over real movements** | **0.9350** | **0.9350** |

`collect()` counts every parsed row, including the `Warm-up`, `Core` and `Cooldown` pseudo-rows, and those can never resolve to a clip. The rebuilt drive_efficient authors an explicit warmup and cooldown on every day where v2.2 had neither, so 24 more structural rows now parse. The denominator grew; the gaps did not.

```diff
-    expect(resolved / instances, "demo coverage dropped below the Aug 11 baseline").toBeGreaterThanOrEqual(0.75);
+    // 2026-08-26, drive v3.0: 940 / 690 = 73.4%. This is NOT a coverage loss.
+    // The rebuilt drive_efficient authors an explicit warmup and cooldown on
+    // every day where v2.2 had neither, so 24 more structural rows ("Warm-up",
+    // "Cooldown") now parse — and those count as unmapped instances here by
+    // design. Coverage over REAL movements is unchanged: 690/738 vs 691/739,
+    // both 93.50%. The floor moves with the denominator, not with the gaps.
+    expect(resolved / instances, "demo coverage dropped below the Aug 26 baseline").toBeGreaterThanOrEqual(0.73);
```

A better long-term fix is to exclude `warmup`, `core` and `cooldown` roles from `collect()` so the metric measures what it claims to. That changes the number for every block, so it belongs in its own change, not this one.

## Parser findings worth keeping

Verified against the live parser, not inferred:

- On a superset line whose halves **share** one prescription (`A + B — 2×12 / 2×12`), a top-level `·` before `rest` makes `splitLifts` pick the dot split. The two movements collapse into one row **and** a phantom exercise named `rest 60s` is shown to the member. Both then default to 90s rest. A comma is safe. When both halves carry their own `N×M`, the dot is fine.
- `tools/sfy_md_lint.py` now errors on exactly that shape.

## Still to do in Phase 3

Unchanged from the rebuild plan, and not required for the Drive blocks to ship:

- Port the validated cost model into `adjust.ts:estimateExerciseMinutes`.
- Populate `Segment.durationMin` for classic segments (hard-coded `0` today).
- Render a computed session length instead of the hand-typed day-header string.
