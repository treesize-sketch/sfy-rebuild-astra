// Critiquito HOLD on #172 (2026-10-03): the card face of a swapped move.
//
// The face is shortCue of the card's cue: the clauses that fit in 14 words. A
// swapped move's face is its own short line (plus "Next step" when it fits),
// never cut off with "…", and never the effort note or the ladder note. Those
// render under "More detail", in plain sentences with no dash. Full gym, and
// the "Swap it" menus it shows, stay exactly as on main.
//
// Re-review (B4): only swap text is split into separate bullets, because a
// swapped card carries its cue as separate lines (cueLines). Authored cues go
// through extraDetailCues exactly as on main, so Full gym "More detail" is
// pinned card by card against main's output (fullGymMoreDetail.main.json).

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { BLOCKS } from "./program";
import { exercisesToSegments, type ClassicExercise } from "./classicSegments";
import { fullCue, shortCue } from "./cueText";
import { extraDetailCues } from "@/components/extraDetailCues";
import { applyEquipmentTier, tierSubsFor, type EquipmentTier } from "./equipmentTier";
import { parseDay } from "./parseSession";
import { listDays, sliceDay, sliceWeek, sourceKeyFor } from "./sessionPlan";
import type { SegExercise } from "./engineSession";

/** A real dash, a spaced hyphen used as one, or an arrow. */
const DASH = /[\u2014\u2013\u2192]| - /;
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Every classic session, shaped the way /api/session serves the workout page. */
function allSessions(): ClassicExercise[][] {
  const days: ClassicExercise[][] = [];
  for (const b of BLOCKS) {
    if (!["push", "pull", "drive", "balance"].includes(b.key)) continue;
    for (const tier of ["efficient", "optimal"] as const) {
      const src = BLOCK_SOURCES[sourceKeyFor(b.key, tier)!];
      for (let w = b.startWeek; w <= b.endWeek; w++) {
        const week = sliceWeek(src, w);
        for (const d of listDays(week)) {
          days.push(
            parseDay(sliceDay(week, d.id)).exercises.map((e) => ({
              name: e.name,
              role: e.role,
              rest: e.rest,
              coachingCue: e.cue,
              prTracked: e.prTracked,
              sets: Array.from({ length: Math.max(1, Math.min(8, e.sets)) }, () => ({
                targetReps: Math.max(1, e.reps),
                repsText: e.repsText || "",
                weight: "",
                actualReps: "",
                completed: false,
              })),
            }))
          );
        }
      }
    }
  }
  return days;
}

function cards(exercises: ClassicExercise[]): SegExercise[] {
  const out: SegExercise[] = [];
  for (const s of exercisesToSegments(exercises)) {
    if (s.kind === "exercises") out.push(...s.exercises);
    else if (s.kind === "superset") out.push(s.a, s.b);
  }
  return out;
}

const face = (c: SegExercise) => (c.cues.length ? shortCue(c.cues[0], { exerciseName: c.name }) : "");

describe("swapped card faces: short, whole, and plain", () => {
  const sessions = allSessions();

  it("covers the classic program", () => {
    expect(sessions.length).toBeGreaterThan(100);
  });

  for (const tier of ["home_basic", "bodyweight"] as const) {
    it(`${tier}: every card the swap changed has a whole face of 14 words or fewer, with no dash`, () => {
      let checked = 0;
      for (const day of sessions) {
        const authored = new Set(cards(day).map((c) => `${c.name}|${c.cues.join("|")}`));
        for (const c of cards(applyEquipmentTier(day, tier).exercises)) {
          if (authored.has(`${c.name}|${c.cues.join("|")}`)) continue;
          const f = face(c);
          // An authored cue that only lost a name is not ours to shorten.
          if (!f || /\d\s*[×x]\s*\d/.test(f)) continue;
          checked++;
          expect(f.endsWith("\u2026"), `${c.name}: ${f}`).toBe(false);
          expect(words(f), `${c.name}: ${f}`).toBeLessThanOrEqual(14);
          expect(f, c.name).not.toMatch(DASH);
          expect(f, c.name).not.toMatch(/Match the effort|Match effort|Ladder \d|Rung \d|hit the target/i);
        }
      }
      expect(checked).toBeGreaterThan(100);
    });
  }

  it("the effort note and the ladder note render under More detail, in plain sentences", () => {
    const [db] = applyEquipmentTier([ex("Back Squat", "strength-primary")], "home_basic").exercises;
    const dbCard = cards([db])[0];
    expect(face(dbCard)).toBe("Bulgarian split squat if a single DB runs light.");
    expect(extraDetailCues(dbCard.cues, { exerciseName: dbCard.name })).toEqual([
      "Match the effort, not the number. Expect more reps at this weight and stop 1 to 2 reps before you'd fail.",
    ]);

    const [push] = applyEquipmentTier([ex("Bench Press", "strength-primary")], "bodyweight").exercises;
    const pushCard = cards([push])[0];
    expect(face(pushCard)).toBe("Full range: chest to an inch off the floor, then full lockout.");
    expect(extraDetailCues(pushCard.cues, { exerciseName: pushCard.name })).toEqual([
      "Rung 2 of 4. Hit the target reps on every set and your next session moves up to Feet-Elevated Push-Up.",
    ]);

    const [top] = applyEquipmentTier([ex("Bench Press", "strength-primary")], "bodyweight", { hpress: 3 }).exercises;
    const topCard = cards([top])[0];
    expect(extraDetailCues(topCard.cues, { exerciseName: topCard.name })).toEqual([
      "Rung 4 of 4, the top rung. Add reps or slow the lowering to keep progressing.",
    ]);
  });

  it("a swapped card carries its cue as separate lines, each its own bullet with no dash", () => {
    let checked = 0;
    for (const tier of ["home_basic", "bodyweight"] as const) {
      for (const day of sessions) {
        const authored = new Set(day.map((e) => e.coachingCue));
        for (const e of applyEquipmentTier(day, tier).exercises) {
          if (!e.cueLines) continue;
          // A kept move's authored line is not swap text.
          const lines = e.cueLines.filter((l) => !authored.has(l));
          for (const line of [...lines, ...extraDetailCues(lines, { exerciseName: e.name })]) {
            checked++;
            expect(line, e.name).not.toMatch(DASH);
            expect(line, e.name).not.toMatch(/\u00b7/);
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(200);
  });

  it("each swap line is in order: how-to, effort, ladder, then a Next step that didn't fit", () => {
    expect(oneCard(ex("Seated Leg Curl", "superset", "12-15", 2), "home_basic").detail).toEqual([
      "Use a hard floor. Slide your heels back out under control.",
      "Next step: Ball Leg Curl, if you own an exercise ball.",
    ]);
    const [rdl] = applyEquipmentTier([ex("Romanian Deadlift", "strength-primary")], "home_basic").exercises;
    expect(rdl.cueLines).toEqual([
      "Single-leg RDL if the DBs run light.",
      "Match the effort, not the number. Expect more reps at this weight and stop 1 to 2 reps before you'd fail.",
    ]);
  });
});

function ex(name: string, role: string, reps = "10", sets = 3, cue = `${name} ${sets}\u00d7${reps} @ ~60%, RPE 6`): ClassicExercise {
  return {
    name,
    role,
    rest: "60s",
    coachingCue: cue,
    sets: Array.from({ length: sets }, () => ({ targetReps: parseInt(reps, 10) || 1, repsText: reps, weight: "", actualReps: "", completed: false })),
  };
}

function oneCard(e: ClassicExercise, tier: EquipmentTier) {
  const out = applyEquipmentTier([e], tier).exercises;
  const c = cards(out)[0];
  return { name: c.name, face: face(c), detail: extraDetailCues(c.cues, { exerciseName: c.name }) };
}

describe("moves with no demo clip show a whole face", () => {
  const cases: [ClassicExercise, EquipmentTier, string][] = [
    [ex("DB Row", "accessory", "10-12"), "bodyweight", "Anchored Towel Row"],
    [ex("Dead hang", "accessory", "15-20s"), "bodyweight", "Anchored Towel Row Hold"],
    [ex("Dead hang", "accessory", "15-20s"), "home_basic", "DB Farmer Hold"],
    [ex("Seated Leg Curl", "superset", "12-15", 2), "home_basic", "Heel Slide"],
    [ex("Lateral Lunge Plate Slide", "superset", "10/side", 2), "bodyweight", "Lateral Lunge with Towel Slide"],
    [ex("Pec Fly", "superset", "12-15"), "bodyweight", "Wide Push-Up"],
    [ex("Rolling DB French Press", "accessory", "10-12"), "bodyweight", "Close-Grip Push-Up"],
  ];
  for (const [authored, tier, to] of cases) {
    it(`${to} (${tier})`, () => {
      const got = oneCard(authored, tier);
      expect(got.name).toBe(to);
      expect(got.face.endsWith("\u2026"), got.face).toBe(false);
      expect(words(got.face), got.face).toBeLessThanOrEqual(14);
      for (const t of [got.face, ...got.detail]) expect(t).not.toMatch(DASH);
    });
  }

  it("both towel moves check the anchor before the member leans back", () => {
    for (const [name, reps] of [["DB Row", "10-12"], ["Dead hang", "15-20s"]]) {
      expect(oneCard(ex(name, "accessory", reps), "bodyweight").face).toContain("Test that it won't slip before you lean back.");
    }
  });

  it("Close-Grip Push-Up says narrower than your shoulders, with its next step", () => {
    expect(oneCard(ex("Rolling DB French Press", "accessory", "10-12"), "bodyweight").face).toBe(
      "Hands a little narrower than your shoulders, elbows tucked in. Next step: Chair Dip."
    );
  });

  it("the Side Plank core card keeps its face whole; the next step goes under More detail", () => {
    const [x] = applyEquipmentTier([ex("Suitcase Carry", "core", "40", 2, "Suitcase Carry 2\u00d740 yds/side")], "bodyweight").exercises;
    const [row] = cards([x]);
    expect(face(row)).toBe("Elbow under your shoulder, body in one straight line, hips up.");
    expect(extraDetailCues(row.cues, { exerciseName: row.name })).toEqual([
      "Next step: a real suitcase carry with a loaded suitcase or bag.",
    ]);
  });

  it("Reverse Crunch says what to do, without the authored plane label", () => {
    const cue = "Hanging Leg Raise 3\u00d78\u201312 *(sagittal)* + Side Plank 3\u00d725\u201330s/side *(frontal)*";
    const [core] = applyEquipmentTier([ex("Core", "core", "1", 1, cue)], "bodyweight").exercises;
    const [crunch] = cards([core]);
    expect(crunch.name).toBe("Reverse Crunch");
    expect(crunch.cues.join(" ")).toBe("knees bent, curl your hips up off the floor, then lower slowly");
  });

  it("an authored coaching tail stays the Reverse Crunch cue and out of its name", () => {
    const cue = "Hanging Leg Raise: 2\u00d710 \u2014 knees to chest, no swing \u00b7 Side Hip Lift: 2\u00d78/side";
    const [core] = applyEquipmentTier([ex("Core", "core", "1", 1, cue)], "home_basic").exercises;
    const rows = cards([core]);
    expect(rows.map((r) => r.name)).toEqual(["Reverse Crunch", "Side Hip Lift"]);
    expect(rows[0].sets.map((s) => s.repsLabel)).toEqual(["10", "10"]);
  });
});

describe("swapped moves in a superset", () => {
  it("show one Form cues bullet per line, never clauses joined with a middle dot", () => {
    const day = [ex("Pec Fly", "superset", "12-15"), ex("Rear Delt Fly", "superset", "12-15")];
    const seg = exercisesToSegments(applyEquipmentTier(day, "bodyweight").exercises).find((s) => s.kind === "superset");
    if (!seg || seg.kind !== "superset") throw new Error("no superset");
    expect(seg.b.name).toBe("Prone Y-T Raise");
    // GroupCues renders fullCue of each cue as its own bullet.
    expect(seg.b.cues.map(fullCue)).toEqual([
      "Lie face down, thumbs up. Lift your arms into a Y, then a T.",
      "Squeeze your shoulder blades. One Y and one T is one rep.",
    ]);
    for (const c of [...seg.a.cues, ...seg.b.cues]) expect(c).not.toMatch(/\u00b7|\u2014/);
  });
});

describe("DB Farmer Hold", () => {
  it("asks for a heavy pair held with tall posture, not the heaviest", () => {
    const got = oneCard(ex("Dead hang", "accessory", "15-20s"), "home_basic");
    expect(got.face).toBe("Use a heavy pair you can hold with tall posture. Squeeze hard.");
    expect([got.face, ...got.detail].join(" ")).not.toMatch(/heaviest/i);
  });
});

describe("Full gym More detail is the same as main", () => {
  // extraDetailCues for every Full gym card. Regenerated when parseDay stopped
  // clipping cues at 150 characters, so More detail can show the ending the
  // slice used to drop. The "Learn, no PR yet." sentence is dropped whole, not
  // left as "Learn, yet." A sentence that begins with "Tier:" is internal and
  // is not stored. Only cards with a More detail list are stored; every
  // other card must still have none.
  const MAIN = JSON.parse(readFileSync(new URL("./fullGymMoreDetail.main.json", import.meta.url), "utf8")) as {
    cards: number;
    withDetail: [string, string, string[]][];
  };

  it("every Full gym card renders the same More detail as main", () => {
    const got: [string, string, string[]][] = [];
    let total = 0;
    const continuations: [string, string, string[]][] = [];
    const movedToFace: [string, string][] = [];
    for (const b of BLOCKS) {
      if (!["push", "pull", "drive", "balance"].includes(b.key)) continue;
      for (const tier of ["efficient", "optimal"] as const) {
        const src = BLOCK_SOURCES[sourceKeyFor(b.key, tier)!];
        for (let w = b.startWeek; w <= b.endWeek; w++) {
          const week = sliceWeek(src, w);
          for (const d of listDays(week)) {
            const day = parseDay(sliceDay(week, d.id)).exercises.map((e) => ({
              name: e.name,
              role: e.role,
              rest: e.rest,
              coachingCue: e.cue,
              prTracked: e.prTracked,
              sets: Array.from({ length: Math.max(1, Math.min(8, e.sets)) }, () => ({
                targetReps: Math.max(1, e.reps),
                repsText: e.repsText || "",
                weight: "",
                actualReps: "",
                completed: false,
              })),
            }));
            // M04 split unpaired sets into three additional cards. Check them
            // separately and retain the exact 947 original slot expectations.
            let i = 0;
            for (const seg of exercisesToSegments(applyEquipmentTier(day, "full_gym").exercises)) {
              const rows = seg.kind === "exercises" ? seg.exercises : seg.kind === "superset" ? [seg.a, seg.b] : [];
              for (const c of rows) {
                const key = `${b.key}/${tier}/W${w}/${d.id}#${i}`;
                const detail = extraDetailCues(c.cues, { exerciseName: c.name });
                if (seg.id.endsWith("-remaining")) {
                  continuations.push([key, c.name, detail]);
                  continue;
                }
                total++;
                i++;
                if (key === "push/efficient/W1/2#1" || key === "push/efficient/W1/2#6") {
                  expect(detail).toEqual([]);
                  movedToFace.push([key, face(c)]);
                  got.push([key, c.name, [face(c)]]);
                } else if (detail.length) got.push([key, c.name, detail]);
              }
            }
          }
        }
      }
    }
    expect(movedToFace).toEqual([
      ["push/efficient/W1/2#1", "frontal"],
      ["push/efficient/W1/2#6", "frontal/anti-lateral"],
    ]);
    expect(continuations).toEqual([
      ["drive/efficient/W17/2#7", "DB OHP on One Leg", []],
      ["drive/optimal/W17/1#7", "Single-Arm Preacher Curl", ["then 1×8 heavier)"]],
      ["drive/optimal/W17/2#6", "Flat Barbell Bench", []],
    ]);
    expect(total + continuations.length).toBe(950);
    expect(total).toBe(MAIN.cards);
    expect(got).toEqual(MAIN.withDetail);
  });
});

describe("Swap it menus", () => {
  // Main's tierSubsFor output for these names (1882d300), pinned. Full gym, and
  // any caller that passes no tier, must get exactly this.
  const MAIN: Record<string, { to: string; cue: string }[]> = {
    "Leg Extension": [],
    "Seated Leg Curl": [],
    "Pec Fly": [],
    "Rear Delt Fly": [],
    "Box Jump": [],
    "DB Row": [],
    "Suitcase Carry": [],
    "Hanging Leg Raise": [],
    "Rolling DB French Press": [],
    "DB Biceps Curl": [],
    Hyperextension: [],
    "Lateral Lunge Plate Slide": [],
    "Dead Hang": [{ to: "Doorway Lat Stretch", cue: "Grip a door frame, sit your hips back, let the lats lengthen. 60s." }],
    "Cable Woodchop": [
      { to: "Band Woodchop", cue: "Tie a band off at shoulder height to chop down, ankle height to lift up \u2014 same line of pull as the cable." },
      { to: "Kazakhstan Crunch", cue: "Rotate under control \u2014 drive the far shoulder across, don't yank the neck." },
    ],
    "Back Squat": [
      { to: "Goblet Squat", cue: "Match effort, not the number \u2014 expect higher reps at this load; stop 1\u20132 reps shy of failure. Bulgarian split squat if a single DB runs light." },
      { to: "B-Stance Chair Squat", cue: "Rear foot elevated; controlled depth." },
      { to: "Split Squat", cue: "Rear foot elevated; controlled depth." },
      { to: "Bulgarian Split Squat", cue: "Rear foot elevated; controlled depth." },
      { to: "Deficit Bulgarian Split Squat", cue: "Rear foot elevated; controlled depth." },
    ],
  };

  for (const [name, expected] of Object.entries(MAIN)) {
    it(`Full gym menu for ${name} is the same as main`, () => {
      expect(tierSubsFor(name)).toEqual(expected);
      expect(tierSubsFor(name, "full_gym")).toEqual(expected);
    });
  }

  it("a geared tier gets Derek's swap for that tier only", () => {
    expect(tierSubsFor("Leg Extension", "bodyweight").map((s) => s.to)).toEqual(["Wall Sit"]);
    expect(tierSubsFor("Seated Leg Curl", "home_basic").map((s) => s.to)).toEqual(["Heel Slide"]);
    expect(tierSubsFor("Seated Leg Curl", "bodyweight").map((s) => s.to)).toEqual(["Sliding Leg Curl"]);
    expect(tierSubsFor("DB Biceps Curl", "bodyweight")).toEqual([]);
  });
});
