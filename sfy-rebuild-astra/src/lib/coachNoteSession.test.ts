import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildTodayBriefPrompt, todaysSessionBlock, type BriefSessionContext } from "./brief";
import {
  dropOffSessionLiftSentences,
  offSessionLifts,
  parseSessionPointer,
  resolveBriefSession,
  weekdayFor,
} from "./briefSession";
import type { UserProfile } from "./gemini";
import { getProgramPosition } from "./program";
import { briefSessionId, pruneTodayBriefs, staleTodayBriefKeys, todayBriefKey } from "./todayBriefCache";

// The Today coach note on a 3 sessions a week Push Week 1 Monday (Lower Body:
// Back Squat, Hip Thrust) said "focusing on squats and bench" (Jordan's QA
// account, 2026-10-04): the prompt only had the block's "Squat / Bench
// emphasis" and the server's weekday. The dashboard now sends its NEXT UP
// pointer and the server rebuilds that session for the prompt.

const src = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const PUSH_MON = { blockKey: "push", weekInBlock: 1, dayId: 0 };

const profileFor = (timeTier: string) =>
  ({ name: "Jordan", primaryGoal: "balanced", timeTier, skillTier: "foundation", equipmentTier: "full_gym" }) as unknown as UserProfile;
const position = getProgramPosition(new Date(Date.now() - 7 * 86400000).toISOString(), new Date(), true);

function promptFor(timeTier: string, dayName = "Monday") {
  const s = resolveBriefSession(PUSH_MON, { timeTier, equipmentTier: "full_gym" });
  if (!s) throw new Error("no session");
  const session: BriefSessionContext = { title: s.title, weekday: s.weekday, lifts: s.lifts, isToday: s.weekday === dayName };
  return {
    s,
    session,
    block: todaysSessionBlock(session, dayName),
    prompt: buildTodayBriefPrompt({ profile: profileFor(timeTier), position, dayName, recent: { totalCheckIns: 3 }, session }),
  };
}

describe("the server rebuilds the NEXT UP session", () => {
  it("is on Push Block Week 1 for this fixture", () => {
    expect(position.block.key).toBe("push");
    expect(position.weekInBlock).toBe(1);
  });

  it("3/wk Push Week 1 Monday is Lower Body with Back Squat and no bench", () => {
    const s = resolveBriefSession(PUSH_MON, { timeTier: "efficient", equipmentTier: "full_gym" })!;
    expect(s.title).toBe("Monday: Lower Body");
    expect(s.weekday).toBe("Monday");
    expect(s.lifts).toContain("Back Squat");
    expect(s.lifts).toContain("Barbell Hip Thrust");
    expect(s.lifts.join(" ")).not.toMatch(/bench/i);
    expect(s.lifts).not.toContain("Warm-up");
    expect(s.lifts).not.toContain("Cooldown");
  });

  it("4/wk Push Week 1 Monday is the bench day", () => {
    const s = resolveBriefSession(PUSH_MON, { timeTier: "optimal", equipmentTier: "full_gym" })!;
    expect(s.title).toBe("Monday: Upper 1 (Bench-led)");
    expect(s.lifts).toContain("Bench Press");
  });

  it("applies the equipment swaps the Workout tab applies", () => {
    const s = resolveBriefSession(PUSH_MON, { timeTier: "efficient", equipmentTier: "bodyweight" })!;
    expect(s.lifts).not.toContain("Back Squat");
    expect(s.lifts).not.toContain("Barbell Hip Thrust");
    expect(s.id).toBe("push_w1_d0_efficient_bodyweight");
  });

  it("spells out authored arrows so none reach the prompt", () => {
    const s = resolveBriefSession({ blockKey: "drive", weekInBlock: 2, dayId: 2 }, { timeTier: "optimal", equipmentTier: "full_gym" });
    expect(s).not.toBeNull();
    expect(s!.lifts.join(", ")).not.toMatch(/\u2192|\u2014|\s-\s/);
  });

  it("ignores lift names from the client and validates the pointer", () => {
    const s = resolveBriefSession({ ...PUSH_MON, title: "Bench Day", lifts: ["Bench Press"] }, { timeTier: "efficient" })!;
    expect(s.title).toBe("Monday: Lower Body");
    expect(s.lifts).not.toContain("Bench Press");
    for (const bad of [
      null,
      undefined,
      "push",
      {},
      { blockKey: "nope", weekInBlock: 1, dayId: 0 },
      { blockKey: "push", weekInBlock: 0, dayId: 0 },
      { blockKey: "push", weekInBlock: 99, dayId: 0 },
      { blockKey: "push", weekInBlock: 1.5, dayId: 0 },
      { blockKey: "push", weekInBlock: "1", dayId: 0 },
      { blockKey: "push", weekInBlock: 1, dayId: -1 },
      { blockKey: "push", weekInBlock: 1, dayId: 42 },
      { blockKey: "__proto__", weekInBlock: 1, dayId: 0 },
    ]) {
      expect(parseSessionPointer(bad)).toBeNull();
      expect(resolveBriefSession(bad, { timeTier: "efficient" })).toBeNull();
    }
    // A day the week does not have.
    expect(resolveBriefSession({ ...PUSH_MON, dayId: 6 }, { timeTier: "efficient" })).toBeNull();
  });
});

describe("TODAY'S SESSION in the Today brief prompt", () => {
  it("3/wk Monday: names Back Squat, carries the naming rule, never says Bench", () => {
    const { prompt, block } = promptFor("efficient");
    expect(prompt).toContain(block);
    expect(block).toContain("TODAY'S SESSION");
    expect(block).toContain("- Session: Monday: Lower Body");
    expect(block).toContain("Back Squat");
    expect(prompt).toContain("Name only lifts from this list");
    expect(block).not.toMatch(/bench/i);
    expect(block).not.toMatch(/\u2014|\u2013|\u2192|[^\S\n]-\s/);
  });

  it("4/wk Monday: the session block names Bench Press", () => {
    const { block } = promptFor("optimal");
    expect(block).toContain("Bench Press");
    expect(block).toContain("- Session: Monday: Upper 1 (Bench-led)");
  });

  it("drops the block-wide Squat / Bench theme when a session is passed", () => {
    const { prompt } = promptFor("efficient");
    expect(prompt).toContain("- Block: Push\n");
    expect(prompt).not.toContain("(Squat / Bench emphasis)");
  });

  it("says today on the session's own weekday and never today otherwise", () => {
    expect(promptFor("efficient", "Monday").block).toContain("- When: today (Monday)");
    const sunday = promptFor("efficient", "Sunday").block;
    expect(sunday).toContain("- When: Monday, their next session (today is Sunday)");
    expect(sunday).toContain(`Call it "Monday's session" or "your next session"`);
    expect(promptFor("efficient", "Monday").block).not.toContain("is not today");
  });

  it("falls back to the block-only prompt without a session", () => {
    const prompt = buildTodayBriefPrompt({ profile: profileFor("efficient"), position, dayName: "Monday", recent: { totalCheckIns: 3 } });
    expect(prompt).not.toContain("TODAY'S SESSION");
    expect(prompt).toContain("- Block: Push (");
    expect(prompt).toContain("- Today is Monday.\n\n");
  });
});

describe("the weekday is the member's, not the server's", () => {
  it("comes from the session's day list label", () => {
    const wed = resolveBriefSession({ ...PUSH_MON, dayId: 1 }, { timeTier: "efficient" })!;
    expect(wed.weekday).toBe("Wednesday");
    expect(todaysSessionBlock({ title: wed.title, weekday: wed.weekday, lifts: wed.lifts, isToday: false }, "Monday")).toContain(
      "- When: Wednesday, their next session (today is Monday)"
    );
  });

  it("uses the client's time zone, validated, for today", () => {
    // 2026-10-05 02:00 UTC is Sunday night in New York and Monday in Tokyo.
    const at = new Date("2026-10-05T02:00:00Z");
    expect(weekdayFor("America/New_York", at)).toBe("Sunday");
    expect(weekdayFor("Asia/Tokyo", at)).toBe("Monday");
    const server = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][at.getDay()];
    for (const bad of [undefined, 42, "", "Not/AZone", "x".repeat(80), "America/New_York; drop"]) expect(weekdayFor(bad, at)).toBe(server);
  });

  it("the route no longer reads the weekday off the server clock", () => {
    const route = src("../app/api/today/route.ts") + src("../server/dailyCoach.ts");
    expect(route).toContain("await dailyCoach(");
    expect(route).toContain("weekdayFor(timeZone, now)");
    expect(route).not.toContain('toLocaleDateString("en-US", { weekday: "long" })');
    expect(route).toContain("resolveBriefSession(sessionInput");
  });
});

describe("the cache key carries the session", () => {
  const d = new Date(2026, 9, 5);

  it("includes the session id, and keeps the old shape without one", () => {
    const id = briefSessionId(PUSH_MON, "efficient", "full_gym");
    expect(id).toBe("push_w1_d0_efficient_full_gym");
    expect(todayBriefKey("u1", id, d)).toBe("sfy_today_u1_2026-10-5_push_w1_d0_efficient_full_gym");
    expect(todayBriefKey("u1", null, d)).toBe("sfy_today_u1_2026-10-5");
    expect(todayBriefKey("u1", briefSessionId({ ...PUSH_MON, dayId: 1 }, "efficient", "full_gym"), d)).not.toBe(
      todayBriefKey("u1", id, d)
    );
  });

  it("the resolved session's id matches the key the dashboard builds", () => {
    expect(resolveBriefSession(PUSH_MON, { timeTier: "efficient", equipmentTier: "full_gym" })!.id).toBe(
      briefSessionId(PUSH_MON, "efficient", "full_gym")
    );
  });

  it("drops stale notes: the old day-only key, other sessions and other days, never other members", () => {
    const keep = todayBriefKey("u1", "push_w1_d1_efficient_full_gym", d);
    const store = new Map<string, string>([
      ["sfy_today_u1_2026-10-5", "{}"],
      ["sfy_today_u1_2026-10-5_push_w1_d0_efficient_full_gym", "{}"],
      ["sfy_today_u1_2026-10-4", "{}"],
      [keep, "{}"],
      ["sfy_today_u2_2026-10-5", "{}"],
      ["sfy_pos_u1", "{}"],
    ]);
    expect(staleTodayBriefKeys([...store.keys()], "u1", keep)).toHaveLength(3);
    const storage = {
      get length() {
        return store.size;
      },
      key: (i: number) => [...store.keys()][i] ?? null,
      removeItem: (k: string) => void store.delete(k),
    };
    pruneTodayBriefs(storage, "u1", keep);
    expect([...store.keys()].sort()).toEqual([keep, "sfy_pos_u1", "sfy_today_u2_2026-10-5"].sort());
    pruneTodayBriefs(storage, "u1");
    expect(store.has(keep)).toBe(false);
  });

  it("the dashboard keys the note by session and sends the pointer and time zone", () => {
    const page = src("../app/dashboard/page.tsx");
    expect(page).toContain("todayBriefKey(");
    expect(page).toContain("briefSessionId(briefTarget.pointer");
    expect(page).toContain("pruneTodayBriefs(localStorage, user.uid, key)");
    expect(page).toContain("session: briefTarget ?");
    expect(page).toContain("timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone");
    expect(page).not.toContain("function todayKey(");
    expect(page).toContain("{dashFreeText(coach.note)}");
  });

  it("the Youthspan unlock clears every cached note, not just the day-only key", () => {
    expect(src("../app/longevity/page.tsx")).toContain("pruneTodayBriefs(localStorage, user.uid)");
  });
});

describe("server-side check for lifts outside the session", () => {
  const lifts = ["KB Clean", "Hollow Hold", "Back Squat", "Barbell Hip Thrust", "Lateral Lunge Plate Slide", "Standing Calf Raise"];

  it("flags bench on the Lower Body day and passes the session's own lifts", () => {
    expect(offSessionLifts("Week 1 of the Push Block, focusing on squats and bench.", lifts)).toEqual(["bench"]);
    expect(offSessionLifts("Own your Back Squat depth and drive the hip thrust.", lifts)).toEqual([]);
    expect(offSessionLifts("Bench Press leads today.", ["Bench Press", "Weighted Pull-Up"])).toEqual([]);
    expect(offSessionLifts("Clean reps and a clean finish.", lifts)).toEqual([]);
  });

  it("drops only the sentence naming it, and never empties the note", () => {
    expect(dropOffSessionLiftSentences("Week 1 of the Push Block. Squats and bench lead. Move well today.", lifts)).toBe(
      "Week 1 of the Push Block. Move well today."
    );
    expect(dropOffSessionLiftSentences("Bench day.", lifts)).toBe("Bench day.");
  });

  it("the route retries once, then drops the sentence", () => {
    const route = src("../app/api/today/route.ts") + src("../server/dailyCoach.ts");
    expect(route).toContain("await dailyCoach(");
    expect(route).toContain("offSessionLifts(brief.note, session.lifts)");
    expect(route).toContain("dropOffSessionLiftSentences(brief.note, session.lifts)");
  });
});
