# FEATURES.md: parity checklist (the scorecard)

Every row is something the live app does. A row is done when its proof passes in the rebuild. "Tests" means the named `reference/src/**/<name>.test.ts(x)` files, copied in and passing (or ported with every assertion kept). "Phone check" means a walk-through at ~390 px width on localhost against the test Firebase project.

Paths are relative to `reference/`. Tick the box in your own copy as each row passes, and log it in `PROGRESS.md`.

## 1. Workout engine (no UI)

- [ ] **Program delivery from Derek's files.** A day's markdown in `BLOCK_SOURCES` → structured session, with no model call. Gemini reformat is a fallback only when fewer than 3 lifts parse. Files: `src/lib/blockData.ts`, `parseSession.ts`, `sessionPlan.ts`, `classicSegments.ts`, `src/app/api/session/route.ts`. Tests: `parseSession`, `classicSegments`, `programAudit`, `programTime`, `program`, `programLabels`, `programMap`, `cueText`, `extraDetailCues`, `setTarget`, `holdFixes`. Plus the CI scripts `tools-node/assert_block_keys.mjs` and `tools-node/silent_drops.mjs`.
- [x] **18 block keys.** Exactly the list in `tools-node/expected_block_keys.json`, none empty.
- [x] **Engine block from structured data.** `src/data/engineBlock.ts` → segments (warm-up, core, supersets, interval, cooldown). Files: `engineSession.ts`. Tests: `engineSession`.
- [ ] **Assessment week (Week 0) and Retest week (Week 22).** Files: `programs/assessment_week.md`, `programs/week22_retest_celebration.md`, `cycleRestartConfirm.ts`. Tests: `assessmentWeek`, `retestWeek`, `cycleRestartConfirm`.
- [x] **Beginner on-ramp.** Tests: `onRamp`, `onRampHomeCopy`, `onRampSliderPhaseRing`.
- [x] **Equipment tier swaps** (deterministic, Derek's playbook). Files: `equipmentTier.ts`. Tests: `equipmentTier`, `equipmentSwapsDerek`, `equipmentSwapFaces`.
- [x] **Per-exercise swap menu** (only filmed options, the way back always first). Files: `substituteOptions.ts`. Tests: `substituteOptions`, `declinedMovements`.
- [x] **Spotter adjustments** (pain, time, missing gear) as a validated mods list, never full regeneration; red flags refer out; "Reset to original" restores the saved snapshot. Files: `adjust.ts`, `adjustPlaybook.ts`, `adjustFallback.ts`, `adjustSegments.ts`, `src/app/api/adjust/route.ts`. Tests: `adjust`, `adjustPlaybook`, `adjustFallback`, `adjustSegments`.
- [x] **Saved injuries** shape every surface. Files: `injuries.ts`, `injuryDays.ts`. Tests: `injuries`, `injurySpotter`, `injuryWiring`.
- [x] **Cooldown and mobility rows** each with a dose and description. Tests: `cooldownRoutine`.
- [x] **Rest timers** never start at 0 seconds. Tests: `restTimer`.
- [x] **Progress (Next Up)** moves only on finished work; the cursor is stored on the profile. Files: `program.ts` (`programPositionFor`), `sessionDone.ts`, `sessionArchive.ts`. Tests: `cursorWeek`, `nextUpProgress`, `progressWiring`, `intervalNextUp`, `sessionDone`, `sessionArchive`, `sessionArchiveStore`, `untickWiring`.
- [x] **Maintenance cardio** (1 HIIT + 1 LISS a week in lifting blocks). Files: `cardioMaintenance.ts`, `cardioLog.ts`. Tests: `cardioMaintenance`.
- [x] **Progression and ladders** for bodyweight subs. Tests: `progression`.

## 2. Logging and records

- [x] **Set logging** with weight/reps inputs, Done, and a faint "last time" placeholder (never prefilled). Files: `lastSets.ts`, `lastSetsStore.ts`, `src/components/setBoxPlaceholder.ts`. Tests: `lastSets`, `setBoxPlaceholder`.
- [x] **Voice set logging** ("135 for 8"). Files: `spokenSet.ts`, `src/app/api/parse-set/route.ts`. Tests: `spokenSet`.
- [x] **kg or lb entry** (stored in pounds). Tests: `weightUnits`, `weightUnitWiring`.
- [x] **PRs**: weight PRs, rep PRs for bodyweight, disclaimers honoured, revoke. Files: `prs.ts`, `prRules.ts`, `prRevoke.ts`. Tests: `prRules`, `prRevoke`, `prRevokeStore`.
- [x] **Performance scoring against norms** (squat, bench, deadlift, VO2 only). Files: `performanceScoring.ts`, `scoringProfile.ts`, `bracketCelebration.ts`, `exerciseMetricMap.ts`. Tests: `performanceScoring`, `scoringProfile`.
- [x] **VO2 from the 12-minute run (Cooper)**. Files: `vo2Estimate.ts`, `cooperResults.ts`. Tests: `vo2Estimate`, `cooperResults`.
- [x] **Streaks and gamification.** Files: `gamification.ts`, `streakVoice.ts`. Tests: `streakVoice`.
- [x] **Saved history still loads.** Tests: `firestoreSafe`, plus a new test that loads `src/lib/fixtures/c-history-session.json` and `c-progress-profile.json` through the rebuild's load path.

## 3. Member screens (phone check each)

- [ ] `/dashboard` Home: Today brief, Next Up, block grid, cardio card, block intro, app tour. Files: `brief.ts`, `briefSession.ts`, `todayChrome.ts`, `appTour.ts`, `src/app/api/today/route.ts`. Tests: `brief`, `focus`, `homeCopy.pr2`, `homePolish`, `homeStructure`, `todayChrome`, `appTour`, `coachNoteSession`.
- [ ] `/workout`: guided session (`EngineSession`), interval timer with chimes over music and wake-lock, balance and count-up timers, swap, adjust, reset, finish. Tests: `balanceTimer`, `watchChip`, `firstSessionComplete`, `firstSessionWiring`. Also the UI rules in `CLAUDE.md` "UI layout & density".
- [x] `/train`: browse blocks and weeks (`WorkoutBrowser`).
- [x] `/nutrition`: meal photo coaching, Daily Five checklist, weekly pattern note, barcode scanner. Files: `src/app/api/meal/route.ts`, `nutrition-week`, `nutritionTargets.ts`. Tests: `nutritionTargets`, `nutritionWeek`.
- [x] `/longevity`: Youthspan Snapshot and personal progress on five tests. Offer optional age-group comparisons on Home and Workout after the first finished session. Files: `longevity.ts`, `longevityTests.ts`, `src/app/api/youthspan/route.ts`. Tests: `longevity`.
- [x] `/community`: Skool doorway. Posts, members, intro drafting and digest are local review only. Files: `community.ts`, `api/intro`, `api/community-digest`.
- [x] `/chat`: Spotter chat with function calls (navigate, adjust_workout, reset_workout, set_nutrition_level), starter chips, `?q=` auto-send. Files: `gemini.ts`, `spotterActions.ts`, `api/chat`. Tests: `spotterActions`, `starterChips`.
- [ ] `/settings`: equipment, time tier, units, injuries, optional age/sex/weight, billing portal, Message Derek (gated). Files: `access.ts`, `api/contact`, `api/billing-portal`. Tests: `access`.
- [ ] `/onboarding`: orientation card, quiz with a "why" under every question, chat path, Plan Reveal. Files: `onboardingIntro.ts`, `onboardingSteps.ts`, `guestOnboarding.ts`, `revealDepth.ts`, `revealPolish.ts`, `api/onboard`. Tests: `onboardingIntro`, `onboardingSteps`, `guestOnboarding`, `revealDepth`, `revealPolish`, `revealStalePlan`, `revealCtaReach`, `revealCheckoutTiming`, `planCard`.
- [ ] `/welcome` after checkout. Tests: `welcomeAuth`, `postSignup`.
- [x] `/admin` (allowlisted only): signups, tiers, feedback inbox. Files: `adminStats.ts`, `api/admin`. Tests: `adminStats`, `serverAllowlists`, `compEmails`, `compClientBundle`.
- [x] Add-to-home tip, first-visit notes, feedback button, sign-out cleanup. Tests: `addToHome`, `signOutCleanup`.

## 4. Billing and access

- [ ] **Checkout** for monthly, annual and the one-time pass; signed-in only; uid from the verified token. Files: `stripe.ts`, `checkoutPlan.ts`, `checkoutGuard.ts`, `api/checkout`, `api/verify-session`. Tests: `stripe`, `checkoutAuth`, `checkoutPlan`, `checkoutReuse`.
- [ ] **Webhook** keeps `users/{uid}` billing fields in sync for `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.trial_will_end`, `invoice.payment_failed`, `customer.subscription.deleted`; idempotent via `stripeEvents/{event.id}`. File: `api/stripe-webhook/route.ts`. Tests: `trialReminder`.
- [ ] **Paywall modes** `signup` and `stripe`; comp, admin and coaching allowlists are server-only. Files: `access.ts`, `accessFlags.ts`, `compEmails.ts`, `serverAllowlists.ts`, `api/comp`, `api/access-flags`. Tests: `access`, `serverAllowlists`.
- [ ] **Founding seats remaining** on `/pricing` (Stripe is the source). Tests: `foundingSeats`.

## 5. Email

- [ ] Trial-ending, Week 1, Snapshot plan, contact-to-Derek, owner notifications through Resend. Files: `email.ts`, `week1Email.ts`, `snapshotPlanEmail.ts`, `trialReminder.ts`. Tests: `week1Email`, `week1EmailEquipment`, `week1EmailGripHold`, `week1EmailGripLines`, `week1EmailTrack`, `week1Page`, `snapshotPlanEmail`, `snapshotEmailConsistency`, `followupSoft`, `followupSoftR2`, `followupSoftR3`.

## 6. Public site and funnel

- [ ] Marketing pages: `/`, `/pricing`, `/about`, `/faq` (and `/faqs` redirect), `/vs/diy`, `/vs/sarvita`, `/vs/vora`, `/vs/younger`. Tests: `faq`, `pricingFaq`, `comparisons`, `testimonials`, `site.homeCopy`, `adCopyDashes`, `phaseCopyGuard`, `linkPreviewDescription`.
- [ ] Public Snapshot (`/snapshot`, `/snapshot/card`), email capture, handoff into onboarding. Files: `snapshotCarry.ts`, `snapshotHandoff.ts`, `api/snapshot-capture`, `api/snapshot-handoff`. Tests: `snapshotCarry`, `snapshotHandoff`, `snapshotIntro`, `snapshotSteps`, `snapshotVaShape`, `snapshotWeek1Track`, `snapshotCapturePlanPath`.
- [ ] Booth demo and leads: `api/demo-today`, `api/lead` (Firestore + Mailchimp).
- [ ] Funnel events and the internal report. Files: `funnelEvents.ts`, `serverFunnelEvents.ts`, `funnelReport.ts`, `api/funnel-event`, `api/internal/funnel-report`. Tests: `funnelEvents`, `funnelEventsVercel`, `funnelReport`, `funnelReportRoute`, `funnelStartLevel`, `funnelUtm`, `funnelUtmRoute`, `serverFunnelEvents`.
- [ ] Meta Pixel plus Conversions API with matching `event_id`. Files: `metaPixel.ts`, `metaCapi.ts`, `metaEvents.ts`. Tests: `metaEvents`, `metaCapiMatch`, `metaPixelMatching`.
- [ ] Demo clips and captions load from the Storage bucket. Tests: `demoAssets`, `demoCoverage`, `exerciseVideos`.

## 7. Reliability

- [ ] Every Gemini route retries and degrades without breaking the UI; big-prompt routes set `maxDuration = 60`.
- [ ] Rate limiting on public routes (`rateLimit.ts`).
- [ ] Sentry wired (`sentry.*.config.ts`, `src/instrumentation*.ts`).
- [ ] Review pages `/review/app-tour` and `/review/checkout-c3` (internal previews): keep or drop, and record the decision in `PLAN.md`.
