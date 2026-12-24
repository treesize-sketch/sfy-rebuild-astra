import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { GUEST_ONBOARDING_KEY, readGuestOnboarding, type GuestStorage } from "./guestOnboarding";
import { PLAN_CHIP } from "./planCard";
import { absWeekFor, listDays, sliceWeek, sourceKeyFor, type Tier } from "./sessionPlan";
import {
  SNAPSHOT_HANDOFF,
  WEEK1_SESSIONS_BY_TRACK,
  copyHasNoHype,
  handoffCopyIsClean,
  week1BodyForTrack,
} from "./snapshotHandoff";
import { programLine } from "./todayChrome";

const SNAPSHOT_PAGE = readFileSync(new URL("../app/snapshot/page.tsx", import.meta.url), "utf8");

function guestStorage(timeTier?: string): GuestStorage {
  const data: Record<string, string> = {};
  if (timeTier) {
    data[GUEST_ONBOARDING_KEY] = JSON.stringify({
      name: "Sam",
      answers: { primaryGoal: "longevity", timeTier },
      step: 5,
      needName: false,
      complete: true,
    });
  }
  return {
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

function authoredWeek1Days(tier: Tier): number {
  const key = sourceKeyFor("push", tier);
  const src = key ? BLOCK_SOURCES[key] : undefined;
  if (!src) throw new Error(`missing push source for ${tier}`);
  return listDays(sliceWeek(src, absWeekFor("push", 1))).length;
}

describe("Snapshot Week 1 line follows the chosen track", () => {
  it("says three sessions on the 3-day track", () => {
    expect(week1BodyForTrack("efficient")).toBe(
      "Week 1 builds this in three sessions of 35 to 45 minutes. You retest all five tests at Week 22."
    );
    expect(week1BodyForTrack("efficient")).not.toMatch(/four/i);
    expect(week1BodyForTrack("efficient")).not.toMatch(/35 to 55/);
  });

  it("says four sessions on the 4-day track, word for word the locked line", () => {
    expect(week1BodyForTrack("optimal")).toBe(SNAPSHOT_HANDOFF.week1Body);
    expect(week1BodyForTrack("optimal")).toBe(
      "Week 1 builds this in four sessions of 35 to 55 minutes. You retest all five tests at Week 22."
    );
  });

  it("keeps the locked line when no track is picked yet, or the value is not a track", () => {
    for (const tier of [undefined, null, "", "full_gym", "Efficient"]) {
      expect(week1BodyForTrack(tier)).toBe(SNAPSHOT_HANDOFF.week1Body);
    }
  });

  it("keeps both lines inside the handoff copy rules", () => {
    for (const tier of ["efficient", "optimal"]) {
      const line = week1BodyForTrack(tier);
      expect(handoffCopyIsClean(line)).toBe(true);
      expect(copyHasNoHype(line)).toBe(true);
      expect(line).not.toMatch(/—/);
      expect(line).not.toMatch(/Efficient|Optimal/i);
      expect(line).not.toMatch(/squat|bench|deadlift|pull-?up/i);
      expect(line).not.toMatch(/\$\d/);
    }
  });

  it("matches the authored Push week 1 day count for each track", () => {
    expect(authoredWeek1Days("efficient")).toBe(WEEK1_SESSIONS_BY_TRACK.efficient);
    expect(authoredWeek1Days("optimal")).toBe(WEEK1_SESSIONS_BY_TRACK.optimal);
    expect(WEEK1_SESSIONS_BY_TRACK).toEqual({ efficient: 3, optimal: 4 });
  });

  it("agrees with the plan chips and the Today program line", () => {
    expect(PLAN_CHIP.efficient).toContain(`${WEEK1_SESSIONS_BY_TRACK.efficient} sessions`);
    expect(PLAN_CHIP.optimal).toContain(`${WEEK1_SESSIONS_BY_TRACK.optimal} sessions`);
    expect(programLine("efficient")).toContain(`${WEEK1_SESSIONS_BY_TRACK.efficient} sessions a week`);
    expect(programLine("optimal")).toContain(`${WEEK1_SESSIONS_BY_TRACK.optimal} sessions a week`);
  });

  it("reads the track from the questions' own guest store", () => {
    expect(week1BodyForTrack(readGuestOnboarding(guestStorage("efficient"))?.answers.timeTier)).toMatch(
      /three sessions/
    );
    expect(week1BodyForTrack(readGuestOnboarding(guestStorage("optimal"))?.answers.timeTier)).toMatch(/four sessions/);
    expect(week1BodyForTrack(readGuestOnboarding(guestStorage())?.answers.timeTier)).toBe(SNAPSHOT_HANDOFF.week1Body);
  });
});

describe("snapshot page wires the track into the Week 1 line", () => {
  it("renders week1BodyForTrack(track) in the Week 1 card, not the fixed line", () => {
    const card = SNAPSHOT_PAGE.slice(
      SNAPSHOT_PAGE.indexOf('aria-labelledby="week1-preview-heading"'),
      SNAPSHOT_PAGE.indexOf("JourneyStepper checkedCount")
    );
    expect(card).toContain("{week1BodyForTrack(track)}");
    expect(card).not.toContain("{SNAPSHOT_HANDOFF.week1Body}");
    expect(SNAPSHOT_PAGE).not.toContain("{SNAPSHOT_HANDOFF.week1Body}");
  });

  it("takes the track from the guest questions store when scoring starts", () => {
    expect(SNAPSHOT_PAGE).toContain('import { readGuestOnboarding } from "@/lib/guestOnboarding"');
    const scoreFn = SNAPSHOT_PAGE.slice(
      SNAPSHOT_PAGE.indexOf("async function score("),
      SNAPSHOT_PAGE.indexOf("function advance(")
    );
    expect(scoreFn).toContain("setTrack(readGuestOnboarding(window.localStorage)?.answers.timeTier ?? null)");
  });
});
