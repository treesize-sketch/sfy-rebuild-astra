import { accessMode } from "@/server/environment";
import { Suspense } from "react";
import Link from "next/link";
import FaqGroups from "@/components/FaqGroups";
import FounderCard from "@/components/FounderCard";
import PricingTestimonials from "@/components/PricingTestimonials";
import SubscribeButton from "@/components/SubscribeButton";
import CanceledNotice from "@/components/CanceledNotice";
import { MONEY_FAQ, PRICING_FAQ, WEEK22_GUARANTEE_SHORT } from "@/data/faq";
import { HOME_FOUNDER_CREDENTIAL } from "@/lib/homeCopy";
import { PRICING } from "@/lib/site";
import FoundingRemaining from "@/components/FoundingRemaining";

// /pricing is static HTML. The only client pieces are SubscribeButton,
// CanceledNotice, FoundingRemaining, and FounderCard. Do not put anything new
// inside the Suspense boundary below unless it actually reads the URL.

const MEMBERSHIP_BULLETS = [
  "Derek's program, adjusted every day",
  "Youthspan retest every 22 weeks, then your next cycle",
  `${PRICING.trialDays} days free with a card on your first subscription`,
  "Cancel anytime",
];

const PASS_BULLETS = [
  "The full 22 weeks, daily adjustments, Week 22 retest. One payment.",
];

const WHAT_YOU_GET = [
  "The right session every day, adjusted to your time, your gear and how you feel.",
  "Something quick and explosive first in every session, while you're fresh.",
  "Balance and joint-friendly work every week.",
  "Your lift records tracked, so you see the day you beat them.",
  "Food coaching built on plants. Five checks a day, no macros, no weighing.",
  "A Youthspan score on day one and a retest every 22 weeks.",
];

const PRICING_FOUNDER_BIO =
  "Twenty years of one-on-one coaching, all of it plant-based. Every workout in the program is one I wrote, and every demo video is me.";

function PlanBullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2 mb-6 text-sm">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2 opacity-80">
          <span style={{ color: "var(--sfy-lime)" }} className="mt-0.5">✓</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export default function PricingPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <Link href="/">← Home</Link>
      <div className="text-center mb-10">
        <p className="eyebrow">Choose your plan</p>
        <h1 className="text-4xl font-bold mb-3">
          Coaching that <span style={{ color: "var(--sfy-lime)" }}>adapts to you</span>
        </h1>
        {accessMode()==="stripe" && <FoundingRemaining />}
        <p className="opacity-75 max-w-xl mx-auto">
          First-time monthly and annual subscriptions start with {PRICING.trialDays} days free and do ask for a card. Returning subscribers pay at checkout. The 22-week pass is one payment, no subscription.
        </p>
        <Suspense fallback={null}>
          <CanceledNotice />
        </Suspense>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="card flex flex-col" style={{ borderColor: "var(--sfy-lime)", borderWidth: 2 }}>
          <div className="text-sm font-semibold mb-1">22-week pass</div>
          <div className="flex items-end gap-2 mb-4">
            <span className="text-4xl font-bold">${PRICING.pass}</span>
            <span className="opacity-60 mb-1">once</span>
          </div>
          <PlanBullets items={PASS_BULLETS} />
          <SubscribeButton plan="pass" variant="primary" />
        </div>

        <div className="card flex flex-col" style={{ borderColor: "var(--sfy-lime)", borderWidth: 2 }}>
          <div className="text-sm font-semibold mb-1">Annual · Best value</div>
          <div className="flex items-end gap-2 mb-1">
            <span className="text-4xl font-bold">${PRICING.annual}</span>
            <span className="opacity-60 mb-1">/year</span>
          </div>
          <p className="text-sm opacity-60 mb-4">
            About ${(PRICING.annual/12).toFixed(2)} a month. Three months free compared with monthly.
          </p>
          <PlanBullets items={MEMBERSHIP_BULLETS} />
          <SubscribeButton plan="annual" variant="primary" />
        </div>

        <div className="card flex flex-col">
          <div className="text-sm font-semibold mb-1">Monthly</div>
          <div className="flex items-end gap-2 mb-1">
            <span className="text-4xl font-bold">${PRICING.monthly}</span>
            <span className="opacity-60 mb-1">/month</span>
          </div>
          <p className="text-sm opacity-60 mb-4">Billed monthly.</p>
          <PlanBullets items={MEMBERSHIP_BULLETS} />
          <SubscribeButton plan="monthly" variant="ghost" />
        </div>
      </div>

      <p className="text-center text-xs opacity-50 -mt-4 mb-2 max-w-xl mx-auto leading-relaxed">
        {WEEK22_GUARANTEE_SHORT}
      </p>
      <p className="text-center text-xs opacity-50 mb-8 max-w-xl mx-auto leading-relaxed">
        Less than one session with a personal trainer, for a month of coaching.
      </p>

      <div className="flex justify-center mb-8">
        <FounderCard
          heading=""
          paragraphs={[PRICING_FOUNDER_BIO]}
          credential={HOME_FOUNDER_CREDENTIAL}
          showName={false}
          showLinks={false}
          layout="stack"
        />
      </div>

      <PricingTestimonials />

      <div className="card">
        <h2 className="font-bold mb-4">What you get</h2>
        <ul className="space-y-2">
          {WHAT_YOU_GET.map((f) => (
            <li key={f} className="flex items-start gap-2 text-sm opacity-80">
              <span style={{ color: "var(--sfy-lime)" }} className="mt-0.5">✓</span>
              <span>{f}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="text-center mt-8">
        <Link href="/snapshot" className="text-sm opacity-60 hover:opacity-100">
          Not ready? Take the free Youthspan Snapshot first →
        </Link>
      </div>

      <FaqGroups
        collapseAfterFirst
        groups={[
          { id: "pricing-faq", title: "FAQ", items: MONEY_FAQ },
          { id: "pricing-more", title: "", items: PRICING_FAQ },
        ]}
      />

      <p className="text-center text-xs opacity-50 mt-6 max-w-xl mx-auto leading-relaxed">
        When you start your first monthly or annual subscription today, your {PRICING.trialDays}-day free trial starts today and your card is stored securely by
        Stripe. We never see it. If you don&apos;t cancel before the trial ends, your plan renews
        automatically at ${PRICING.monthly}/month or ${PRICING.annual}/year. Cancel any time from
        Settings. Cancel during the trial and you won&apos;t be charged at all. The 22-week Program
        Pass is ${PRICING.pass} one-time. No subscription, no renewal.
      </p>

      <p className="text-center text-sm opacity-55 mt-6">
        <Link href="/faq" className="underline decoration-dotted underline-offset-4">
          All the questions people ask before they start
        </Link>
      </p>
    </div>
  );
}
