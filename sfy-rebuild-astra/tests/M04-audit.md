# M04 classic session audit

The comparison covers all 112 classic days across the four lifting blocks and two time tiers. The initial M04 comparison against M03 found six Drive days with changed segments. The review below compares the follow-up directly with PR head 2f7edfd. No authored text changed.

| Drive week and tier | Reviewed change |
|---|---|
| 14 Optimal Thu, 15 Optimal Tue, 16 Optimal Sat | Keep the standalone deadlift and carry outside the three authored pairs. The old adjacency rule shifted partners across slots. |
| 17 Optimal Tue | Pair two curl sets of 10 with extensions. Keep the heavier curl set of 8 separate. The previous RM fallback displayed 8 for all three sets. |
| 17 Optimal Thu | Two bench and pull-up rounds followed by the third bench set. |
| 17 Efficient Fri | Two press and deadlift rounds followed by the third press set. |

The parsed and final segment hashes in classicDays.json pin ordered rows, labels, targets, rests, flags and cues. Review changes by day before updating any hash. Recheck the session cache version when these segments are wired into delivery.

## Review R07–R17 and R19

Compared with 2f7edfd, 21 days changed and 91 were identical. Twelve days have parser changes. All 112 days retain their labels and order. Regression tests assert targets directly alongside the reviewed per-day hashes.

| Changed days | Corrected behavior |
|---|---|
| Push Efficient W1 Mon, Wed, Fri | Preserve timed holds, per-side reps, carry distance and effort. Undosed compact core rows retain the existing three blank checks. The rotation row keeps the Deadbug cue. |
| Push Optimal W4 Mon, Push Efficient W4 Fri, Pull Optimal W8 Mon and Thu, Pull Efficient W8 Wed and Fri | Keep zero as the numeric sentinel for open sets. |
| Drive Optimal W14 Thu, W15 Tue, W16 Sat | Classify the unpaired maintenance deadlift as strength and preserve its PR exclusion in legacy layouts. |
| Drive Optimal W15 Sat, W16 Tue and Thu, W17 Mon and Sat | Apply the two slash-separated prescriptions in order, including independent side and leg units. Monday W17 also has front squat 8/8/6. |
| Drive Optimal W17 Tue | Read curl 10/10/8 from the staged prescription. The final set inherits 75 seconds. |
| Balance Optimal W21 Mon, Tue and Thu | Keep all six staged prescriptions and their units. |

During session delivery integration, invalidate the old flat session cache (reference v25). Build from fresh authored slots, use mergeSavedExercises for flat progress and restoreClassicSegments for segment saves with the original snapshot when available. Adjusted saves can have IDs absent from the current layout. Keep the snapshot for reset.

## Historical scanner results

| Source | Candidates | Verified loggable rows | Authored alternatives |
|---|---:|---:|---:|
| Push Efficient | 6 | 6 | 0 |
| Drive Optimal | 30 | 30 | 0 |
| Balance Optimal | 7 | 7 | 0 |
| Assessment | 2 | 1 | 1 |
| Retest | 1 | 1 | 0 |
| Total | 46 | 45 | 1 |

The original scanner compared against intermediate names. It missed expanded core rows, slot-prefixed names and shorthand in detail bullets. The assessment's italic “or Lat Pulldown” remains attached to the Pull-Ups row as an alternative. A required movement surviving only in a cue fails the audit.

For the per-candidate evidence, run `node tools-node/dump_block_sources.mjs` and pass the printed directory to `node --import tsx tools-node/silent_drops.mjs <directory>`. CI prints the source, week, day, candidate and matched row. The scanner counts each required movement once against a distinct final row, including tick-off tasks. It checks both heading depths and verifies classic weekdays against the independent session inventory in tests. historicalCandidates.json records the original 46 cases separately from the live scan. The current dump yields 1,155 candidates across all scanned sources, including one alternative. Only unresolved findings fail the movement check.
