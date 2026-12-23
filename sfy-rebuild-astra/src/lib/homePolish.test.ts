import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { HOME_LIST_BODY, HOME_YOUTHSPAN_CLOSE, HOME_YOUTHSPAN_LEAD } from "./homeCopy";
import { FOUNDER, HOME_PROOF_LINE } from "./site";

const src = (rel: string) => readFileSync(resolve(__dirname, rel), "utf8");

describe("home polish 2026-09-19 (Marcella sequential snapshots)", () => {
  it("phone tell: proof line, fit strip, nutrition intro, software cluster, decade H2, honesty are gone", () => {
    const page = src("../app/page.tsx");
    const youth = src("../components/YouthspanSection.tsx");
    const wall = src("../components/TestimonialWall.tsx");
    const proof = src("../components/QuantityProof.tsx");

    expect(page).not.toContain("HOME_PROOF_LINE");
    expect(page).not.toContain("<QuantityProof");
    expect(page).not.toContain("<FitStrip");
    expect(page).not.toContain("HOME_FIT_");
    expect(page).not.toContain("HOME_NUTRITION_LEAD");
    expect(page).not.toContain("HOME_DAILY_FIVE");
    expect(page).toContain("{HOME_NUTRITION_CLOSE}");
    expect(page).toContain("founder-plant-based");
    expect(page).not.toContain("HOME_SOFTWARE_VS_PERSON");
    expect(page).not.toContain("faq#software-vs-human");
    expect(page).not.toContain("HOME_PROOF_HEADING");
    expect(page).not.toContain("home-proof-heading");
    expect(page).not.toMatch(/Some of these people have trained with Derek/);

    expect(proof).not.toContain("HOME_PROOF_LINE");
    expect(wall).not.toContain("HOME_PROOF_SUB");
    expect(wall).not.toMatch(/No press logos/);

    expect(youth).not.toContain("YOUTHSPAN_LIFE_LABELS");
    expect(youth).not.toMatch(/Stand on one foot to put on a shoe/);
    expect(youth).toContain("SNAPSHOT_HANDOFF");
    expect(youth).toContain("SNAPSHOT_JOURNEY_STEPS");
    expect(youth).toContain("Your Youthspan");
    expect(youth).toContain("outOf100");
    expect(youth).toContain("HOME_YOUTHSPAN_CLOSE");
    expect(youth).not.toMatch(/Week 22 you take the same (five|two) tests/);
    expect(page).not.toContain("HOME_CLOSE_SNAPSHOT");
    expect(page.slice(page.indexOf("home-close-heading"))).not.toContain("/snapshot");
    expect(page.slice(page.indexOf("home-close-heading"))).toContain("{HOME_SEE_PLANS}");
    expect(page.slice(page.indexOf("home-close-heading"))).toContain("{HOME_FAQ_LINK}");
  });

  it("pins the two new authored strings and left-aligned body in the list cluster", () => {
    expect(HOME_YOUTHSPAN_LEAD).toBe(
      "Your Youthspan Snapshot gives you a number on day one. Five life tests, not gym tests, that decide how the next 20 years actually go.",
    );
    expect(HOME_YOUTHSPAN_CLOSE).toBe(
      "Every 22 weeks, you retest. That number moving is the whole point.",
    );
    expect(HOME_LIST_BODY).toBe(
      "Strength. Muscle. Power. Conditioning. Balance. Mobility. All six facets of functional training appear in the program automatically. None of them is your job to figure out or schedule.",
    );
    expect(HOME_PROOF_LINE).toBe(
      "Strength, power, balance, conditioning, in the right order over 22 weeks. Already planned. You just show up.",
    );

    const page = src("../app/page.tsx");
    const listBlock = page.slice(page.indexOf("{HOME_LIST_HEADING}"), page.indexOf("{HOME_ADAPTATION}"));
    expect(listBlock).toContain("text-left");
    expect(listBlock).toContain("text-base");
    expect(page).toContain('layout="stack"');
    expect(src("../components/FounderCard.tsx")).toContain('layout?: "row" | "stack"');
    expect(src("../components/FounderCard.tsx")).toContain("objectPosition: \"center\"");
    // The headshot follow-up left `*/}` on a JS comment and Vercel failed parse.
    expect(src("../components/FounderCard.tsx")).not.toMatch(/\*\/\}/);
    expect(FOUNDER.photo).toBe("/founder-120.jpg");
    expect(existsSync(resolve(__dirname, "../../public/founder.jpg"))).toBe(true);
    expect(existsSync(resolve(__dirname, "../../public/founder-120.jpg"))).toBe(true);
    expect(existsSync(resolve(__dirname, "../../public/founder-240.jpg"))).toBe(true);
  });

  it("uses one home-section rhythm instead of stacked mt-16/mt-20 wrappers", () => {
    const page = src("../app/page.tsx");
    const preview = src("../components/AppPreview.tsx");
    const youth = src("../components/YouthspanSection.tsx");
    const css = src("../app/globals.css");

    expect(css).toContain(".home-section {");
    expect(css).toContain(".home-hero {");
    expect(css).toContain(".home-content {");
    expect(preview).toContain("home-section");
    expect(preview).not.toMatch(/mt-12 mb-12/);
    expect(youth).toContain("home-section");
    expect(page).toContain("home-hero");
    expect(page).toContain("home-content");
    expect(page).not.toMatch(/className="home-section max-w-4xl"/);
    expect(page).not.toMatch(/mt-16 w-full flex justify-center/);
    expect(page).not.toMatch(/className="mt-20 /);
  });
});
