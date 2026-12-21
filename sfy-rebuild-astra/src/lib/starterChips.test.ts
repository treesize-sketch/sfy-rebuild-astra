import { describe, it, expect } from "vitest";
import { starterChips, DEFAULT_CHIPS, RETURNING_CHIPS } from "./starterChips";
import type { CoachContext } from "./coachContext";

function ctx(over: Partial<CoachContext> = {}): CoachContext {
  return { streak: 0, totalCheckIns: 5, checkedInToday: true, ...over };
}

describe("starterChips", () => {
  it("falls back to the defaults with no context", () => {
    expect(starterChips(null)).toEqual(DEFAULT_CHIPS);
  });

  it("gives a brand-new member the orientation set", () => {
    expect(starterChips(ctx({ totalCheckIns: 0 }))).toEqual(DEFAULT_CHIPS);
  });

  it("always returns exactly four, with no duplicates", () => {
    const cases: CoachContext[] = [
      ctx(),
      ctx({ totalCheckIns: 0 }),
      ctx({ daysSinceLastActivity: 9, weakestMarker: "Balance", recentPRs: ["Goblet Squat"], checkedInToday: false }),
      ctx({ streak: 12, checkedInToday: true }),
    ];
    for (const c of cases) {
      const chips = starterChips(c);
      expect(chips).toHaveLength(4);
      expect(new Set(chips).size).toBe(4);
    }
  });

  it("leads with the lapse when someone has been away", () => {
    const chips = starterChips(ctx({ daysSinceLastActivity: 5 }));
    expect(chips[0]).toMatch(/pick back up/i);
  });

  it("names their flagged longevity marker", () => {
    const chips = starterChips(ctx({ weakestMarker: "Balance" }));
    expect(chips.some((c) => c.includes("balance"))).toBe(true);
  });

  it("names their own lift", () => {
    const chips = starterChips(ctx({ recentPRs: ["Goblet Squat", "Push-Up"] }));
    expect(chips.some((c) => c.includes("Goblet Squat"))).toBe(true);
  });

  it("offers today's session only when they haven't checked in", () => {
    expect(starterChips(ctx({ checkedInToday: false })).some((c) => /session today/i.test(c))).toBe(true);
    expect(starterChips(ctx({ checkedInToday: true })).some((c) => /session today/i.test(c))).toBe(false);
  });

  it("never offers orientation questions to a member already training", () => {
    for (const c of [ctx(), ctx({ streak: 12 }), ctx({ recentPRs: ["Deadlift"] })]) {
      expect(starterChips(c).some((q) => /where do i start/i.test(q))).toBe(false);
    }
    expect(RETURNING_CHIPS.some((q) => /where do i start/i.test(q))).toBe(false);
  });

  it("never contains banned language", () => {
    const banned = /\bAI\b|algorithm|machine learning|\bLLM\b|\bmodel\b|data center/i;
    const all = [
      ...starterChips(null),
      ...starterChips(ctx({ daysSinceLastActivity: 9, weakestMarker: "Grip", recentPRs: ["Deadlift"], checkedInToday: false })),
    ];
    for (const c of all) expect(banned.test(c)).toBe(false);
  });
});
