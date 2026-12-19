import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { WEEK22_GUARANTEE_SHORT } from "@/data/faq";
import { HOME_PROOF_HEADING, HOME_PROOF_SUB, TESTIMONIALS } from "@/data/testimonials";
import { HOME_SNAPSHOT_FALLBACK, HOME_TRIAL_CTA, PRICING } from "./site";
import {
  HOME_ADAPTATION,
  HOME_CLOSE_GUARANTEE,
  HOME_CLOSE_HEADING,
  HOME_CLOSE_LEAD,
  HOME_CREDENTIALS_HONESTY,
  HOME_CREDENTIALS_MORE,
  HOME_CREDENTIALS_MORE_LEAD,
  HOME_CREDENTIALS_VERIFY,
  HOME_CREDENTIALS_VERIFY_LEAD,
  HOME_DAILY_FIVE,
  HOME_FAQ_LINK,
  HOME_FIT_EXCLUSION,
  HOME_FIT_FOOD,
  HOME_FIT_GOAL,
  HOME_FOUNDER_BIO,
  HOME_FOUNDER_CREDENTIAL,
  HOME_LIST_BODY,
  HOME_LIST_HEADING,
  HOME_NUTRITION_CLOSE,
  HOME_NUTRITION_HEADING,
  HOME_NUTRITION_LEAD,
  HOME_PILLARS,
  HOME_PILLARS_HEADING,
  HOME_PRICE_LINE,
  HOME_SCREEN_CAPTIONS,
  HOME_SCREEN_SPOTTER_LABEL,
  HOME_SCREENS_HEADING,
  HOME_SCREENS_INTRO,
  HOME_SEE_PLANS,
  HOME_SOFTWARE_VS_PERSON,
  HOME_SOFTWARE_VS_PERSON_LINK,
  HOME_YOUTHSPAN_CLOSE,
  HOME_YOUTHSPAN_HEADING,
  HOME_YOUTHSPAN_LEAD,
  HOME_YOUTHSPAN_SAMPLE,
  YOUTHSPAN_LIFE_LABELS,
} from "./homeCopy";

const src = (rel: string) => readFileSync(resolve(__dirname, rel), "utf8");

// Blueprint 2026-09-19 §8. Quotes may keep ! and age words the speaker used.
// Locked nutrition H2 and fit exclusion name "macros" / "macro calculator" on purpose.
const BANNED =
  /\b45\b|\b65\b|\bage\b|aging|older|senior|midlife|decline|goes first|\blose\b|how old|—|!|\bAI\b|Gemini|PR detection|periodization|supplement|\bmacro/i;

const MACRO_OK = new Set([HOME_NUTRITION_HEADING, HOME_FIT_EXCLUSION]);
const FORTY_FIVE_OK = new Set([
  YOUTHSPAN_LIFE_LABELS.balanceSeconds.range,
  HOME_SCREEN_CAPTIONS[0],
]);

function authoredStrings(): string[] {
  return [
    HOME_FIT_GOAL,
    HOME_FIT_FOOD,
    HOME_FIT_EXCLUSION,
    HOME_YOUTHSPAN_HEADING,
    HOME_YOUTHSPAN_LEAD,
    HOME_YOUTHSPAN_SAMPLE,
    HOME_YOUTHSPAN_CLOSE,
    ...Object.values(YOUTHSPAN_LIFE_LABELS).flatMap((v) => [v.label, v.range]),
    HOME_SCREENS_HEADING,
    HOME_SCREENS_INTRO,
    ...HOME_SCREEN_CAPTIONS,
    HOME_SCREEN_SPOTTER_LABEL,
    HOME_NUTRITION_HEADING,
    HOME_NUTRITION_LEAD,
    ...HOME_DAILY_FIVE,
    HOME_NUTRITION_CLOSE,
    HOME_PILLARS_HEADING,
    ...HOME_PILLARS.map((p) => p.desc),
    HOME_LIST_HEADING,
    HOME_LIST_BODY,
    HOME_ADAPTATION,
    HOME_SOFTWARE_VS_PERSON,
    HOME_SOFTWARE_VS_PERSON_LINK,
    HOME_PROOF_HEADING,
    HOME_PROOF_SUB,
    ...TESTIMONIALS.map((t) => t.tag ?? ""),
    ...TESTIMONIALS.map((t) => t.label),
    HOME_FOUNDER_CREDENTIAL,
    HOME_FOUNDER_BIO,
    HOME_CREDENTIALS_HONESTY,
    HOME_CREDENTIALS_VERIFY_LEAD,
    HOME_CREDENTIALS_MORE_LEAD,
    ...HOME_CREDENTIALS_VERIFY.map((c) => c.label),
    ...HOME_CREDENTIALS_MORE.map((c) => c.label),
    HOME_CLOSE_HEADING,
    HOME_CLOSE_LEAD,
    HOME_CLOSE_GUARANTEE,
    HOME_PRICE_LINE,
    HOME_SEE_PLANS,
    HOME_FAQ_LINK,
  ];
}

describe("home PR2 copy (fit, features, value, proof, close)", () => {
  it("pins Marcella's 2026-09-19 locked strings verbatim", () => {
    expect(HOME_FIT_GOAL).toBe(
      "For people who want to lift, move well and keep doing both for a very long time.",
    );
    expect(HOME_FIT_FOOD).toBe(
      "Plant-based or plant-curious. The eating side is built for plants from the start.",
    );
    expect(HOME_FIT_EXCLUSION).toBe(
      "Not for you if you want a six-week physique plan, a macro calculator, or a program that never asks you to lift.",
    );

    expect(HOME_SCREENS_HEADING).toBe("Open the app. Today is already written.");
    expect(HOME_SCREENS_INTRO).toBe(
      "You never see the programming. You see today's session, why it is today's session, and a start button.",
    );
    expect(HOME_SCREEN_CAPTIONS).toEqual([
      "Today's session, about 45 minutes, with one note from your coach.",
      "Sore, short on time, no gear? Tap Adjust and today changes instead of disappearing.",
      "Five checkboxes a day. Snap a meal if you want it coached.",
    ]);
    expect(HOME_SCREEN_SPOTTER_LABEL).toBe("Spotter, your in-session coach.");

    expect(HOME_NUTRITION_HEADING).toBe("Build muscle on plants. No macros, no weighing.");
    expect(HOME_NUTRITION_LEAD).toBe(
      "Plant-based eating is where most training apps hand you a protein target and walk away. This one gives you five things to do instead.",
    );
    expect(HOME_DAILY_FIVE).toEqual([
      "Notice what you ate.",
      "One big salad.",
      "A serving of beans, lentils or tofu.",
      "A serving of plants at every meal.",
      "One more that flexes to what you're training for.",
    ]);
    expect(HOME_NUTRITION_CLOSE).toBe(
      "No gram targets, no weighing dinner, no logging every bite. Five checks, and a photo if you want it coached.",
    );

    expect(HOME_YOUTHSPAN_HEADING).toBe("A number on day one. A bigger one at Week 22.");
    expect(HOME_YOUTHSPAN_LEAD).toBe(
      "Your Youthspan Snapshot gives you a number on day one. Five life tests, not gym tests, that decide how the next 20 years actually go.",
    );
    expect(HOME_YOUTHSPAN_SAMPLE).toBe("Your youthspan: 74 · Solid base.");
    expect(HOME_YOUTHSPAN_CLOSE).toBe(
      "Every 22 weeks, you retest. That number moving is the whole point.",
    );
    expect(YOUTHSPAN_LIFE_LABELS).toEqual({
      balanceSeconds: { label: "Stand on one foot to put on a shoe", range: "45 to 60s" },
      floorSitRise: { label: "Get up off the floor without your hands", range: "8 to 10" },
      deadHangSeconds: { label: "Hang on to what you're carrying", range: "90 to 120s" },
      chairStandSeconds: { label: "Out of a chair without pushing off", range: "under 6s" },
      reactionMs: { label: "Catch yourself when you trip", range: "under 250ms" },
    });

    expect(HOME_PILLARS_HEADING).toBe("Stronger. Faster. Younger. Every week gets all three.");
    expect(HOME_PILLARS.map((p) => p.title)).toEqual(["Stronger", "Faster", "Younger"]);
    expect(HOME_PILLARS[0].desc).toBe(
      "Chase records on the big lifts, four weeks at a time. One heavy rep or a set of fifteen, the app remembers your numbers and tells you when you beat them.",
    );
    expect(HOME_PILLARS[1].desc).toBe(
      "Something quick and explosive comes first in every session, while you're fresh. Jumps, throws, short sprints. It is what keeps you light on your feet and catches you on a curb.",
    );
    expect(HOME_PILLARS[2].desc).toBe(
      "Balance, coordination and joint-friendly work built into every week, so you can keep training for years, not months.",
    );
    expect(HOME_LIST_HEADING).toBe("The list you don't have to keep.");
    expect(HOME_LIST_BODY).toBe(
      "Strength. Muscle. Power. Conditioning. Balance. Mobility. All six facets of functional training appear in the program automatically. None of them is your job to figure out or schedule.",
    );
    expect(HOME_ADAPTATION).toBe(
      "Tell it you slept badly, your shoulder is cranky, or you've got half an hour. Today gets rewritten, not cancelled. That is why people are still here at Week 22.",
    );
    expect(HOME_SOFTWARE_VS_PERSON).toBe(
      "The plan is human. The delivery is software. Every workout, progression and cue was written by Derek; the app just hands you today and adjusts it.",
    );
    expect(HOME_SOFTWARE_VS_PERSON_LINK).toBe("How much is software, how much is a person");

    expect(HOME_FOUNDER_CREDENTIAL).toBe(
      "Derek Tresize · 20 years coaching · B.S. Biology · ACE-CPT · MAT certified · WNBF Pro",
    );
    expect(HOME_FOUNDER_BIO).toBe(
      "Twenty years of one-on-one coaching, all of it plant-based. This app is that coaching written down, with me in every demo video. You get what my clients pay hundreds a month for: the right session every day, adjusted to how you actually feel, with a coach at your fingertips.",
    );
    expect(HOME_CREDENTIALS_HONESTY).toBe(
      "No press logos, no five-star badge. The program is new. These are the credentials behind it, and you can check every one.",
    );
    expect(HOME_PROOF_SUB).toBe(HOME_CREDENTIALS_HONESTY);
    expect(HOME_CREDENTIALS_VERIFY.map((c) => c.label)).toEqual([
      "ACE-CPT #T121339",
      "USREPS listing",
      "WNBF Pro card",
    ]);
    expect(HOME_CREDENTIALS_MORE.map((c) => c.label)).toEqual([
      "Vegan Muscle & Fitness",
      "Root Force PT",
    ]);
    expect(HOME_CREDENTIALS_MORE[0].href).toContain("success-stories");
    expect(HOME_CREDENTIALS_MORE[1].href).toMatch(/google\.com\/maps/);

    expect(HOME_CLOSE_HEADING).toBe("Week 1 is written. Start it.");
    expect(HOME_CLOSE_LEAD).toBe(
      "Your first session is ready now. Seven days to decide if it's for you.",
    );
    expect(HOME_FAQ_LINK).toBe("Read the FAQ");
    expect(HOME_SEE_PLANS).toBe("See plans");
  });

  it("close uses the hero trial label, PRICING dollars, first 25, and pricing guarantee", () => {
    expect(HOME_TRIAL_CTA).toBe("Start the 7-day free trial");
    expect(HOME_CLOSE_GUARANTEE).toBe(WEEK22_GUARANTEE_SHORT);
    expect(HOME_CLOSE_GUARANTEE).toBe(
      "Retest at Week 22. If your Youthspan score hasn't improved and you did the work, full refund.",
    );
    expect(PRICING.monthly).toBe(19);
    expect(PRICING.annual).toBe(159);
    expect(PRICING.pass).toBe(99);
    expect(PRICING.foundingCap).toBe(25);
    expect(HOME_PRICE_LINE).toBe(
      "$19/mo, $159/yr, or $99 once for the first round of 22 weeks. Founding prices for the first 25, locked for life.",
    );
    expect(HOME_SNAPSHOT_FALLBACK).toBe(
      "Not sure yet? Take the free Youthspan Snapshot. 5 minutes, no account.",
    );
  });

  it("§8 audit: zero banned age/jargon/em-dash/exclamation on authored strings", () => {
    for (const s of authoredStrings()) {
      if (!s) continue;
      if (MACRO_OK.has(s)) {
        expect(s, JSON.stringify(s)).not.toMatch(
          /\b45\b|\b65\b|\bage\b|aging|older|senior|midlife|decline|goes first|\blose\b|how old|—|!|\bAI\b|Gemini|PR detection|periodization|supplement/i,
        );
        continue;
      }
      if (FORTY_FIVE_OK.has(s)) {
        expect(s, JSON.stringify(s)).not.toMatch(
          /\b65\b|\bage\b|aging|older|senior|midlife|decline|goes first|\blose\b|how old|—|!|\bAI\b|Gemini|PR detection|periodization|supplement|\bmacro/i,
        );
        continue;
      }
      expect(s, JSON.stringify(s)).not.toMatch(BANNED);
    }
    for (const t of TESTIMONIALS) {
      expect(`${t.name}, ${t.tag}`).not.toMatch(/\b49\b|\b72\b|\b39\b|\b33\b|, \d{2}\b/);
    }
  });

  it("page wires merged close and does not keep the old Who this is for / What it costs / EARLY ACCESS blocks", () => {
    const page = src("../app/page.tsx");
    const preview = src("../components/AppPreview.tsx");
    const youth = src("../components/YouthspanSection.tsx");
    const trust = src("../components/TrustStrip.tsx");

    expect(page).not.toContain("<FitStrip");
    expect(page).toContain("{HOME_TRIAL_CTA}");
    expect(page).toContain("{HOME_CLOSE_GUARANTEE}");
    expect(page).toContain("{HOME_PILLARS_HEADING}");
    expect(page).toContain("{HOME_LIST_HEADING}");
    expect(page).toContain("{HOME_ADAPTATION}");
    expect(page).not.toContain("HOME_SOFTWARE_VS_PERSON");
    expect(page).toContain("HOME_FOUNDER_BIO");
    expect(page).toContain("HOME_FOUNDER_CREDENTIAL");
    expect(page).not.toContain("HOME_DAILY_FIVE");
    expect(page).toContain("{HOME_NUTRITION_CLOSE}");
    expect(page).toContain("founder-plant-based");
    expect(page).toContain('alt="Derek Tresize holding bunches of carrots"');
    expect(page).toContain('href="/pricing"');
    expect(page).not.toContain("HOME_CLOSE_SNAPSHOT");
    expect(page).toContain("{HOME_SEE_PLANS}");
    expect(page).toContain("{HOME_FAQ_LINK}");
    const closeCluster = page.slice(page.indexOf("home-close-heading"));
    expect(closeCluster).not.toContain("/snapshot");
    expect(closeCluster).not.toMatch(/Take the free Youthspan Snapshot/);
    expect(closeCluster).toContain("{HOME_SEE_PLANS}");
    expect(closeCluster).toContain("{HOME_FAQ_LINK}");
    expect(page).not.toMatch(/Who this is for/);
    expect(page).not.toMatch(/What it costs/);
    expect(page).not.toMatch(/EARLY ACCESS/);
    expect(page).not.toMatch(/how old your body/);
    expect(page).not.toMatch(/Or start the program/);
    expect(page).not.toMatch(/Adults roughly/);
    expect(page).not.toMatch(/Most programs survive right up until life gets in the way/);
    expect(page).not.toMatch(/FoundingRemaining|founding-remaining/);
    expect(page).not.toMatch(/SOFTWARE_VS_HUMAN_A/);
    expect(page).not.toMatch(/HOME_SNAPSHOT_NOTE|HOME_EARLY_ACCESS|HOME_FAQ_LEAD|HOME_PRICE_CONTEXT/);
    expect(page).not.toMatch(/Eating for muscle on plants is a different job/);
    expect(page).not.toMatch(/Nutrition here is the Daily Five/);
    expect(page).not.toMatch(/Check them off/);

    const closeBtn = page.lastIndexOf("{HOME_TRIAL_CTA}");
    expect(closeBtn).toBeGreaterThan(page.indexOf("home-close-heading"));
    expect(page.slice(page.indexOf("home-close-heading")).match(/btn-gold/g)?.length).toBe(1);

    expect(preview).toContain("HOME_SCREENS_HEADING");
    expect(preview).toContain("HOME_SCREENS_INTRO");
    expect(preview).not.toMatch(/md:hidden/);
    expect(preview).not.toMatch(/A look inside/);
    expect(preview).not.toMatch(/Pull Block/);
    expect(preview).not.toMatch(/Nourish/);
    expect(preview).toContain("3 of 5 today · 9-day streak");
    expect(preview).toContain("Notice what you ate");
    expect(preview).toContain("One big salad");
    expect(preview).toContain("Beans or tofu");
    expect(preview).toContain("Plants every meal");
    expect(preview).toContain("HOME_SCREEN_SPOTTER_LABEL");
    expect(preview).toContain(">Lifts<");
    expect(preview).toContain("Grip gave out before your back did last week. Straps");
    expect(preview).toContain("Beans showed up almost every day. That");

    expect(youth).not.toContain("YOUTHSPAN_LIFE_LABELS");
    expect(youth).not.toMatch(/t\.measures/);
    expect(youth).not.toMatch(/people your age/);
    expect(youth).toContain("HOME_YOUTHSPAN_SAMPLE");
    expect(youth).toContain("SNAPSHOT_HANDOFF");

    expect(trust).toContain("HOME_CREDENTIALS_VERIFY");
    expect(trust).toContain("HOME_CREDENTIALS_MORE");
    expect(trust).not.toMatch(/Check any of this yourself/);
  });
});
