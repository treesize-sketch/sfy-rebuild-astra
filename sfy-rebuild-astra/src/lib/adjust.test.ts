import { describe, it, expect } from "vitest";
import {
  safeParseAdjust,
  stripFounderVocative,
  fallbackTimeTrim,
  estimateSessionMinutes,
  parseTargetMinutes,
  matchTarget,
  type AdjExercise,
} from "./adjust";

function ex(name: string, role: string, sets = 3, completed = 0, rest = "90s"): AdjExercise {
  return {
    name,
    role,
    rest,
    coachingCue: role === "warmup" ? "10 min: bike, band pull-aparts." : "cue",
    prTracked: role === "power-primary",
    sets: Array.from({ length: sets }, (_, i) => ({
      targetReps: 8,
      weight: "",
      actualReps: "",
      completed: i < completed,
    })),
  };
}

const SESSION: AdjExercise[] = [
  ex("Dynamic Warmup", "warmup", 1),
  ex("Side Plank", "core", 3, 0, "30s"),
  ex("Med Ball Throw", "power-primary", 3),
  ex("Back Squat", "strength-primary", 4, 0, "150s"),
  ex("Leg Press", "accessory", 3),
  ex("Split Squat", "accessory", 3, 0, "60s"),
];

const modsOut = (mods: object[], reasoning = "Trainer says so.") => JSON.stringify({ reasoning, mods });

describe("duration math", () => {
  it("estimates sessions and parses time budgets", () => {
    const est = estimateSessionMinutes(SESSION);
    expect(est).toBeGreaterThan(30);
    expect(est).toBeLessThan(70);
    expect(parseTargetMinutes("only 25 minutes today")).toBe(25);
    expect(parseTargetMinutes("I have 45 min")).toBe(45);
    expect(parseTargetMinutes("5 min")).toBeNull(); // below sane floor
    expect(parseTargetMinutes("no numbers here")).toBeNull();
  });
});

describe("matchTarget — fuzzy name matching (the live-test killer)", () => {
  const REAL: AdjExercise[] = [
    ex("Dynamic Warmup", "warmup", 1),
    ex("Core: Side Plank + Hollow Hold", "core", 3, 0, "30s"),
    ex("Med Ball Rotational Throw", "power-primary", 3),
    ex("Bench Press (Seedman pause)", "strength-primary", 3, 0, "150s"),
    ex("Back Squat", "strength-primary", 4, 0, "150s"),
    ex("Split Squat", "accessory", 3),
  ];

  it("matches the model's cleaned-up names to authored names", () => {
    expect(matchTarget("Bench Press", REAL)?.name).toBe("Bench Press (Seedman pause)");
    expect(matchTarget("Side Plank", REAL)?.name).toBe("Core: Side Plank + Hollow Hold");
    expect(matchTarget("med ball throw", REAL)?.name).toBe("Med Ball Rotational Throw");
    expect(matchTarget("Bench Press (Seedman pause)", REAL)?.name).toBe("Bench Press (Seedman pause)");
  });

  it("returns null on ambiguous or unknown targets", () => {
    expect(matchTarget("Squat", REAL)).toBeNull(); // Back Squat vs Split Squat — ambiguous
    expect(matchTarget("Bulgarian Nonsense", REAL)).toBeNull();
    expect(matchTarget("", REAL)).toBeNull();
  });
});

describe("safeParseAdjust — mods application", () => {
  it("applies a pain swap: fresh sets, role kept, no PR flag, others untouched", () => {
    const out = safeParseAdjust(
      modsOut([{ target: "Back Squat", action: "swap", newName: "Goblet Squat", cue: "Light, upright." }], "Protecting the knee."),
      SESSION,
      "pain"
    );
    expect(out).not.toBeNull();
    expect(out!.exercises).toHaveLength(6);
    const swapped = out!.exercises.find((e) => e.name === "Goblet Squat")!;
    expect(swapped.role).toBe("strength-primary");
    expect(swapped.prTracked).toBe(false);
    expect(swapped.sets).toHaveLength(4);
    expect(out!.changes).toEqual(["Back Squat → Goblet Squat"]);
    expect(out!.exercises.find((e) => e.name === "Leg Press")).toBeTruthy();
  });

  it("accepts an EMPTY mods list (nothing aggravates it) with reasoning", () => {
    const out = safeParseAdjust(modsOut([], "Nothing here loads that wrist."), SESSION, "pain");
    expect(out).not.toBeNull();
    expect(out!.changes).toHaveLength(0);
    expect(out!.exercises).toHaveLength(6);
  });

  it("skips hallucinated targets but keeps valid mods", () => {
    const out = safeParseAdjust(
      modsOut([
        { target: "Bulgarian Nonsense", action: "swap", newName: "X" },
        { target: "Leg Press", action: "sets", sets: 2 },
      ]),
      SESSION,
      "time"
    );
    expect(out).not.toBeNull();
    expect(out!.changes).toEqual(["Leg Press: 3→2 sets"]);
  });

  it("changes list is a coalesced diff, never sequential steps", () => {
    // Model issues two sequential trims on the same exercise: 3→2 then 2→1.
    const out = safeParseAdjust(
      modsOut([
        { target: "Leg Press", action: "sets", sets: 2 },
        { target: "Leg Press", action: "sets", sets: 1 },
      ]),
      SESSION,
      "time"
    );
    expect(out).not.toBeNull();
    expect(out!.changes).toEqual(["Leg Press: 3→1 sets"]); // ONE line, final state
  });

  it("bails when ALL listed mods are unusable", () => {
    const out = safeParseAdjust(modsOut([{ target: "Ghost", action: "swap", newName: "X" }]), SESSION, "pain");
    expect(out).toBeNull();
  });

  it("hard-rejects dropping protected roles in time mode, and any drop in equipment mode", () => {
    expect(safeParseAdjust(modsOut([{ target: "Side Plank", action: "drop" }]), SESSION, "time")).toBeNull();
    expect(safeParseAdjust(modsOut([{ target: "Leg Press", action: "drop" }]), SESSION, "equipment")).toBeNull();
  });

  it("pain mode allows playbook-sanctioned drops (max 2), even power work", () => {
    const one = safeParseAdjust(modsOut([{ target: "Med Ball Throw", action: "drop" }], "Shoulder playbook says skip overhead power."), SESSION, "pain");
    expect(one).not.toBeNull();
    expect(one!.changes[0]).toContain("Dropped Med Ball Throw");
    const three = safeParseAdjust(
      modsOut([
        { target: "Med Ball Throw", action: "drop" },
        { target: "Leg Press", action: "drop" },
        { target: "Split Squat", action: "drop" },
      ]),
      SESSION,
      "pain"
    );
    expect(three).toBeNull(); // more than 2 drops = suspicious, bail
  });

  it("rest action only accepts meaningful cuts", () => {
    const out = safeParseAdjust(modsOut([{ target: "Leg Press", action: "rest", rest: "60s" }]), SESSION, "time");
    expect(out).not.toBeNull();
    expect(out!.exercises.find((e) => e.name === "Leg Press")!.rest).toBe("60s");
    // raising rest, or silly-low rest, is a no-op (and thus bails as all-unusable)
    expect(safeParseAdjust(modsOut([{ target: "Leg Press", action: "rest", rest: "180s" }]), SESSION, "time")).toBeNull();
  });

  it("warmup action compresses the cue but respects the user's floor", () => {
    const out = safeParseAdjust(
      modsOut([{ target: "Dynamic Warmup", action: "warmup", minutes: 1 }]),
      SESSION,
      "time",
      { minWarmupMinutes: 5 }
    );
    expect(out).not.toBeNull();
    const w = out!.exercises.find((e) => e.role === "warmup")!;
    expect(w.coachingCue).toContain("5 min");
    expect(out!.changes[0]).toContain("5 min");
  });

  it("allows dropping an accessory in time mode and reports the new estimate", () => {
    const out = safeParseAdjust(modsOut([{ target: "Split Squat", action: "drop" }]), SESSION, "time");
    expect(out).not.toBeNull();
    expect(out!.exercises).toHaveLength(5);
    expect(out!.changes).toEqual(["Dropped Split Squat"]);
    expect(out!.estimatedMinutes).toBeLessThan(estimateSessionMinutes(SESSION));
  });

  it("set reductions never go below completed sets", () => {
    const withDone = SESSION.map((e) => (e.name === "Leg Press" ? ex("Leg Press", "accessory", 3, 2) : e));
    const out = safeParseAdjust(modsOut([{ target: "Leg Press", action: "sets", sets: 1 }]), withDone, "time");
    expect(out).not.toBeNull();
    const lp = out!.exercises.find((e) => e.name === "Leg Press")!;
    expect(lp.sets).toHaveLength(2);
    expect(lp.sets.filter((s) => s.completed)).toHaveLength(2);
  });

  it("returns null on garbage or missing reasoning", () => {
    expect(safeParseAdjust("not json", SESSION, "pain")).toBeNull();
    expect(safeParseAdjust(JSON.stringify({ mods: [] }), SESSION, "pain")).toBeNull();
  });

  it("tolerates markdown fences", () => {
    const out = safeParseAdjust("```json\n" + modsOut([]) + "\n```", SESSION, "pain");
    expect(out).not.toBeNull();
  });
});

describe("fallbackTimeTrim — Derek's cut order", () => {
  it("cuts to a 30-minute budget without touching the mains", () => {
    const out = fallbackTimeTrim(SESSION, 30);
    expect(out.estimatedMinutes).toBeLessThanOrEqual(Math.round(30 * 1.15));
    expect(out.exercises.find((e) => e.name === "Back Squat")!.sets).toHaveLength(4);
    expect(out.exercises.find((e) => e.name === "Med Ball Throw")!.sets).toHaveLength(3);
    expect(out.exercises.find((e) => e.name === "Dynamic Warmup")).toBeTruthy();
    expect(out.changes.length).toBeGreaterThan(0);
  });

  it("under brutal budgets: core drops to 1 set (never gone) and warmup compresses to the floor", () => {
    const out = fallbackTimeTrim(SESSION, 15, 5);
    const core = out.exercises.find((e) => e.role === "core")!;
    expect(core.sets).toHaveLength(1);
    const warmup = out.exercises.find((e) => e.role === "warmup")!;
    expect(warmup.coachingCue).toContain("5 min");
  });

  it("different budgets produce different cuts", () => {
    const gentle = fallbackTimeTrim(SESSION, 45);
    const brutal = fallbackTimeTrim(SESSION, 25);
    expect(brutal.estimatedMinutes).toBeLessThan(gentle.estimatedMinutes);
    expect(brutal.changes.length).toBeGreaterThan(gentle.changes.length);
  });

  it("is honest when the target is unreachable without cutting main work", () => {
    const out = fallbackTimeTrim(SESSION, 10);
    expect(out.estimatedMinutes).toBeGreaterThan(10); // mains alone exceed 10
    expect(out.reasoning).toContain("floor");
  });

  it("never erases completed work", () => {
    const withDone = SESSION.map((e) => (e.name === "Split Squat" ? ex("Split Squat", "accessory", 3, 3) : e));
    const out = fallbackTimeTrim(withDone, 20);
    const ss = out.exercises.find((e) => e.name === "Split Squat");
    expect(ss).toBeTruthy();
    expect(ss!.sets.filter((s) => s.completed)).toHaveLength(3);
  });
});

// Live bug, 2026-07-26 beta test: a user named Ray was told "Derek, since you
// don't have a pull-up bar…". buildAdjustPrompt passes NO user name at all — the
// model borrowed the only human name in its context, since the prompt cites
// "Derek's playbook" a dozen times. Prompt now forbids it; this is the floor.
describe("stripFounderVocative — never address the user by the founder's name", () => {
  it("strips a bare leading vocative and recapitalizes", () => {
    expect(stripFounderVocative("Derek, since you don't have a pull-up bar, we'll swap the Dead Hang.")).toBe(
      "Since you don't have a pull-up bar, we'll swap the Dead Hang."
    );
  });

  it("strips greeting forms and assorted separators", () => {
    expect(stripFounderVocative("Hey Derek — swapped the KB Fly for a DB Fly.")).toBe("Swapped the KB Fly for a DB Fly.");
    expect(stripFounderVocative("OK Derek: trimmed today to fit.")).toBe("Trimmed today to fit.");
    expect(stripFounderVocative("derek, trimmed today.")).toBe("Trimmed today.");
  });

  it("leaves legitimate references to the method's author alone", () => {
    const s = "Swapped per Derek's playbook — same effort, expect a few more reps.";
    expect(stripFounderVocative(s)).toBe(s);
    const t = "This follows Derek's cut order.";
    expect(stripFounderVocative(t)).toBe(t);
  });

  it("is applied to model reasoning by safeParseAdjust", () => {
    const raw = JSON.stringify({
      reasoning: "Derek, swapped the barbell work for dumbbells.",
      mods: [{ target: "Back Squat", action: "swap", newName: "Goblet Squat", cue: "Chest tall." }],
    });
    const out = safeParseAdjust(raw, SESSION, "equipment");
    expect(out).toBeTruthy();
    expect(out!.reasoning).toBe("Swapped the barbell work for dumbbells.");
    expect(out!.reasoning).not.toContain("Derek");
  });
});
