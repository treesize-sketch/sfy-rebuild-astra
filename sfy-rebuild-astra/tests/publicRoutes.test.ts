import { readFileSync } from "node:fs";
import { it, expect } from "vitest";
import { COMPARISONS } from "@/data/comparisons";
import { PRICING, HOME_DESCRIPTION, HOME_TRIAL_CTA } from "@/lib/site";

it("covers the four comparison destinations and keeps the approved language in metadata and copy",()=>{
  expect(COMPARISONS.map(c=>c.slug).sort()).toEqual(["diy","sarvita","vora","younger"]);
  for(const c of COMPARISONS){
    expect(JSON.stringify(c)).not.toMatch(/\b(AI|LLM|model|algorithm)\b|machine learning|data center/i);
    const route=readFileSync("src/app/vs/"+c.slug+"/page.tsx","utf8");
    expect(route).toContain(c.slug);
    expect(route).toContain("metaDescription");
  }
});

it("keeps the static discovery text and home offer in sync with billing",()=>{
  const llms=readFileSync("public/llms.txt","utf8");
  for(const amount of [PRICING.monthly,PRICING.annual,PRICING.pass])expect(llms).toContain("$"+amount);
  expect(llms).toContain(PRICING.trialDays+" days free");
  for(const value of [HOME_DESCRIPTION,HOME_TRIAL_CTA]) expect(value).toContain(PRICING.trialDays+"-day free trial");
});
