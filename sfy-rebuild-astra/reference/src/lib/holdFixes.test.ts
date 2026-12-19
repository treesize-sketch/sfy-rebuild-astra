import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { buildTodayBriefPrompt } from "./brief";
import {
  cardioNudge,
  cardioStatus,
  hiitProtocolFor,
  hiitSteps,
  LISS_SESSION,
  schedulingNoteFor,
  type CardioEntry,
} from "./cardioMaintenance";
import { dashFreeText, dayDuration, dayTitleForDisplay, warmupItemLabel } from "./dashFree";
import { buildEngineSession, listEngineDays } from "./engineSession";
import { buildSystemPrompt, type UserProfile } from "./gemini";
import { cardioFromWarmupCue, MOBILITY_SECTIONS, standardWarmupItems } from "./mobilityRoutine";
import { parseDay } from "./parseSession";
import { getProgramPosition, type BlockKey } from "./program";
import { listDays, sliceDay, sliceWeek } from "./sessionPlan";
import { actionConfirmation } from "./spotterActions";

// Critiquito's HOLD on PR #174 (2026-10-04): the workout header, the Workout
// tab day list, the Adjust button, the Warmup card, the Today cardio card and
// /longevity still showed dashes in the ad shots. Derek's .md and the
// done-state keys stay as authored; the fixes are display helpers and app copy.

const src = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const EM = "\u2014";
const EN = "\u2013";
const ARROW = "\u2192";
// Em dash, arrow, a spaced hyphen or a spaced en dash. Unspaced en-dash ranges
// ("3\u20135") are checked separately where the item says to spell them out.
const DASHY = /\u2014|\u2192|\s-\s|\s\u2013\s/;

describe("1. one day-title helper on every screen", () => {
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

  it("every Engine title and day label displays clean", () => {
    for (let wk = 1; wk <= 4; wk++) {
      listEngineDays(wk).forEach((d) => {
        expect(dayTitleForDisplay(d.label)).not.toMatch(DASHY);
        const s = buildEngineSession(wk, d.id);
        if (s) expect(dayTitleForDisplay(s.title)).not.toMatch(/\u2014|\u2192|^Session\s/i);
      });
    }
  });

  it("Today and the Workout tab day list both use it", () => {
    expect(src("../app/dashboard/page.tsx")).toContain("return dashFreeTitle(sessionDisplayTitle(t));");
    const browser = src("../components/WorkoutBrowser.tsx");
    expect(browser).toContain('<h3 className="font-extrabold text-base">{sessionDisplayTitle(d.label)}</h3>');
    expect(browser).toContain("Session {d.id + 1}{dayDuration(d.label) ?");
  });
});

describe("2. the Adjust button", () => {
  const workout = src("../app/workout/page.tsx");
  it("reads without a dash, before and after an adjustment", () => {
    expect(workout).toContain('"Adjust this session: sore, short on time, or missing gear"');
    expect(workout).toContain('"Something else to change? Adjust again. Your last change stays."');
    expect(workout).not.toContain(`Adjust this session ${EM}`);
    expect(workout).not.toContain(`Adjust again ${EM}`);
  });
  it("the sample preview banner reads without a dash", () => {
    // Split so this file carries no literal HTML entity.
    expect(workout).toContain("Sample preview.</span> Progress isn" + "&" + "apos;t saved.");
  });
  it("guards Spotter's adjust reasoning and hint at render", () => {
    expect(workout).toContain("{dashFreeText(adjInfo.reasoning)}");
    expect(workout).toContain("{dashFreeText(adjHint)}");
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

  it("applies only to warmup rows, never the cooldown", () => {
    const engine = src("../components/EngineSession.tsx");
    const uses = engine.match(/warmupItemLabel\(item\.label\)/g) ?? [];
    const guarded = engine.match(/seg\.id === "warmup" \? warmupItemLabel\(item\.label\) : item\.label/g) ?? [];
    expect(uses.length).toBe(3);
    expect(guarded.length).toBe(uses.length);
    expect(src("./cooldownRoutine.ts")).toContain("label: `${move.label} \u2014 ${target || move.target}`,");
  });
});

describe("4. the Today cardio card", () => {
  const MON = new Date(2026, 7, 3);
  const THU = new Date(2026, 7, 6);
  const SUN = new Date(2026, 7, 9);
  const lissOnly: CardioEntry[] = [{ kind: "hiit", date: "2026-08-03" }];

  it("button labels read Start and Do it without a dash", () => {
    const early = cardioNudge(cardioStatus({ block: "push", weekInBlock: 1, entries: [], now: MON }), "push")!;
    expect(early.cta).toBe("Start \u00b7 20 min");
    const late = cardioNudge(cardioStatus({ block: "push", weekInBlock: 1, entries: [], now: SUN }), "push")!;
    expect(late.cta).toBe("Do it \u00b7 20 min");
  });

  it("every state's title, text and button is dash-free", () => {
    for (const block of ["push", "pull", "drive", "balance"] as BlockKey[]) {
      for (const wk of [1, 2, 3, 4]) {
        for (const now of [MON, THU, SUN]) {
          for (const entries of [[], lissOnly]) {
            const n = cardioNudge(cardioStatus({ block, weekInBlock: wk, entries, now }), block);
            if (!n) continue;
            expect(`${n.title} | ${n.text} | ${n.cta}`).not.toMatch(DASHY);
          }
        }
      }
      expect(schedulingNoteFor(block) ?? "").not.toMatch(DASHY);
    }
  });

  it("the expanded protocol copy is dash-free, ranges spelled out", () => {
    for (const wk of [1, 2, 3, 4]) {
      const p = hiitProtocolFor(wk);
      for (const s of [p.name, p.prescription, p.why, p.modalityNote ?? ""]) {
        expect(s).not.toMatch(DASHY);
        expect(s).not.toContain(EN);
      }
    }
    expect(hiitProtocolFor(2).prescription).toBe("4 minutes hard (RPE 8 to 9), 3 minutes easy. 3 rounds.");
    expect(LISS_SESSION.prescription).toBe("30 to 45 minutes at a pace where you could hold a conversation.");
  });

  it("the card's own strings are dash-free", () => {
    const card = src("../components/CardioCard.tsx");
    for (const s of [
      "the whole cardio ask for the week. Nothing else needed.",
      "if you skip it, and you didn't.",
      "Undo: I tapped that by mistake",
      "Done? Log it",
      "Did it? Log it",
    ]) {
      expect(card).toContain(s);
    }
    const jsx = card.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l));
    expect(jsx.filter((l) => l.includes(EM))).toEqual([]);
    // The step list moved to cardioMaintenance.hiitSteps (wording sweep PR 3).
    for (let wk = 1; wk <= 4; wk++) {
      const steps = hiitSteps(hiitProtocolFor(wk));
      expect(steps).toContain("3 minutes box breathing: in 4, hold 4, out 4, hold 4.");
      expect(steps.filter((l) => l.includes(EM))).toEqual([]);
    }
  });
});

describe("5. /longevity", () => {
  const page = src("../app/longevity/page.tsx");
  const route = src("../app/api/youthspan/route.ts");

  it("the test list intro reads without a dash", () => {
    expect(page).toContain("Do what you can today. Even one is enough.");
    expect(page).not.toContain(`Do what you can today ${EM}`);
  });

  it("the score card guards generated and cached text at render", () => {
    for (const s of [
      "{dashFreeText(result.summary)}",
      "{dashFreeText(d.note)}",
      "{dashFreeText(result.topLever)}",
      "{dashFreeText(result.encouragement)}",
    ]) {
      expect(page).toContain(s);
    }
  });

  it("the fallback summary and top tip are dash-free", () => {
    expect(route).toContain('"A directional read from the markers you logged: motivational, not medical.');
    expect(route).toContain("`Spend 5 minutes a day on ${weakest.label.toLowerCase()}. It's your highest-leverage gain right now.`");
    const fallback = route.slice(route.indexOf("function fallbackYouthspan"), route.indexOf("export async function POST"));
    const strings = fallback.match(/"[^"\n]*"|`[^`\n]*`/g) ?? [];
    expect(strings.filter((s) => DASHY.test(s))).toEqual([]);
  });

  it("the AI prompt carries a no-dash rule", () => {
    expect(route).toContain(
      "- Punctuation in every text field: no em dashes, no en dashes, no spaced hyphens and no arrows. Use a period, comma or colon instead."
    );
  });
});

describe("soft items", () => {
  it("the French Press note reads naturally", () => {
    expect(dashFreeText(`2\u00d712${EN}15 @ RPE 7 (W1 tricep ${EM} fly runs W2/W4)`)).toBe(`2\u00d712${EN}15 @ RPE 7 (W1 tricep; fly runs W2/W4)`);
  });

  it("Spotter's chat prompt uses Youthspan wording", () => {
    const prompt = buildSystemPrompt(null, { weakestMarker: "Dead hang" });
    expect(prompt).toContain(
      "Use the Youthspan framing as the emotional anchor: the Youthspan Snapshot (the score as a whole) and its five Youthspan tests."
    );
    expect(prompt).toContain("Weakest Youthspan test: Dead hang.");
    expect(prompt).not.toContain('longevity/"life tests" framing');
    expect(prompt).not.toContain("Weakest longevity marker");
  });

  it("Spotter's Today prompt uses Youthspan wording", () => {
    const profile = { name: "Ada", primaryGoal: "balanced", timeTier: "efficient" } as unknown as UserProfile;
    const position = getProgramPosition(new Date(Date.now() - 7 * 86400000).toISOString(), new Date(), true);
    const prompt = buildTodayBriefPrompt({ profile, position, dayName: "Monday", recent: { totalCheckIns: 5, weakestMarker: "Balance" } });
    expect(prompt).toContain("Biggest Youthspan opportunity flagged (weakest Youthspan test): Balance.");
    expect(prompt).not.toContain("longevity opportunity");
  });

  it("Spotter's adjust and reset replies have no em dash", () => {
    for (const mode of ["pain", "time", "equipment"] as const) {
      expect(actionConfirmation({ name: "adjust_workout", mode, note: "knee" })).not.toContain(EM);
    }
    expect(actionConfirmation({ name: "reset_workout" })).toBe(
      "Done. I've put today's session back exactly the way it was authored, with none of the earlier changes."
    );
    expect(actionConfirmation({ name: "set_nutrition_level", level: 1, reason: "" } as Parameters<typeof actionConfirmation>[0])).not.toContain(EM);
  });

  it("the deterministic adjust replies have no em dash", () => {
    const strings = (file: string) =>
      (src(file).match(/(reasoning:|cue:|coachingCue:|return|=)\s*\n?\s*("[^"\n]*"|`[^`\n]*`)/g) ?? []).filter((s) => !s.includes("MODE"));
    for (const s of [
      "No worries. I've trimmed today's session",
      "minutes. That's the floor without cutting your main work",
      "Swap for ${orig.name}: same job, easier on you today.",
    ]) {
      expect(src("./adjust.ts")).toContain(s);
    }
    expect(src("./adjustFallback.ts")).toContain("Good news: everything in today's session already works");
    expect(src("../app/api/adjust/route.ts")).toContain("minutes. That's the floor without cutting your interval work");
    expect(strings("./adjustFallback.ts").filter((s) => s.includes(EM))).toEqual([]);
  });

  it("the 374px nav rule sizes tabs to their labels at 0.62rem, and the base tab rule stays flex 1 at 0.68rem", () => {
    const css = src("../app/globals.css");
    expect(css).toMatch(/@media \(max-width: 374px\) \{\s*\.sfy-tab \{\s*flex: 1 1 auto;\s*min-width: 0;\s*font-size: 0\.62rem;/);
    expect(css).toMatch(/\.sfy-tab \{\s*flex: 1;[\s\S]*?font-size: 0\.68rem;/);
  });
});
