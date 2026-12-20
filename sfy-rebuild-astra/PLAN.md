# SFY Coach replacement plan

Baseline: rebuild pack 2e350a1, live snapshot 6fcf0b1. This is a plan. No feature or milestone has passed yet. Start with M01 after reading PROGRESS.md. Keep this file beside AGENTS.md.

## Decisions and boundaries

- Protect member safety and existing data first. Then apply Derek's explicit decisions, INVARIANTS.md, approved LESSONS.md corrections, reference behavior and tests, then general descriptions. All 32 invariants remain acceptance criteria. Escalate a behavior conflict before implementing it. This ordering does not authorize weakening a test or changing Derek's content.
- Preserve the card-required checkout for new members, including in signup mode. Retain the September 28, 2026 UTC cutoff, legacy eligibility, existing paid access and server-verified exceptions. Preserve the trial eligibility checks for returning customers.
- Preserve Week 13 by surface. Next Up skips 12 → 14, the map shows Flex with zero required sessions, and direct lookup resolves to the Engine tail. A valid cursor wins. Preserve the tested legacy seed for missing or invalid cursors. Offer restart after retest with confirmation and archival.
- Keep the brand, functionality and coaching voice. Redesign navigation, layout and interactions around a phone in the gym. Preserve public URLs, deep links, event identities and return destinations.
- Include all three November corrections (25a–c). A corrected timing model requires evidence before changing constants or prescriptions. Skill recommendations, regressions and the beginner on-ramp remain functional. Full skill-based delivery belongs to a later project.
- No production access, deployments, member moves, new products or DNS work. Use local fakes, emulators and separate test projects only. Reference instructions are historical. Keep reference/ byte-for-byte untouched and outside every build, test, lint, format, watch, CSS discovery and CI glob. Explicit reading and copying are allowed.

## Architecture and ownership

Keep Node 20, Next.js 16 App Router, React 19, Tailwind 4, TypeScript, Vitest and Vercel compatibility. Retain Firebase Auth, Firestore client and Admin SDKs, Stripe, Gemini via @google/generative-ai, Resend, Mailchimp, Sentry, Vercel Analytics and Meta Pixel/CAPI.

| Location | Responsibility |
|---|---|
| programs/**, GEMINI.md | Verbatim authored archive and canon. No runtime directory scan. |
| src/data/ and src/lib/blockData.ts | Verbatim structured Engine, performance standards, public copy tables and embedded delivery strings. |
| src/lib/*.ts | Pure program, session, adjustment, scoring, entitlement and event functions. Preserve reference module names and exported signatures where possible. No network, browser globals or implicit clock in new pure logic. |
| src/lib/fixtures/ and colocated *.test.ts(x) | Compatibility fixtures and unit tests. Keep relative imports working. |
| src/stores/ | Typed client repositories for Firestore and browser storage. Keep thin compatibility exports for existing store tests. |
| src/server/ | Verified identity, server-only allowlists, Admin writes, provider clients, retry policy, rate limits, redacted logs and event deduplication. |
| src/app/api/<route>/route.ts | Preserve HTTP contracts. Validate input, authorize, call a service and serialize its result. Keep secrets out of shared imports. |
| src/app/<route>/page.tsx | Route composition, URL state and loading/error boundaries. Preserve existing paths. |
| src/features/<area>/ | Screen controllers, reducers and views. Separate workout loading, editing, timers and persistence. Separate Home progress, brief and cards. |
| src/components/ | Shared accessible controls, navigation, feedback, dialogs and media. |
| public/, tools-node/, tests/integration/, tests/phone/ | Local assets, independent content checks, emulator/provider contracts and phone walkthroughs. |
| Repository root and .github/workflows/ | Build/test configuration, firestore.rules, firestore.indexes.json, storage.rules, instrumentation and CI. |

**Workout flow.** Resolve the member's position and track once. Select authored data, parse and construct segments, then apply equipment rules. Cache only the authored response. Overlay saved state after selection. Keep an adjusted day's working structure and first snapshot. Refresh unadjusted structure and carry logged work by exercise name. Send only validated modifications through the workout reducer. Save a scoped revision for the active member and day. Guard against late loads, stale tabs and failed writes. Recompute completion, records and Next Up from persisted work. Make retries safe.

**Service boundaries.** The browser supplies a Firebase token. Protected routes verify it and derive the uid server-side. Only server modules hold billing credentials and provider secrets. Project public pricing from PLANS without importing Stripe into the browser. Keep deterministic coaching rules executable without Gemini. Validate generated text and actions before display or mutation. Each provider has a fake for failure tests.

**Content ownership.** Copy every item listed under “Copy verbatim” in REBUILD_BRIEF.md, including playbook tables, video mappings, canon and marketing text. Verify bytes against a pinned inventory made during explicit copying. BLOCK_SOURCES governs markdown delivery, engineBlock.ts governs Engine. Record existing markdown drift per key. Fail on new drift and require equality for reconciled pairs. Never regenerate the entire map. Seek Derek's decision on differing source text. Implement approved changes separately from the preserved baseline. No silent changes to published copy.

## Compatibility contract

DATA_MODEL.md and the named reference types define the wire format. Keep paths, IDs, field types, missing versus null values, merge behavior and unrelated fields. No bulk rewrite. Decode legacy values at read time. Exercise every row below with fake members and test both allowed and denied access.

| Existing path | Read/write obligations and proof owner |
|---|---|
| users/{uid} | UserProfile plus createdAt, saved onRamp precedence and programCursorWeek. Protect subscriptionStatus, subscriptionPlan, stripeCustomerId, trialEndsAt and currentPeriodEnd against client writes. M09, M13, M36–39. |
| workouts/{uid}/sessions/week{N}_{blockKey}_d{dayId} | Preserve week, block, dayId, updatedAt, segments, legacy exercises, weightUnit, finishedAt, originalSegments including null, declinedMovements and injuryCheckedAt. Merge changes. M10–12, M21. |
| workouts/{uid}/sessionHistory/{id} | Preserve archive ID construction and all original fields plus supersededAt. Include in last-set lookup. M14. |
| workouts/{uid}/meta/prs | Merge records by exact name, retain entered value/unit, pounds for weight PRs and the existing (reps) suffix with zero weight and e1rm. M22. |
| longevity_tests/{uid}/sessions/{id}, gamification/{uid} | Keep existing session and badge/check-in shapes. M25, M33. |
| chats/{uid}, chats/{uid}/conversations/{convId} | Read both shapes. Test interrupted legacy handoff and repeated opens without duplication or losing the original. M35. |
| community_posts/{postId}, community_members/{uid} | Preserve post, reaction and membership contracts. M34. |
| messages, feedback, leads | Preserve existing IDs, forms and writer permissions. Persist contact even when email is unavailable. M26, M41–42, M51. |
| funnel_events, snapshot_handoffs/{id} | Public writes via API, existing attribution fields and token lookup. M49, M52–53. |
| stripeEvents/{event.id} | Preserve reminder claim, skip, retry and sent states. Verify other event effects separately. M39–40. |

**Device state.** Inventory exact key builders, storage medium, scope, expiry and sign-out behavior before wiring screens. Preserve sfy_ladder_rungs_, sfy_cardio_, sfy_cardio_skip_, sfy_meals_, sfy_nutri_checklist_, sfy_nutri_streak_, sfy_nutriweek_, sfy_youthspan_, sfy_age_compare_, sfy_introduced_, sfy_reacted, sfy_note_seen_, sfy_blockintro_, sfy_tour_seen_, sfy_shelved_, sfy_cycle_restart_declined_, sfy_today_, sfy_first_session_, guest onboarding, checkout, Snapshot, funnel and Meta keys. Start from sfy_sess_v25_ and bump on any response change. Test upgrades and two users on one device. Moving device state to Firestore requires a separate later milestone and one-time import.

## Delivery and proof rules

One numbered row is one session target and one focused PR. Work in order within dependencies. If a row grows, split by named proof before starting and record the remainder. A blocked row stays open. Independent rows may proceed once their prerequisites exist. No direct pushes to main.

Feature IDs use section and one-based checkbox order in FEATURES.md. F1.01 means the first workout-engine checkbox. Repeated IDs indicate shared work. Close a checkbox only when all associated rows and phone checks pass. “All” is a cross-cutting gate. Test names are reference file stems unless prefixed +, which denotes new proof. Preserve all assertions. For source-reading tests, port paths to the owning module and keep equivalent or stronger checks. Run wiring tests when the actual consuming surface exists. Never satisfy them with placeholder markup.

Every implementation row requires its listed proof, all previously enabled tests, npm test, npm run lint and npm run build, a commit, PR and one PROGRESS.md line with date, milestone, feature status, test count, build result and PR link. Run npm ci from the lockfile in clean CI. Record blockers separately with BLOCKED. Stop on a missing secret, behavior conflict, required test weakening or three honest failed attempts at a test. Never claim success after a failed build.

Every F3 row includes a localhost phone check at about 390 px with fake members. Verify the primary action, reload/back behavior, empty and error states, and readable controls. Provider rows use fakes first and test-only integration checks before closure. Each Gemini route inherits M08, each public route M08 rate tests, each storage adapter M09 rules tests. No feature closes on unit tests alone when its checklist requires a walkthrough.

## Build order

### Foundation and authored sessions

| ID | FEATURES and session deliverable | Required proof |
|---|---|---|
| M01 | All · scaffold app, lockfile, CI, exclusions and test-only environment guard | +buildIsolation, +environmentGuard, clean install and production-format local build |
| M02 | F1.01–02 · copy authored program sources, inventory drift and enable block-key CI | +contentIntegrity, +sourceDrift, assert_block_keys.mjs checks exactly 18 nonempty keys |
| M03 | F1.01 · parse day boundaries, names, doses, cues and RM targets | parseSession, cueText, extraDetailCues, setTarget, holdFixes, +prescriptionEdges |
| M04 | F1.01 · assemble classic segments and audit delivery independently | classicSegments, programAudit, +authoredDayDiff, dump_block_sources.mjs then silent_drops.mjs on the dump |
| M05 | F1.01, F1.04–05 · block lookup, labels, assessment, retest and saved on-ramp selection | program, programLabels, assessmentWeek, retestWeek, onRamp, tier, +trackParity |
| M06 | F1.03, F1.10–11 · structured Engine segments, cooldown, mobility and rest semantics | engineSession, cooldownRoutine, restTimer, +mobilityDose |
| M07 | F1.01 · preserve baseline cost calculation and report corrected estimates separately | programTime, +timingCalibration against approved stopwatch samples, no new or longer exceptions |
| M08 | F1.01, F7.01–02 · shared Gemini and public-route policy, first consumer /api/session | +sessionRoute, +providerFailure, +publicRateLimit, +canonVoice. Test normal three-lift threshold, nonempty assessment/retest exception and Engine bypass |

### Storage, logging and progression

| ID | FEATURES and session deliverable | Required proof |
|---|---|---|
| M09 | F2.08, F3.08, F4.03 · Firebase clients, profile adapter, auth boundaries, rules and indexes | +profileRoundTrip, +rulesMatrix, +billingWriteDenied, load c-progress-profile.json through actual adapter |
| M10 | F2.08, F3.02 · load legacy and segmented days, reconcile authored fixes and protect adjusted days | firestoreSafe, +historyLoad using c-history-session.json, +reopenChangedDay, +cacheVersion |
| M11 | F2.01, F2.03 · set editor, placeholders and unit-aware last-set selection | lastSets, setBoxPlaceholder, weightUnits, +kgSessionRoundTrip. Save as typed, absent unit means lb |
| M12 | F1.12, F2.01, F2.08 · merge saves, completion stamps, untick and interrupted writes | sessionDone, +saveRace, +finishedTransition, +deviceKeyCompatibility |
| M13 | F1.12, F3.01 · shared cursor, Next Up and progress map with legacy seeds | cursorWeek, nextUpProgress, intervalNextUp, programMap, +week13BySurface |
| M14 | F1.04, F1.12, F2.08 · Change, archive, restart confirmation and stale-tab protection | sessionArchive, sessionArchiveStore, cycleRestartConfirm, +archiveLastSets, +twoTabRestart |
| M15 | F1.13–14 · maintenance cardio, skips and persistent progression ladders | cardioMaintenance, progression, +deviceProgressReload, +standaloneHiit |

### Safe adaptation and records

| ID | FEATURES and session deliverable | Required proof |
|---|---|---|
| M16 | F6.06 · copy demo mappings and captions, isolate test asset resolution | demoAssets, demoCoverage, exerciseVideos, +captionCors with test bucket and missing-clip fallback |
| M17 | F1.06, F1.14 · deterministic equipment tables and approved hip-thrust progression | equipmentTier, equipmentSwapsDerek, equipmentSwapFaces, +hipThrustTracks, +pluralEquipment |
| M18 | F1.07 · filmed substitution menu, original first, refusal semantics | substituteOptions, declinedMovements, +browseReturn |
| M19 | F1.09 · saved injury normalization, affected days and Spotter context | injuries, injurySpotter, +injuryDayMatrix |
| M20 | F1.08 · pure playbook validation and deterministic fallback for time, pain and gear | adjust, adjustPlaybook, adjustFallback, +redFlagNoSwap, +timeCutFloors |
| M21 | F1.07–09 · /api/adjust, segment edits, first snapshot, reset and home return | adjustSegments, +adjustRoute, +homeSwapBack, +resetAfterLogging, +completedSetProtection |
| M22 | F2.04 · weight/rep PRs, disclaimers, entered units and revoke | prRules, prRevoke, prRevokeStore, +disclaimerBoundary |
| M23 | F2.05 · copy norms and implement scoring contract and bracket celebrations | performanceScoring, scoringProfile, +ageBoundary, +missingInputs, +mdcFloor |
| M24 | F2.06 · Cooper results and separate resting-heart-rate display | vo2Estimate, cooperResults, +noMachineOrRestCelebration |
| M25 | F2.07 · streaks, badges and repeat-safe check-ins | streakVoice, +gamificationReplay |

### Member experience

| ID | FEATURES and session deliverable | Required proof |
|---|---|---|
| M26 | F3.12 · authenticated navigation, sign-out, install tip, first notes and feedback | addToHome, signOutCleanup, +feedbackWrite, +accountSwitch |
| M27 | F3.02, F2.01–03 · workout cards, full-value inputs, demos, Done and spoken sets via /api/parse-set | spokenSet, weightUnitWiring, watchChip, +voiceCorrection, +workoutDensity |
| M28 | F3.02, F1.03, F1.10–12 · timers, chimes, wake lock, finish and resume | balanceTimer, untickWiring, firstSessionComplete, firstSessionWiring, +intervalAudio, +resumeSplit. Test music and wake lock on a phone |
| M29 | F3.02, F1.06–09 · inline swap, injury prompt, adjust, reset and chat deep links | injuryWiring, +swapWithoutCollapse, +adjustReloadReset, +injurySurfaceMatrix |
| M30 | F3.01, F1.05, F1.12–13 · dashboard Next Up, block grid, cardio and beginner entry | focus, progressWiring, onRampHomeCopy, onRampSliderPhaseRing |
| M31 | F3.01, F3.03 · Today brief, block intro, tour and Train browser | brief, todayChrome, appTour, coachNoteSession, +browsePreviewNoWrite, +briefFallback |
| M32 | F3.04 · meal photo, barcode lookup, Daily Five and weekly note | nutritionTargets, nutritionWeek, +mealFallback, +barcodeDenied, +noNumericTargets, +nutritionReload |
| M33 | F3.05 · five longevity tests, saved results, Youthspan and optional comparisons | longevity, +longevityRoundTrip, +ageCompareOptOut, +youthspanFallback |
| M34 | F3.06 · posts, reactions, members, intro, digest and Skool doorway | +communityPermissions, +communityFeed, +introRetry, +digestFallback |
| M35 | F3.07 · chat history, starters, query auto-send and four validated actions | spotterActions, starterChips, +legacyChatResume, +queryOnce, +chatActionMatrix for navigate, adjust_workout, reset_workout and set_nutrition_level |

### Access, payments and communication

| ID | FEATURES and session deliverable | Required proof |
|---|---|---|
| M36 | F4.03, F3.08, F3.11 · access modes, comp, admin and coaching flags, server endpoints | access, serverAllowlists, compEmails, compClientBundle, +cutoffMatrix, +bundleScan |
| M37 | F4.01, F4.03 · PLANS projection, plan selection, verified checkout and customer reuse | stripe, checkoutAuth, checkoutPlan, checkoutReuse, +trialEligibility, +priceParity |
| M38 | F4.01, F3.10 · verify session ownership and payment state, welcome and post-signup routing | welcomeAuth, postSignup, +verifyOwner, +passEntitlement, Stripe test purchases for all three plans |
| M39 | F4.02 · signature validation and subscription synchronization for checkout completed, subscription updated/deleted and invoice payment failed | +webhookContracts, +duplicateAndOutOfOrder, +verifyWebhookRace, replay test events against fake profiles |
| M40 | F4.02, F5.01 · trial_will_end claims, Resend reminders and owner notifications | trialReminder, +reminderRetry, +notificationDedup, replay all five event types including failed sends |
| M41 | F3.08, F5.01 · settings preferences, injuries, optional demographics, portal and gated Message Derek | access, +settingsReload, +portalOwner, +contactGateAndPersistence, +contactEmail |
| M42 | F3.11, F3.12 · allowlisted admin stats, tiers and feedback inbox | adminStats, serverAllowlists, +adminDenied, +feedbackInbox |
| M43 | F3.09 · guest orientation, quiz rationale, chat path and profile carryover | onboardingIntro, onboardingSteps, guestOnboarding, +onboardFallback, +guestResume |
| M44 | F3.09, F4.01 · Plan Reveal, stale-plan protection and checkout handoff | revealDepth, revealPolish, revealStalePlan, revealCtaReach, revealCheckoutTiming, planCard, +abandonedCheckoutGate |
| M45 | F5.01 · Week 1 email and public Week 1 page from the same assigned track | week1Email, week1EmailEquipment, week1EmailGripHold, week1EmailGripLines, week1EmailTrack, week1Page |
| M46 | F5.01, F6.02 · Snapshot plan email and follow-up copy | snapshotPlanEmail, snapshotEmailConsistency, followupSoft, followupSoftR2, followupSoftR3, +resendFailure |

### Public site, attribution and final checks

| ID | FEATURES and session deliverable | Required proof |
|---|---|---|
| M47 | F6.01 · home, about, comparisons for diy, sarvita, vora and younger, testimonials and metadata | homeCopy.pr2, homePolish, homeStructure (public homepage source assertions), comparisons, testimonials, site.homeCopy, adCopyDashes, phaseCopyGuard, linkPreviewDescription, +publicRoutes |
| M48 | F6.01, F4.04 · pricing, FAQ, /faqs redirect, founding seats and mode-aware copy | faq, pricingFaq, foundingSeats, +paywallCopyMatrix, +faqDisclosure, +seatOverrideAndOutage |
| M49 | F6.02 · public Snapshot, card, questions and carry state | snapshotCarry, snapshotIntro, snapshotSteps, snapshotVaShape, +snapshotCard |
| M50 | F6.02, F5.01 · email capture, token handoff to onboarding and assigned plan | snapshotHandoff, snapshotWeek1Track, snapshotCapturePlanPath, +handoffExpiry, +snapshotToReveal |
| M51 | F6.03 · booth demo, lead persistence and Mailchimp | +demoTodayFallback, +leadCapture, +mailchimpFailure, +publicRateLimit |
| M52 | F6.04 · browser and server events, Vercel Analytics, source and campaign continuity | funnelEvents, funnelEventsVercel, funnelStartLevel, funnelUtm, funnelUtmRoute, serverFunnelEvents |
| M53 | F6.04 · internal report access, exclusions and event counts | funnelReport, funnelReportRoute, +reportUnauthorized, +reportCompExclusion |
| M54 | F6.05 · browser Pixel and server CAPI with matching IDs and safe diagnostics | metaEvents, metaCapiMatch, metaPixelMatching, +redactedLogs, +conversionReplay |
| M55 | F7.01–03 · exercise every Gemini and public route under failure, wire Sentry in browser, edge and server | +geminiRouteMatrix, +publicRateLimitMatrix, +sentrySmoke, +noPersonalData. Include intro retry, chat/session errors, timeouts, missing keys, invalid output and 60-second big-prompt settings |
| M56 | F7.04 · retain both review previews only in local development pending owner decision | +previewLocalOnly, +noPreviewInPublicNav. Check /review/app-tour and /review/checkout-c3 locally and reject public access |
| M57 | All · compatibility rehearsal with seeded old and new accounts | +replacementReplay, +rulesMatrix, full reference test inventory, content CI, clean build and zero unaccounted fixture changes |
| M58 | All · Derek and Marcella acceptance at about 390 px on localhost | Record both walkthroughs below, every FEATURES checkbox and outstanding blocker. No deployment |

**Acceptance walkthroughs.** Derek takes a new member from Snapshot through quiz or chat, reveal, test checkout, welcome, training, logging, coaching, nutrition and billing. Marcella resumes a seeded legacy member with kg history, changes equipment, splits a workout, swaps back, tests reset, reopens on another tab, checks Next Up, retests and confirms restart. Both inspect phone readability, demo captions, timers, feedback and failure recovery. Cover community, longevity, settings and admin with appropriate accounts. Reconcile any unvisited F3 row before sign-off.

## Decisions to obtain at the affected milestone

| Before | Required resolution |
|---|---|
| M07 | Obtain corrected cost assumptions and Marcella's timing results. Reconcile four historical exceptions with the reported nine corrected Efficient overruns. Report unresolved overruns. No baseline expansion, silent set cuts or timing sign-off without evidence. |
| M09 / M57 | Request sanitized console rules and representative legacy fixtures. Use emulator tests for proposed rules. Confirm actual path compatibility before declaring replacement readiness. |
| M16 | Obtain a test bucket or authorized local media fixtures. Keep the copied production mapping isolated from runtime requests. A mocked URL alone cannot prove playback. |
| M17 / M21 | If the approved hip-thrust or swap-back change contradicts an existing assertion, present the conflict. Confirm how to retain work logged after adjustment when restoring a snapshot. Block any reset that would silently discard completed work. |
| M23 | Reconcile the optional-input wording with the scoring contract. Preserve raw progress and withhold unsupported standardized comparisons or celebrations. Never infer sex. |
| M38 | Confirm whether pass access ends by elapsed time, completed cycle or another policy. Preserve existing entitlements and avoid inventing an expiry. |
| M48 | Obtain approval for any change to locked copy needed to remove the extra pricing AI disclosure or reconcile trial wording. Keep the sanctioned FAQ exception. |

## LESSONS.md traceability

Numbers follow the source, including the separate 25a–c entries. These rules apply throughout the rebuild.

| Lesson | Test or binding rule |
|---|---|
| 1 | M02 +sourceDrift. Compare delivered strings and archived sources by key. No unreviewed drift. |
| 2 | M02 assert_block_keys.mjs. Never rebuild the map by filename inference. |
| 3 | M04 programAudit and silent_drops.mjs independently cover shared prescriptions, both separators, embedded dashes and bold slot letters. No parser-helper reuse or exemptions. |
| 4 | M03 +prescriptionEdges. First working prescription wins and bare NRM is a target. |
| 5 | M22 +disclaimerBoundary. Test NO PRess and genuine disclaimers separately from exercise role. |
| 6 | M03 parseSession. Find only top-level, parenthesis-aware separators. |
| 7 | M03 +prescriptionEdges. Test N×max and N×AMRAP in paired rows. |
| 8 | M04 +authoredDayDiff. On every parser change compare all 112 authored days, including order, rows, doses and flags. Review every delta. |
| 9 | M13 +week13BySurface. Include direct lookup, calendar seed, Flex map and Next Up. |
| 10 | M10 +reopenChangedDay. Carry logs by name and retain adjusted structure. |
| 11 | M12 sessionDone and M28 +resumeSplit. One set cannot retire a multi-set day. A valid finishedAt outranks structure. |
| 12 | M21 +resetAfterLogging. Restore the first snapshot without generation. |
| 13 | M20 adjust and M21 +adjustRoute. Validate only allowed modifications. Reject full replacement sessions. |
| 14 | M18 +browseReturn. Opening or choosing a menu option creates no refusal. |
| 15 | M06 restTimer. Zero starts no timer or bell. Keep authored rests and the 45-second core default. |
| 16 | M11 setBoxPlaceholder. Exact-name latest top set, exclude current day, never write a hint as input. |
| 17 | M10 +cacheVersion. Bump the session key whenever the response changes. |
| 18 | M17 +pluralEquipment. Cover Barbell Row and plural Pull-Ups. |
| 19 | M12 +deviceKeyCompatibility and M15 +deviceProgressReload. No silent device-state migration. |
| 20 | M09 +rulesMatrix. Enumerate all paths and prove permissions before adding any dependency on a path. |
| 21 | M23 +ageBoundary. Rebase previous performance into the current band. Never trigger on percentile alone. |
| 22 | M24 cooperResults. Accept only a 12-minute run on foot for Cooper scoring. |
| 23 | M24 +noMachineOrRestCelebration. Resting-heart-rate estimates remain display-only. |
| 24 | M05 +trackParity. Preserve six standard time/equipment combinations, recorded skill and separate beginner tracks. Deferred C-tier milestone after parity requires Derek's approval, a complete tier matrix and independent coverage of every delivered prescription. |
| 25a | M21 +homeSwapBack. Restore the authored choice after equipment adaptation while honoring actual safety exclusions. |
| 25b | M07 +timingCalibration. Validate the cost model before prescribing changes. |
| 25c | M17 +hipThrustTracks. Home equipment gets DB Hip Thrust. Bodyweight progresses Glute Bridge → BW Hip Thrust → Single-Leg Hip Thrust. |
| 25 | M08 +canonVoice and M48 +faqDisclosure. Check static and generated text against invariant 23. |
| 26 | M48 +paywallCopyMatrix. Check both modes, returning customers and price-lock claims. |
| 27 | M37 +priceParity. Derive prices and trial durations from PLANS. No duplicated literals as configuration. |
| 28 | M43 onboardingIntro and onboardingSteps. Orientation precedes questions and every question explains why. |
| 29 | Treat main merges as release-sensitive. Verify project linkage and owner eligibility before any future release. No production deploy in this plan. |
| 30 | M01 +environmentGuard. Preview is never assumed safe. Use test-only projects and reject production targets. |
| 31 | Authenticate on localhost. Test Google and email/password there. Do not depend on wildcard preview authorization. |
| 32 | M01 retain * text=auto eol=lf in .gitattributes. Reject unrelated line-ending churn. |
| 33 | Use main as the sole PR base. Ignore historical master. |
| 34 | One layer per PR with associated tests. Every fix adds or strengthens proof. Stop if an assertion would be weakened. |
| 35 | A failed or memory-limited build is BLOCKED in PROGRESS.md. Require a successful build before completion. |
| 36 | M08 +providerFailure and M55 +geminiRouteMatrix. Retry transient failures, bound duration and demonstrate usable fallback on every surface. |
