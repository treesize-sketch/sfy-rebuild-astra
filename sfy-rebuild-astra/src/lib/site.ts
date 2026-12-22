import { PLANS } from "./stripe";

export const PRICING = {
  monthly: PLANS.monthly.price,
  annual: PLANS.annual.price,
  pass: PLANS.pass.price,
  foundingCap: 25,
  currency: "USD",
  trialDays: PLANS.monthly.trialDays,
} as const;

export const FOUNDER = {
  name: "Derek Tresize",
  credential: "Plant-based trainer, 20 years · B.S. Biology · ACE-CPT · WNBF Pro Bodybuilder",
  photo: "/founder-120.jpg",
  // 120px slot. Headshot variants generated 2026-09-20 from founder.jpg
  // (portrait original in public/). If you replace the photo, regenerate
  // these two or set this to null — the plain `photo` above works on its own.
  photoSrcSet: "/founder-120.jpg 120w, /founder-240.jpg 240w" as string | null,
  links: [
    { label: "Vegan Muscle & Fitness", href: "https://www.veganmuscleandfitness.com" },
    // rootforcepersonaltraining.com has no DNS record — it was a dead link.
    // Derek confirmed 2026-08-13: rootforcept.com. Note this domain is not
    // pointed at the app, so it stays a founder/business link, never a CTA.
    { label: "Root Force PT", href: "https://rootforcept.com" },
  ] as { label: string; href: string }[],
};
export const CLIENTS_COACHED: number | null = 1000;

export const YEARS_COACHING = 20;
