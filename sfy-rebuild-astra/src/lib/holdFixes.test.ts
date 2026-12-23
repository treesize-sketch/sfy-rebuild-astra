import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { dashFreeText, dayDuration, dayTitleForDisplay, warmupItemLabel } from "./dashFree";
import { buildEngineSession, listEngineDays } from "./engineSession";
import { standardWarmupItems, cardioFromWarmupCue, MOBILITY_SECTIONS } from "./mobilityRoutine";
import { parseDay } from "./parseSession";
import { listDays, sliceDay, sliceWeek } from "./sessionPlan";

const EM = "\u2014";
const EN = "\u2013";
const ARROW = "\u2192";
// Em dash, arrow, a spaced hyphen or a spaced en dash. Unspaced en-dash ranges
// ("3\u20135") are checked separately where the item says to spell them out.
const DASHY = /\u2014|\u2192|\s-\s|\s\u2013\s/;

describe("day titles from authored markdown", () => {
  it("every Engine title and day label displays clean", () => {
    for (let wk = 1; wk <= 4; wk++) {
      listEngineDays(wk).forEach((d) => {
        expect(dayTitleForDisplay(d.label)).not.toMatch(DASHY);
        const s = buildEngineSession(wk, d.id);
        if (s) expect(dayTitleForDisplay(s.title)).not.toMatch(/\u2014|\u2192|^Session\s/i);
      });
    }
  });

  it("reads Derek's headings without dashes, minutes or markdown", () => {
    expect(dayTitleForDisplay(`Monday ${EM} Lower Body`)).toBe("Monday: Lower Body");
    expect(dayTitleForDisplay(`Session A ${EM} Total Body + Tempo Intervals (Foundation)`)).toBe(
      "Total Body + Tempo Intervals (Foundation)"
    );
    expect(dayTitleForDisplay(`Monday ${EM} Session A ${EM} Total Body + Norwegian 4\u00d74 (Build) \u00b7 ~57 min`)).toBe(
      "Monday: Total Body + Norwegian 4\u00d74 (Build)"
    );
    expect(dayTitleForDisplay(`Upper 1 ${EM} Bench-led (sample)`)).toBe("Upper 1: Bench-led (sample)");
    expect(dayTitleForDisplay(`Monday ${EM} Lower Body \u00b7 45 min`)).toBe("Monday: Lower Body");
  });

  it("collapses a second colon", () => {
    expect(dayTitleForDisplay(`Monday ${EM} Full Body A: Deadlift Emphasis \u00b7 44 min`)).toBe(
      "Monday: Full Body A, Deadlift Emphasis"
    );
    expect(dayTitleForDisplay(`Saturday ${EM} PR: Walking Lunge (peak) | 2nd BALLISTIC EXPOSURE (~59 min)`)).toBe(
      "Saturday: Walking Lunge PR (peak), 2nd BALLISTIC EXPOSURE"
    );
  });

  it("strips literal markdown asterisks", () => {
    expect(dayTitleForDisplay(`Saturday ${EM} Lower 2 (Pin) ${EM} **MAX EFFORT**`)).toBe("Saturday: Lower 2 (Pin), MAX EFFORT");
    expect(dayTitleForDisplay(`Friday ${EM} Integration \u00b7 *triceps week*`)).toBe("Friday: Integration \u00b7 triceps week");
  });

  it("handles the assessment SESSION and the WEEK headings", () => {
    expect(dayTitleForDisplay(`SESSION 3 (Friday) ${EM} "Day 3: Benchmark + Your Plan"`)).toBe("Friday: Benchmark + Your Plan");
    expect(dayTitleForDisplay(`WEEK 18 ${EM} MONDAY (PR: Bulgarian Split Squat | Snatch Day)`)).toBe(
      "Monday (Bulgarian Split Squat PR, Snatch Day)"
    );
  });

  it("drops the Push Optimal W1 minutes and renders the Block Finisher without the arrow", () => {
    expect(dayTitleForDisplay(`Monday ${EM} Upper 1 (Bench-led) \u00b7 ~ 58 min`)).toBe("Monday: Upper 1 (Bench-led)");
    expect(dayTitleForDisplay(`Saturday ${EM} Lower 2 (Squat-led \u00b7 Pin) \u00b7 ~ 56 min \u00b7 *(lightest day)*`)).toBe(
      "Saturday: Lower 2 (Squat-led \u00b7 Pin, lightest day)"
    );
    expect(dayTitleForDisplay(`Friday ${EM} Full Body (Block Finisher ${ARROW} into Engine) \u00b7 36 min`)).toBe(
      "Friday: Full Body (Block Finisher, into Engine)"
    );
  });

  it("keeps the minutes for the small Session N line", () => {
    expect(dayDuration(`Monday ${EM} Lower Body \u00b7 45 min`)).toBe("45 min");
    expect(dayDuration(`Monday ${EM} Upper 1 (Bench-led) \u00b7 ~ 58 min`)).toBe("~58 min");
    expect(dayDuration(`Monday ${EM} PR: Step-Down (~60 min)`)).toBe("~60 min");
    expect(dayDuration(`Monday ${EM} Lower Body`)).toBeNull();
  });

  it("every day label and parsed title in BLOCK_SOURCES displays clean", () => {
    const bad: string[] = [];
    let checked = 0;
    for (const [key, text] of Object.entries(BLOCK_SOURCES)) {
      const seen = new Set<string>();
      for (let w = 0; w <= 24; w++) {
        const wt = sliceWeek(text, w);
        if (!wt || seen.has(wt)) continue;
        seen.add(wt);
        for (const d of listDays(wt)) {
          for (const raw of [d.label, parseDay(sliceDay(wt, d.id)).title]) {
            if (!raw) continue;
            checked++;
            const shown = dayTitleForDisplay(raw);
            if (DASHY.test(shown) || /\*|\d+\s*min\b|::|:[^()]*:/.test(shown)) bad.push(`${key} W${w}: ${shown}`);
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(200);
    expect(bad).toEqual([]);
  });
});

describe("display-only punctuation", () => {
  it("the French Press note reads naturally", () => {
    expect(dashFreeText(`2\u00d712${EN}15 @ RPE 7 (W1 tricep ${EM} fly runs W2/W4)`)).toBe(`2\u00d712${EN}15 @ RPE 7 (W1 tricep; fly runs W2/W4)`);
  });
});

describe("3. the Warmup card", () => {
  it("shows each row without a dash and spells out the range", () => {
    expect(warmupItemLabel(`Easy cardio ${EM} 3${EN}5 min (bike, row, or jog)`)).toBe("Easy cardio: 3 to 5 min (bike, row, or jog)");
    expect(warmupItemLabel(`Cat/Cow ${EM} spine & scapula`)).toBe("Cat/Cow: spine & scapula");
    expect(warmupItemLabel(`Shin box ${EM} hip rotation`)).toBe("Shin box: hip rotation");
    expect(warmupItemLabel(`Fish-Eyed Baby ${EM} thoracic rotation`)).toBe("Fish-Eyed Baby: thoracic rotation");
    expect(warmupItemLabel(cardioFromWarmupCue("10 min: bike/row, band pull-aparts")!)).toBe("Easy cardio: 10 min, bike/row");
    expect(warmupItemLabel(`Bike ${EM} 5 min, RPE 4`)).toBe("Bike: 5 min, RPE 4");
    expect(warmupItemLabel("Neck mobility")).toBe("Neck mobility");
  });

  it("every default warmup row displays clean", () => {
    for (const it of standardWarmupItems()) {
      const shown = warmupItemLabel(it.label);
      expect(shown).not.toMatch(DASHY);
      expect(shown).not.toContain(EN);
    }
  });

  it("leaves the stored labels alone (they are the done-state keys)", () => {
    expect(MOBILITY_SECTIONS.find((s) => s.slug === "cat-cow")!.label).toBe(`Cat/Cow ${EM} spine & scapula`);
    expect(standardWarmupItems()[0].label).toBe(`Easy cardio ${EM} 3${EN}5 min (bike, row, or jog)`);
  });
});

it("the 374px nav rule sizes tabs to their labels at 0.62rem", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  expect(css).toMatch(/@media \(max-width: 374px\) \{\s*\.sfy-tab \{ font-size: 0\.62rem; \}/);
  expect(css).toMatch(/\.sfy-tabbar \{ display:flex; column-gap:2px;/);
});
