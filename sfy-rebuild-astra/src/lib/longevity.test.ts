import { describe, it, expect } from "vitest";
import { LONGEVITY_TESTS } from "./longevityTests";
import { BLOCKS } from "./program";
import { CANON_LONGEVITY_TESTS } from "./canon";

// The app told members it had "six" longevity tests in ~10 places while shipping
// five — the first-visit note even listed five right under the word "Six"
// (2026-07-26 beta test). Losing trust over arithmetic is a silly way to lose it.
describe("longevity test count is stated honestly", () => {
  const NUMBER_WORDS: Record<number, string> = { 4: "four", 5: "five", 6: "six", 7: "seven" };
  const word = NUMBER_WORDS[LONGEVITY_TESTS.length];

  it("has a count we have a word for", () => {
    expect(word, `no word mapped for ${LONGEVITY_TESTS.length} tests`).toBeTruthy();
  });

  it("the canon lists exactly as many numbered tests as we ship", () => {
    const numbered = (CANON_LONGEVITY_TESTS.match(/^\d+\.\s/gm) || []).length;
    expect(numbered).toBe(LONGEVITY_TESTS.length);
  });

  it("block copy never states the wrong number of tests", () => {
    const wrong = Object.entries(NUMBER_WORDS)
      .filter(([n]) => Number(n) !== LONGEVITY_TESTS.length)
      .map(([, w]) => w);
    for (const b of BLOCKS) {
      for (const w of wrong) {
        expect(b.why.toLowerCase(), `${b.key}.why says "${w}" tests`).not.toMatch(
          new RegExp(`\\b${w}\\b[^.]*\\b(life tests|longevity tests|tests)\\b`)
        );
      }
    }
  });

  it("every test has a protocol and a stated 'excellent' target", () => {
    for (const t of LONGEVITY_TESTS) {
      expect(t.protocol.length, `${t.key} protocol`).toBeGreaterThan(10);
      expect(t.excellent, `${t.key} excellent`).toBeTruthy();
      expect(["higher", "lower"]).toContain(t.better);
    }
  });

  it("the dead hang offers a no-bar alternative — it's the app's first ask", () => {
    const hang = LONGEVITY_TESTS.find((t) => t.key === "deadHangSeconds");
    expect(hang?.noGearAlt?.needs).toBe("bar");
    expect(hang?.noGearAlt?.text || "").toMatch(/farmer hold/i);
  });
});
