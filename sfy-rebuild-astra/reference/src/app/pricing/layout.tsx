import type { Metadata } from "next";
import { PRICING } from "@/lib/site";

// Audit D5.1: /pricing carried the identical title and description as the
// homepage, so Google could not tell the two pages apart. Its own title now
// leads with the thing people search for on a pricing page — the trial and the
// three numbers.

export const metadata: Metadata = {
  title: `SFY Coach Pricing: $${PRICING.monthly}/mo, $${PRICING.annual}/yr, or $${PRICING.pass} Pass`,
  description:
    `SFY Coach pricing: 22-week Program Pass $${PRICING.pass} one-time, or $${PRICING.monthly}/month / $${PRICING.annual}/year with a 7-day free trial that asks for a card. Founding prices for the first ${PRICING.foundingCap} members. The full 22-week strength and longevity program, plant-based nutrition coaching, and your Youthspan retest at Week 22.`,
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: `SFY Coach Pricing: $${PRICING.monthly}/mo, $${PRICING.annual}/yr, or $${PRICING.pass} Pass`,
    description:
      `Founding prices for the first ${PRICING.foundingCap}: $${PRICING.pass} Program Pass, or 7 days free with a card then $${PRICING.monthly}/month or $${PRICING.annual}/year.`,
    url: "/pricing",
  },
  // D5.1, 2026-08-14: the root twitter card was inherited verbatim by every
  // page, so a shared /pricing link described the homepage.
  twitter: {
    title: `SFY Coach Pricing: $${PRICING.monthly}/mo, $${PRICING.annual}/yr, or $${PRICING.pass} Pass`,
    description:
      `Founding prices for the first ${PRICING.foundingCap}: $${PRICING.pass} Program Pass, or 7 days free with a card then $${PRICING.monthly}/month or $${PRICING.annual}/year.`,
  },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
