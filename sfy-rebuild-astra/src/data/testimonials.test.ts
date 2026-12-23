import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  HOME_PROOF_HEADING,
  HOME_PROOF_SUB,
  PRICING_TESTIMONIALS,
  TESTIMONIALS,
} from "./testimonials";

const src = (rel: string) => readFileSync(resolve(__dirname, rel), "utf8");

describe("home proof quotes (blueprint PR2)", () => {
  it("phone tell: context tags, no ages; Ryan then Bill then Nafis; no fat-loss quote", () => {
    expect(HOME_PROOF_HEADING).toBe(
      "Some of these people have trained with Derek for over a decade.",
    );
    expect(HOME_PROOF_SUB).toBe(
      "No press logos, no five-star badge. The program is new. These are the credentials behind it, and you can check every one.",
    );
    expect(TESTIMONIALS.map((t) => t.name)).toEqual(["Ryan", "Bill", "Nafis"]);
    expect(TESTIMONIALS.map((t) => t.tag)).toEqual([
      "Root Force client",
      "client for 13 years",
      "uses the app each week",
    ]);
    expect(TESTIMONIALS).toHaveLength(3);

    expect(TESTIMONIALS[0].quote).toContain("strength, mobility and overall cardiovascular fitness");
    expect(TESTIMONIALS[1].quote).toContain("client of Rootforce for 13 years");
    expect(TESTIMONIALS[1].outcome).toBe("Client for 13 years");
    expect(TESTIMONIALS[2].quote).toContain("Super easy to use");

    const blob = JSON.stringify(TESTIMONIALS);
    expect(blob).not.toMatch(/a lot of work/i);
    expect(blob).not.toMatch(/lean mass|−7 lb fat|\+11 lb/i);
    expect(blob).not.toMatch(/Katy/);
  });

  it("never ships Mic, Larkin, or Ray", () => {
    const blob = JSON.stringify(TESTIMONIALS);
    expect(blob).not.toMatch(/Mic/i);
    expect(blob).not.toMatch(/McConnell/i);
    expect(blob).not.toMatch(/Larkin/i);
    expect(blob).not.toMatch(/Ray/i);
  });

  it("sits in the §7 proof block after Derek's card, uses context tags, and does not reuse the pricing stack", () => {
    const page = src("../app/page.tsx");
    const wall = src("../components/TestimonialWall.tsx");
    const heroEnd = page.indexOf("{HOME_TRIAL_CTA}");
    const youthspan = page.indexOf("<YouthspanSection");
    const pillars = page.indexOf("{HOME_PILLARS_HEADING}");
    const founder = page.indexOf("<FounderCard");
    const proof = page.indexOf("<TestimonialWall");
    const close = page.indexOf("home-close-heading");

    expect(page).toContain('import TestimonialWall from "@/components/TestimonialWall"');
    expect(heroEnd).toBeGreaterThan(-1);
    expect(page).not.toContain("<FitStrip");
    expect(youthspan).toBeGreaterThan(heroEnd);
    expect(pillars).toBeGreaterThan(youthspan);
    expect(founder).toBeGreaterThan(pillars);
    expect(proof).toBeGreaterThan(founder);
    expect(close).toBeGreaterThan(proof);

    expect(page).not.toMatch(/PricingTestimonials|PRICING_TESTIMONIALS/);
    expect(page).not.toMatch(/\$29|\$249/);
    expect(wall).not.toMatch(/PRICING_TESTIMONIALS/);
    expect(wall).toContain("HOME_PROOF_HEADING");
    expect(wall).not.toContain("HOME_PROOF_SUB");
    expect(wall).toContain("grid-cols-1 md:grid-cols-3");
    expect(wall).toContain("${t.name}, ${t.tag}");
    expect(wall).not.toMatch(/t\.age/);
  });
});

describe("pricing testimonial stack", () => {
  it("phone tell: Veronica → Mike Ellison → Katy → Nafis; Katy chip; Nafis has no outcome", () => {
    expect(PRICING_TESTIMONIALS.map((t) => t.name)).toEqual([
      "Veronica",
      "Mike Ellison",
      "Katy",
      "Nafis",
    ]);
    expect(PRICING_TESTIMONIALS.map((t) => t.ageText ?? t.age ?? null)).toEqual([
      58,
      "50+",
      49,
      null,
    ]);
    expect(PRICING_TESTIMONIALS[0].label).toBe("SFY member");
    expect(PRICING_TESTIMONIALS[1].label).toBe("client for 8 years");
    expect(PRICING_TESTIMONIALS[1].quote.startsWith("…he is the nicest")).toBe(true);
    expect(PRICING_TESTIMONIALS[2].label).toBe("Coached by Derek");
    expect(PRICING_TESTIMONIALS[2].quote).toContain(
      "My results using a whole food plant based diet simply amazed me",
    );
    expect(PRICING_TESTIMONIALS[2].outcome).toBe(
      "+11 lb lean mass · −7 lb fat in 12 weeks",
    );
    expect(PRICING_TESTIMONIALS[3].label).toBe("uses the app each week");
    expect(PRICING_TESTIMONIALS[3].quote).toBe(
      "I love the app! Super easy to use and jump into. And super customizable.",
    );
    expect(PRICING_TESTIMONIALS[3].outcome).toBeUndefined();
    expect(PRICING_TESTIMONIALS.map((t) => t.name)).not.toContain("Ryan");
    expect(PRICING_TESTIMONIALS.map((t) => t.name)).not.toContain("Bill");
  });

  it("never ships Mic, Larkin, ages framing, or an invented Nafis muscle line", () => {
    const blob = JSON.stringify(PRICING_TESTIMONIALS);
    expect(blob).not.toMatch(/Mic/i);
    expect(blob).not.toMatch(/McConnell/i);
    expect(blob).not.toMatch(/Larkin/i);
    expect(PRICING_TESTIMONIALS[3].quote).not.toMatch(/lean|muscle|fat|lb\b/i);
    expect(PRICING_TESTIMONIALS.filter((t) => t.outcome)).toHaveLength(1);
    expect(PRICING_TESTIMONIALS.filter((t) => t.outcome)[0].name).toBe("Katy");

    const data = src("./testimonials.ts");
    const component = src("../components/PricingTestimonials.tsx");
    const page = src("../app/pricing/page.tsx");
    expect(data).not.toMatch(/PRICING_FRAMING|Works across ages/);
    expect(component).not.toMatch(/PRICING_FRAMING|Works across ages/);
    expect(page).not.toMatch(/Works across ages/);
  });

  it("sits under the three price cards on /pricing only", () => {
    const page = src("../app/pricing/page.tsx");
    const monthly = page.indexOf('plan="monthly"');
    const stack = page.indexOf("<PricingTestimonials");
    const included = page.indexOf("What you get");
    const derek = page.indexOf("<FounderCard");
    expect(page).toContain('import PricingTestimonials from "@/components/PricingTestimonials"');
    expect(monthly).toBeGreaterThan(-1);
    expect(derek).toBeGreaterThan(monthly);
    expect(stack).toBeGreaterThan(derek);
    expect(included).toBeGreaterThan(stack);

    expect(src("../app/snapshot/page.tsx")).not.toMatch(/PricingTestimonials|PRICING_TESTIMONIALS/);
    expect(src("../app/page.tsx")).not.toMatch(/PricingTestimonials|PRICING_TESTIMONIALS/);
    expect(src("../components/TestimonialWall.tsx")).not.toMatch(/PRICING_TESTIMONIALS/);
    expect(PRICING_TESTIMONIALS.map((t) => t.name)).toEqual([
      "Veronica",
      "Mike Ellison",
      "Katy",
      "Nafis",
    ]);
  });

  it("trial/cancel copy sits below FAQ, not on plan cards", () => {
    const page = src("../app/pricing/page.tsx");
    const faq = page.indexOf("<FaqGroups");
    const cancelBlurb = page.indexOf("your {PRICING.trialDays}-day free trial starts today");
    expect(faq).toBeGreaterThan(-1);
    expect(cancelBlurb).toBeGreaterThan(faq);
    expect(page).not.toMatch(/How the trial and cancel work/);
  });
});
