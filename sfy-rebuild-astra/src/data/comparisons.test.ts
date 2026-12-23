import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRICING } from "../lib/site";
import { COMPARISONS, SFY_PRICE } from "./comparisons";

describe("comparison SFY prices", () => {
  it("Price rows read PRICING and do not keep $29 or $249", () => {
    expect(SFY_PRICE).toBe(
      `$${PRICING.monthly}/month, $${PRICING.annual}/year, or a $${PRICING.pass} Program Pass`,
    );
    expect(SFY_PRICE).toBe("$19/month, $159/year, or a $99 Program Pass");
    expect(SFY_PRICE).not.toMatch(/\$29|\$249|29\/mo|249\/yr/);

    const prices = COMPARISONS.flatMap((c) => c.rows.filter((r) => r.attribute === "Price"));
    expect(prices.map((r) => r.sfy)).toEqual([SFY_PRICE, SFY_PRICE, SFY_PRICE]);
    for (const row of prices) {
      expect(row.sfy).toBe(SFY_PRICE);
      expect(row.sfy).not.toMatch(/\$29|\$249/);
    }

    const src = readFileSync(new URL("./comparisons.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/\$29|\$249|29\/mo|249\/yr/);

    const llms = readFileSync(new URL("../../public/llms.txt", import.meta.url), "utf8");
    expect(llms).not.toMatch(/\$29|\$249|29\/mo|249\/yr/);
    expect(llms).toContain(`$${PRICING.monthly}/month`);
    expect(llms).toContain(`$${PRICING.annual}/year`);
    expect(llms).toContain(`$${PRICING.pass} one-time Program Pass`);
    expect(llms).toContain("Youthspan testing");
    expect(llms).not.toContain("youthspan testing");
  });

  it("does not describe the Program Pass as having a trial", () => {
    const free =
      "Youthspan Snapshot, free with no account; then 7 days free with a card on monthly or annual";
    const freeRows = COMPARISONS.flatMap((c) => c.rows.filter((r) => r.attribute === "Free option"));
    expect(freeRows.map((r) => r.sfy)).toEqual([free, free, free, free]);

    const vora = COMPARISONS.find((c) => c.slug === "vora");
    const tryFree = vora?.faq.find((f) => f.q === "Can I try SFY Coach without giving a card?");
    expect(tryFree?.a).toBe(
      `Yes. The Youthspan Snapshot is free, takes about five minutes and needs no account. It gives you a real Youthspan score from five tests. Monthly and annual then start with 7 days free and do ask for a card; cancel during those 7 days and you won't be charged. The $${PRICING.pass} Program Pass is one payment, with no trial.`,
    );

    const younger = COMPARISONS.find((c) => c.slug === "younger");
    const trust = younger?.faq.find((f) => f.q.startsWith("Younger has testimonials"));
    expect(trust?.a).toContain("Monthly and annual include 7 days free with a card after that.");
    expect(trust?.a).toContain("The Program Pass is one payment, with no trial.");
    expect(trust?.a).not.toContain("seven days");

    const visitor = COMPARISONS.flatMap((c) => [
      c.metaDescription,
      c.pickSfyIf,
      ...c.rows.map((r) => r.sfy),
      ...c.faq.flatMap((f) => [f.q, f.a]),
    ]);
    for (const text of visitor) {
      for (const sentence of text.split(/(?<=[.!])/)) {
        if (!/program pass/i.test(sentence)) continue;
        expect(sentence).not.toMatch(/days free|free trial|7-day/i);
        if (/\btrial\b/i.test(sentence)) expect(sentence).toMatch(/no trial/i);
      }
    }

    const src = readFileSync(new URL("./comparisons.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/program itself is a 7-day free trial/);
    const faqBlock = readFileSync(new URL("../components/FaqBlock.tsx", import.meta.url), "utf8");
    expect(faqBlock).toContain("text: f.a");
    expect(faqBlock).toContain("{f.a}");
  });
});
