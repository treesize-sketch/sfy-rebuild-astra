import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildActionItems } from "./actionItems";
import { BLOCK_SOURCES } from "./blockData";
import { buildTodayBriefPrompt, blockNameRule } from "./brief";
import { shortCue, fullCue } from "./cueText";
import { dashFreeText, dashFreeTitle } from "./dashFree";
import { buildSystemPrompt, type UserProfile } from "./gemini";
import { parseDay } from "./parseSession";
import { blockForWeek, getProgramPosition } from "./program";
import { actionConfirmation, APP_MAP } from "./spotterActions";
import { absWeekFor, sliceDay, sliceWeek, sourceKeyFor } from "./sessionPlan";
import { swapOptionsFor } from "./substituteOptions";

// Ad screenshots, 2026-10-04 (Full gym comp member, Week 1): the Today card,
// the coach line, the swap panel and the exercise card showed em dashes, the
// Goblet Squat note was cut off, and the coach line said "the Push block
// starts light" on a Lower Body day.

const src = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const EM = "\u2014";

function pushWeek1Monday() {
  const week = sliceWeek(BLOCK_SOURCES[sourceKeyFor("push", "efficient")!], absWeekFor("push", 1));
  return parseDay(sliceDay(week, 0));
}

describe("dashFreeTitle", () => {
  it("turns the authored day heading into a colon title", () => {
    expect(dashFreeTitle("Monday \u2014 Lower Body")).toBe("Monday: Lower Body");
    expect(dashFreeTitle("Friday \u2014 Full Body \u2014 short")).toBe("Friday: Full Body, short");
  });

  it("keeps range en dashes and titles with no dash", () => {
    expect(dashFreeTitle("Weeks 1\u20134")).toBe("Weeks 1\u20134");
    expect(dashFreeTitle("Total body + 30-20-10")).toBe("Total body + 30-20-10");
  });

  it("fixes the real Push Efficient Week 1 Monday heading (BLOCK_SOURCES is not edited)", () => {
    const title = pushWeek1Monday().title;
    expect(title).toBe("Monday \u2014 Lower Body");
    expect(dashFreeTitle(title)).toBe("Monday: Lower Body");
  });
});

describe("dashFreeText", () => {
  it("drops a dash that only joins a bracketed note", () => {
    expect(dashFreeText("leave 2 reps in the tank \u2014 (Foundation: box jump for height)")).toBe(
      "leave 2 reps in the tank (Foundation: box jump for height)"
    );
  });

  it("turns a dash between clauses into a sentence break", () => {
    expect(dashFreeText("Match effort, not the number \u2014 expect higher reps")).toBe(
      "Match effort, not the number. Expect higher reps"
    );
    expect(dashFreeText("Tap the NEXT UP card below \u2014 hit Start and I'll walk you through it.")).toBe(
      "Tap the NEXT UP card below. Hit Start and I'll walk you through it."
    );
    expect(dashFreeText("word\u2014word")).toBe("word. Word");
    expect(dashFreeText("calm \u2013 then go")).toBe("calm. Then go");
  });

  it("drops dashes at either end or after punctuation, and keeps ranges", () => {
    expect(dashFreeText("\u2014 lead")).toBe("lead");
    expect(dashFreeText("tail \u2014")).toBe("tail");
    expect(dashFreeText("Note: \u2014 hold it")).toBe("Note: hold it");
    expect(dashFreeText("pause 1\u20132s when your thighs are level")).toBe("pause 1\u20132s when your thighs are level");
    expect(dashFreeText("")).toBe("");
  });
});

describe("exercise card and swap panel text", () => {
  it("KB Clean (Push Week 1 Monday) reads cleanly as the first lift", () => {
    const kb = pushWeek1Monday().exercises.find((e) => e.name === "KB Clean");
    expect(kb).toBeTruthy();
    const raw = shortCue(kb!.cue, { exerciseName: kb!.name });
    expect(raw).toContain(EM); // the joiner leaves it; the card must not show it
    expect(dashFreeText(raw)).toBe("moderate, 3 to 4 reps left (Foundation: box jump for height)");
  });

  it("the Goblet Squat swap note shows in full, with no dash and no ellipsis", () => {
    const goblet = swapOptionsFor("Back Squat", undefined, "Strength", {}).find((o) => o.name === "Goblet Squat");
    expect(goblet).toBeTruthy();
    const shown = dashFreeText(shortCue(goblet!.cue, { maxWords: Number.POSITIVE_INFINITY, exerciseName: goblet!.name }));
    expect(shown).toBe(
      "Match effort, not the number. Expect higher reps at this load; stop before you'd fail. Bulgarian split squat if a single DB runs light."
    );
    expect(shown).not.toContain("\u2026");
    // The old 18-word cap cut it off (now at the first dash, not mid-word).
    expect(shortCue(goblet!.cue, { maxWords: 18, exerciseName: goblet!.name })).toBe("Match effort, not the number");
  });

  it("every Push Week 1 card face and detail line is dash-free once rendered", () => {
    for (const tier of ["efficient", "optimal"] as const) {
      const week = sliceWeek(BLOCK_SOURCES[sourceKeyFor("push", tier)!], absWeekFor("push", 1));
      for (let d = 0; d < 4; d++) {
        const day = parseDay(sliceDay(week, d));
        for (const e of day.exercises) {
          expect(dashFreeText(shortCue(e.cue, { exerciseName: e.name }))).not.toContain(EM);
          expect(dashFreeText(fullCue(e.cue))).not.toContain(EM);
        }
      }
    }
  });
});

describe("component wiring", () => {
  const session = ["EngineSession","SwapMenu","VoiceSet","WorkoutAdjust"].map(name=>src("../components/"+name+".tsx")).join("\n");
  const dash = src("../app/dashboard/page.tsx");

  it("every cue the workout card or swap panel prints goes through dashFreeText", () => {
    const calls = (session.match(/\b(?:shortCue|fullCue)\(/g) ?? []).length;
    const wrapped = (session.match(/dashFreeText\((?:shortCue|fullCue)\(/g) ?? []).length;
    expect(calls).toBeGreaterThan(0);
    expect(wrapped).toBe(calls);
    expect(session).toContain("extraDetailCues(cues,{exerciseName:title}).map(dashFreeText)");
  });

  it("the swap option has no word cap", () => {
    expect(session).toContain("maxWords: Number.POSITIVE_INFINITY, exerciseName: picked.name");
    expect(session).not.toContain("maxWords: 18");
  });

  it("swap panel and card copy has no em dash", () => {
    for (const s of [
      "Tap ▶ to watch any of these first. Nothing changes until you press Swap it.",
      "Something else: tell Spotter",
      "s answer is on this card. Check the movement above.",
      "Your reference, not a target.",
      "Voice isn't supported on this browser. Try Chrome or Safari.",
      "Couldn't parse that one. Try again.",
      "Mic didn't catch anything. Tap and try again.",
    ]) {
      expect(session).toContain(s);
    }
    for (const s of [
      `first ${EM} nothing changes`,
      `Something else ${EM} tell Spotter`,
      `this card ${EM} check`,
      `${EM} your reference`,
      `browser ${EM} try`,
      `that one ${EM} try`,
      `anything ${EM} tap`,
      `Didn't catch that ${EM}`,
    ]) {
      expect(session).not.toContain(s);
    }
  });

  it("Today's NEXT UP title and coach line render dash-free", () => {
    expect(dash).toContain("{dayTitleForDisplay(data.label)}");
    expect(dash).toContain("{dashFreeText(coach.note)}");
  });
});

describe("Spotter's Today note prompt", () => {
  const profile = {
    name: "Ada",
    primaryGoal: "strength",
    trainingStatus: "beginner",
    ageBand: "45-54",
    dietaryPreference: "plant-based",
    timeTier: "efficient",
    skillTier: "foundation",
    equipmentTier: "full_gym",
  } as unknown as UserProfile;
  const start = new Date(Date.now() - 7 * 86400000).toISOString();
  const position = getProgramPosition(start, new Date(), true);

  it("is on Push Week 1 for this fixture", () => {
    expect(position.block.name).toBe("Push");
    expect(position.weekInBlock).toBe(1);
  });

  it("names the phase with its week, not as push muscles", () => {
    const prompt = buildTodayBriefPrompt({ profile, position, dayName: "Monday", recent: { totalCheckIns: 0 } });
    expect(prompt).toContain('write "Week 1 of Push"');
    expect(prompt).toContain("not a muscle group");
    expect(prompt).toContain('Never write "Push block", "the Push block" or "Push day".');
  });

  it("gives the first-session example with no em dash", () => {
    const prompt = buildTodayBriefPrompt({ profile, position, dayName: "Monday", recent: { totalCheckIns: 0 } });
    expect(prompt).toContain("Tap the NEXT UP card below, then hit Start and I'll walk you through it.");
    expect(prompt).not.toContain(`card below ${EM} hit Start`);
  });

  it("adds no phase rule for Assessment or Retest", () => {
    // The real one-week phases: the rule keys off the phase having weeks now
    // that names no longer end in "Block".
    expect(blockNameRule({ block: blockForWeek(0), weekInBlock: 1 })).toBe("");
    expect(blockNameRule({ block: blockForWeek(22), weekInBlock: 1 })).toBe("");
  });

  it("keeps the phase rule on every four-week phase", () => {
    for (const w of [1, 5, 9, 14, 18]) {
      const block = blockForWeek(w);
      expect(blockNameRule({ block, weekInBlock: 2 }), block.key).toContain(`write "Week 2 of ${block.name}"`);
    }
  });
});

describe("Youthspan tab label (Marcella, 2026-10-04)", () => {
  const nav = src("../components/AppNav.tsx");
  const page = src("../app/longevity/page.tsx");

  it("the bottom nav tab reads Youthspan and still opens /longevity", () => {
    expect(nav).toMatch(/href: "\/longevity",\s*label: "Youthspan",/);
    expect(nav).not.toContain('label: "Longevity"');
  });

  it("the tab's page header reads Youthspan", () => {
    expect(page).toContain('<MemberShell title="Youthspan">');
    expect(page).not.toContain('<h1 className="page-title">Longevity</h1>');
  });
});

// Marcella, 2026-10-04 (locked): a string about the individual tests says
// "Youthspan tests"; a string naming the feature or score as a whole says
// "Youthspan Snapshot". Routes, ids and stored keys stay "longevity".
describe("Youthspan names for the /longevity tests and feature", () => {
  it("Today's Youthspan modal names the tests", () => {
    const dash = src("../app/dashboard/page.tsx");
    expect(dash).toContain("Take the five Youthspan tests to get your Youthspan score and a per-marker breakdown.");
    expect(dash).toContain('"Retake the Youthspan tests \u2192" : "Go to Youthspan tests \u2192"');
    expect(dash).not.toContain("Longevity tests");
    expect(dash).toContain('<Link href="/longevity">');
  });

  it("the workout browser link names the Youthspan Snapshot and still opens /longevity", () => {
    const browser = src("../components/WorkoutBrowser.tsx");
    expect(browser).toContain(">Youthspan Snapshot \u2192</Link>");
    expect(browser).not.toContain("Longevity assessment");
    expect(browser).toContain('<Link href="/longevity">Youthspan Snapshot');
    expect(src("../app/train/page.tsx")).toContain("<WorkoutBrowser/>");
  });

  it("Spotter says where it is taking you, and its app map describes the Youthspan Snapshot", () => {
    expect(actionConfirmation({ name: "navigate", screen: "longevity" } as Parameters<typeof actionConfirmation>[0])).toBe(
      "Taking you to the Youthspan tests."
    );
    expect(APP_MAP).toContain("- longevity (/longevity): the Youthspan Snapshot, the five Youthspan tests and their score.");
    expect(APP_MAP).not.toContain("five longevity tests");
  });

  describe("Today action items", () => {
    const start = (weeksAgo: number) => new Date(Date.now() - weeksAgo * 7 * 86400000).toISOString();
    const items = (weeksAgo: number, daysSinceLongevity: number | null) =>
      buildActionItems({
        profile: { assessmentCompleted: true } as unknown as UserProfile,
        pos: getProgramPosition(start(weeksAgo), new Date(), true),
        game: null,
        loggedMealToday: true,
        daysSinceLongevity,
        tribeWin: null,
      });

    it("the monthly check-in names the Youthspan Snapshot, with no em dash", () => {
      const item = items(3, 30).find((i) => i.id === "longevity-checkin");
      expect(item).toBeTruthy();
      expect(item!.title).toBe("Monthly Youthspan Snapshot check-in");
      expect(item!.detail).toBe("It's been 30 days. Retake your tests to track progress.");
      expect(item!.detail).not.toContain(EM);
      expect(item!.href).toBe("/longevity");
    });

    it("the Week 22 retest names the Youthspan tests", () => {
      const item = items(23, 30).find((i) => i.id === "retest");
      expect(item).toBeTruthy();
      expect(item!.title).toBe("Week 22: time for your retest");
      expect(item!.title).not.toContain(EM);
      expect(item!.detail).toBe("Monday opens with your Youthspan tests, then a short lift day. See how far you've come.");
      expect(item!.detail).not.toContain(EM);
      // One retest path: into Week 22 Monday, whose first card is the Snapshot.
      expect(item!.href).toBe("/workout?block=retest&week=1&day=0");
    });
  });

  it("Spotter's chat prompt lists the tab as Youthspan, with no em dash", () => {
    const prompt = buildSystemPrompt(null);
    expect(prompt).toContain("- **Youthspan**: the Youthspan Snapshot, the five Youthspan tests and their score.");
    expect(prompt).not.toContain("**Longevity**");
    expect(prompt).not.toContain("five longevity tests");
  });
});
