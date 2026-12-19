// phaseCopyGuard.test.ts — UI wording sweep, PR 5 (2026-10-11).
//
// programLabels.test.ts guards the position strings (phase names, week labels,
// session titles). This guards the prose around them: onboarding, the Plan
// Reveal, the first-visit notes, the tour, the Week 1 email, the homepage
// preview and the Training page. Decision (Marcella, Oct 11): drop "block"
// wherever it's extraneous; when a noun is needed it's a "phase". Internal
// names (BlockKey, data-block, URL params, localStorage keys) keep the word,
// so the checks below look only at text a member reads.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRequire } from "node:module";
import type TS from "typescript";
import { describe, expect, it } from "vitest";
import PlanReveal from "../components/PlanReveal";
import AppPreview from "../components/AppPreview";
import FounderCard from "../components/FounderCard";
import { NOTE_COPY } from "../components/FirstVisitNote";
import { REVEAL_COPY, revealGoalLine, revealHeadline, revealShapeLine, revealWhy } from "./revealPolish";
import { ONBOARDING_INTRO, introProofLine, introOfferLine } from "./onboardingIntro";
import { TOUR_STEPS } from "./appTour";
import { WEEK1_EMAIL_WEEK_HEADING, buildWeek1Email } from "./week1Email";
import * as homeCopy from "./homeCopy";
import {
  FAQ_GROUPS,
  MONEY_FAQ,
  PRICING_FAQ,
  SOFTWARE_VS_HUMAN_A,
  WEEK22_GUARANTEE_FAQ_A,
  WEEK22_GUARANTEE_FAQ_Q,
  WEEK22_GUARANTEE_SHORT,
  type Faq,
} from "../data/faq";

// Loaded through Node, not Vite: Vite looks for typescript.js.map and logs an error.
const ts: typeof TS = createRequire(import.meta.url)("typescript");

const BLOCK = /\bblocks?\b/i;
const src = (rel: string) => readFileSync(resolve(__dirname, rel), "utf8");

/** Visible text of rendered markup: tags (and their data-block attributes) removed. */
const visibleText = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

/**
 * Text a component can render, read from its source when it can't be rendered
 * in a test (WorkoutBrowser needs Firebase). Parsed with the TypeScript
 * compiler, so comments and code never count: every JSX text node, the
 * label/title/aria-label/placeholder props, and every other string or
 * template piece with a space in it (prose, not an id like "blocks").
 */
function renderedProse(file: string): string[] {
  const sf = ts.createSourceFile(file, src(file), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out: string[] = [];
  const PROSE_PROPS = new Set(["label", "title", "aria-label", "placeholder"]);
  const visit = (node: TS.Node) => {
    if (ts.isJsxText(node)) {
      if (node.text.trim()) out.push(node.text.trim());
    } else if (ts.isJsxAttribute(node) && node.initializer && ts.isStringLiteral(node.initializer)) {
      if (PROSE_PROPS.has(node.name.getText(sf))) out.push(node.initializer.text);
      return; // className/style/data-* values are not prose
    } else if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      if (/\s/.test(node.text.trim())) out.push(node.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

describe("guard: no 'block' in onboarding, tour, email or Training copy", () => {
  it("Plan Reveal copy, collapsed and fully open", () => {
    for (const [k, v] of Object.entries(REVEAL_COPY)) expect(v, `REVEAL_COPY.${k}`).not.toMatch(BLOCK);
    expect(revealHeadline("Ada")).not.toMatch(BLOCK);
    for (const goal of ["longevity", "physique", "performance", "fat_loss", "balanced", "", "other"]) {
      expect(revealGoalLine(goal), goal).not.toMatch(BLOCK);
    }
    for (const line of [
      revealShapeLine({ onRamp: true, timeTier: "optimal" }),
      revealShapeLine({ timeTier: "efficient" }),
      revealShapeLine({ timeTier: "optimal" }),
      revealWhy("push", "your squat and bench"),
      revealWhy("pull", "Four weeks on deadlift and pull-ups."),
    ]) {
      expect(line).not.toMatch(BLOCK);
    }
    for (const defaultShowAll of [false, true]) {
      for (const equipmentTier of ["full_gym", "home_basic", "bodyweight"] as const) {
        const html = renderToStaticMarkup(
          createElement(PlanReveal, { known: { name: "Ada", equipmentTier, primaryGoal: "longevity" }, defaultShowAll })
        );
        expect(visibleText(html), `${equipmentTier} showAll=${defaultShowAll}`).not.toMatch(BLOCK);
      }
    }
  });

  it("onboarding opening card", () => {
    for (const v of Object.values(ONBOARDING_INTRO)) expect(v).not.toMatch(BLOCK);
    for (const plan of [null, "monthly", "annual", "pass"] as const) expect(introOfferLine(plan)).not.toMatch(BLOCK);
    expect(introProofLine()).not.toMatch(BLOCK);
  });

  it("first-visit notes and the app tour", () => {
    for (const [screen, { title, text }] of Object.entries(NOTE_COPY)) {
      expect(`${title} ${text}`, screen).not.toMatch(BLOCK);
    }
    for (const s of TOUR_STEPS) expect(`${s.title} ${s.body}`, s.id).not.toMatch(BLOCK);
  });

  it("Week 1 email, every equipment tier, text and HTML", () => {
    for (const equipment of [null, "full_gym", "home_basic", "bodyweight"] as const) {
      const mail = buildWeek1Email({
        score: 72,
        values: { balanceSeconds: 50, floorSitRise: 9, deadHangSeconds: 15, chairStandSeconds: 5, reactionMs: 200 },
        trialUrl: "https://sfy-coach.vercel.app/onboarding?plan=monthly",
        equipment,
      } as Parameters<typeof buildWeek1Email>[0]);
      expect(mail.subject, `${equipment}`).not.toMatch(BLOCK);
      expect(mail.text, `${equipment}`).not.toMatch(BLOCK);
      expect(visibleText(mail.html), `${equipment}`).not.toMatch(BLOCK);
    }
  });

  it("homepage preview, founder card and home copy", () => {
    expect(visibleText(renderToStaticMarkup(createElement(AppPreview)))).not.toMatch(BLOCK);
    expect(visibleText(renderToStaticMarkup(createElement(FounderCard, {})))).not.toMatch(BLOCK);
    for (const [k, v] of Object.entries(homeCopy)) {
      if (typeof v === "string") expect(v, k).not.toMatch(BLOCK);
    }
  });

  it("Training page (WorkoutBrowser) and the other in-scope components, by source", () => {
    for (const file of [
      "../components/WorkoutBrowser.tsx",
      "../components/FirstVisitNote.tsx",
      "../components/AppPreview.tsx",
      "../components/FounderCard.tsx",
      "../components/PlanReveal.tsx",
      "../app/about/page.tsx",
    ]) {
      for (const s of renderedProse(file)) expect(s, `${file}: ${JSON.stringify(s)}`).not.toMatch(BLOCK);
    }
  });

  // Follow-up to PR 5 (Marcella OK, Oct 11): the founder sentence and the
  // "every block" lines also lived on /about and in the FAQ.
  it("every FAQ question and answer", () => {
    const all: Faq[] = [...MONEY_FAQ, ...PRICING_FAQ, ...FAQ_GROUPS.flatMap((g) => g.items)];
    expect(all.length).toBeGreaterThan(10);
    for (const { q, a } of all) expect(`${q} ${a}`, q).not.toMatch(BLOCK);
    for (const g of FAQ_GROUPS) expect(g.title, g.id).not.toMatch(BLOCK);
    for (const s of [WEEK22_GUARANTEE_SHORT, WEEK22_GUARANTEE_FAQ_Q, WEEK22_GUARANTEE_FAQ_A, SOFTWARE_VS_HUMAN_A]) {
      expect(s).not.toMatch(BLOCK);
    }
  });
});

describe("the new wording, pinned", () => {
  it("Plan Reveal says phase where it needs a noun", () => {
    expect(revealShapeLine({ timeTier: "efficient" })).toBe(
      "Three sessions a week. Four weeks per phase, long enough to get good at the lifts."
    );
    expect(revealShapeLine({ timeTier: "optimal" })).toBe(
      "Four sessions a week. Four weeks per phase, long enough to get good at the lifts."
    );
    expect("subtitle" in REVEAL_COPY).toBe(false);
    expect("blockDef" in REVEAL_COPY).toBe(false);
  });

  it("first-visit notes", () => {
    expect(NOTE_COPY.today.text).toBe(
      "This screen answers one question: what do I do today? The Next Up card is always your next move. When in doubt, tap Start. The four rings track this phase, your lift records, food and your Youthspan score. Tap any of them."
    );
    expect(NOTE_COPY.workout.text).toBe(
      "Browse phases → weeks → days; your current session is highlighted. Inside a session, log sets as you go, and if something hurts, you're short on time, or missing gear, the Adjust button rebuilds today around it."
    );
  });

  it("/about and FAQ lines (Marcella OK, Oct 11)", () => {
    expect(src("../app/about/page.tsx")).toContain("to progress each training phase, and the targets");
    expect(SOFTWARE_VS_HUMAN_A.startsWith("The program is Derek's, workout by workout. ")).toBe(true);
    const answers = [...PRICING_FAQ, ...FAQ_GROUPS.flatMap((g) => g.items)].map((f) => f.a).join("\n");
    expect(answers).toContain("one 22-week periodized program that Derek wrote, every workout, every progression.");
    expect(answers).toContain("it rotates what you're trying to progress each training phase, and the targets");
    expect(answers).toContain("Derek wrote the complete 22-week program in advance, every workout, progression, and coaching cue.");
  });

  it("Week 1 email heading reads like the app: one week system", () => {
    expect(WEEK1_EMAIL_WEEK_HEADING).toBe("Push · Week 1 of 4");
  });

  it("Training page header and back link", () => {
    const browser = src("../components/WorkoutBrowser.tsx");
    expect(browser).toContain("4-Week Training Phases");
    expect(browser).toContain("Browse any phase, any week. Your active session stays highlighted.");
    expect(browser).toContain('<BackBar label="All" onBack={() => { setView("blocks"); setWeek(null); }} />');
  });

  it("homepage preview ring and the two marketing lines (Marcella OK, Oct 11)", () => {
    expect(src("../components/AppPreview.tsx")).toContain('<Ring pct={62} label="Phase" ');
    expect(homeCopy.HOME_SOFTWARE_VS_PERSON).toBe(
      "The plan is human. The delivery is software. Every workout, progression and cue was written by Derek; the app just hands you today and adjusts it."
    );
    expect(src("../components/FounderCard.tsx")).toContain("it rotates what you're trying to progress each training phase, but the targets");
  });
});
