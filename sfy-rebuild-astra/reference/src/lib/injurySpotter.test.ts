// injurySpotter.test.ts — Spotter, the Today brief and every adjustment know
// about a saved injury, and Spotter can save or clear one.

import { describe, it, expect } from "vitest";
import { actionConfirmation, actionHref, parseSpotterAction } from "./spotterActions";
import { buildSystemPrompt, SPOTTER_TOOLS, type UserProfile } from "./gemini";
import { buildTodayBriefPrompt } from "./brief";
import { buildAdjustPrompt, type AdjExercise } from "./adjust";
import { applyInjuryAction, savedInjuriesBlock, type SavedInjury } from "./injuries";
import { getProgramPosition } from "./program";

const KNEE: SavedInjury = { region: "knee", side: "left", note: "achy on stairs", since: "2026-10-01T00:00:00.000Z" };

const profile = (injuries?: SavedInjury[]) =>
  ({
    name: "Sam",
    primaryGoal: "longevity",
    trainingStatus: "moderate",
    ageBand: "45-64",
    dietaryPreference: "vegan",
    timeTier: "efficient",
    skillTier: "foundation",
    equipmentTier: "full_gym",
    interventionLevel: 0,
    ...(injuries ? { injuries } : {}),
  }) as unknown as UserProfile;

describe("Spotter actions: save_injury / clear_injury", () => {
  it("are declared to the model", () => {
    const names = SPOTTER_TOOLS.map((t) => t.name);
    expect(names).toContain("save_injury");
    expect(names).toContain("clear_injury");
  });

  it("parses the model's words onto Derek's six areas", () => {
    expect(parseSpotterAction("save_injury", { region: "lower back", side: "left", note: "tight after sitting" })).toEqual({
      name: "save_injury",
      region: "low back", // low back has no side
      note: "tight after sitting",
    });
    expect(parseSpotterAction("save_injury", { region: "Knee", side: "LEFT" })).toEqual({
      name: "save_injury",
      region: "knee",
      side: "left",
    });
    expect(parseSpotterAction("save_injury", { region: "wrist" })).toMatchObject({ region: "elbow/wrist" });
    expect(parseSpotterAction("save_injury", { region: "spleen" })).toBeNull();
  });

  it("never saves a red flag as something to train around", () => {
    expect(parseSpotterAction("save_injury", { region: "knee", note: "numb and tingling down the leg" })).toBeNull();
  });

  it("clears one area or all of them", () => {
    expect(parseSpotterAction("clear_injury", { region: "knee" })).toEqual({ name: "clear_injury", region: "knee" });
    expect(parseSpotterAction("clear_injury", { region: "all" })).toEqual({ name: "clear_injury", region: "all" });
    expect(parseSpotterAction("clear_injury", {})).toBeNull();
  });

  it("is handled in place (no navigation) with a one-line confirmation", () => {
    const save = parseSpotterAction("save_injury", { region: "knee", side: "left" })!;
    expect(actionHref(save)).toBeNull();
    expect(actionConfirmation(save)).toMatch(/^Saved: left knee\./);
    expect(actionConfirmation({ name: "clear_injury", region: "all" })).toMatch(/^Cleared\./);
  });
});

describe("applying Spotter's save/clear to the saved list", () => {
  const now = new Date("2026-10-12T00:00:00Z");
  it("adds, updates in place (keeping the date), and clears", () => {
    const added = applyInjuryAction([], { name: "save_injury", region: "knee", side: "left" }, now);
    expect(added).toEqual([{ region: "knee", side: "left", since: now.toISOString() }]);
    const updated = applyInjuryAction([KNEE], { name: "save_injury", region: "knee", side: "left", note: "worse on stairs" }, now);
    expect(updated).toEqual([{ ...KNEE, note: "worse on stairs" }]);
    expect(applyInjuryAction([KNEE], { name: "clear_injury", region: "knee" })).toEqual([]);
    expect(applyInjuryAction([KNEE], { name: "clear_injury", region: "all" })).toEqual([]);
  });

  it("the chat page writes the result to the profile", async () => {
    const { readFileSync } = await import("node:fs");
    const page = readFileSync(new URL("../app/chat/page.tsx", import.meta.url), "utf8");
    expect(page).toContain("injuries: applyInjuryAction(normalizeInjuries(profile?.injuries), action)");
  });
});

describe("a pain swap knows the member's gear", () => {
  const ex: AdjExercise[] = [
    { name: "Back Squat", role: "strength-primary", rest: "180s", coachingCue: "", sets: [{ targetReps: 5, weight: "", actualReps: "", completed: false }] },
  ];
  it("a home member is told no machines; a gym member's prompt is unchanged", () => {
    expect(buildAdjustPrompt({ exercises: ex, mode: "pain", note: "left knee", equipmentTier: "home_basic" })).toMatch(
      /MEMBER'S EQUIPMENT: home basics[\s\S]*no leg press/
    );
    expect(buildAdjustPrompt({ exercises: ex, mode: "pain", note: "left knee", equipmentTier: "bodyweight" })).toContain(
      "MEMBER'S EQUIPMENT: bodyweight only"
    );
    expect(buildAdjustPrompt({ exercises: ex, mode: "pain", note: "left knee", equipmentTier: "full_gym" })).not.toContain(
      "MEMBER'S EQUIPMENT"
    );
  });
});

describe("the saved injury reaches every prompt", () => {
  it("prompt block is empty without one, so nothing changes for everyone else", () => {
    expect(savedInjuriesBlock([])).toBe("");
    expect(buildSystemPrompt(profile())).not.toContain("SAVED INJURIES (the member told");
  });

  it("Spotter's chat prompt carries it and is told not to make her repeat it", () => {
    const p = buildSystemPrompt(profile([KNEE]));
    expect(p).toContain("SAVED INJURIES (the member told");
    expect(p).toContain("left knee (achy on stairs)");
    expect(p).toMatch(/never ask them to re-explain it/);
  });

  it("asks about it once after two weeks (Derek's two-week rule), not before", () => {
    expect(savedInjuriesBlock([KNEE], new Date("2026-10-20T00:00:00Z"))).toMatch(/two weeks or more/);
    expect(savedInjuriesBlock([KNEE], new Date("2026-10-05T00:00:00Z"))).not.toMatch(/two weeks or more/);
  });

  it("the Today brief carries it", () => {
    const position = getProgramPosition(new Date(Date.now() - 7 * 86400000).toISOString(), new Date(), true);
    const p = buildTodayBriefPrompt({ profile: profile([KNEE]), position, dayName: "Monday", recent: { totalCheckIns: 3 } });
    expect(p).toContain("left knee (achy on stairs)");
  });

  it("no adjustment, in any mode, may swap in something that loads it", () => {
    const ex: AdjExercise[] = [
      { name: "Back Squat", role: "strength-primary", rest: "180s", coachingCue: "", sets: [{ targetReps: 5, weight: "", actualReps: "", completed: false }] },
    ];
    for (const mode of ["time", "equipment"] as const) {
      const p = buildAdjustPrompt({ exercises: ex, mode, note: "25 minutes", savedInjuries: [KNEE] });
      expect(p).toContain("STANDING INJURIES");
      expect(p).toContain("left knee");
      expect(p).toContain("PAIN SUBSTITUTION PLAYBOOK");
    }
    // Pain mode too (a sore shoulder today must not get a squat for the saved
    // knee), without the pain playbook printed twice.
    const pain = buildAdjustPrompt({ exercises: ex, mode: "pain", note: "right shoulder", savedInjuries: [KNEE] });
    expect(pain).toContain("STANDING INJURIES");
    expect(pain.split("PAIN SUBSTITUTION PLAYBOOK").length - 1).toBe(1);
    expect(buildAdjustPrompt({ exercises: ex, mode: "time", note: "25 minutes" })).not.toContain("STANDING INJURIES");
  });
});
