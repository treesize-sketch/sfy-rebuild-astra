# Review of Settings, team access and guest onboarding

Compared FEATURES.md lines 17, 44–48, 54 and 59, LESSONS.md items 27–30, DATA_MODEL.md lines 19 and 56 and INVARIANTS.md items 23–30. Stripe work remains parked.

## M41

- reference/src/app/settings/page.tsx lines 36–55 saves equipment and units. src/components/SettingsPreferences.tsx lines 21–47 also exposes the existing workout time tier in Settings as required by FEATURES.md line 44. New session defaults change independently of saved workout documents. Bodyweight remains in pounds. Skipping charts is an explicit choice. The billing control from reference/src/app/settings/page.tsx line 97 and portal ownership proof are parked.
- The approved rule supersedes reference/src/app/api/contact/route.ts lines 60–98 and its tokenless fixture. src/app/api/contact/route.ts lines 10–21 uses a verified identity and the stored profile. src/server/contact.ts lines 6–36 saves even an ineligible submission, then denies email delivery. The only transport is a local Resend-shaped fixture. A lost HTTP response after storage can still produce a second record on manual retry. No real inbox was tested.

## M42

- src/app/api/admin/route.ts lines 44–73 requires a verified allowlisted email, validates feedback IDs and updates existing records only. The reference route at lines 49–72 accepts a token email without checking email verification and can create a partial record. src/app/admin/page.tsx lines 52–67 checks write success before updating the inbox. The reference page at lines 110–124 changes it optimistically.
- The inherited caps of 5,000 accounts and 200 recent feedback records remain at src/app/api/admin/route.ts lines 89 and 117. The displayed open count covers only that window. reference/src/lib/adminStats.ts lines 23–29 intentionally uses historical rates. src/lib/adminStats.ts line 30 derives them from src/lib/stripe.ts. src/app/admin/page.tsx lines 82–84 identifies the estimate and the legacy signup window. The activity report does not authorize access. The external Stripe customer link is parked.

## M43

- src/app/onboarding/page.tsx lines 131–180 keeps the plan choice specific to the visit and restores six guest answers separately from the name. The reference at lines 203–215 and 283–309 has the same paid-link exceptions. Local Snapshot age can skip question three. Remote token handoff, score and Week 1 capture still need M50. The send-once assertion from reference/src/lib/onboardingIntro.test.ts at the end of the suite belongs there.
- src/server/onboard.ts lines 77–94 filters fields and generated text, adds the training canon and requires all seven inputs for completion. reference/src/app/api/onboard/route.ts lines 92–121 merges the generated profile directly. The public route now rate-limits input. src/app/onboarding/page.tsx lines 187–207 returns to the quiz when generation fails. Valid answers persist across a reload. The chat transcript does not persist.
- At this milestone the completed guest sees an answer summary at src/app/onboarding/page.tsx line 209. M44 owns the plan, account sheet, existing-member routing and checkout handoff. Transfer reference/src/lib/guestOnboarding.test.ts lines 88 onward to the consuming screens. The program guard uses MemberShell sign-in and AccessGate, covered by the guest suite and Chrome. See review-M35-M37.md for the remaining handoff assertions.
