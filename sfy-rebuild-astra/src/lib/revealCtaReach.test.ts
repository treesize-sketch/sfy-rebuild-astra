import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PRICING_TESTIMONIALS } from "../data/testimonials";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import PlanReveal from "../components/PlanReveal";
import { REVEAL_COPY, revealProof } from "./revealPolish";

// Campaign A funnel walk (2026-10-07), fix 2. On a 375 x 812 phone the
// reveal button sat at ~1,233 px of a 1,389 px page, under six block cards,
// with no proof near it. 4 of 7 visitors who saw the reveal never tapped it.
const PAGE = readFileSync(resolve(__dirname, "../app/onboarding/page.tsx"), "utf8");
const reveal = PAGE.slice(
  PAGE.indexOf("// ---------- PLAN REVEAL (shared finish for both paths) ----------"),
  PAGE.indexOf("// ---------- PLAN PAUSE")
);

describe("reveal button stays in reach", () => {
  it("pins the main button and its terms line to the bottom of the screen", () => {
    const start = reveal.indexOf('data-reveal-cta="sticky"');
    expect(start).toBeGreaterThan(-1);
    const bar = reveal.slice(reveal.lastIndexOf("<div", start), reveal.indexOf("</div>", start));
    expect(bar).toContain("sticky bottom-0");
    expect(bar).toContain("safe-area-inset-bottom");
    expect(bar).toContain("cta.label");
    expect(bar).toContain("{terms}");
    // One primary action: Other plans stays outside the bar.
    expect(bar).not.toContain("Other plans");
  });

  it("has exactly one main reveal button", () => {
    expect(reveal.match(/className="btn-gold w-full text-lg"/g)).toHaveLength(1);
  });

  it("keeps the reveal and auth funnel events wired", () => {
    expect(reveal).toContain('fireFunnelEvent("reveal_auth_open"');
    expect(PAGE).toContain('if (complete) fireFunnelEvent("reveal_viewed"');
  });
});

describe("proof line next to the Week 1 peek", () => {
  const html = renderToStaticMarkup(createElement(PlanReveal, { known: { name: "Ada" } }));

  it("renders right after the peek, before the first-move line", () => {
    const peek = html.indexOf('data-reveal-peek="day1"');
    const proof = html.indexOf('data-reveal-proof="quote"');
    expect(peek).toBeGreaterThan(-1);
    expect(proof).toBeGreaterThan(peek);
    const phase = html.indexOf('data-block="push"');
    expect(proof).toBeLessThan(phase);
    expect(phase).toBeLessThan(html.indexOf('data-reveal-body="first"'));
    const between = html.slice(proof, phase);
    expect(between).not.toContain("data-reveal-peek");
    expect(between).not.toContain("data-reveal-body");
  });

  it("is a word-for-word slice of Veronica's quote, already live on /pricing", () => {
    const proof = revealProof();
    const veronica = PRICING_TESTIMONIALS.find((t) => t.name === "Veronica");
    expect(proof).not.toBeNull();
    expect(veronica!.quote).toContain(proof!.quote.slice(1));
    expect(veronica!.quote.endsWith(proof!.quote.slice(1))).toBe(true);
    expect(proof!.label).toBe(veronica!.label);
  });

  it("has no em dash, no age range and never says AI", () => {
    for (const line of [revealProof()!.quote, REVEAL_COPY.showAllBlocks, REVEAL_COPY.hideBlocks]) {
      expect(line).not.toContain("—");
      expect(line).not.toMatch(/\b\d{2}\s*[-–]\s*\d{2}\b|\b\d{2}\+/);
      expect(line).not.toMatch(/\bAI\b/);
    }
  });

  it("the fold toggle points at the list it controls", () => {
    expect(html).toContain('id="reveal-blocks"');
    expect(html).toContain('aria-controls="reveal-blocks"');
  });
});
