import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { dashFreeText, dashFreeTitle, dayTitleForDisplay, withDayListWeekday } from "./dashFree";
import { buildEngineSession, listEngineDays } from "./engineSession";
import { HOME_YOUTHSPAN_LEAD } from "./homeCopy";
import { consistencyTip } from "./todayChrome";
import { parseDay } from "./parseSession";
import { listDays, sliceDay, sliceWeek } from "./sessionPlan";

// Follow-up to PR #174 (Critiquito's soft items, plus the reps box and nav gap
// from the 2026-10-04 v2 ad shots). Derek's .md, the quote of the day and the
// YOUTHSPAN empty-stat placeholder stay as they are.

// Normalise line endings: a Windows checkout (core.autocrlf) stores sources with
// CRLF, and the CSS-order check below searches for an exact "{\n" sequence.
const src = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const EM = "\u2014";
const EN = "\u2013";
const DASHY = /\u2014|\u2192|\s-\s|\s\u2013\s/;
// The JSX apostrophe entity, built up so this file itself carries no entity.
const APOS = "&" + "apos;";

const workout = src("../app/workout/page.tsx");
const dashboard = src("../app/dashboard/page.tsx");
const css = src("../app/globals.css");

describe("1. Adjust panel, Short on time", () => {
  // The time-mode suggestion box, then the time-mode button pair. (The pain and
  // gear placeholders between them are outside this item.)
  const slice = (from: string, to: string) => {
    const a = workout.indexOf(from);
    const b = workout.indexOf(to, a);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    return workout.slice(a, b);
  };
  const panel =
    slice('{adjMode === "time" && (', "<input") +
    slice('{adjMode === "time" ? (', '{adjBusy ? "Adjusting…" : "Adjust my session"}');

  it("has no dash in the suggestion, the hint or either button", () => {
    expect(panel).not.toMatch(DASHY);
    expect(panel).toContain("later today or tomorrow. The app saves exactly");
    expect(panel).toContain('"Good call. Train what you can now and leave the rest unchecked.');
    expect(panel).toContain(`I${APOS}ll finish the rest later, keep today whole`);
    expect(panel).toContain(`"I can't get back to it, trim today to fit"`);
  });
});

describe("2. PR and level-up banners", () => {
  it("read without a dash", () => {
    expect(workout).toContain("setPrMsg(`New PR! ${exercise}: ");
    expect(workout).toContain("msg = `Leveled up! Next session, ${ex.name} becomes ");
    expect(workout).not.toContain(`New PR ${EM}`);
    expect(workout).not.toContain(`Leveled up ${EM}`);
  });
});

describe("3. dashFreeText: paired dashes and number ranges", () => {
  it("turns a pair of dashes around a short aside into commas", () => {
    expect(dashFreeText(`Your score ${EM} 62 ${EM} puts you ahead of most people your age.`)).toBe(
      "Your score, 62, puts you ahead of most people your age."
    );
    expect(dashFreeText(`Your grip ${EM} the weakest marker ${EM} is the lever.`)).toBe("Your grip, the weakest marker, is the lever.");
    expect(dashFreeText(`Strong legs${EM}62nd percentile${EM}but grip lags`)).toBe("Strong legs, 62nd percentile, but grip lags");
  });

  it("spells out a number range written with an unspaced em dash; a spaced en dash stays as written", () => {
    expect(dashFreeText(`Aim for 8${EM}10 reps.`)).toBe("Aim for 8 to 10 reps.");
    expect(dashFreeText(`Aim for 8 ${EN} 10 reps.`)).toBe(`Aim for 8 ${EN} 10 reps.`);
    expect(dashFreeText(`Rest 60${EM}90s ${EM} then go`)).toBe("Rest 60 to 90s. Then go");
  });

  it("leaves single dashes, unspaced en-dash ranges and bracket notes as before", () => {
    expect(dashFreeText(`Match effort, not the number ${EM} expect higher reps`)).toBe("Match effort, not the number. Expect higher reps");
    expect(dashFreeText(`Work it ${EM} daily. Your score ${EM} 62 ${EM} is a start.`)).toBe("Work it. Daily. Your score, 62, is a start.");
    expect(dashFreeText(`pause 1${EN}2s`)).toBe(`pause 1${EN}2s`);
    expect(dashFreeText(`2\u00d712${EN}15 @ RPE 7 (W1 tricep ${EM} fly runs W2/W4)`)).toBe(`2\u00d712${EN}15 @ RPE 7 (W1 tricep; fly runs W2/W4)`);
    // A capitalised word after the second dash starts a new thought: sentence breaks.
    expect(dashFreeText(`A ${EM} B ${EM} C`)).toBe("A. B. C");
  });

  it("never leaves an em dash behind", () => {
    for (const s of [`a ${EM} b ${EM} c ${EM} d`, `${EM}${EM}`, `x ${EM} (y) ${EM} z`, `8${EM}10${EM}12`]) {
      expect(dashFreeText(s)).not.toContain(EM);
    }
  });
});

describe("4 and 10. bottom nav: 44px tabs and a gap between every label", () => {
  it("tabs are at least 44px and size to their labels from 320 to 480px", () => {
    expect(css).toMatch(/@media \(max-width: 480px\) \{\s*\.sfy-tab \{\s*flex: 1 1 auto;\s*min-width: 44px;\s*\}\s*\}/);
    expect(css).toMatch(/@media \(max-width: 374px\) \{\s*\.sfy-tab span \{ letter-spacing: -0\.02em; \}\s*\}/);
  });

  it("the 44px rule comes after the narrow-phone rule, so it wins", () => {
    const narrow = css.indexOf("@media (max-width: 374px) {\n  .sfy-tab {");
    const floor = css.indexOf("@media (max-width: 480px) {");
    expect(narrow).toBeGreaterThan(0);
    expect(floor).toBeGreaterThan(narrow);
  });
});

describe("5. Engine titles on Today carry the weekday the day list shows", () => {
  it("adds the day list's weekday only when the title has none", () => {
    expect(withDayListWeekday("Total Body + Tempo Intervals (Foundation)", `Monday ${EM} Total Body + Tempo Intervals (Foundation)`)).toBe(
      "Monday: Total Body + Tempo Intervals (Foundation)"
    );
    expect(withDayListWeekday("Monday: Lower Body", `Monday ${EM} Lower Body \u00b7 45 min`)).toBe("Monday: Lower Body");
    expect(withDayListWeekday("Total Body", "Session A")).toBe("Total Body");
    expect(withDayListWeekday("Total Body", null)).toBe("Total Body");
    expect(withDayListWeekday("", "Monday")).toBe("");
  });

  it("every Engine day reads the same on Today and in the day list", () => {
    let n = 0;
    for (let wk = 1; wk <= 4; wk++) {
      listEngineDays(wk).forEach((d) => {
        const s = buildEngineSession(wk, d.id);
        expect(s).toBeTruthy();
        const today = withDayListWeekday(dashFreeTitle(dayTitleForDisplay(s!.title)), d.label);
        expect(today).toBe(dayTitleForDisplay(d.label));
        expect(today).toMatch(/^(Monday|Wednesday|Friday): /);
        n++;
      });
    }
    expect(n).toBe(12);
  });

  it("classic days are unchanged (their titles already lead with the weekday)", () => {
    let n = 0;
    for (const text of Object.values(BLOCK_SOURCES)) {
      const seen = new Set<string>();
      for (let w = 0; w <= 24; w++) {
        const wt = sliceWeek(text, w);
        if (!wt || seen.has(wt)) continue;
        seen.add(wt);
        for (const d of listDays(wt)) {
          const title = parseDay(sliceDay(wt, d.id)).title;
          if (!title) continue;
          const shown = dashFreeTitle(dayTitleForDisplay(title));
          expect(withDayListWeekday(shown, d.label)).toBe(shown);
          n++;
        }
      }
    }
    expect(n).toBeGreaterThan(200);
  });

  it("Today's NEXT UP title uses it", () => {
    expect(dashboard).toContain('{nextTitle ? withDayListWeekday(trimSessionTitle(nextTitle), nextDay) : "Your session is ready"}');
  });
});

describe("6. no commented-out raw title in the workout page", () => {
  it("the old raw-title h1 is gone", () => {
    expect(workout).not.toContain("{session.title}</h1>");
    expect(workout).not.toContain("somewhere off-screen above the member: the reward fired and was\n");
  });
});

describe("7. block-ring popup and Spotter's focus card", () => {
  it("the Block Consistency tip has no dash", () => {
    expect(consistencyTip(3)).toBe(`Push for at least 3 sessions most weeks. That's the sweet spot for progress without burnout.`);
    expect(consistencyTip(2)).toBe(`Aim for both sessions most weeks. That's the sweet spot for progress without burnout.`);
    expect(dashboard).toContain("consistencyTip(block.grid[0]?.cells.length || 3)");
    const start = dashboard.indexOf('{modal === "block" && block.openable && (');
    const end = dashboard.indexOf('{modal === "prs" && (', start);
    expect(start).toBeGreaterThan(0);
    expect(dashboard.slice(start, end)).not.toMatch(DASHY);
  });

  it("the focus card guards Spotter's title and text at render", () => {
    expect(dashboard).toContain("{dashFreeTitle(coach.focus.title)}");
    expect(dashboard).toContain("{dashFreeText(coach.focus.text)}");
    expect(dashboard).not.toContain("{brief.focus.title}");
    expect(dashboard).not.toContain("{brief.focus.text}");
  });
});

describe("8. Home line uses the Youthspan Snapshot name", () => {
  it("says Snapshot, not test", () => {
    expect(HOME_YOUTHSPAN_LEAD).toContain("Your Youthspan Snapshot gives you a number on day one.");
    expect(HOME_YOUTHSPAN_LEAD).not.toContain("Youthspan test gives");
  });
});

describe("9. set-row reps box fits its placeholder", () => {
  it("both set-row inputs use the set-box class", () => {
    const session = src("../components/EngineSession.tsx");
    expect((session.match(/className="input set-box text-center text-sm py-1\.5 px-2"/g) ?? []).length).toBe(2);
    expect(session).not.toContain('className="input text-center text-sm py-1.5 px-2"');
  });

  it("set-box keeps the box and trims only the side padding", () => {
    expect(css).toMatch(/\.input\.set-box \{\s*padding-left: 0\.375rem;\s*padding-right: 0\.375rem;\s*\}/);
  });
});
