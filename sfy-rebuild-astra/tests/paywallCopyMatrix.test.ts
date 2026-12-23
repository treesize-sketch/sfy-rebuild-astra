import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import Pricing from "@/app/pricing/page";
import { GET } from "@/app/api/founding-remaining/route";
import { FAQ_GROUPS, PRICING_FAQ, SOFTWARE_VS_HUMAN_A } from "@/data/faq";
import { FOUNDING_LINE_STATIC } from "@/lib/foundingSeats";
import { PRICING } from "@/lib/site";

vi.mock("@/components/SubscribeButton",()=>({default:()=>null}));
vi.mock("@/components/CanceledNotice",()=>({default:()=>null}));

afterEach(()=>vi.unstubAllEnvs());

describe("paywall copy matrix",()=>{
  for (const mode of ["signup","stripe"]) {
    it("scopes founding and free week claims in "+mode,()=>{
      vi.stubEnv("NEXT_PUBLIC_PAYWALL_MODE",mode);
      const page=renderToStaticMarkup(createElement(Pricing));
      expect(page.includes(FOUNDING_LINE_STATIC)).toBe(mode==="stripe");
      expect(page).toContain("Returning subscribers pay at checkout.");
      expect(page).toContain("your "+PRICING.trialDays+"-day free trial starts today");
      expect(page).toContain("No subscription, no renewal.");
      expect(page).not.toMatch(/\b(AI|LLM|model|algorithm)\b|machine learning|data center/i);
    });
  }
});

it("retains the dedicated disclosure and keeps the extra explanation within the approved vocabulary",()=>{
  const questions=FAQ_GROUPS.flatMap(group=>group.items);
  expect(questions.filter(q=>q.id==="software-vs-human").map(q=>q.a)).toEqual([SOFTWARE_VS_HUMAN_A]);
  expect(JSON.stringify([...questions.filter(q=>q.id!=="software-vs-human"),...PRICING_FAQ]))
    .not.toMatch(/\b(AI|LLM|model|algorithm)\b|machine learning|data center/i);
});

it("reports seeded seats without going below zero",async()=>{
  vi.stubEnv("FOUNDING_SEATED_OVERRIDE","5");
  expect(await (await GET()).json()).toEqual({seated:5,cap:25,remaining:20});
  vi.stubEnv("FOUNDING_SEATED_OVERRIDE","27");
  expect((await (await GET()).json()).remaining).toBe(0);
});

it("fails without claiming a count on an outage",async()=>{
  vi.stubEnv("FOUNDING_SEATED_OVERRIDE",undefined);
  vi.stubEnv("STRIPE_SECRET_KEY",undefined);
  const response=await GET();
  expect(response.status).toBe(503);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).not.toHaveProperty("remaining");
});
