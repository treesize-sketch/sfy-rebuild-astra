import { describe, it, expect } from "vitest";
import { parseBrief, safeParseBrief, fallbackBrief, type Readiness } from "./brief";
import { getProgramPosition } from "./program";
import type { UserProfile } from "./gemini";

const NOW = new Date("2026-06-30T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
function daysBack(n: number): string {
  return new Date(NOW.getTime() - n * DAY).toISOString();
}

// Minimum viable UserProfile for the fallback path.
const PROFILE: UserProfile = {
  name: "Derek",
  primaryGoal: "balanced",
  trainingStatus: "moderate",
  ageBand: "45-64",
  dietaryPreference: "mostly_plant",
  mealPreference: "moderate",
  schedule: "standard",
  timeTier: "efficient",
  skillTier: "intermediate",
  interventionLevel: 0,
};

describe("parseBrief", () => {
  it("parses a clean JSON brief", () => {
    const raw = JSON.stringify({
      greeting: "Hey Derek",
      headline: "Push Week 2",
      note: "You're in build week — hit your main lift hard.",
      blocks: [
        { label: "Today", text: "Do the push session." },
        { label: "Fuel", text: "Add a serving of beans at dinner." },
        { label: "Recovery", text: "Walk 10 min." },
      ],
      encouragement: "Consistency wins.",
    });
    const b = parseBrief(raw);
    expect(b.greeting).toBe("Hey Derek");
    expect(b.blocks).toHaveLength(3);
    expect(b.blocks[0].label).toBe("Today");
  });

  it("strips ```json fences some models return", () => {
    const fenced = "```json\n" + JSON.stringify({ note: "hi", blocks: [{ label: "A", text: "b" }] }) + "\n```";
    const b = parseBrief(fenced);
    expect(b.note).toBe("hi");
    expect(b.blocks).toHaveLength(1);
  });

  it("filters out block entries missing label or text", () => {
    const raw = JSON.stringify({
      note: "x",
      blocks: [
        { label: "Ok", text: "yes" },
        { label: "", text: "no label" },
        { label: "no text", text: "" },
        null,
      ],
    });
    const b = parseBrief(raw);
    expect(b.blocks).toHaveLength(1);
    expect(b.blocks[0].label).toBe("Ok");
  });

  it("defaults every field to a safe string when the payload is empty", () => {
    const b = parseBrief("{}");
    expect(b.greeting).toBe("");
    expect(b.note).toBe("");
    expect(b.blocks).toEqual([]);
  });
});

describe("safeParseBrief", () => {
  it("returns null on invalid JSON instead of throwing", () => {
    expect(safeParseBrief("not json at all")).toBeNull();
  });

  it("returns null on parseable-but-empty briefs (no note, no blocks)", () => {
    expect(safeParseBrief("{}")).toBeNull();
  });

  it("returns null when blocks is present but empty", () => {
    expect(safeParseBrief(JSON.stringify({ note: "x", blocks: [] }))).toBeNull();
  });

  it("returns the brief when it has a note and at least one block", () => {
    const raw = JSON.stringify({ note: "x", blocks: [{ label: "A", text: "b" }] });
    const b = safeParseBrief(raw);
    expect(b).not.toBeNull();
    expect(b!.blocks).toHaveLength(1);
  });
});

describe("fallbackBrief", () => {
  it("always returns exactly three blocks (Today, Fuel, Recovery)", () => {
    const pos = getProgramPosition(daysBack(15), NOW);
    const b = fallbackBrief({ profile: PROFILE, position: pos });
    expect(b.blocks.map((x) => x.label)).toEqual(["Today", "Fuel", "Recovery"]);
  });

  it("Assessment Week uses baseline-check messaging", () => {
    const pos = getProgramPosition(undefined, NOW); // week 0
    const b = fallbackBrief({ profile: PROFILE, position: pos });
    expect(b.headline).toMatch(/baselines/i);
    expect(b.blocks[0].text).toMatch(/single-leg balance|push-ups|sit-to-stand/i);
  });

  it("mid-cycle uses the phase name + week in the headline", () => {
    const pos = getProgramPosition(daysBack(15), NOW); // week 2 (push)
    const b = fallbackBrief({ profile: PROFILE, position: pos });
    expect(b.headline).toBe("Push · Week 2");
    expect(b.note).toBe("You're in Push, week 2 of 22. Here's the plan for today.");
  });

  it("never names the phase as if it were the session's muscles", () => {
    // "today's Push session" on a Lower Body Monday reads as push muscles,
    // the same confusion blockNameRule exists for.
    const pos = getProgramPosition(daysBack(15), NOW);
    const cases: (Readiness | undefined)[] = [undefined, { sleep: "poor" }, { pain: "knee" }];
    for (const readiness of cases) {
      const b = fallbackBrief({ profile: PROFILE, position: pos, readiness });
      expect(b.blocks[0].text).not.toMatch(/\bPush (session|day)\b/);
    }
  });

  it("autoregulates when readiness.pain is set", () => {
    const pos = getProgramPosition(daysBack(15), NOW);
    const b = fallbackBrief({
      profile: PROFILE,
      position: pos,
      readiness: { pain: "left knee 4/10" },
    });
    expect(b.blocks[0].text).toMatch(/regress|pain-free|left knee/i);
  });

  it("autoregulates when readiness.sleep is poor", () => {
    const pos = getProgramPosition(daysBack(15), NOW);
    const b = fallbackBrief({
      profile: PROFILE,
      position: pos,
      readiness: { sleep: "poor" },
    });
    expect(b.blocks[0].text).toMatch(/70%|recover.*don't grind/i);
  });

  it("greets by first name only (handles multi-part names)", () => {
    const pos = getProgramPosition(daysBack(15), NOW);
    const multiName: UserProfile = { ...PROFILE, name: "Derek Van Der Beek" };
    const b = fallbackBrief({ profile: multiName, position: pos });
    expect(b.greeting).toBe("Hey Derek");
  });

  it("falls back to a bare 'Hey' when name is empty", () => {
    const pos = getProgramPosition(daysBack(15), NOW);
    const noName: UserProfile = { ...PROFILE, name: "" };
    const b = fallbackBrief({ profile: noName, position: pos });
    expect(b.greeting).toBe("Hey");
  });

  it("never returns an empty note or empty blocks (Today hero must always render)", () => {
    // Iterate a few program positions to catch regressions on any single branch.
    for (const days of [0, 8, 35, 70, 100, 130, 160, 400]) {
      const pos = getProgramPosition(daysBack(days), NOW);
      const b = fallbackBrief({ profile: PROFILE, position: pos });
      expect(b.note.length).toBeGreaterThan(0);
      expect(b.blocks.length).toBe(3);
      for (const block of b.blocks) {
        expect(block.text.length).toBeGreaterThan(0);
      }
    }
  });
});
