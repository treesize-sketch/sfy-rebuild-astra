// Single source of truth for the public marketing surface: canonical URL, the
// founder identity, and the category words the site is scored on.
//
// Added 2026-08-13 from the heycatch site audit. The audit's D5.1/D5.5/D3.3
// findings all traced back to facts that lived nowhere the <head> could reach —
// so they live here now and both metadata and on-page copy read from one place.

// TODO(derek): set NEXT_PUBLIC_APP_URL to the real production domain in Vercel.
// Until then canonical URLs, the sitemap and OG tags all point at the vercel.app
// host, which is correct but not the domain you'll want indexed.
export const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "https://sfy-coach.vercel.app";

export const SITE_NAME = "SFY Coach";

// The h1. Landing-page ticket 1 (`copy/hero-simplify`), 2026-08-21: settled
// wording from Marcella's ticket breakdown — use exactly this, do not edit.
// Homepage blueprint 2026-09-19 §2: keep verbatim. Still names no age range.
export const HEADLINE = "Your strongest decade hasn't happened yet.";

// Homepage title + meta. Marcella locks 2026-09-19 (title v1, description v3).
// Verbatim. Do not blend with earlier blueprint drafts.
export const HOME_TITLE =
  "SFY Coach · Strength training for your next 20 years, adjusted daily";

export const HOME_DESCRIPTION =
  "A 22-week strength and longevity program with the planning done for you: strength, power, conditioning and balance in the right order, adjusted daily to your time and gear. Written by one trainer over 20 years. 7-day free trial.";

// Default share-card sentence. Painted on /api/og (no score), which is the image
// Meta shows in a link preview. Age is never a gate (Marcella, 2026-10-03).
// Homepage <meta>, Open Graph and Twitter text stay HOME_DESCRIPTION.
export const LINK_PREVIEW_DESCRIPTION =
  "Strength, balance and grip training that adjusts to your day. Five home tests, one score, your plan.";

// The full naming line. Still the sub-line on /about, where there is no naming
// h1 above it doing the same job.
//
// ⚠️ Removed from /faq 2026-08-24 (copy ticket), Derek's call. Everything this
// line said is answered by the seven Q&As on that page — plant-based by
// #plant-based, the Week 22 retest by #after-week-22, strength and balance by
// #template-or-coach. Age is not a gate, so this line names no age range.
// Do not put this line back on /faq.
export const CATEGORY_LINE =
  "Strength, balance and grip training for adults who want to stay capable and independent for decades — plant-based, measured by a Youthspan score you retest at Week 22.";

// Homepage hero body. Marcella locks 2026-09-19 — one version per field, verbatim.
// Subhead v2, proof v1, button keep, under-button v1, Snapshot link v1.
//
// ⚠️ Plant-based is first named in the nutrition section, a long scroll away.
// That is a known, deliberate consequence and it is still open. Do not quietly
// add it back here.
export const HOME_SUBLINE =
  "Get strong enough for the next 20 years, on a plan that bends around bad sleep, sore shoulders and short days.";

// Locked 2026-09-19, then removed from the hero in the polish pass the same
// evening. Keep the string so it cannot drift; do not render it on /.
export const HOME_PROOF_LINE =
  "Strength, power, balance, conditioning, in the right order over 22 weeks. Already planned. You just show up.";

// Hero CTAs. Trial is the one button; Snapshot is a text link.
export const HOME_TRIAL_CTA = "Start the 7-day free trial";

export const HOME_SNAPSHOT_FALLBACK =
  "Not sure yet? Take the free Youthspan Snapshot. 5 minutes, no account.";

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

// Stage. Audit "Brief fit" (9/10) and action-plan item 1: /pricing and the brief
// both say IN ACTIVE DEVELOPMENT and the homepage said nothing, so the two
// surfaces told different maturity stories. One line, one place, both surfaces.
//
// ⚠️ UNUSED as of 2026-08-24. /faq was its only consumer and the copy ticket
// removed it there: it restated FAQ #active-development almost word for word,
// and the EARLY ACCESS notice in app/page.tsx already says the same sentence
// and links to that anchor. Kept as an export because the audit finding above
// is still why this wording exists — if a surface ever needs the stage line
// again, use this one rather than writing a fourth version of it.
export const STAGE_LINE =
  "Open early access — the 22-week program, tracking, nutrition and youthspan testing all work today; you're early, so you help shape what ships next.";

// Quantity proof — audit D3.1. The hero no longer announces this figure
// (Marcella lock 2026-09-19: proof is the relief line in HOME_PROOF_LINE).
// The count is still the honest client number if a later section needs it.
//
// TODO(derek): keep this the honest round number of one-on-one clients you've
// coached in 20 years (e.g. 1000 → "1,000+"). If you'd rather not surface it,
// set it to null.
export const CLIENTS_COACHED: number | null = 1000;

export const YEARS_COACHING = 20;

// Third-party corroboration — audit D3.5 (2/3). The founder links already earn
// two points; the missing point is a *dated, verifiable, external* signal. These
// are the public registries that hold Derek's credentials.
//
// TODO(derek): two things make this materially stronger, and both are yours to
// supply: (1) your ACE certification number — ACE's verify tool takes a number,
// so without it the link is an authority, not a receipt; (2) a permalink to your
// own row in the USREPS registry or your WNBF results page, which beats a link to
// the registry that contains you.
//
// Every href below was checked on 2026-08-14 and resolves.
export const CREDENTIAL_AUTHORITIES: {
  label: string;
  detail: string;
  href: string;
}[] = [
  {
    label: "ACE-CPT #T121339",
    detail: "Personal Trainer Certification, current through Feb 2027. Checkable in ACE's public verification tool",
    href: "https://www.acefitness.org/btob/verify-cert-number.aspx",
  },
  {
    label: "USREPS",
    detail: "Listed in the United States Registry of Exercise Professionals",
    href: "https://usreps.org/registry/",
  },
  {
    label: "WNBF Pro",
    detail: "Natural pro card, World Natural Bodybuilding Federation",
    href: "https://worldnaturalbb.com/",
  },
];

export const PRICING = {
  monthly: 19,
  annual: 159,
  pass: 99,
  // Founding cohort ceiling N. Raise here only — /pricing remaining, FAQ Cost,
  // and metadata all read this. Marcella locked 25 on 2026-09-18 (was 50).
  foundingCap: 25,
  currency: "USD",
  trialDays: 7,
};

// Hero price transparency. Reads PRICING so $19 cannot drift from /pricing.
// Sentence is Marcella lock 2026-09-19 under-button v1, verbatim besides the dollar.
export const HOME_TRIAL_PRICE_LINE = `$${PRICING.monthly}/mo after. Cancel during the trial and you pay nothing.`;
