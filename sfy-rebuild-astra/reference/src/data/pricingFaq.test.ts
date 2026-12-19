// /pricing shows MONEY_FAQ open and PRICING_FAQ under "More questions". The
// free-week charge question lives once, in MONEY_FAQ. The older PRICING_FAQ
// copy ("How does the free trial work? Will I get charged?") was a duplicate
// and is gone; its one extra fact (the card is charged when the free week ends
// if you don't cancel) now sits in the MONEY_FAQ answer.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MONEY_FAQ, PRICING_FAQ } from "./faq";

const pricingPageSrc = () => readFileSync(resolve(__dirname, "../app/pricing/page.tsx"), "utf8");

describe("/pricing FAQ asks the charge question once", () => {
  it("renders exactly MONEY_FAQ and PRICING_FAQ", () => {
    const faq = pricingPageSrc().split("<FaqGroups")[1].split("/>")[0];
    const items = [...faq.matchAll(/\bitems: (\w+)/g)].map((m) => m[1]);
    expect(items).toEqual(["MONEY_FAQ", "PRICING_FAQ"]);
  });

  it("has one free-trial charge question, the MONEY_FAQ one", () => {
    const questions = [...MONEY_FAQ, ...PRICING_FAQ].map((i) => i.q);
    const charge = questions.filter((q) => /charge|free trial|free week/i.test(q));
    expect(charge).toEqual(["Will I be charged during the free week?"]);
    expect(PRICING_FAQ.map((i) => i.q)).not.toContain("How does the free trial work? Will I get charged?");
  });

  it("keeps when the card is charged in the free-week answer, with no dash", () => {
    const a = MONEY_FAQ.find((i) => i.id === "free-trial")!.a;
    expect(a).toContain("If you don't cancel, your card is charged for the plan you picked when the free week ends.");
    expect(a).not.toMatch(/[\u2014\u2013]| - /);
  });

  it("keeps the rest of the older /pricing questions", () => {
    expect(PRICING_FAQ.map((i) => i.q)).toEqual([
      "Is this a template dressed up as a coach?",
      "Who actually wrote this?",
      "What happens after Week 22?",
      "Do I have to eat plant-based?",
      "How much of this is software and how much is a person?",
    ]);
  });
});
