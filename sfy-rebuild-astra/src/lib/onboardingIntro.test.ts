import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ONBOARDING_INTRO,
  introOfferLine,
  introProofLine,
  introQ1Line,
  isPaidLinkPlan,
  showOnboardingIntro,
} from "./onboardingIntro";
import { resolveChosenPlan } from "./checkoutPlan";
import { resumeQuizPosition } from "./guestOnboarding";
import { PRICING } from "./site";

const PAGE = readFileSync(new URL("../app/onboarding/page.tsx", import.meta.url), "utf8");

function allCopy(): string[] {
  return [
    ONBOARDING_INTRO.headline,
    ONBOARDING_INTRO.howLong,
    ONBOARDING_INTRO.button,
    introProofLine(),
    introOfferLine(null),
    introOfferLine("monthly"),
    introOfferLine("annual"),
    introOfferLine("pass"),
    introQ1Line(null),
    introQ1Line("monthly"),
    introQ1Line("pass"),
  ];
}

describe("onboarding opening card copy", () => {
  it("has no em dash, no age range and never says AI", () => {
    for (const line of allCopy()) {
      expect(line).not.toContain("—");
      expect(line).not.toMatch(/\b\d{2}\s*[-–]\s*\d{2}\b|(?<![\d,])\d{2}\+/);
      expect(line).not.toMatch(/\bAI\b|artificial|algorithm/i);
    }
  });

  it("promises six questions, matching the counter", () => {
    expect(ONBOARDING_INTRO.howLong).toMatch(/^6 quick questions/);
    expect(ONBOARDING_INTRO.howLong).toContain("22-week plan");
  });

  it("states the offer from PRICING, matched to the plan", () => {
    expect(introOfferLine(null)).toBe(`${PRICING.trialDays} days free to try it.`);
    expect(introOfferLine("monthly")).toBe(introOfferLine(null));
    expect(introOfferLine("annual")).toBe(introOfferLine(null));
    expect(introOfferLine("pass")).toContain(`$${PRICING.pass}`);
    expect(introOfferLine("pass")).not.toMatch(/free/i);
  });

  it("names Derek in the proof line", () => {
    expect(introProofLine()).toMatch(/^Built by Derek Tresize, plant-based trainer for \d+ years/);
  });
});

describe("who sees the opening card", () => {
  it("shows to a visitor starting from zero", () => {
    expect(showOnboardingIntro({ answeredCount: 0, complete: false, snapshotArrival: false, paidLink: false })).toBe(true);
  });

  it("skips a returning guest, a finished guest and a Snapshot arrival", () => {
    expect(showOnboardingIntro({ answeredCount: 2, complete: false, snapshotArrival: false, paidLink: false })).toBe(false);
    expect(showOnboardingIntro({ answeredCount: 0, complete: true, snapshotArrival: false, paidLink: false })).toBe(false);
    expect(showOnboardingIntro({ answeredCount: 0, complete: false, snapshotArrival: true, paidLink: false })).toBe(false);
  });

  it("skips the card on a paid ad link (?plan=monthly, ?plan=pass) only", () => {
    const paid = (search: string) => isPaidLinkPlan(resolveChosenPlan(search, null));
    expect(paid("?plan=monthly&utm_source=fb")).toBe(true);
    expect(paid("plan=pass")).toBe(true);
    expect(paid("?plan=annual")).toBe(false);
    expect(paid("")).toBe(false);
    expect(paid("?plan=bogus")).toBe(false);
    expect(showOnboardingIntro({ answeredCount: 0, complete: false, snapshotArrival: false, paidLink: true })).toBe(false);
  });

  it("folds the card into one line above Q1, offer matched to the plan", () => {
    expect(introQ1Line("monthly")).toBe(`6 quick questions, then your 22-week plan. ${PRICING.trialDays} days free to try it.`);
    expect(introQ1Line("pass")).toBe(`6 quick questions, then your 22-week plan. One payment of $${PRICING.pass} covers it all.`);
    expect(introQ1Line("pass")).not.toMatch(/free/i);
    const q1 = PAGE.indexOf('data-onboarding="q1-line"');
    expect(q1).toBeGreaterThan(-1);
    // Only on the first question, and in place of its subtitle (never both).
    const near = PAGE.slice(q1 - 400, q1 + 400);
    expect(near).toContain("paidLink && quizIndex === 0 ?");
    expect(near.replace(/\s+/g, " ")).toContain(") : ( choiceStep.subtitle &&");
  });

  it("passes paidLink to every showOnboardingIntro call on the page", () => {
    const calls = PAGE.split("showOnboardingIntro(").slice(1);
    expect(calls.length).toBeGreaterThanOrEqual(2);
    for (const c of calls) expect(c.slice(0, c.indexOf("})"))).toContain("paidLink");
  });

  it("renders exactly one button on the card", () => {
    const start = PAGE.indexOf("if (showIntro) {");
    const end = PAGE.indexOf("// Six questions, one total.");
    const card = PAGE.slice(start, end);
    expect(start).toBeGreaterThan(-1);
    expect(card.match(/<button\b/g)).toHaveLength(1);
    expect(card).toContain("ONBOARDING_INTRO.button");
  });

});

describe("guest resume after the name moved to the end", () => {
  const all = {
    primaryGoal: "longevity",
    trainingStatus: "light",
    ageBand: "45-64",
    dietaryPreference: "vegan",
    timeTier: "efficient",
    equipmentTier: "home_basic",
  };

  it("an old 'name first' blob resumes at the first open question, not the name screen", () => {
    expect(resumeQuizPosition({ step: -1, answers: {}, name: "" })).toEqual({ quizIndex: 0, onNameStep: false });
    expect(
      resumeQuizPosition({ step: -1, answers: { primaryGoal: "longevity", trainingStatus: "light" }, name: "" })
    ).toEqual({ quizIndex: 2, onNameStep: false });
  });

  it("a question step resumes where it was", () => {
    expect(resumeQuizPosition({ step: 3, answers: { primaryGoal: "longevity" }, name: "" })).toEqual({
      quizIndex: 3,
      onNameStep: false,
    });
  });

  it("all six answered resumes on the name screen, even with a half-typed name", () => {
    expect(resumeQuizPosition({ step: -1, answers: all, name: "" })).toEqual({ quizIndex: 5, onNameStep: true });
    // A half-typed name (saved on every keystroke) still lands back on the name screen.
    expect(resumeQuizPosition({ step: -1, answers: all, name: "Ad" })).toEqual({ quizIndex: 5, onNameStep: true });
  });
});

describe("Week 1 email on the last question", () => {
  it("is sent once, even if the guest goes back from the name screen", () => {
    const send = PAGE.indexOf("sendPlanPathCapture(body);");
    expect(send).toBeGreaterThan(-1);
    expect(PAGE.slice(send, send + 200)).toContain("setEmailAlreadySaved(true);");
  });
});
