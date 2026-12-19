import { describe, it, expect } from "vitest";
import { FIRST_VISIT_FOCUS, pickFocusType, fallbackFocus, parseBrief, withFirstVisitFocus } from "./brief";
import { getProgramPosition } from "./program";

const POS = getProgramPosition(new Date(Date.now() - 14 * 86400000).toISOString(), new Date(), true);

describe("pickFocusType — priority order", () => {
  it("pain/poor sleep/heavy soreness wins over everything", () => {
    expect(pickFocusType({ readiness: { pain: "knee" }, recent: { streak: 10 } })).toBe("recovery");
    expect(pickFocusType({ readiness: { sleep: "poor" }, recent: { daysSinceLastActivity: 5 } })).toBe("recovery");
    expect(pickFocusType({ readiness: { soreness: "lots" } })).toBe("recovery");
  });

  it("a 3+ day gap beats a streak", () => {
    expect(pickFocusType({ recent: { daysSinceLastActivity: 4, streak: 5 } })).toBe("reentry");
  });

  it("streak ≥ 3 beats default prep", () => {
    expect(pickFocusType({ recent: { streak: 3, daysSinceLastActivity: 0 } })).toBe("streak");
    expect(pickFocusType({ recent: { streak: 2 } })).toBe("prep");
    expect(pickFocusType({})).toBe("prep");
  });
});

describe("fallbackFocus", () => {
  it("produces a complete card for every branch", () => {
    for (const input of [
      { readiness: { pain: "left knee" }, position: POS },
      { recent: { daysSinceLastActivity: 5 }, position: POS },
      { recent: { streak: 7 }, position: POS },
      { position: POS },
    ]) {
      const card = fallbackFocus(input);
      expect(card.title.length).toBeGreaterThan(0);
      expect(card.text.length).toBeGreaterThan(10);
    }
  });

  it("uses the Week 0 first-visit card when nothing else is more urgent", () => {
    const week0 = getProgramPosition(undefined, new Date(), false);
    expect(week0.week).toBe(0);
    const card = fallbackFocus({ recent: { totalCheckIns: 0 }, position: week0 });
    expect(card).toEqual(FIRST_VISIT_FOCUS);
    expect(card.text).not.toMatch(/—/);
    expect(fallbackFocus({ recent: { totalCheckIns: 0 }, position: POS }).title).not.toBe(FIRST_VISIT_FOCUS.title);
    const kept = withFirstVisitFocus(
      { greeting: "", headline: "", note: "n", blocks: [], focus: { type: "recovery", title: "Protect it today", text: "Work around the knee." } },
      { recent: { totalCheckIns: 0 }, week: 0 }
    );
    expect(kept.focus?.type).toBe("recovery");
    const replaced = withFirstVisitFocus(
      { greeting: "", headline: "", note: "n", blocks: [], focus: { type: "prep", title: "Squat day", text: "Brace." } },
      { recent: { totalCheckIns: 0 }, week: 0 }
    );
    expect(replaced.focus).toEqual(FIRST_VISIT_FOCUS);
  });

  it("an on-ramp prep card does not call the first set heavy", () => {
    const card = fallbackFocus({ position: POS, onRamp: true });
    expect(card.type).toBe("prep");
    expect(card.text).not.toMatch(/heavy/);
    expect(card.text).toMatch(/easy enough/);
  });

  it("a regular prep card still treats the first heavy set as a rep that counts", () => {
    const card = fallbackFocus({ position: POS });
    expect(card.text).toMatch(/first heavy set/);
  });

  it("celebrates a streak without telling them to protect it", () => {
    const card = fallbackFocus({ recent: { streak: 7 }, position: POS });
    expect(card.type).toBe("streak");
    expect(card.title).toContain("7");
    expect(card.text).toMatch(/shown up/);
    expect(card.text).not.toMatch(/alive|protect|broke|missed|—/);
  });
});

describe("parseBrief focus parsing", () => {
  const base = { greeting: "Hey", headline: "Squat day", note: "Go lift.", blocks: [{ label: "Today", text: "Squat." }] };

  it("accepts a valid focus card", () => {
    const b = parseBrief(JSON.stringify({ ...base, focus: { type: "streak", title: "5 days", text: "Keep it alive." } }));
    expect(b.focus?.type).toBe("streak");
  });

  it("drops an invalid focus type without killing the brief", () => {
    const b = parseBrief(JSON.stringify({ ...base, focus: { type: "motivation", title: "x", text: "y" } }));
    expect(b.focus).toBeUndefined();
    expect(b.note).toBe("Go lift.");
  });
});
