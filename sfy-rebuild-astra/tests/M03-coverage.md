# M03 parser proof

The snapshot is 6fcf0b1. parseSession.test.ts and setTarget.test.ts run unchanged.
The three mixed suites run their pure parser, title and cue cases. The Balance
Week 2 case checks the parsed cue directly. The all-day cue scan uses fixed
absolute weeks so it can run before the M05 program selector exists.

## Remaining integration assertions

These cases still count toward parity. Port every assertion from the indicated
reference/src locations as its consumer lands, per PLAN.md line 62. No skipped
tests or placeholder consumers are used.

| Owner | Reference suite and lines | Required proof |
|---|---|---|
| M04 | lib/cueText.test.ts 320–352 and components/extraDetailCues.test.ts 51–78 | Repeat the Balance case through actual classic segment construction, including the exercises card kind, first cue, face and details. |
| M05 | lib/cueText.test.ts 363–393 | Also exercise sourceKeyFor and absWeekFor in the all-day traversal. |
| M06 | lib/holdFixes.test.ts 110–119, 146–169 | Engine titles and warmup display versus stored labels. |
| M15 | lib/holdFixes.test.ts 180–219 | Cardio nudges and protocol text across all weeks. |
| M21 | lib/holdFixes.test.ts 310–324 | Deterministic adjustment responses. |
| M26 | lib/holdFixes.test.ts 325–end | Compact navigation layout. |
| M27–29 | components/extraDetailCues.test.ts 79–end and lib/holdFixes.test.ts 128–145, 170–179 | Detail gating, voice and swap placement, adjustment states and warmup-only formatting. |
| M30–31 | lib/holdFixes.test.ts 120–127, 220–241, 292–299 | Dashboard, browser, cardio card and Today prompt. |
| M33 | lib/holdFixes.test.ts 242–276 | Longevity UI, prompt and fallback. |
| M35 | lib/holdFixes.test.ts 282–291, 300–309 | Spotter prompt and action confirmations. |
