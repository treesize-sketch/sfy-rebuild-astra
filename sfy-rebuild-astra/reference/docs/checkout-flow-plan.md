# SFY checkout flow plan (2026-09-24)

Merged from Marcella's testing notes, Claude's plan, and Grok's take. Source of truth for the checkout/onboarding PRs. Critiquito reviews each PR against this file; Marcella approves.

## The bug that matters most

Current flow: pricing page (pick plan) → intro screen → six questions → plan reveal → "start free trial" → back to pricing page → pick plan again → Stripe.

The person chooses a plan twice and the reveal dead-ends. Fix this before any copy work.

## Target flow

1. Pricing page: one tap stores the chosen plan (monthly, annual, or $99 pass).
2. Six questions, prefilled from the Snapshot where possible. A plan card at the top updates as they answer.
3. Reveal: "Your plan is ready, [Name]" plus answer chips, 22-week map with Block 1 open, Week 1 Day 1 peek, one button.
4. Button goes straight to Stripe Checkout with the stored plan. No return to pricing.
5. Week 0 ("Find your starting numbers"), then session one, then the age-group comparison as a reward.

If someone reaches the questions without a plan (Snapshot, Skool link), the reveal shows monthly trial as the default with "other plans" as a text link.

## Copy

- Reveal button (trial plans): "Start my free week". Under it, monthly: "7 days free, then $19/mo. We email you before it ends. Cancel anytime." Annual uses the same line with $159/yr. Do not name a day count. Stripe fires customer.subscription.trial_will_end about 3 days before the trial ends, and that is the email that sends today.
- Reveal button (pass): "Get the 22-week pass, $99 once."
- Intro screen: removed. Coach chat becomes a small "ask the coach" bubble, not a competing CTA.
- Assessment Week renamed "Find your starting numbers." Copy: "Your Snapshot gave you a Youthspan score of [X]. Week 0 adds your lift baselines so Week 22 can show both moving." (Snapshot tests differ from Week 0 tests, so no carry-over.)
- Age-group comparison shown after session one: "Here's how you stack up."
- No em dashes. Gain framing. One price at the reveal.

## Answer chips (the six questions)

- Diet (vegan / vegetarian / omnivore) → "Plant-based meal coaching" or "Meal coaching, no macros". Lead with what it changes, not the label.
- Experience (just starting / experienced) → "Starter progressions" or "Full loading from Week 1".
- Days per week → "Efficient: 3 sessions" or "Optimal: 4 sessions".
- Location (home / gym) → "Home version" or "Gym version".
- Name → used in the reveal headline.

## Ship order

- PR 0: funnel events on every step (trial click, Q1 to Q6, reveal view, checkout start, card entered, trial started). 72 hours of baseline before A1.
- PR A1: kill the loop. Plan carried through, reveal button direct to Stripe, single button with terms, intro screen removed. Check the monthly "Starting..." loading state for slowness.
- PR A2: collapse blocks (Block 1 open), age comparison moved to after session one, header rewrites, em dashes out.
- PR B: live plan card during questions, Snapshot prefill, 1.5 to 2 second build pause, answer chips, progress bar (Plan built ✓ → first session → Week 22 retest), Week 1 Day 1 peek, Snapshot score referenced at Week 0.
- PR C (after signup): starting-numbers reveal, session celebration, Daily Five streak, 22-week map filling in, add-to-home-screen prompt after session one, trial-end reminder email (Stripe trial_will_end, about 3 days before).
- PR D (test): card after first session vs card at reveal. Keep card-first unless trial to paid stays above ~30% with card-later.

## Metrics to watch

- Reveal view → checkout start (expected biggest lift from A1).
- Checkout start → trial started.
- Question completion rate (B).
- Trial → paid (reference ~40% from Evelyn's accounts; D decision threshold ~30%).

## Principles

- Every screen gives something before it asks for something.
- One CTA per screen.
- Never ask for the same decision twice.
- No shame mechanics: no missed-day nags.
- Product Design Playbook PDF (Drive, image-only) still to be mapped to named plays once a readable copy is in the project folder.
