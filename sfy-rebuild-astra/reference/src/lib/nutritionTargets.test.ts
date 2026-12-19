import { describe, it, expect } from "vitest";
import {
  targetsFor,
  weightKg,
  plateSignals,
  silentTargetsBlock,
  type LoggedPlate,
  type TargetProfile,
} from "./nutritionTargets";

// The single most important property of this module: numbers go IN, food comes
// OUT. Every test below is really a version of that.

describe("targetsFor — KB §4.1 bands, not invented ones", () => {
  it("maps each goal to its authored band", () => {
    expect(targetsFor({ primaryGoal: "longevity" }).band).toMatchObject({ min: 1.0, max: 1.2 });
    expect(targetsFor({ primaryGoal: "balanced" }).band).toMatchObject({ min: 1.4, max: 1.6 });
    expect(targetsFor({ primaryGoal: "physique" }).band).toMatchObject({ min: 1.6, max: 2.0 });
    expect(targetsFor({ primaryGoal: "fat_loss" }).band).toMatchObject({ min: 1.8, max: 2.2 });
  });

  it("defaults an unknown/missing goal to Balanced rather than guessing high", () => {
    expect(targetsFor({}).band).toMatchObject({ min: 1.4, max: 1.6 });
  });

  it("applies the §4.4 65+ bump on top of any profile", () => {
    const b = targetsFor({ primaryGoal: "longevity", ageBand: "65+" }).band;
    expect(b.min).toBeCloseTo(1.2);
    expect(b.max).toBeCloseTo(1.6);
    // …and does NOT apply below 65.
    expect(targetsFor({ primaryGoal: "longevity", ageBand: "45-64" }).band.min).toBeCloseTo(1.0);
  });

  it("never produces a band outside the KB's stated floor and ceiling", () => {
    const goals: TargetProfile["primaryGoal"][] = ["longevity", "balanced", "performance", "physique", "fat_loss"];
    const ages: TargetProfile["ageBand"][] = ["under30", "30-44", "45-64", "65+"];
    for (const primaryGoal of goals) {
      for (const ageBand of ages) {
        const { band } = targetsFor({ primaryGoal, ageBand });
        expect(band.min).toBeGreaterThanOrEqual(1.0);
        // 2.2 (fat loss ceiling) + 0.4 (65+ bump) is the highest the KB allows.
        expect(band.max).toBeLessThanOrEqual(2.6);
        expect(band.min).toBeLessThan(band.max);
      }
    }
  });
});

describe("weightKg — refuses to coach off a number it can't trust", () => {
  it("returns null when weight is absent (the normal case today)", () => {
    expect(weightKg({})).toBeNull();
    expect(targetsFor({}).grams).toBeNull();
    expect(targetsFor({}).perMealGrams).toBeNull();
  });

  it("converts pounds to kg", () => {
    expect(weightKg({ weight: 180 })!).toBeCloseTo(81.6, 1);
  });

  it("rejects a kg/lb unit mix-up instead of coaching off a 2.2x error", () => {
    expect(weightKg({ weight: 68 })).toBeNull(); // someone typed kg
    expect(weightKg({ weight: 0 })).toBeNull();
    expect(weightKg({ weight: -5 })).toBeNull();
    expect(weightKg({ weight: 900 })).toBeNull();
    expect(weightKg({ weight: NaN })).toBeNull();
  });

  it("computes absolute grams only once a weight exists", () => {
    const t = targetsFor({ primaryGoal: "physique", weight: 176 });
    expect(t.grams).not.toBeNull();
    expect(t.grams!.min).toBe(128); // 1.6 g/kg x 79.8 kg
    expect(t.perMealGrams).toBe(24); // 0.3 g/kg, KB §4.5
  });
});

describe("plateSignals — the silent running tally", () => {
  const plate = (o: Partial<LoggedPlate>): LoggedPlate => ({
    meal: "a bowl",
    observations: [],
    plantStrength: "",
    proteinFeel: "solid",
    ...o,
  });

  it("finds no gap with nothing logged — it must not invent a problem", () => {
    const s = plateSignals([]);
    expect(s.plates).toBe(0);
    expect(s.gap).toBeNull();
    expect(s.onATear).toBe(false);
  });

  it("forgives a single thin plate (80/20 is a design principle, not a failure)", () => {
    expect(plateSignals([plate({ proteinFeel: "light" })]).gap).toBeNull();
  });

  it("flags a protein anchor only after two light plates in a row", () => {
    const s = plateSignals([plate({ proteinFeel: "light" }), plate({ proteinFeel: "light" })]);
    expect(s.lightProteinRun).toBe(2);
    expect(s.gap).toBe("protein_anchor");
  });

  it("breaks the light run as soon as a solid plate appears", () => {
    const s = plateSignals([plate({ proteinFeel: "light" }), plate({ proteinFeel: "hearty" }), plate({ proteinFeel: "light" })]);
    expect(s.lightProteinRun).toBe(1);
    expect(s.gap).not.toBe("protein_anchor");
  });

  it("detects greens and beans from either the meal name or the observations", () => {
    const s = plateSignals([
      plate({ meal: "big kale salad", observations: ["hearty lentils"] }),
      plate({ meal: "tofu scramble", observations: ["lots of spinach"] }),
      plate({ meal: "chickpea curry", plantStrength: "broccoli everywhere" }),
    ]);
    expect(s.greensPlates).toBe(3);
    expect(s.beanPlates).toBe(3);
    expect(s.gap).toBeNull();
  });

  it("flags missing greens after three plates, beans after four", () => {
    const bland = plate({ meal: "pasta", observations: ["white pasta"], proteinFeel: "solid" });
    expect(plateSignals([bland, bland]).gap).toBeNull();
    expect(plateSignals([bland, bland, bland]).gap).toBe("greens");

    const greensOnly = plate({ meal: "green salad", observations: ["big pile of greens"], proteinFeel: "solid" });
    expect(plateSignals([greensOnly, greensOnly, greensOnly]).gap).toBeNull();
    expect(plateSignals([greensOnly, greensOnly, greensOnly, greensOnly]).gap).toBe("beans");
  });

  it("recognises a genuinely good run so the coach can just say well done", () => {
    const good = plate({ meal: "lentil and kale bowl", observations: ["hearty lentils", "lots of greens"], proteinFeel: "hearty" });
    const s = plateSignals([good, good, good]);
    expect(s.gap).toBeNull();
    expect(s.onATear).toBe(true);
  });

  it("only looks at the recent window — a bad Tuesday doesn't follow you to Friday", () => {
    const light = plate({ proteinFeel: "light" });
    const good = plate({ meal: "tempeh and kale", observations: ["greens"], proteinFeel: "hearty" });
    const s = plateSignals([good, good, good, good, good, light, light, light], 5);
    expect(s.plates).toBe(5);
    expect(s.lightProteinRun).toBe(0);
  });
});

describe("silentTargetsBlock — the promise the tab makes", () => {
  const withWeight: TargetProfile = { primaryGoal: "physique", weight: 190, interventionLevel: 2 };

  it("carries the never-say-a-number instruction in every variant", () => {
    for (const p of [{}, withWeight, { primaryGoal: "fat_loss" as const, ageBand: "65+" as const }]) {
      expect(silentTargetsBlock({ profile: p })).toMatch(/NEVER state, imply, approximate, or invite a number/);
    }
  });

  it("tells the model to translate targets into named foods and household portions", () => {
    expect(silentTargetsBlock({ profile: withWeight })).toMatch(/Translate every target into FOOD/);
  });

  it("passes grams to the model ONLY when a real weight exists, and marks them unspeakable", () => {
    const none = silentTargetsBlock({ profile: { primaryGoal: "physique" } });
    expect(none).toMatch(/Body weight unknown/);
    expect(none).not.toMatch(/Absolute daily target/);

    const some = silentTargetsBlock({ profile: withWeight });
    expect(some).toMatch(/Absolute daily target \d+–\d+ g protein/);
    expect(some).toMatch(/NEVER say it/);
  });

  it("never asks the member to weigh themselves to unlock coaching", () => {
    expect(silentTargetsBlock({ profile: {} })).toMatch(/NEVER ask the member their weight/);
  });

  it("withholds the timing dial below Level 1 (KB §5 makes it Level 1+)", () => {
    expect(silentTargetsBlock({ profile: { interventionLevel: 0 } })).not.toMatch(/Timing dial/);
    expect(silentTargetsBlock({ profile: { interventionLevel: 1 } })).toMatch(/Timing dial/);
  });

  it("turns a light-protein run into a food instruction, not a scolding", () => {
    const out = silentTargetsBlock({
      profile: { primaryGoal: "balanced" },
      recentPlates: [{ proteinFeel: "light" }, { proteinFeel: "light" }],
    });
    expect(out).toMatch(/specific protein anchor/);
    expect(out).toMatch(/warmly, as a build rather than a correction/);
    expect(out).toMatch(/Do not mention that you have been counting anything/);
  });

  it("tells the coach to praise, not to manufacture a correction, on a good run", () => {
    const good: LoggedPlate = {
      meal: "lentil and kale bowl",
      observations: ["hearty lentils", "lots of greens"],
      proteinFeel: "hearty",
    };
    const out = silentTargetsBlock({ profile: {}, recentPlates: [good, good, good] });
    expect(out).toMatch(/Do NOT manufacture a correction/);
  });

  it("never emits the banned outward vocabulary", () => {
    const variants = [
      silentTargetsBlock({ profile: {} }),
      silentTargetsBlock({ profile: withWeight }),
      silentTargetsBlock({ profile: { primaryGoal: "fat_loss", ageBand: "65+", weight: 210, interventionLevel: 3 } }),
    ];
    for (const v of variants) {
      expect(v).not.toMatch(/\bAI\b|machine learning|\bLLM\b|powered by AI/i);
    }
  });
});
