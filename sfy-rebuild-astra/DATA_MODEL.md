# DATA_MODEL.md: what the rebuild must keep reading and writing

Real members have data in the live Firestore project. The rebuild replaces the app by pointing it at that same project, so every path, document id and field below must keep working exactly as it does now. **Renaming any of them loses member data.** Add fields only when you need them; never rename or retype an existing one.

Paths are relative to `reference/`. The TypeScript types named here are the authority; this file is the map.

## Firestore

| Path | Written by | Shape (authority) | Notes |
| --- | --- | --- | --- |
| `users/{uid}` | client (`auth-context.tsx`, `dashboard/page.tsx`, `sessionArchiveStore.ts`); server (`api/stripe-webhook`, `api/verify-session`, `api/billing-portal`, `api/admin`, `checkoutGuard.ts`) | `UserProfile` in `src/lib/gemini.ts` (line ~315) plus `createdAt` | Billing fields (`subscriptionStatus`, `subscriptionPlan`, `stripeCustomerId`, `trialEndsAt`, `currentPeriodEnd`) are written by the server only. `programCursorWeek` is the member's place in the cycle (C-progress). `onRamp` is saved once and then wins over derivation. Fixture: `src/lib/fixtures/c-progress-profile.json`. |
| `workouts/{uid}/sessions/{logDocId}` | `src/app/workout/page.tsx` (merge writes) | `{ week, block, dayId, updatedAt, segments, weightUnit?, finishedAt?, originalSegments?, declinedMovements?, exercises? }`. `Segment` and `SegExercise` in `src/lib/engineSession.ts` | **`logDocId` = `week{N}_{blockKey}_d{dayId}`.** `exercises` is the legacy flat shape that older docs still have; the loader must still read it. `originalSegments` exists only once a day was adjusted. `finishedAt` is written only when the finished state flips. A missing `weightUnit` means pounds. Fixture: `src/lib/fixtures/c-history-session.json`. |
| `workouts/{uid}/sessionHistory/{id}` | `sessionArchiveStore.ts` | every original field plus `supersededAt` (`sessionArchive.ts`) | Shelved passes of a day: from Change and from the cycle restart after Week 22. `lastSets` reads them too. |
| `workouts/{uid}/meta/prs` | `src/lib/prs.ts` (merge writes) | `{ records: { [name]: PRRecord } }`, `PRRecord` in `prs.ts` | Weights are always pounds. Rep-PRs are keyed `"<name> (reps)"` with `weight: 0`, `e1rm: 0`. `entered` keeps what the member typed and its unit. |
| `longevity_tests/{uid}/sessions/{id}` | longevity screens | `src/lib/longevityTests.ts`, `longevity.ts` | Five longevity tests over time. |
| `gamification/{uid}` | `src/lib/gamification.ts` | `Gamification` in `gamification.ts` | Streaks, check-ins, badges. |
| `chats/{uid}` and `chats/{uid}/conversations/{convId}` | `src/app/chat/page.tsx` | see that page | Spotter chat history. |
| `community_posts/{postId}`, `community_members/{uid}` | `src/lib/community.ts`, community page | `CommunityPost`, `CommunityMember` in `community.ts` | |
| `messages` | `api/contact` | see route | "Message Derek". Always stored, emailed when Resend is set. |
| `feedback` | feedback button, `api/admin` reads | see `FeedbackButton.tsx` | |
| `leads` | `api/lead`, client | see route | Booth and waitlist emails. |
| `funnel_events` | `api/funnel-event`, `serverFunnelEvents.ts` | `funnelEvents.ts` | Public visitors write only through the API route. |
| `snapshot_handoffs/{id}` | `api/snapshot-capture`, read by `api/snapshot-handoff` | `snapshotCarry.ts`, `snapshotHandoff.ts` | Token handoff from the public Snapshot into onboarding. |
| `stripeEvents/{event.id}` | `api/stripe-webhook` | see route | Idempotency record so a retried webhook doesn't send a second email. |

**Security rules:** the live Firestore rules are not in the repo. They exist only in the Firebase console. A new collection or path needs a new rule there before it works for members, and nothing in the repo will warn you. Prefer paths that already exist; PRs were deliberately put at `workouts/{uid}/meta/prs` for this reason. Write the rules your rebuild needs into `firestore.rules` in this repo so they stop living only in the console, and list every path you rely on.

**Indexes:** `firestore.indexes.json`. **Storage rules:** `storage.rules` (public read of `demos/**` only).

## Firebase Storage

Bucket `sfy-coach.firebasestorage.app`, folder `demos/v1/` (`src/lib/demoAssets.ts`, `DEMO_ASSET_VERSION`). Exercise demo clips (`.mp4`) and captions (`.vtt`). Public read. Bump the version folder on any re-upload, never overwrite one.

## Device-only state (localStorage)

These live on the member's phone, not in Firestore. A rebuild that drops or renames them resets that member's progress on that device.

- `sfy_ladder_rungs_<uid>`: bodyweight progression ladder rungs
- `sfy_cardio_<uid>`: weekly HIIT and LISS completion (`cardioLog.ts`)
- `sfy_meals_*`, `sfy_nutri_checklist_*`: meal analyses and Daily Five
- `sfy_youthspan_*`, `sfy_introduced_*`, `sfy_reacted`
- `sfy_note_seen_<screen>_<uid>`, `sfy_blockintro_<block>_<uid>`, `sfy_tour_seen_<uid>`: one-time notes and the app tour
- `sfy_sess_v25_*`: the Workout tab's session cache. The version number must go up whenever what `/api/session` returns changes (constraint C-cache), or members keep the old session.

Keeping these keys is the simple path. Moving any of them to Firestore is allowed only as a later, separate milestone with a one-time import from the old key.

## Stripe

- Prices and trial days: `src/lib/stripe.ts` (`PLANS`: `monthly`, `annual`, `pass`). Price ids come from env vars.
- Checkout uses `client_reference_id` and `metadata.uid` from the verified Firebase token (`api/checkout`).
- Webhook events handled: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.trial_will_end`, `invoice.payment_failed`, `customer.subscription.deleted`.
- Members subscribed before the switch keep their Stripe subscriptions. The rebuild must read and update the same customers and subscriptions, not create new products.

## Environment variables (names only)

Server only: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_MONTHLY_PRICE_ID`, `STRIPE_ANNUAL_PRICE_ID`, `STRIPE_22WEEK_PRICE_ID`, `GOOGLE_GEMINI_API_KEY`, `FIREBASE_ADMIN_CREDENTIALS`, `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`, `MAILCHIMP_API_KEY`, `MAILCHIMP_AUDIENCE_ID`, `META_CAPI_ACCESS_TOKEN`, `COMP_EMAILS`, `ADMIN_EMAILS`, `COACHING_EMAILS`, `FUNNEL_REPORT_SECRET`, `FUNNEL_REPORT_EXCLUDE_UIDS`.

Browser (build-time, a change needs a redeploy): `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `NEXT_PUBLIC_PAYWALL_MODE`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_META_PIXEL_ID`, `NEXT_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_EARLY_MEMBER_COUNT`.

Legacy: `NEXT_PUBLIC_COMP_EMAILS` is still read, but only by `api/internal/funnel-report` to exclude comped accounts from counts. `NEXT_PUBLIC_ADMIN_EMAILS` and `NEXT_PUBLIC_COACHING_EMAILS` appear only in tests. Allowlists must never reach the browser (`serverAllowlists.test.ts`), so the rebuild reads `COMP_EMAILS` server-side and drops all three.

For the rebuild, every value comes from a **test** project: a new Firebase project with fake members, Stripe test mode, a separate capped Gemini key.
