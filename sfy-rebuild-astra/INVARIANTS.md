# INVARIANTS.md: rules the rebuild may never break

Each rule names its source in `reference/`. "Inv N" is invariant N in `reference/CLAUDE.md`, and "C-x" is a constraint in `reference/REVIEW.md`. Read the source before implementing the area; it explains the real bug behind each rule.

## Program and method

1. **Workouts come from Derek's files, deterministically.** Parsing is code, not a model. A model may reformat a day only as a fallback when fewer than 3 lifts parse. Never make generation the main path. (Inv 1)
2. **Program text is copied, never rewritten.** No summarising, rewording or "fixing" Derek's markdown to suit the parser. If the parser can't read it, the parser is wrong. (Inv 19, REVIEW check 5)
3. **Every lift Derek wrote reaches the member as a loggable row** (C-lifts, Inv 19). **Displayed sets and reps come from the working-set prescription**, the first `N×M` after the name, never a warm-up or prose number. A bare `NRM` is a rep target. (C-reps)
4. **Every session fits its tier cap:** Efficient 45 min, Optimal 60 min. Sessions on `tools-node/time_baseline.json` may not get longer and nobody may be added to it. (C-time)
5. **A superset is two named movements with the same set count.** (C-superset)
6. **Day count, day order and weekday labels never change inside a block.** (C-labels)
7. **`BLOCK_SOURCES` has exactly the keys in `tools-node/expected_block_keys.json`, none empty.** (C-keys)
8. **Adjustments follow Derek's playbook** as a validated list of changes (swap, sets, drop, rest, warm-up). Never regenerate a whole session. Red-flag symptoms refer out and never get a substitution. Power and strength primaries are never cut for time. Core trims to 1 set but is never dropped. The warm-up floor is 5 min for 65+ or regressions on. Completed sets are never erased. A time cut must fit the stated minutes. (Inv 6)
9. **"Reset to original" restores the saved snapshot.** Never undo by regenerating. (Inv 6)
10. **Equipment swaps and substitutions come only from Derek's tables.** Nothing invented. A swap option with no demo clip is not offered, except the way back to the authored movement, which is always offered first. Browsing a swap is not declining it. (Inv 8, 17, 21)
11. **Maintenance cardio is part of the program:** 1 HIIT and 1 LISS a week in lifting blocks. The hard session is standalone and never folded into a lift day. LISS never nags. (Inv 11)

## Progress and history

12. **The program moves only when the member finishes work.** Never on the calendar. The member's place is `users/{uid}.programCursorWeek`, and every surface reads it through one function. (C-progress, Inv 23)
13. **Started is not finished.** One logged set does not retire a day. `finishedAt` outranks the structural check. (Inv 23)
14. **Every existing session document still loads.** Proven by a fixture test on a real saved session. (C-history)
15. **A content fix reaches a day the member already opened**, unless the member adjusted that day. Logged sets carry across by exercise name, not position. (Inv 20)
16. **Changing what `/api/session` returns bumps the session cache version.** (C-cache)
17. **"Last time" is a placeholder, never a value.** It shows the top set of the most recent session, exact name match, excluding the day being logged. (Inv 22)
18. **A rest of 0 means no timer**, never a timer of length zero. (Inv 24)

## Scoring

19. **Performance scoring follows `performanceStandards.json`'s `scoring_contract` exactly, in one module.** Old values are rebased into the current age band before any comparison. Percentile is never the trigger. MDC is a floor. Only squat, bench, deadlift and VO2 have norms. (Inv 13)
20. **VO2 comes only from a 12-minute run on foot.** Bike, rower and other machines are refused, not converted. The resting-heart-rate estimate is display-only and never celebrates. (Inv 14)
21. **Age, sex and bodyweight are optional and gate only percentiles.** "Prefer not to say" means no percentile, never a default to male. (Inv 15)
22. **A movement's PR flag and its role are separate.** Derek's "not PR tracked" disclaimers are honoured. (Inv 16)

## Voice and outward copy

23. **Never show "AI" to a user.** Not "AI", "AI-powered", "machine learning", "LLM", "model", "algorithm" or "data center", on any surface, including the coach's own output. The coach is "Spotter" or "your coach". The one sanctioned exception is the `#software-vs-human` FAQ answer: answer when asked, never volunteer. (Inv 7)
24. **The coach knows it lives in the app.** It never disclaims the UI or tells members to copy things into another tracker. (Inv 3)
25. **No drift:** every generated text is grounded in the canon (`canon.ts`, `knowledge-data.ts`, `GEMINI.md`). (Inv 2)
26. **Nutrition numbers stay internal.** No grams, macros or calorie targets shown to members. Targets leave `nutritionTargets.ts` only as prompt text. (Inv 12)
27. **Outward copy matches `NEXT_PUBLIC_PAYWALL_MODE`.** Prices and trial days come only from `src/lib/stripe.ts`. (Inv 10)

## Reliability and access

28. **Every Gemini route retries and degrades gracefully.** The UI never hard-fails on a model error. Big-prompt routes set `maxDuration = 60`. (Inv 4)
29. **Allowlists (comp, admin, coaching) are server-only** and never reach the browser bundle. (Inv 9, `serverAllowlists.test.ts`)
30. **Checkout trusts only the verified Firebase token** for the uid, never a uid sent by the browser. (`api/checkout`, `checkoutAuth.test.ts`)
31. **Server conversions to Meta carry the same `event_id` as the pixel, and raw personal data never appears in a log.** (C-capi)

## UI

32. **A workout screen is a tool.** At ~390 px: lift name once, prescription once, inputs show their full value, one primary action per open card, no marketing chrome for paying members mid-program. (`CLAUDE.md`, "UI layout & density")
