import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const src = (rel: string) => readFileSync(resolve(__dirname, rel), "utf8");

function first(haystack: string, needle: string): number {
  const i = haystack.indexOf(needle);
  expect(i, `missing ${JSON.stringify(needle)}`).toBeGreaterThan(-1);
  return i;
}

describe("home blueprint §7 structure", () => {
  it("page source is hero → screens → nutrition → Youthspan → value → proof → close", () => {
    const page = src("../app/page.tsx");

    const hero = first(page, "{HEADLINE}");
    const screens = first(page, "<AppPreview");
    const nutrition = first(page, "id=\"home-nutrition-heading\"");
    const youthspan = first(page, "<YouthspanSection");
    const pillars = first(page, "id=\"home-pillars-heading\"");
    const list = first(page, "{HOME_LIST_HEADING}");
    const adaptation = first(page, "{HOME_ADAPTATION}");
    const founder = first(page, "<FounderCard");
    const quotes = first(page, "<TestimonialWall");
    const credentials = first(page, "<TrustStrip");
    const close = first(page, "id=\"home-close-heading\"");

    expect(screens).toBeGreaterThan(hero);
    expect(nutrition).toBeGreaterThan(screens);
    expect(youthspan).toBeGreaterThan(nutrition);
    expect(pillars).toBeGreaterThan(youthspan);
    expect(list).toBeGreaterThan(pillars);
    expect(adaptation).toBeGreaterThan(list);
    expect(founder).toBeGreaterThan(adaptation);
    expect(quotes).toBeGreaterThan(founder);
    expect(credentials).toBeGreaterThan(quotes);
    expect(close).toBeGreaterThan(credentials);

    expect(page).not.toMatch(/<FitStrip/);
    expect(page).not.toMatch(/QuantityProof/);
    expect(page).not.toMatch(/HOME_SOFTWARE_VS_PERSON/);
    expect(page).not.toMatch(/HOME_NUTRITION_LEAD/);
    expect(page).not.toMatch(/HOME_DAILY_FIVE/);
    expect(page).toContain("{HOME_NUTRITION_CLOSE}");
    expect(page).toContain("founder-plant-based");
    expect(page).not.toMatch(/HOME_PROOF_HEADING/);
    expect(page).not.toMatch(/home-proof-heading/);
    expect(page).toContain("justify-start");
    expect(page).toContain("showHeading={false}");
    expect(page).toContain('layout="stack"');
  });

  it("section H2s are left-aligned and each block has at most one gold button", () => {
    const page = src("../app/page.tsx");
    const preview = src("../components/AppPreview.tsx");
    const youth = src("../components/YouthspanSection.tsx");

    for (const heading of [
      "home-nutrition-heading",
      "home-pillars-heading",
      "home-close-heading",
    ]) {
      const start = page.indexOf(`id="${heading}"`);
      expect(start).toBeGreaterThan(-1);
      const tag = page.slice(start, page.indexOf(">", start) + 1);
      expect(tag).not.toContain("text-center");
    }

    const screensH2 = preview.slice(
      preview.indexOf('id="home-screens-heading"'),
      preview.indexOf(">", preview.indexOf('id="home-screens-heading"')) + 1,
    );
    expect(screensH2).not.toContain("text-center");
    expect(preview).toContain('id="home-screens-heading"');

    const youthH2 = youth.slice(
      youth.indexOf('id="youthspan-heading"'),
      youth.indexOf(">", youth.indexOf('id="youthspan-heading"')) + 1,
    );
    expect(youthH2).not.toContain("text-center");
    expect(youth).toContain('id="youthspan-heading"');

    const heroCluster = page.slice(page.indexOf("{HEADLINE}"), page.indexOf("<AppPreview"));
    // Signed-in dashboard swap and signed-out trial share the same gold class;
    // only one of those branches renders.
    expect(heroCluster.match(/btn-gold/g)?.length).toBe(2);
    expect(heroCluster).toContain("Go to Dashboard");
    expect(heroCluster).toContain("{HOME_TRIAL_CTA}");

    const closeCluster = page.slice(page.indexOf("home-close-heading"));
    expect(closeCluster.match(/btn-gold/g)?.length).toBe(1);

    const mid = page.slice(page.indexOf("<AppPreview"), page.indexOf("home-close-heading"));
    expect(mid).not.toMatch(/btn-gold/);
  });

  it("hero stays centered; after-hero H2s and body share one left column", () => {
    const page = src("../app/page.tsx");
    const preview = src("../components/AppPreview.tsx");
    const youth = src("../components/YouthspanSection.tsx");
    const trust = src("../components/TrustStrip.tsx");
    const css = src("../app/globals.css");

    const rootTag = page.slice(
      page.indexOf('<div className="min-h-screen'),
      page.indexOf(">", page.indexOf('<div className="min-h-screen')) + 1,
    );
    expect(rootTag).not.toContain("text-center");
    expect(page).toContain("home-hero");
    expect(page).toContain("home-content");

    const hero = page.slice(page.indexOf("home-hero"), page.indexOf("home-content"));
    expect(hero).toContain("text-center");
    expect(hero).toContain("{HEADLINE}");
    expect(hero).toContain("{HOME_SUBLINE}");
    expect(hero).toContain("{HOME_TRIAL_CTA}");
    expect(hero).toContain("{HOME_SNAPSHOT_FALLBACK}");

    const afterHero = page.slice(page.indexOf("home-content"));
    expect(afterHero).not.toMatch(/home-section[^\n]*text-center/);
    expect(afterHero).not.toMatch(/HOME_LIST_HEADING\}[^<]*text-center/);
    expect(afterHero).not.toMatch(/mx-auto/);

    const screensH2 = preview.slice(
      preview.indexOf('id="home-screens-heading"'),
      preview.indexOf(">", preview.indexOf('id="home-screens-heading"')) + 1,
    );
    expect(screensH2).not.toContain("text-center");
    expect(preview).not.toMatch(/home-section-body[^\n]*mx-auto/);

    const youthLead = youth.slice(
      youth.indexOf("{HOME_YOUTHSPAN_LEAD}") - 180,
      youth.indexOf("{HOME_YOUTHSPAN_LEAD}"),
    );
    expect(youthLead).not.toMatch(/mx-auto/);
    expect(youthLead).not.toMatch(/text-center/);

    const youthClose = youth.slice(
      youth.indexOf("{HOME_YOUTHSPAN_CLOSE}") - 180,
      youth.indexOf("{HOME_YOUTHSPAN_CLOSE}"),
    );
    expect(youthClose).not.toMatch(/mx-auto/);
    expect(youthClose).not.toMatch(/text-center/);

    expect(trust).toContain("text-left");
    expect(trust).not.toContain("text-center");

    expect(css).toContain(".home-hero {");
    expect(css).toContain(".home-content {");
    expect(css).toMatch(/\.home-section \{[\s\S]*?text-align: left;/);
  });

  it("phone screens stack with captions; no md:hidden twin", () => {
    const preview = src("../components/AppPreview.tsx");
    expect(preview).toContain("flex flex-col items-center md:flex-row");
    expect(preview).toContain("figcaption");
    expect(preview).toContain("HOME_SCREEN_CAPTIONS");
    expect(preview).not.toMatch(/md:hidden/);
    expect(preview).not.toMatch(/overflowX:\s*"auto"/);
  });
});
