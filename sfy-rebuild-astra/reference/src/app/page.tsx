"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import AppPreview from "@/components/AppPreview";
import YouthspanSection from "@/components/YouthspanSection";
import FounderCard from "@/components/FounderCard";
import TestimonialWall from "@/components/TestimonialWall";
import TrustStrip from "@/components/TrustStrip";
import {
  HOME_ADAPTATION,
  HOME_CLOSE_GUARANTEE,
  HOME_CLOSE_HEADING,
  HOME_CLOSE_LEAD,
  HOME_FAQ_LINK,
  HOME_FOUNDER_BIO,
  HOME_FOUNDER_CREDENTIAL,
  HOME_LIST_BODY,
  HOME_LIST_HEADING,
  HOME_NUTRITION_CLOSE,
  HOME_NUTRITION_HEADING,
  HOME_PILLARS,
  HOME_PILLARS_HEADING,
  HOME_PRICE_LINE,
  HOME_SEE_PLANS,
} from "@/lib/homeCopy";
import {
  HEADLINE,
  HOME_SNAPSHOT_FALLBACK,
  HOME_SUBLINE,
  HOME_TRIAL_CTA,
  HOME_TRIAL_PRICE_LINE,
} from "@/lib/site";

export default function Home() {
  const { user, loading } = useAuth();

  // Site audit 2026-08-14, D2.2 (4/5) and D2.3 (4/5): the hero CTAs rendered
  // client-side behind `loading`, so the served HTML carried an aria-hidden
  // h-[184px] spacer where the buttons belong — "a crawler or slow connection
  // sees no clickable CTA above the fold."
  //
  // The signed-out cluster is now the DEFAULT and it is real markup: <Link>
  // anchors with hrefs, not buttons calling router.push. It renders while auth is
  // still loading, and swaps to the dashboard link only once we actually know
  // someone is signed in. A returning member sees the swap; everyone else — and
  // every crawler — sees a clickable CTA in the first byte of HTML.
  const signedIn = !loading && !!user;

  return (
    <div className="min-h-screen flex flex-col items-center justify-start px-4 pt-6">
      <div className="home-hero flex flex-col items-center text-center">
        {/* 96px on desktop, 64px on a phone. Measured 2026-08-14 (D2.5): every
            pixel above the hero pushes the primary CTA further down a 375×812
            screen, and the logo was the cheapest 32 of them. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.png"
          alt="SFY"
          width={96}
          height={96}
          className="w-16 h-16 md:w-24 md:h-24 mb-4 md:mb-5"
          style={{ borderRadius: 20, boxShadow: "0 8px 28px rgba(0,0,0,0.25)" }}
        />

        {/* Ticket 1 (`copy/hero-simplify`), 2026-08-21 — the hero is now three
            blocks: one headline, one subhead, one button with its microcopy.
            2026-09-19 polish: the proof line is gone. Keep H1, subhead, trial
            CTA, under-button, Snapshot link. */}
        <h1 className="text-2xl md:text-5xl font-bold mb-3 md:mb-4 tracking-tight max-w-3xl" style={{ lineHeight: 1.2 }}>
          {HEADLINE}
        </h1>

        <p className="text-lg opacity-75 mb-5 md:mb-6 max-w-2xl" style={{ lineHeight: 1.6 }}>
          {HOME_SUBLINE}
        </p>

        {/* Blueprint 2026-09-19 §2 + Marcella locks: H1, subhead, one trial
            button, price line, Snapshot as a text link. Do not add a second
            button here. Do not put the proof line back. */}
        <div className="flex flex-col gap-4 items-center">
          {signedIn ? (
            <Link href="/dashboard" className="btn-gold text-lg px-8 py-4">
              Go to Dashboard
            </Link>
          ) : (
            <>
              <Link href="/onboarding" className="btn-gold text-lg px-8 py-4">
                {HOME_TRIAL_CTA}
              </Link>
              <p className="text-sm opacity-50 -mt-2">{HOME_TRIAL_PRICE_LINE}</p>
              <Link
                href="/snapshot"
                className="text-sm opacity-60 hover:opacity-100 underline decoration-dotted underline-offset-4"
              >
                {HOME_SNAPSHOT_FALLBACK}
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="home-content">
      {/* §7 core features: (a) screens (b) nutrition (c) Youthspan.
          Fit strip removed 2026-09-19 polish. Screens stay for everyone. */}
      <AppPreview />

      {/* D1.2 / D1.6 — plant-based is the most defensible wedge on this site and
          it was visible only inside a mockup and the meta description.

          2026-09-19 polish: no intro under the H2.
          2026-09-20 lock: carrots photo + closer only. Daily Five checks stay
          in the AppPreview Food screen above — do not restamp the bullet list
          under the photo. Food-first per SHARED_FACTS_FOR_MARKETING.md: no
          grams, no calorie numbers. "No macros" is the nutrition contrast. */}
      <section className="home-section" aria-labelledby="home-nutrition-heading">
        <h2
          id="home-nutrition-heading"
          className="home-section-heading text-2xl md:text-3xl font-bold tracking-tight"
          style={{ lineHeight: 1.25 }}
        >
          {HOME_NUTRITION_HEADING}
        </h2>
        <div className="card text-left">
          <div className="flex flex-col sm:flex-row gap-5 items-start">
            {/* D2.5 (2/4): "No srcset/sizes responsive images." This slot is 140px
                wide on desktop and full-bleed on a phone, and it was serving the
                same 681×1024 original to both. Variants generated 2026-08-14 with
                sharp; regenerate from founder-plant-based.jpg if the photo changes. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/founder-plant-based-640.jpg"
              srcSet="/founder-plant-based-320.jpg 320w, /founder-plant-based-640.jpg 640w, /founder-plant-based.jpg 681w"
              sizes="(max-width: 640px) 100vw, 140px"
              alt="Derek Tresize holding bunches of carrots"
              width={140}
              height={140}
              className="w-full sm:w-[140px] shrink-0"
              style={{ height: "auto", maxHeight: 200, objectFit: "cover", borderRadius: 14 }}
            />
            <p className="text-base opacity-70" style={{ lineHeight: 1.6 }}>
              {HOME_NUTRITION_CLOSE}
            </p>
          </div>
        </div>
      </section>

      <YouthspanSection />

      {/* Blueprint §5 / §7: H2, three cards, list block, adaptation.
          2026-09-19 polish: no "The plan is human…" / software-vs-person
          cluster. Body left-aligned, one type size. */}
      <section className="home-section" aria-labelledby="home-pillars-heading">
        <h2
          id="home-pillars-heading"
          className="home-section-heading text-2xl md:text-3xl font-bold tracking-tight"
          style={{ lineHeight: 1.25 }}
        >
          {HOME_PILLARS_HEADING}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full">
          {HOME_PILLARS.map((pillar) => (
            <div key={pillar.title} className="card text-left">
              <h3 className="text-lg font-bold mb-2" style={{ color: pillar.color }}>{pillar.title}</h3>
              <p className="text-base opacity-70">{pillar.desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 text-left">
          <h3 className="text-lg font-bold mb-2">{HOME_LIST_HEADING}</h3>
          <p className="text-base opacity-70" style={{ lineHeight: 1.6 }}>
            {HOME_LIST_BODY}
          </p>
        </div>
        <p className="text-base opacity-70 mt-5 text-left" style={{ lineHeight: 1.6 }}>
          {HOME_ADAPTATION}
        </p>
      </section>

      {/* Proof: Derek card, then quotes, then Verify links. No decade H2.
          Honesty sentence removed 2026-09-19 polish. */}
      <section className="home-section" aria-label="The coach and members">
        <FounderCard
          heading=""
          paragraphs={[HOME_FOUNDER_BIO]}
          credential={HOME_FOUNDER_CREDENTIAL}
          showName={false}
          showLinks={false}
          layout="stack"
        />
        <div className="mt-5 w-full">
          <TestimonialWall showHeading={false} />
        </div>
        <div className="mt-5 w-full"><TrustStrip /></div>
      </section>

      {/* Blueprint §6: one close. Trial button (same label as hero), guarantee
          byte-identical to /pricing, prices from PRICING, founding first 25,
          See plans + FAQ. Snapshot fallback is gone from this card. No badge. */}
      <section className="home-section card text-left" aria-labelledby="home-close-heading">
        <h2
          id="home-close-heading"
          className="home-section-heading text-2xl md:text-3xl font-bold tracking-tight mb-3"
          style={{ lineHeight: 1.25 }}
        >
          {HOME_CLOSE_HEADING}
        </h2>
        <p className="text-base opacity-80 mb-6" style={{ lineHeight: 1.6 }}>
          {HOME_CLOSE_LEAD}
        </p>
        {!signedIn && (
          <>
            <Link href="/onboarding" className="btn-gold text-lg px-8 py-4 block w-full text-center">
              {HOME_TRIAL_CTA}
            </Link>
            <p className="text-sm opacity-60 mt-3" style={{ lineHeight: 1.6 }}>
              {HOME_CLOSE_GUARANTEE}
            </p>
            <p className="text-sm opacity-75 mt-4" style={{ lineHeight: 1.6 }}>
              {HOME_PRICE_LINE}
            </p>
            <p className="text-sm opacity-60 mt-3">
              <Link href="/pricing" className="underline decoration-dotted underline-offset-4">
                {HOME_SEE_PLANS}
              </Link>
            </p>
          </>
        )}
        <p className="text-sm opacity-55 mt-4">
          <Link href="/faq" className="underline decoration-dotted underline-offset-4">
            {HOME_FAQ_LINK}
          </Link>
        </p>
      </section>
      </div>

      <div className="h-20" />
    </div>
  );
}
