# Review of public pages, plans and Snapshot

Compared FEATURES.md lines 45, 54–55 and 59–64, LESSONS.md items 21, 25–30, INVARIANTS.md items 19, 23, 27–29 and DATA_MODEL.md line 23. The public assessment has no member write path.

## M47

- src/app/page.tsx lines 39–43, 81 and 206–212 serve real signup links while auth loads and suppress the founding lock in signup mode. The member sign-in link opens the existing dashboard gate. The reference homepage uses the same primary links but shows the founding claim without checking the mode.
- The owner-approved exception changes reference/src/data/comparisons.ts lines 68, 145, 147 and 173. src/data/comparisons.ts lines 48, 125, 127 and 153 keep the competitor capabilities and remove the restricted terminology. The tests cover metadata as well as visible text. src/data/faq.ts lines 130–132 retain the dedicated disclosure. Line 161 removes the extra disclosure at reference/src/data/faq.ts line 160.
- src/components/SwapMenu.tsx lines 25–38 now implement the explicit confirmation described in reference/src/components/EngineSession.tsx line 242. The phone check verifies that preview does not write the workout. In M47 it exercised the missing media fallback. M48 also loaded a locally served clip and caption track.

## M48

- reference/src/app/pricing/page.tsx lines 60–62 and 152 display unconditional founding and free-week copy. src/app/pricing/page.tsx lines 63–65 and 155 restrict the lock to Stripe mode and explain returning-customer charges. The three plans use the existing token-based buttons. Seat overrides, duplicate customers, refunds, unavailable counts, both copy modes and FAQ deep links have checks.
- src/app/api/founding-remaining/route.ts lines 8–17 only count the loopback fixture or a local override. Missing counts yield a 503 and no invented remaining number. The external source of truth remains parked under F4.04. This review does not cover hosted entitlement or webhook behavior.

## M49

- reference/src/app/snapshot/page.tsx lines 280 and 472 use the general scoring endpoint and imply age norms. src/app/snapshot/page.tsx lines 265–285 and 472 use the fixed target rule. src/app/api/snapshot-score/route.ts lines 6–17 isolates public requests from the authenticated route, limits requests and returns no score without measurements. This avoids the historical empty-input 70 from src/server/youthspan.ts lines 63–64. A recorded zero counts as a measurement where allowed.
- src/lib/snapshotHandoff.ts lines 179–195 and src/lib/week1Email.ts line 396 share the fixed-target wording. The original tests from reference/src/lib/snapshotHandoff.test.ts lines 118 and 127 run against the historical adapter. Review also caught the old age claim on the About page, FAQ and site summary. Corrected at src/app/about/page.tsx line 47, src/data/faq.ts line 70 and public/llms.txt line 34. src/app/snapshot/card/page.tsx lines 24–48 validate the score and age for sharing. The link includes the age if entered, so it should be shared deliberately.
- F6.02 stays open. src/app/snapshot/page.tsx lines 145, 423 and 673 reserve email and cross-browser carry for M50. The same-browser backup and redirect are in place. The remaining source assertions in reference/src/lib/snapshotCarry.test.ts lines 108 onward need the M50 store and route. reference/src/lib/snapshotCarryStore.ts lines 48 and 66 do not enforce an expiry. PLAN.md line 148 calls for an expiry test. The owner approved seven days for both the link and browser backup in M50.
