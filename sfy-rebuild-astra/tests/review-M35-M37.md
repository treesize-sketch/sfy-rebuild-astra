# M35–M37 review

Compared FEATURES.md lines 43–47 and 52–55, LESSONS.md lines 53 and 59, INVARIANTS.md lines 14, 42 and 47–48, and the reference paths below. Browser proof uses synthetic accounts, emulators and local fixtures. No production settings or provider performance assessed.

## Chat

- reference/src/app/chat/page.tsx line 136 deletes the old transcript. src/stores/chat.ts lines 9–33 leaves the source intact and checks for a previously copied prefix before creating the legacy thread. It reads the whole collection twice on open. Very long histories and offline opening need separate testing.
- src/app/chat/page.tsx lines 73–108 consumes the query before sending and validates replies before navigation. src/lib/chat.ts lines 17–31 suppresses navigation for chips as in reference/src/app/chat/page.tsx lines 216–227. A failed first write after URL cleanup requires manual resubmission. A successful profile action and a failed assistant message write can leave a change without its confirmation. src/stores/chat.ts lines 36–48 rejects stale appends.
- src/server/chat.ts lines 9–41 handles referral before generation and supports a local provider. Chrome uses scripted replies for actions and exercises the referral route. Real model quality remains unverified.

## Membership

- reference/src/app/api/comp/route.ts and reference/src/app/api/access-flags/route.ts lines 35–36 use the token email. The rebuilt endpoints also require email verification. Accounts with an unverified listed address receive no flags until verification. src/lib/auth-context.tsx lines 67–82 applies comp in memory and ignores stale account responses.
- src/components/AccessGate.tsx lines 9–24 waits for membership before private content and offers plan selection instead of promising every returning member a new trial as in reference/src/components/AccessGate.tsx lines 53–64. The pricing destination is now present. This UI check alone does not protect API routes. See tests/M36-coverage.md for pending contact, admin and onboarding checks.

## Checkout

- reference/src/app/api/checkout/route.ts lines 73–74 uses the submitted email to look up customers. src/app/api/checkout/route.ts lines 50–74 takes identity from the token. src/lib/checkoutGuard.ts lines 76–108 skips conflicting customer UID metadata. Unverified accounts can still reuse stored IDs or UID matches. Resolving older email-only accounts requires verification. The duplicate lookup is bounded and checks only the first page of each result.
- src/lib/checkoutGuard.ts lines 126–144 stops on unavailable storage. reference/src/lib/checkoutGuard.ts lines 130–137 could grant a new trial in that case. Neither flow serializes simultaneous checkout requests across tabs.
- src/lib/site.ts lines 1–10 projects the catalog. src/server/stripe.ts binds server price IDs. src/app/pricing/page.tsx and src/components/SubscribeButton.tsx cover plan choice. Only a local SDK fixture has exercised redirect creation. No payment or entitlement is proven by this.
- Run remaining source assertions with their actual surfaces. M38 owns reference/src/lib/checkoutAuth.test.ts lines 183–238 and 259–261. M43–44 own the onboarding assertions there at lines 239–258, checkoutPlan.test.ts lines 153–172, 223–237 and 244–249 and checkoutReuse.test.ts from line 290. M48 owns the full pricing, seats, guarantee, FAQ and mode-specific copy in stripe.test.ts from line 176. Signed-out pricing still leads to the pending onboarding route. Keep F4.01 and F4.03 open.
