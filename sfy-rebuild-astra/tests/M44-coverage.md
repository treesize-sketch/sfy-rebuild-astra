# M44 guest reveal

The 390px walkthrough covers a fresh guest, a changed plan, cancellation of the account sheet, signup and an existing account. The checkout destination is a loopback fixture. Google OAuth and hosted payment remain unverified.

The onboarding and reveal suites exercise the guest path, rendered age comparison, saved plans and the primary button. tests/revealWiring.test.ts covers the onboarding assertions from checkoutAuth, checkoutPlan and checkoutReuse. M50 owns the remaining Snapshot handoff checks in revealDepth and the single-email check in onboardingIntro.

Keep F3.09 and F4.01 open. The parked Stripe timing fixture in reference/src/lib/revealCheckoutTiming.test.ts supplies no Admin DB and expects a successful trial checkout. M37 requires a 503 when prior trials cannot be checked. Preserve that protection. Before enabling the timing fixture, resolve whether to measure against a working empty history and retain the separate unavailable-history regression.
