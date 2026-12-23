import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  HEADLINE,
  HOME_DESCRIPTION,
  HOME_PROOF_LINE,
  HOME_SNAPSHOT_FALLBACK,
  HOME_SUBLINE,
  HOME_TITLE,
  HOME_TRIAL_CTA,
  HOME_TRIAL_PRICE_LINE,
  PRICING,
} from "./site";

const src = (rel: string) => readFileSync(resolve(__dirname, rel), "utf8");

// Blueprint 2026-09-19 §8, applied to the strings this PR ships.
const BANNED =
  /\b45\b|\b65\b|\bage\b|aging|older|senior|midlife|decline|goes first|\blose\b|how old|—|!|\bAI\b|Gemini|PR detection|periodization|supplement|\bmacro/i;

describe("home PR1 copy (hero + meta)", () => {
  const shipped = [
    HEADLINE,
    HOME_TITLE,
    HOME_DESCRIPTION,
    HOME_SUBLINE,
    HOME_PROOF_LINE,
    HOME_TRIAL_CTA,
    HOME_TRIAL_PRICE_LINE,
    HOME_SNAPSHOT_FALLBACK,
  ];

  it("pins Marcella's 2026-09-19 locked hero + meta strings verbatim", () => {
    expect(HEADLINE).toBe("Your strongest decade hasn't happened yet.");
    expect(HOME_SUBLINE).toBe(
      "Get strong enough for the next 20 years, on a plan that bends around bad sleep, sore shoulders and short days.",
    );
    expect(HOME_PROOF_LINE).toBe(
      "Strength, power, balance, conditioning, in the right order over 22 weeks. Already planned. You just show up.",
    );
    expect(HOME_TRIAL_CTA).toBe("Start the 7-day free trial");
    expect(HOME_TRIAL_CTA).not.toMatch(/→|»/);
    expect(HOME_TRIAL_PRICE_LINE).toBe(
      "$19/mo after. Cancel during the trial and you pay nothing.",
    );
    expect(PRICING.monthly).toBe(19);
    expect(HOME_TRIAL_PRICE_LINE).toBe(
      `$${PRICING.monthly}/mo after. Cancel during the trial and you pay nothing.`,
    );
    expect(HOME_SNAPSHOT_FALLBACK).toBe(
      "Not sure yet? Take the free Youthspan Snapshot. 5 minutes, no account.",
    );
    expect(HOME_TITLE).toBe(
      "SFY Coach · Strength training for your next 20 years, adjusted daily",
    );
    expect(HOME_DESCRIPTION).toBe(
      "A 22-week strength and longevity program with the planning done for you: strength, power, conditioning and balance in the right order, adjusted daily to your time and gear. Written by one trainer over 20 years. 7-day free trial.",
    );
  });

  it("§8 audit: zero banned age/jargon/em-dash/exclamation on shipped strings", () => {
    for (const s of shipped) {
      expect(s, JSON.stringify(s)).not.toMatch(BANNED);
    }
  });

  it("hero is one gold trial button plus a Snapshot text link; meta reads the same strings", () => {
    const page = src("../app/page.tsx");
    const layout = src("../app/layout.tsx");
    const proof = src("../components/QuantityProof.tsx");

    expect(page).toContain("{HOME_TRIAL_CTA}");
    expect(page).toContain("{HOME_TRIAL_PRICE_LINE}");
    expect(page).toContain("{HOME_SNAPSHOT_FALLBACK}");
    expect(page).toContain('href="/onboarding"');
    expect(page).toContain('href="/snapshot"');
    expect(page).not.toMatch(/Take the Youthspan Snapshot →/);
    expect(page).not.toMatch(/className="btn-gold[^"]*"[^>]*>\s*\{HOME_SNAPSHOT_FALLBACK\}/);
    expect(page).not.toContain("HOME_PROOF_LINE");
    expect(page).not.toContain("<QuantityProof");

    const trialBtn = page.indexOf("{HOME_TRIAL_CTA}");
    const snapshotLink = page.indexOf("{HOME_SNAPSHOT_FALLBACK}");
    const goldBeforeTrial = page.lastIndexOf("btn-gold", trialBtn);
    const goldBeforeSnapshot = page.lastIndexOf("btn-gold", snapshotLink);
    expect(trialBtn).toBeGreaterThan(-1);
    expect(snapshotLink).toBeGreaterThan(trialBtn);
    expect(goldBeforeTrial).toBeGreaterThan(-1);
    // Snapshot must not sit on the same gold button as the trial CTA.
    expect(goldBeforeSnapshot).toBe(goldBeforeTrial);

    expect(layout).toContain("HOME_TITLE");
    expect(layout).toContain("HOME_DESCRIPTION");
    expect(layout).not.toMatch(/Adults 45/);
    expect(proof).not.toContain("HOME_PROOF_LINE");
    expect(proof).not.toContain("homeProofLine");
  });
});
