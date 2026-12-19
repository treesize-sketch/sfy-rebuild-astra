// Derek's equipment-swap answers (2026-10-03), pinned.
//
// Global rule: every swapped move carries its own reps and its own cue.
// Nothing inherits from the authored lift: no "@ ~60%" note, no "/side" or
// "/leg" carried onto a two-sided move. Interim doses he gave: Squat Jump 3 x 5,
// Pike Push-Up 2 x 8. The Bodyweight and Home basics sessions, and the Week 1
// email that mirrors them, show no gear the member does not have.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { coreMovements, exercisesToSegments, type ClassicExercise } from "./classicSegments";
import { cooldownItems } from "./cooldownRoutine";
import { applyEquipmentTier, cleanReps, derekSwapTable, type EquipmentTier } from "./equipmentTier";
import { week1Day1Peek } from "./revealDepth";
import { buildWeek1Email } from "./week1Email";

const ex = (name: string, role: string, reps: string, sets = 3, cue = `${name} ${sets}×${reps} @ ~60%, RPE 6`, prTracked = false): ClassicExercise => ({
  name,
  role,
  rest: "60s",
  coachingCue: cue,
  prTracked,
  sets: Array.from({ length: sets }, () => ({ targetReps: parseInt(reps, 10) || 1, repsText: reps, weight: "", actualReps: "", completed: false })),
});

function one(e: ClassicExercise, tier: EquipmentTier) {
  const out = applyEquipmentTier([e], tier).exercises;
  expect(out).toHaveLength(1);
  const [x] = out;
  return { name: x.name, sets: x.sets.length, reps: x.sets[0]?.repsText, cue: x.coachingCue, pr: x.prTracked };
}

/** A real dash, a spaced hyphen used as one, or an arrow. */
const DASH = /[\u2014\u2013\u2192]| - /;

describe("Bodyweight swaps (Derek, 2026-10-03)", () => {
  const cases: [ClassicExercise, string, number, string, RegExp][] = [
    [ex("Box Jump", "power-primer", "3–4"), "Broad Jump", 3, "3-4", /stick the landing/],
    [ex("Pec Fly", "superset", "12–15"), "Wide Push-Up", 3, "12-15", /wider than your shoulders/],
    [ex("Rear Delt Fly", "superset", "12–15"), "Prone Y-T Raise", 3, "12-15", /Y, then a T/],
    [ex("Rolling DB French Press", "accessory", "10–12"), "Close-Grip Push-Up", 3, "10-12", /Hands a little narrower than your shoulders.*Next step: Chair Dip\./],
    [ex("DB Row", "strength-primary", "10–12"), "Anchored Towel Row", 3, "10-12", /Loop a towel/],
    [ex("Seated Leg Curl", "superset", "12–15", 2), "Sliding Leg Curl", 2, "12-15", /Towel under your heels on a hard floor/],
    [ex("Leg Extension", "superset", "12–15"), "Wall Sit", 3, "45-60s", /Next step: Reverse Nordic or Sissy Squat\./],
    [ex("Lateral Lunge Plate Slide", "superset", "10/side", 2), "Lateral Lunge with Towel Slide", 2, "10/side", /Towel under the sliding foot/],
    [ex("Hyperextension", "strength-primary", "10–12", 2), "Bodyweight Good Morning", 2, "10-12", /flat back/],
    [ex("Single-Leg Hyperextension", "superset", "12/leg"), "Single-Leg RDL", 3, "12/leg", /Hinge at the hip on one leg/],
    [ex("KB Clean", "power-primary", "5/side"), "Squat Jump", 3, "5", /land soft/],
    [ex("KB Swing", "power-primary", "10"), "Squat Jump", 3, "5", /land soft/],
    [ex("DB OHP, single-leg", "superset", "8/leg", 2), "Pike Push-Up", 2, "8", /Hips high/],
    [ex("Half-Kneeling DB OHP", "strength-primary", "10", 2), "Pike Push-Up", 2, "8", /Hips high/],
    [ex("Bench Press", "strength-primary", "10"), "Push-Up", 3, "10", /Full range/],
  ];
  for (const [authored, to, sets, reps, cue] of cases) {
    it(`${authored.name} becomes ${to}, ${sets} x ${reps}, with its own cue`, () => {
      const got = one(authored, "bodyweight");
      expect(got.name).toBe(to);
      expect(got.sets).toBe(sets);
      expect(got.reps).toBe(reps);
      expect(got.cue).toMatch(cue);
      // Nothing from the authored lift's cue rides along.
      expect(got.cue).not.toContain(authored.name);
      expect(got.cue).not.toMatch(/@\s*~|RPE/);
    });
  }

  it("drops DB Biceps Curl and keeps its superset partner as its own card", () => {
    const day = [ex("Rolling DB French Press", "superset", "12–15", 2), ex("DB Biceps Curl", "superset", "10–12", 2)];
    const { exercises, changes } = applyEquipmentTier(day, "bodyweight");
    expect(exercises.map((e) => e.name)).toEqual(["Close-Grip Push-Up"]);
    expect(changes).toContain("Dropped DB Biceps Curl. Your rows already work your biceps.");
    expect(exercises.some((e) => /towel curl/i.test(e.name))).toBe(false);
    const segs = exercisesToSegments(exercises);
    expect(segs.some((s) => s.kind === "superset")).toBe(false);
  });

  it("keeps Single-Leg Lateral Raise and adds the water bottle cue", () => {
    const got = one(ex("Single-Leg Lateral Raise", "superset", "12–15", 3, "Single-Leg Lateral Raise ★ 3×12–15"), "bodyweight");
    expect(got.name).toBe("Single-Leg Lateral Raise");
    expect(got.reps).toBe("12–15");
    expect(got.cue).toMatch(/Use water bottles or cans\.$/);
  });

  it("Suitcase Carry becomes Side Plank and the core row shows it", () => {
    const [x] = applyEquipmentTier([ex("Suitcase Carry", "core", "40", 2, "Suitcase Carry — 2×40 yds/side (frontal/anti-lateral)")], "bodyweight").exercises;
    expect(x.name).toBe("Side Plank");
    const rows = coreMovements(x.coachingCue);
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe("Side Plank");
    expect(rows[0].sets).toHaveLength(2);
    expect(rows[0].sets[0].repsLabel).toBe("30s/side");
    expect(rows[0].cues.join(" ")).toMatch(/Next step: a real suitcase carry with a loaded suitcase or bag\./);
    expect(x.coachingCue).not.toMatch(/suitcase carry —|yds/i);
  });

  it("Wall Sit is 3 x 45-60s and Side Plank 2 x 30s/side whatever the authored set count (Marcella, 2026-10-03)", () => {
    expect(one(ex("Leg Extension (Light)", "superset", "12", 2), "bodyweight")).toMatchObject({ name: "Wall Sit", sets: 3, reps: "45-60s" });
    expect(one(ex("Leg Extension", "superset", "12–15", 4), "home_basic")).toMatchObject({ name: "Wall Sit", sets: 3, reps: "45-60s" });
    const [plank] = applyEquipmentTier([ex("Suitcase Carry", "core", "40", 3, "Suitcase Carry 3×40 yds/side")], "bodyweight").exercises;
    expect(plank.sets).toHaveLength(2);
    expect(coreMovements(plank.coachingCue)[0].sets.map((s) => s.repsLabel)).toEqual(["30s/side", "30s/side"]);
  });

  it("a PR slot swapped to a timed hold is not a PR slot", () => {
    expect(one(ex("Leg Extension", "superset", "12–15", 3, "Leg Extension 3×12–15", true), "bodyweight").pr).toBe(false);
    expect(one(ex("Pec Fly", "superset", "12–15", 3, "Pec Fly 3×12–15", true), "bodyweight").pr).toBe(true);
  });
});

describe("Home basics swaps (Derek, 2026-10-03)", () => {
  it("Seated Leg Curl becomes Heel Slide with the ball curl as the next step", () => {
    const got = one(ex("Seated Leg Curl", "superset", "12–15", 2), "home_basic");
    expect(got).toMatchObject({ name: "Heel Slide", sets: 2, reps: "12-15" });
    expect(got.cue).toMatch(/Next step: Ball Leg Curl, if you own an exercise ball\./);
  });

  it("Leg Extension becomes Wall Sit and Box Jump becomes Broad Jump", () => {
    expect(one(ex("Leg Extension", "superset", "12–15"), "home_basic")).toMatchObject({ name: "Wall Sit", reps: "45-60s" });
    expect(one(ex("Box Jump", "power-primary", "4–5"), "home_basic")).toMatchObject({ name: "Broad Jump", reps: "4-5" });
  });

  it("keeps the dumbbell moves Derek did not swap for this tier", () => {
    for (const name of ["Rolling DB French Press", "DB Row", "DB Biceps Curl"]) {
      expect(one(ex(name, "accessory", "10–12"), "home_basic").name).toBe(name);
    }
  });
});

describe("Dead hang: stretch in the cooldown, grip hold as grip work", () => {
  it("a cooldown Dead Hang becomes a Doorway Lat Stretch with matching checklist text", () => {
    for (const tier of ["home_basic", "bodyweight"] as const) {
      for (const cue of ["Dead Hang 60s", "Deep Squat Hold 60s · Dead Hang 60s", "dead hang 2×30s, deep squat hold, cat-cow, breathing", "deep squat hold, dead hang, dynamic hip flow", "Holds (2 min)"]) {
        const [cool] = applyEquipmentTier([{ ...ex("Cooldown", "cooldown", "1", 1, cue) }], tier).exercises;
        expect(cool.coachingCue, cue).toMatch(/Doorway Lat Stretch 60s/);
        expect(cool.coachingCue, cue).not.toMatch(/hang/i);
        const items = cooldownItems(cool.coachingCue);
        const row = items.find((i) => i.label.startsWith("Doorway Lat Stretch"));
        expect(row, cue).toBeTruthy();
        expect(row!.note).toMatch(/door frame/);
        expect(row!.note).not.toMatch(/\bbar\b|hang/i);
        expect(row!.videoUrl).toBe("/demos/doorway-lat-stretch.mp4");
        expect(items.some((i) => /hang/i.test(i.label + (i.note ?? "")))).toBe(false);
      }
    }
  });

  it("Dead hang as grip work is a grip hold, not a stretch", () => {
    const hang = ex("Dead hang", "accessory", "15–20s");
    expect(one(hang, "home_basic").name).toBe("DB Farmer Hold");
    expect(one(hang, "bodyweight").name).toBe("Anchored Towel Row Hold");
    for (const tier of ["home_basic", "bodyweight"] as const) {
      const got = one(hang, tier);
      expect(got.reps).toBe("15-20s");
      expect(got.pr).toBe(false);
      expect(got.name).not.toMatch(/stretch/i);
    }
  });

  it("Full gym keeps every hang", () => {
    const day = [ex("Dead hang", "accessory", "20s"), ex("Cooldown", "cooldown", "1", 1, "Dead Hang 60s")];
    expect(applyEquipmentTier(day, "full_gym").exercises).toBe(day);
  });
});

describe("Hanging Leg Raise becomes Reverse Crunch in both tiers", () => {
  it("inside an authored core line, with its own cue", () => {
    const cue = "Hanging Leg Raise 3×8–12 *(sagittal)* + Side Plank 3×25–30s/side *(frontal)*";
    for (const tier of ["home_basic", "bodyweight"] as const) {
      const [core] = applyEquipmentTier([ex("Core", "core", "1", 1, cue)], tier).exercises;
      const rows = coreMovements(core.coachingCue);
      expect(rows.map((r) => r.name)).toEqual(["Reverse Crunch", "Side Plank"]);
      expect(rows[0].sets[0].repsLabel).toBe("8-12");
      expect(rows[0].cues.join(" ")).toMatch(/curl your hips up off the floor/);
      expect(rows[1].sets[0].repsLabel).toBe("25–30s/side"); // untouched
    }
  });

  it("as its own core exercise", () => {
    expect(one(ex("Hanging Leg Raise", "core", "8–12", 3, "Hanging Leg Raise 3×8–12"), "home_basic").name).toBe("Reverse Crunch");
  });
});

describe("dose rules", () => {
  it("cleans authored reps", () => {
    expect(cleanReps("5/side")).toBe("5");
    expect(cleanReps("8/leg")).toBe("8");
    expect(cleanReps("10–12")).toBe("10-12");
    expect(cleanReps("10 @ ~60%")).toBe("10");
    expect(cleanReps("8RM")).toBe("8");
    expect(cleanReps("10–12", "/leg")).toBe("10-12/leg");
    expect(cleanReps("5/side", "keep")).toBe("5/side");
    expect(cleanReps("10", "keep")).toBe("10");
  });

  it("a one-sided rung gets its per-leg dose; a two-sided rung on the same ladder does not", () => {
    const thrust = ex("Barbell Hip Thrust", "strength-primary", "10–12", 2);
    expect(one(thrust, "bodyweight")).toMatchObject({ name: "Single-Leg Hip Thrust", reps: "10-12/leg" });
    expect(applyEquipmentTier([thrust], "bodyweight", { hinge: 0 }).exercises[0]).toMatchObject({ name: "Glute Bridge" });
    expect(applyEquipmentTier([thrust], "bodyweight", { hinge: 0 }).exercises[0].sets[0].repsText).toBe("10-12");
  });

  it("every Derek swap cue and progression is plain: no dash, no arrow", () => {
    const table = derekSwapTable();
    expect(table.length).toBeGreaterThanOrEqual(20);
    for (const row of table) {
      expect(`${row.cue} ${row.progression ?? ""}`, row.to || row.match).not.toMatch(DASH);
    }
  });
});

describe("Week 1 email and Day 1 peek show only the gear the member has", () => {
  const TRIAL = "https://sfy-coach.vercel.app/onboarding?source=snapshot";
  const build = (equipment: string, tier: "efficient" | "optimal", weakArea = "Dead hang") =>
    buildWeek1Email({ score: 72, values: {}, planPath: true, weakArea, tier, equipment, trialUrl: TRIAL }).text;
  /** Lines the swap controls: lifts, primers, core, cooldown. */
  const swapLines = (text: string) =>
    text.split("\n").filter((l) => /^(\d+\. |Power primer: |Core: |Cooldown: )/.test(l));

  for (const tier of ["efficient", "optimal"] as const) {
    it(`Bodyweight (${tier}): no gear words, no inherited per-side reps`, () => {
      const lines = swapLines(build("bodyweight", tier));
      expect(lines.length).toBeGreaterThan(10);
      const text = lines.join("\n");
      expect(text).not.toMatch(/\b(barbell|cable|machine|kettlebell|kb|db|dumbbell|plate|box jump|hang|hanging)\b/i);
      expect(text).not.toMatch(/^\d+\. [^,]*bench/im);
      expect(text).not.toMatch(/@ ?~/);
      expect(text).not.toMatch(/Squat Jump, 3 x 5\/side|Pike Push-Up, 2 x 8\/leg/);
      for (const l of lines.filter((x) => /^\d+\. (Squat Jump|Pike Push-Up),/.test(x))) {
        expect(l).toMatch(/^\d+\. (Squat Jump, 3 x 5|Pike Push-Up, 2 x 8)(,|$)/);
      }
    });

    it(`Home basics (${tier}): no bar, box, machine, or kettlebell work`, () => {
      const text = swapLines(build("home_basic", tier)).join("\n");
      expect(text).not.toMatch(/\b(barbell|cable|machine|kettlebell|kb|box jump|leg extension|leg curl|hang|hanging)\b/i);
    });
  }

  it("Bodyweight lists the Derek swaps by name", () => {
    const opt = build("bodyweight", "optimal");
    for (const line of ["Power primer: Broad Jump, 3 x 3-4", "4. Wide Push-Up, 3 x 12-15", "5. Prone Y-T Raise, 3 x 12-15, rest 60s", "6. Close-Grip Push-Up, 3 x 10-12", "3. Anchored Towel Row, 3 x 10-12", "4. Pike Push-Up, 2 x 8", "5. Sliding Leg Curl, 2 x 12-15", "3. Single-Leg RDL, 3 x 12/leg", "4. Lateral Lunge with Towel Slide, 3 x 10/side", "5. Wall Sit, 3 x 45-60s", "Core: Reverse Crunch 3x8-12"]) {
      expect(opt).toContain(line);
    }
    expect(opt).not.toContain("Biceps Curl");
    const eff = build("bodyweight", "efficient");
    for (const line of ["1. Squat Jump, 3 x 5, rest 90s", "4. Pike Push-Up, 2 x 8, rest 60s", "5. Close-Grip Push-Up, 2 x 12-15, rest 60s", "1. Broad Jump, 3 x 4-5, rest 90s", "3. Bodyweight Good Morning, 2 x 10-12, rest 75s", "Cooldown: Doorway Lat Stretch 60s"]) {
      expect(eff).toContain(line);
    }
  });

  it("Home basics lists its Derek swaps and the new gear sentence", () => {
    const opt = build("home_basic", "optimal");
    for (const line of ["Power primer: Broad Jump, 3 x 3-4", "5. Heel Slide, 2 x 12-15", "5. Wall Sit, 3 x 45-60s", "Core: Reverse Crunch 3x8-12"]) expect(opt).toContain(line);
    const eff = build("home_basic", "efficient");
    expect(eff).toContain("You'll need a pair of adjustable dumbbells. A few lines use a band or a bench; swap or skip those if you don't have them. Three sessions");
    expect(eff).not.toContain("something to hang from");
  });

  it("swaps the Dead hang focus and Finish lines for the grip hold (they are email-only)", () => {
    for (const [equipment, hold] of [["home_basic", "DB Farmer Hold"], ["bodyweight", "Anchored Towel Row Hold"]]) {
      const text = build(equipment, "optimal");
      expect(text).toContain(`Your Week 1 focus: Hang time.\n${equipment === "home_basic" ? "No bar needed: a heavy hold trains the grip your hang test measures.\n" : ""}${hold}, 3 sets, 15 to 20 s, at the end of every session. Target 45 to 60 s total.`);
      expect(text).toContain(`Finish: ${hold}, 3 sets, 15 to 20 s, at the end of every session. Target 45 to 60 s total.`);
    }
  });

  it("the Day 1 peek prints the swapped move's own dose", () => {
    expect(week1Day1Peek({ timeTier: "efficient", equipmentTier: "bodyweight" }).lines).toEqual([
      "Squat Jump, 3 x 5",
      "Bulgarian Split Squat, 3 x 8/leg",
      "Single-Leg Hip Thrust, 2 x 10 to 12/leg",
    ]);
  });
});

describe("no session cache bump needed", () => {
  it("the workout page caches the /api/session result and swaps after reading it", () => {
    const page = readFileSync(new URL("../app/workout/page.tsx", import.meta.url), "utf8");
    const read = page.indexOf("localStorage.getItem(cacheKey)");
    const write = page.indexOf("localStorage.setItem(cacheKey, JSON.stringify(sess))");
    const swap = page.indexOf("applyEquipmentTier(");
    expect(read).toBeGreaterThan(0);
    expect(write).toBeGreaterThan(read);
    expect(swap).toBeGreaterThan(write);
  });
});
