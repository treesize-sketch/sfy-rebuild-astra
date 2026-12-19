# REBUILD_BRIEF.md

Snapshot of the live app: `treesize-sketch/sfy-app`, branch `main`, commit `6fcf0b1` (2026-11-03). At that commit, `npm test` passes: 138 test files, 1,955 tests.

## What the app is

SFY Coach is a strength and longevity coaching app for adults roughly 45 to 65. Most are busy, moderately fit and wary of AI. Derek, a trainer with 20 years of experience and a pro natural bodybuilder background, writes the programs. The app delivers them, logs them and adjusts them within his rules. The brand line: "a coach that happens to have an app".

- **Program:** a 22-week cycle (`reference/src/lib/program.ts`, `BLOCKS`). Week 0 Assessment. Weeks 1 to 4 Push (squat and bench). Weeks 5 to 8 Pull (deadlift and pull-up). Weeks 9 to 12 Engine (VO2 building). Week 13 is an unprogrammed buffer. Weeks 14 to 17 Drive (overhead press and hip thrust). Weeks 18 to 21 Balance (single-leg). Week 22 Retest and celebration. After Week 22 the cycle restarts.
- **Tiers:** time (Efficient 45 min, Optimal 60 min), equipment (`full_gym`, `home_basic`, `bodyweight`), skill (recorded but not yet served; see `LESSONS.md`). Beginners get an on-ramp for Push and Pull (`reference/src/lib/onRamp.ts`).
- **Spotter:** the in-app coach. It explains, adjusts today's session within Derek's playbook, logs sets from speech, reads meal photos and writes the daily brief. It runs on Gemini, but users never see the word "AI".
- **Money:** Stripe. Prices and trial length live only in `reference/src/lib/stripe.ts` (`PLANS`): Monthly, Annual and a one-time 22-Week Program Pass, each with its price and trial days. Quote them from that file, never from memory or other docs; older docs quote prices that are no longer live. `NEXT_PUBLIC_PAYWALL_MODE` switches between `signup` (free 7 days, no card) and `stripe` (card required).

## Stack (keep it)

Next.js App Router (16.x) and React 19, Tailwind 4, Firebase Auth and Firestore (client SDK plus `firebase-admin` on the server), Stripe, Gemini through `@google/generative-ai`, Resend for email, Mailchimp for leads, Sentry, Vercel Analytics, Meta Pixel and Conversions API. Tests with vitest. Deployed on Vercel.

Keeping the stack and the data shape is what lets the rebuild replace the live app by redeploying, with no data migration. Changing the database, auth provider or payment provider is out of scope.

## What "replacement-ready" means

1. Every item in `FEATURES.md` works, and its proof passes.
2. Every Firestore document the live app has written reads correctly (`DATA_MODEL.md`, the fixtures in `reference/src/lib/fixtures/`).
3. Nothing in `INVARIANTS.md` is broken, and every `LESSONS.md` item maps to a test or a written rule in `PLAN.md`.
4. Derek and Marcella walk the main flows at phone width (~390 px) on localhost against a test Firebase project with fake members, using Stripe test mode.
5. It is simpler to change than the live app. The rebuild has to be easier to maintain, not just a copy.

## Suggested approach

- **The reference tests are the spec.** Most of the app's behaviour is in pure modules under `reference/src/lib/` and pinned by their `*.test.ts` files. Keeping the same module names and exported signatures for pure logic lets you copy a reference test file in and run it unchanged. That is the cheapest way to prove parity. Where you change an API on purpose, port the test and keep every assertion.
- **Build the engine before the screens.** Program parsing → session segments → logging and saving → progress (Next Up) → adjust and swap → scoring. Then the UI, then billing and email, then marketing pages.
- **Spend the redesign effort where the live app is hardest to change:** very large page components (`reference/src/app/workout/page.tsx`, `reference/src/app/dashboard/page.tsx`), state split between Firestore and device-only localStorage, and the copy-paste "embed" step for program content.

## Copy verbatim (Derek's method, not code)

Do not rewrite, summarise or reformat these. Copy them from `reference/`:

- `programs/**` (all authored block files, knowledge bases, the program audit, the on-ramp files in `programs/v2-timed/`)
- `src/lib/blockData.ts` (`BLOCK_SOURCES`: what members see today; 14 keys plus the on-ramp keys; see `LESSONS.md` on why the `.md` files are not the live copy)
- `src/data/engineBlock.ts` (the Engine block as structured data)
- `src/data/performanceStandards.json` (age and sex norms; its `scoring_contract` is normative)
- `src/lib/knowledge-data.ts`, `GEMINI.md` (the coaching canon) and `src/lib/canon.ts`
- The playbook tables inside `src/lib/adjustPlaybook.ts`, `src/lib/equipmentTier.ts`, `src/lib/cardioMaintenance.ts`, `src/lib/cooldownRoutine.ts`, `src/lib/mobilityRoutine.ts`
- `src/lib/exerciseVideos.ts` (exercise name → demo clip lookup) and `src/lib/demoAssets.ts` (the clips are served from the public Firebase Storage bucket `sfy-coach.firebasestorage.app`, folder `demos/v1/`; `.mp4` files are left out of `reference/` to keep the repo small, captions `.vtt` are kept)
- `src/data/faq.ts`, `src/data/testimonials.ts`, `src/data/comparisons.ts`, and marketing copy, unless a ticket says otherwise

## Out of scope

- Moving members over, DNS, Vercel production settings, Stripe live mode.
- New features. Parity first. Known gaps (skill tier not served, the Week 13 trap) stay as they are unless `PLAN.md` says otherwise and Derek agrees.
- The dead `master` branch of the live repo (an old Expo app). It is not in `reference/`.

## Where the history is

- `reference/CLAUDE.md`: 25 numbered invariants, each with the real bug behind it. The richest single file.
- `reference/REVIEW.md`: the constraints (`C-time`, `C-reps`, `C-history`, `C-progress` and more) and how changes were reviewed.
- `reference/TODO.md`: program-design history and Derek's settled decisions.
- `reference/GEMINI.md`: what the coach may and may not say.
