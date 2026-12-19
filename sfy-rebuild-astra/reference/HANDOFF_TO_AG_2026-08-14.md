# Site audit pass 2 — overnight 2026-08-14

Source: heycatch re-run, `https://app.heycatch.ai/audit/hck_pk_hUjnEzP156erPMtq9FBiP8de9FOpvmkK`
Score at the time of this work: **72/100 ("Good"), up from 54**. Same 85-point pre-launch
denominator, so the jump is a real gain, not a re-baseline.

All work below is **uncommitted** in `app/sfy-coach`. `next build`, `tsc --noEmit` and `eslint` on the
touched files are all clean. AG's in-flight edits to `src/app/workout/page.tsx` and `src/lib/*` were
not touched.

---

## Change log, by finding

- **D1.1 (was 4/6)** — `src/lib/site.ts` gained `HEADLINE`; `src/app/page.tsx` now uses it as the h1
  ("The longevity strength coach for adults 45–65 who intend to stay independent.", the audit's own
  suggested wording) and demotes "Stronger. Faster. Younger." to an eyebrow `<p>`. Derek's tagline
  "Look awesome. Move awesome. Forever." is untouched and still in the hero.
- **D2.1 (was 6/7)** — same change. The h1 now names category and buyer in the first read.
- **D1.2 (was 4/5)** — `src/app/page.tsx`: the adherence pain is named instead of implied ("Most
  programs survive right up until life gets in the way — a bad night's sleep, a sore shoulder, 25
  minutes instead of 50…").
- **D2.2 (was 4/5)** — `src/app/page.tsx`: the hero CTA cluster is now the default render, built from
  `<Link>` anchors rather than `router.push` buttons. The `h-[184px] aria-hidden` spacer the audit
  found in the served shell is gone; `.next/server/app/index.html` now contains a real clickable
  "Take the Youthspan Snapshot →".
- **D2.3 (was 4/5)** — `src/app/page.tsx`: closing CTA section under the founder block (headline +
  gold button + "Free, no account. About ten minutes." + links to /faq and /pricing). `AppPreview` no
  longer waits on `loading`, which was the second empty container in the shell.
- **D2.4 (was 3/4)** — `/pricing` is a server component now. New `src/components/SubscribeButton.tsx`
  and `src/components/CanceledNotice.tsx`; only `CanceledNotice` sits inside the `useSearchParams`
  Suspense boundary. Both prices, both plan names and both CTA labels are in the served HTML
  (previously it read "Loading…"). The "Explore first →" button, which sent signed-out visitors to
  /onboarding, is now a link to the free snapshot.
- **D2.5 (was 2/4)** — the audit capped this because its runtime can't device-test, so I ran the pass:
  built the site and drove Chromium at 375×812 and 1280×900.
  Two real defects, both fixed:
  1. **17px of horizontal scroll on every page** — the footer's `derek@rootforcept.com` (186px) in a
     ~171px `grid-cols-2` column. `scrollWidth` 392 vs `clientWidth` 375. Now reads "Email Derek".
  2. **The primary CTA sat 1,272px down a 375px screen** after the new hero copy. Now 693px, i.e.
     above the fold on a 812px viewport. Achieved by moving two supporting paragraphs below the
     button, a 64px mobile logo, and a smaller mobile h1 — each step re-measured.
  Also added real `srcset`/`sizes`: `public/founder-plant-based-{320,640}.jpg` and
  `public/founder-{120,240}.jpg`, generated with sharp. The founder photo slot is 120px and was
  being served a 1024×681 file.
- **D3.1 (was 0/4)** — `src/components/QuantityProof.tsx` replaces `EarlyMemberCount`. It handles
  both signals the audit suggests — the founder-anchored figure and the live counter — and
  **renders nothing until one of them is real**. ⚠️ Still 0/4 until Derek fills
  `CLIENTS_COACHED` in `src/lib/site.ts`. See "What I could not do" below.
- **D3.2 (was 0/7)** — no change possible from the repo. `src/components/TestimonialWall.tsx` and
  `src/data/testimonials.ts` are already wired and render nothing while the array is empty.
  **This is the largest single gap on the audit and it needs Derek.**
- **D3.5 (was 2/3)** — new `src/components/TrustStrip.tsx` on the homepage: the ACE certification
  verification tool, the USREPS registry, the WNBF, and the two founder properties, each as an
  outbound link. `CREDENTIAL_AUTHORITIES` in `src/lib/site.ts`; every URL was fetched and resolves.
  It also carries an empty `BADGES` array — the "component ready to hold a dated App Store / Product
  Hunt / Trustpilot badge" the audit asked for — which renders nothing while empty.
- **D5.1 (was 2/3)** — `/about` gets the audit's suggested distinct description ("Meet Derek Tresize —
  20 years coaching plant-based, mostly clients in their 50s–70s — and the 22-week SFY method"), and
  `/about`, `/pricing`, `/faq` and all four `/vs` pages now set their own `twitter` title and
  description instead of inheriting the root card verbatim.
- **D5.3 (was 3/4)** — three things. (1) New `/faq` page (`src/app/faq/page.tsx`) rendering the same
  seven Q&As from `src/data/faq.ts` with FAQPage schema, its own canonical, and stable anchors the
  homepage links into; added to the sitemap and the nav. (2) New `/vs/sarvita` — the audit's
  closest-ICP competitor and the "Sarvita alternative" intent it says SFY misses entirely; sourced
  from sarvita.app, fetched 2026-08-14. (3) New `src/components/MarketingFooter.tsx`, because the
  /vs pages were in the sitemap with **no internal link anywhere on the site** pointing at them —
  which is the likeliest reason the audit couldn't fetch them at content depth.
- **Brief fit (was 9/10)** — both named gaps closed on the homepage: an "EARLY ACCESS" stage line
  under the hero sub-line linking to `/faq#active-development`, and the Spotter line under the pillar
  grid, in the audit's own words, linking to `/faq#software-vs-human`.
- **Action plan 8, "Flesh out the three /vs comparison pages"** — every comparison table now carries
  the attribute set the audit names: Category, Price, Free option, Plant-based method, Named coach,
  Physical test. See the caveat on prices below.
- **Not a finding: the homepage sub-line.** Once `HEADLINE` became the h1, `CATEGORY_LINE` beneath it
  repeated "adults 45–65 who intend to stay independent" word for word two lines apart — visible in
  the 375px screenshot. The homepage now uses `HOME_SUBLINE`, which carries the parts the h1 doesn't
  (the three capacities, plant-based, the Week 22 retest) in the same vocabulary D1.6 scored 4/4 on.
  `/about` and `/faq` still use the full `CATEGORY_LINE`, where nothing above them repeats it.

## What I could not do, and what it needs from Derek

1. **D3.2, story proof (7 points — the biggest single gap on the audit).** Named quotes with age,
   photo and one specific outcome. Veronica first, Brenda second. Format and the ask are in
   `src/data/testimonials.ts`. Ray is a bot account and must never appear.
2. **D3.1, quantity proof (4 points).** `CLIENTS_COACHED` in `src/lib/site.ts` is null. It wants the
   honest round number of one-on-one clients across 20 years, and the component does the rest. An
   early-access counter is the other option but four signups is weaker than saying nothing.
3. **Competitor prices.** The Price rows for Sarvita, Younger and Vora say we don't quote a number we
   can't read on the rival's own site — because I couldn't. Sarvita's page says "Download Sarvita
   free" and never names a paid price; Vora's site renders client-side and returned nothing readable.
   Fill those three cells from a browser and the tables are complete.
4. **A dated third-party signal.** TrustStrip links the registries, but ACE's verification tool takes
   a certification *number*. Publishing yours turns an authority link into a receipt. Same for a
   permalink to your USREPS row or WNBF results.
5. **`NEXT_PUBLIC_APP_URL`** still isn't set to the production domain, so canonicals, the sitemap and
   OG tags point at the vercel.app host. Unchanged from the Aug 13 note.
6. **`.git/index.lock`.** My `git status` recreated it and the mount won't let me delete files, so I
   renamed it to `.git/index.lock.stale-2026-08-14`. Delete it whenever.
7. **`src/components/EarlyMemberCount.tsx`** is now a one-line re-export of QuantityProof, kept only
   so a stray import still compiles. Nothing references it. Safe to delete — same reason.
8. Two loose tarballs I used to move files, both outside the repo and both deletable:
   `C:\App\SFY Xprize\sfy-src.tgz` and `C:\App\SFY Xprize\sfy-audit-2026-08-14.tgz`.

## Rules I held to

- The tagline stays verbatim (Derek, 2026-08-13). The audit's D1.1 fix asks for the *slogan* to
  become the eyebrow, not the tagline, so the two are compatible.
- "Answer where someone's asking, never volunteer" — the homepage Spotter line contains no "AI"
  (the audit's own suggested wording doesn't either); the full answer lives at
  `/faq#software-vs-human`, where someone is asking.
- Nothing invented. No testimonial, no user count, no competitor price, no badge.
- Anything the audit scored at full marks was left alone.
