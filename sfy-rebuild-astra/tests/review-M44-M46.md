# Review of guest reveal, Week 1 and Snapshot email

Compared FEATURES.md lines 13, 16, 45, 54, 59 and 64, LESSONS.md items 11–12, 25–28 and 31, and INVARIANTS.md items 23–29. No document migration or provider calls are part of this review.

## M44

- src/app/onboarding/page.tsx lines 147–148 match reference/src/app/onboarding/page.tsx lines 214–215. Only this visit's query selects the plan. The reveal uses shared prices and the primary button is tested at 390px. Lines 278–289 preserve an established profile, default missing preferences and omit the protected subscriptionStatus write made at reference/src/app/onboarding/page.tsx lines 581–604. Lines 355–382 wait for the authenticated account and profile before deciding access. The email path is exercised locally. Google domain authorization and the hosted checkout return remain unverified.
- src/app/onboarding/page.tsx line 384 routes already signed-in arrivals to their program. It does not yet consume a returning Snapshot link. M50 owns that handoff and expiry proof.
- BLOCKED on the parked billing fixture. reference/src/lib/revealCheckoutTiming.test.ts lines 11 and 121 expect success with no Admin DB. src/lib/checkoutGuard.ts lines 131–132 requires a readable history to grant a trial. Keep the unavailable-history regression and settle the timing fixture before claiming full F3.09 or F4.01 parity.

## M45

- templates/week1.html lines 325–326 and 419 retain the archived artifact for parity tests. src/server/week1.ts lines 6–22 substitute shared plan values and local URLs, removing Google font and analytics requests at runtime. Provider analytics remain open under M52. The two routes share the same storage and score link.
- The reference already has conflicting time estimates. reference/public/week1/index.html line 246 describes about 25 minutes for beginners. reference/src/lib/week1Email.ts line 414 uses the regular track range even for two sessions. src/lib/week1Email.ts line 427 retains that behavior. Reconcile wording with the parked M07 calibration before publishing. No workout duration constants changed.
- Found and corrected in M46. reference/src/lib/week1Email.ts line 170 and the first email implementation used the October equipment adapter. That could prescribe single-leg hip thrusts to a new member. src/lib/week1Email.ts lines 304 and 370 now default to the approved 25c prescriptions. src/lib/week1EmailEquipment.test.ts lines 22–26 exercise both revisions against their respective workout adapters and keep the October expectations.

## M46

- src/lib/snapshotPlanEmail.ts lines 24–120 validate equipment, normalize optional addresses and set the local saved flag only on success. src/lib/email.ts lines 13–27 accept only synthetic loopback delivery. The rejection, outage and no-transport tests cannot verify real delivery. M50 still owns the actual capture and onboarding controls in reference/src/lib/snapshotPlanEmail.test.ts lines 74–115, 138–166 and 195–227 and reference/src/lib/snapshotEmailConsistency.test.ts lines 197–245. The pure assertions from those sections run now.
- The three followupSoft suites cover workout copy and layout as well as text formatting. src/components/WorkoutAdjust.tsx lines 153–171 keep the session whole unless trim is chosen. src/components/WorkoutLog.tsx lines 88–89 and 121–125 surface promotions and PRs after save, corresponding to reference/src/app/workout/page.tsx lines 598–615, 678 and 1386. src/app/dashboard/page.tsx lines 233 and 250 use the authored day label and clean focus text. src/components/EngineSession.tsx lines 29–31 and src/app/globals.css lines 44–62 control input padding and tab sizing. The homepage sentence from reference/src/lib/followupSoft.test.ts lines 182–187 belongs to M47.

## Next decision

M47 is blocked by the locked comparison copy in reference/src/data/comparisons.ts lines 68, 145, 147 and 173. M48 has the same issue at reference/src/data/faq.ts line 160. INVARIANTS.md line 38 only allows the dedicated FAQ disclosure. Obtain a copy decision before using those passages.
