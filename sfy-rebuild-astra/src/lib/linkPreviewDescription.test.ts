import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { FAQ_GROUPS, PRICING_FAQ } from "../data/faq";
import { COMPARISONS } from "../data/comparisons";
import { CATEGORY_LINE, LINK_PREVIEW_DESCRIPTION } from "./site";

const src = (rel: string) => readFileSync(resolve(__dirname, rel), "utf8");

// Marcella, 2026-10-03: age is never a gate. Rejects "45–65", "45-65",
// "45 to 65", and "adults 45" (any case). Reuse this one regex.
const AGE_GATE = /adults 45\b|45(?:[–-]65| to 65)/i;

describe("link preview description", () => {
  it("pins the age-free share-card sentence verbatim", () => {
    expect(LINK_PREVIEW_DESCRIPTION).toBe(
      "Strength, balance and grip training that adjusts to your day. Five home tests, one score, your plan.",
    );
    expect(LINK_PREVIEW_DESCRIPTION).not.toMatch(AGE_GATE);
  });

  it("paints that sentence on the default Open Graph card", () => {
    const og = src("../app/api/og/route.tsx");
    expect(og).toContain("{LINK_PREVIEW_DESCRIPTION}");
    expect(og).not.toMatch(AGE_GATE);
    expect(og).not.toMatch(/stay independent for/);
  });

  it("keeps the age band out of metadata descriptions that used to name it", () => {
    const faq = src("../app/faq/page.tsx");
    const layout = src("../app/layout.tsx");
    expect(faq).not.toMatch(AGE_GATE);
    expect(layout).not.toMatch(AGE_GATE);
    for (const c of COMPARISONS) {
      expect(c.metaDescription, c.slug).not.toMatch(AGE_GATE);
    }
  });

  it("rejects the audience age-band shapes", () => {
    for (const sample of ["45–65", "45-65", "45 to 65", "adults 45", "Adults 45–65", "adults roughly 45 to 65"]) {
      expect(sample).toMatch(AGE_GATE);
    }
  });

  it("keeps the age band out of the category line, FAQ answers, comparison rows, and llms.txt", () => {
    expect(CATEGORY_LINE).toBe(
      "Strength, balance and grip training for adults who want to stay capable and independent for decades — plant-based, measured by a Youthspan score you retest at Week 22.",
    );
    expect(CATEGORY_LINE).not.toMatch(AGE_GATE);

    for (const item of [...FAQ_GROUPS.flatMap((g) => g.items), ...PRICING_FAQ]) {
      expect(item.a, item.q).not.toMatch(AGE_GATE);
    }

    for (const c of COMPARISONS) {
      for (const row of c.rows) {
        expect(row.sfy, `${c.slug} ${row.attribute}`).not.toMatch(AGE_GATE);
        expect(row.them, `${c.slug} ${row.attribute}`).not.toMatch(AGE_GATE);
      }
      for (const item of c.faq) {
        expect(item.a, `${c.slug} ${item.q}`).not.toMatch(AGE_GATE);
      }
    }

    const llms = src("../../public/llms.txt").replace(/^>\s?/gm, " ").replace(/\s+/g, " ");
    expect(llms).not.toMatch(AGE_GATE);
    expect(llms).toContain(
      "A 22-week strength, balance and grip program for adults who want to stay capable and independent for decades — plant-based, measured by a Youthspan score you retest at Week 22.",
    );

    const about = src("../app/about/page.tsx");
    expect(about).toContain("give you a Youthspan score");
    expect(about).not.toContain("a youthspan score");
    expect(about).toContain("mostly clients in their 50s–70s");
  });
});
