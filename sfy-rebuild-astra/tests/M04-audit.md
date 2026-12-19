# M04 classic session audit

The comparison covers all 112 classic days across the four lifting blocks and two time tiers. The 993 parsed rows match M03 when the new slot metadata is excluded. Final segment output differs from the snapshot on six Drive days. The other 106 days are unchanged. No authored text changed.

| Drive week and tier | Reviewed change |
|---|---|
| 14 Optimal Thu, 15 Optimal Tue, 16 Optimal Sat | Keep the standalone deadlift and carry outside the three authored pairs. The old adjacency rule shifted partners across slots. |
| 17 Optimal Tue | Pair two curl sets of 10 with extensions. Keep the heavier curl set of 8 separate. The previous RM fallback displayed 8 for all three sets. |
| 17 Optimal Thu | Two bench and pull-up rounds followed by the third bench set. |
| 17 Efficient Fri | Two press and deadlift rounds followed by the third press set. |

The parsed and final segment hashes in classicDays.json pin ordered rows, labels, targets, rests, flags and cues. Review changes by day before updating any hash. Recheck the session cache version when these segments are wired into delivery.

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

For the per-candidate evidence, run `node tools-node/dump_block_sources.mjs` and pass the printed directory to `node --import tsx tools-node/silent_drops.mjs <directory>`. CI prints the source, week, day, candidate and matched row. The scanner is a heuristic for the historical heading formats. The independent programAudit suite and full-day comparison cover the classic corpus separately.
