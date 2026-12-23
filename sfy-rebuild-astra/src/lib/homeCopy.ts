// Homepage copy for Marcella locks 2026-09-19 (fit strip through close).
// Hero / title / meta stay in site.ts (PR #100). One locked version per block.
// Do not invent or blend. Prices and founding N read PRICING. Guarantee is
// imported from faq.ts so / and /pricing cannot drift.

import { WEEK22_GUARANTEE_SHORT } from "@/data/faq";
import { CREDENTIAL_AUTHORITIES, PRICING } from "@/lib/site";

export { WEEK22_GUARANTEE_SHORT };

function credentialHref(prefix: string): string {
  const row = CREDENTIAL_AUTHORITIES.find((c) => c.label.startsWith(prefix));
  if (!row) throw new Error(`missing credential href for ${prefix}`);
  return row.href;
}

// ── Fit strip (under hero) ──────────────────────────────────────────────
export const HOME_FIT_GOAL =
  "For people who want to lift, move well and keep doing both for a very long time.";
export const HOME_FIT_FOOD =
  "Plant-based or plant-curious. The eating side is built for plants from the start.";
export const HOME_FIT_EXCLUSION =
  "Not for you if you want a six-week physique plan, a macro calculator, or a program that never asks you to lift.";

// ── Screens ─────────────────────────────────────────────────────────────
export const HOME_SCREENS_HEADING = "Open the app. Today is already written.";
export const HOME_SCREENS_INTRO =
  "You never see the programming. You see today's session, why it is today's session, and a start button.";
export const HOME_SCREEN_CAPTIONS = [
  "Today's session, about 45 minutes, with one note from your coach.",
  "Sore, short on time, no gear? Tap Adjust and today changes instead of disappearing.",
  "Five checkboxes a day. Snap a meal if you want it coached.",
] as const;
export const HOME_SCREEN_SPOTTER_LABEL = "Spotter, your in-session coach.";

// ── Nutrition ───────────────────────────────────────────────────────────
export const HOME_NUTRITION_HEADING = "Build muscle on plants. No macros, no weighing.";
export const HOME_NUTRITION_LEAD =
  "Plant-based eating is where most training apps hand you a protein target and walk away. This one gives you five things to do instead.";
// Canon Daily Five — screens mockup (AppPreview) shows the checks.
// The nutrition card on / is photo + HOME_NUTRITION_CLOSE only (2026-09-20).
export const HOME_DAILY_FIVE = [
  "Notice what you ate.",
  "One big salad.",
  "A serving of beans, lentils or tofu.",
  "A serving of plants at every meal.",
  "One more that flexes to what you're training for.",
] as const;
export const HOME_NUTRITION_CLOSE =
  "No gram targets, no weighing dinner, no logging every bite. Five checks, and a photo if you want it coached.";

// ── Youthspan ───────────────────────────────────────────────────────────
export const HOME_YOUTHSPAN_HEADING = "A number on day one. A bigger one at Week 22.";
export const HOME_YOUTHSPAN_LEAD =
  "Your Youthspan Snapshot gives you a number on day one. Five life tests, not gym tests, that decide how the next 20 years actually go.";
export const HOME_YOUTHSPAN_SAMPLE = "Your youthspan: 74 · Solid base.";
export const HOME_YOUTHSPAN_CLOSE =
  "Every 22 weeks, you retest. That number moving is the whole point.";

/** Life labels for the five Youthspan cards on /. Do not change longevityTests.ts. */
export const YOUTHSPAN_LIFE_LABELS: Record<string, { label: string; range: string }> = {
  balanceSeconds: { label: "Stand on one foot to put on a shoe", range: "45 to 60s" },
  floorSitRise: { label: "Get up off the floor without your hands", range: "8 to 10" },
  deadHangSeconds: { label: "Hang on to what you're carrying", range: "90 to 120s" },
  chairStandSeconds: { label: "Out of a chair without pushing off", range: "under 6s" },
  reactionMs: { label: "Catch yourself when you trip", range: "under 250ms" },
};

// ── Value prop ──────────────────────────────────────────────────────────
export const HOME_PILLARS_HEADING = "Stronger. Faster. Younger. Every week gets all three.";
export const HOME_PILLARS: { title: "Stronger" | "Faster" | "Younger"; desc: string; color: string }[] =
  [
    {
      title: "Stronger",
      desc: "Chase records on the big lifts, four weeks at a time. One heavy rep or a set of fifteen, the app remembers your numbers and tells you when you beat them.",
      color: "var(--sfy-gold)",
    },
    {
      title: "Faster",
      desc: "Something quick and explosive comes first in every session, while you're fresh. Jumps, throws, short sprints. It is what keeps you light on your feet and catches you on a curb.",
      color: "var(--sfy-lime)",
    },
    {
      title: "Younger",
      desc: "Balance, coordination and joint-friendly work built into every week, so you can keep training for years, not months.",
      color: "#fff",
    },
  ];

export const HOME_LIST_HEADING = "The list you don't have to keep.";
export const HOME_LIST_BODY =
  "Strength. Muscle. Power. Conditioning. Balance. Mobility. All six facets of functional training appear in the program automatically. None of them is your job to figure out or schedule.";

export const HOME_ADAPTATION =
  "Tell it you slept badly, your shoulder is cranky, or you've got half an hour. Today gets rewritten, not cancelled. That is why people are still here at Week 22.";

export const HOME_SOFTWARE_VS_PERSON =
  "The plan is human. The delivery is software. Every workout, progression and cue was written by Derek; the app just hands you today and adjusts it.";
export const HOME_SOFTWARE_VS_PERSON_LINK = "How much is software, how much is a person";

// ── Proof (quotes live in testimonials.ts) ──────────────────────────────
export const HOME_FOUNDER_CREDENTIAL =
  "Derek Tresize · 20 years coaching · B.S. Biology · ACE-CPT · MAT certified · WNBF Pro";
export const HOME_FOUNDER_BIO =
  "Twenty years of one-on-one coaching, all of it plant-based. This app is that coaching written down, with me in every demo video. You get what my clients pay hundreds a month for: the right session every day, adjusted to how you actually feel, with a coach at your fingertips.";
export const HOME_CREDENTIALS_HONESTY =
  "No press logos, no five-star badge. The program is new. These are the credentials behind it, and you can check every one.";

export const HOME_CREDENTIALS_VERIFY_LEAD = "Verify:";
export const HOME_CREDENTIALS_MORE_LEAD = "More of Derek's work:";
export const HOME_CREDENTIALS_VERIFY = [
  { label: "ACE-CPT #T121339", href: credentialHref("ACE-CPT") },
  { label: "USREPS listing", href: credentialHref("USREPS") },
  { label: "WNBF Pro card", href: credentialHref("WNBF") },
] as const;
export const HOME_CREDENTIALS_MORE = [
  { label: "Vegan Muscle & Fitness", href: "https://www.veganmuscleandfitness.com/success-stories/" },
  {
    label: "Root Force PT",
    href: "https://www.google.com/maps/search/?api=1&query=Root+Force+Personal+Training%2C+Richmond%2C+VA",
  },
] as const;

// ── Close ───────────────────────────────────────────────────────────────
export const HOME_CLOSE_HEADING = "Week 1 is written. Start it.";
export const HOME_CLOSE_LEAD = "Your first session is ready now. Seven days to decide if it's for you.";
export const HOME_CLOSE_GUARANTEE = WEEK22_GUARANTEE_SHORT;
export const HOME_PRICE_LINE = `$${PRICING.monthly}/mo, $${PRICING.annual}/yr, or $${PRICING.pass} once for the first round of 22 weeks. Founding prices for the first ${PRICING.foundingCap}, locked for life.`;
export const HOME_SEE_PLANS = "See plans";
export const HOME_FAQ_LINK = "Read the FAQ";
