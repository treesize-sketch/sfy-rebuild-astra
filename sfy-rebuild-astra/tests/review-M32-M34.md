# M32–M34 review

Checked FEATURES.md lines 40–42 against the reference flows, LESSONS.md lines 28 and 33, INVARIANTS.md lines 31–41, and DATA_MODEL.md lines 15, 18 and 40–42. Sources below use this branch.

## Nutrition

- Reference nutrition/page.tsx lines 154–219 under reference/src/app keeps the checklist and once-per-day streak on the device. src/app/nutrition/page.tsx lines 44–89 persists the automatic meal check and waits for a successful activity write before marking completion. Two tabs finishing at once can still increment the nutrition activity counter twice. The daily streak itself uses the shared transaction in src/stores/gamification.ts lines 16–29.
- reference/src/app/nutrition/page.tsx lines 316–357 uses Open Food Facts. src/server/barcode.ts lines 4–14 and src/lib/meal.ts lines 147–155 use a local endpoint or two demo products. Real catalog coverage, physical camera and lighting need separate verification. src/lib/meal.ts lines 90–129 filters stored results for display and preserves unshown entries during writes. src/server/meal.ts validates generated coaching, with no weekly panel if generation fails.
- src/app/api/today/route.ts lines 23–42 now reads the latest Youthspan session. src/server/dailyCoach.ts lines 26–31 includes silent plate context. Recent PRs and activity gaps still need the shared context work.

## Youthspan

- reference/src/app/longevity/page.tsx lines 135–189 overlays partial retakes, then saves the assessment and profile separately. src/app/api/youthspan/route.ts lines 18–42 keeps untouched values and commits both documents together. src/app/longevity/page.tsx lines 46–82 uses the stored result when its score and label match. Identical score and label after a retake on another device can still leave a stale narrative.
- Per the owner's decision, src/app/longevity/page.tsx lines 102–134 compares personal changes only. src/components/AgeGroupCompare.tsx and src/lib/memberComparisons.ts lines 8–24 withhold unsupported comparisons and use test-day bodyweight. reference/src/lib/revealPolish.ts lines 119–145 governs dismissal and first-session eligibility. Home shows available categories with population caveats. M41 still owns changes to optional demographics in Settings.

## Community

- reference/src/app/community/page.tsx lines 3–18 and CommunityFeed.tsx lines 4–12 keep Skool visible and the feed hidden. src/app/community/page.tsx lines 32–63 has no publishing controls. src/server/environment.ts lines 75–79 and src/server/community.ts lines 11–18 guard local review and require synthetic accounts. The live group was not contacted.
- reference/src/app/community/CommunityFeed.tsx lines 195–246 publishes an introduction before registering a member and remembers reactions before the write. src/server/community.ts lines 30–54 creates the pair atomically, repairs prior intro-only records and accepts only the four reaction keys. src/app/review/community/Feed.tsx remembers a reaction after success. The device-wide reaction key still spans accounts per the reference. Ordinary posts and reactions do not have server-side retry IDs. Losing a response there can lead to a duplicate on retry.

Local emulators and 390px Chrome cover the integrated paths. No inference about live provider quality, moderation readiness or production rules.
