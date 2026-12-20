import { describe, it, expect } from "vitest";
import { detectRedFlags, minWarmupFor, playbookFor, REFER_MESSAGE } from "./adjustPlaybook";

describe("detectRedFlags — Derek's REFER list", () => {
  it("catches every red-flag category", () => {
    for (const note of [
      "I've been having chest pain on exertion",
      "shortness of breath when I warm up",
      "my foot is numb after squats",
      "tingling down my left arm",
      "I can't put weight on my knee",
      "my hand isn't working right",
      "intense pain in my shoulder",
      "the pain keeps me up at night",
      "my knee gave out on the stairs",
    ]) {
      expect(detectRedFlags(note), note).toBe(true);
    }
  });

  it("does NOT fire on normal gym talk", () => {
    for (const note of [
      "my left knee aches on squats",
      "only 25 minutes today",
      "hotel gym, dumbbells only",
      "chest day but my shoulder is achy",
      "slept badly, feeling sore",
      "sharp pinch in my elbow on curls",
    ]) {
      expect(detectRedFlags(note), note).toBe(false);
    }
  });
});

describe("minWarmupFor", () => {
  it("gives 65+ and injury-prone users the 5-minute floor", () => {
    expect(minWarmupFor({ ageBand: "65+", regressionsOn: false })).toBe(5);
    expect(minWarmupFor({ ageBand: "45-64", regressionsOn: true })).toBe(5);
    expect(minWarmupFor({ ageBand: "30-44", regressionsOn: false })).toBe(3);
    expect(minWarmupFor(null)).toBe(3);
  });
});

describe("playbookFor — Derek's actual rules are in the prompt", () => {
  it("pain playbook carries the signature substitutions and load rule", () => {
    const p = playbookFor("pain");
    expect(p).toContain("leg press LIGHT ONLY");
    expect(p).toContain("chest-supported row");
    expect(p).toContain("warm-up weight");
    expect(p).toContain("Achy");
  });

  it("time playbook carries the cut order and 20-min floor", () => {
    const t = playbookFor("time");
    expect(t).toContain("NEVER cut: power-primary and strength-primary");
    expect(t).toContain("ONE set");
    expect(t).toContain("arm circles, hip sways, cat/cow");
    expect(t).toContain("20 min");
  });

  it("equipment playbook carries DB/bodyweight maps and the PR rule", () => {
    const e = playbookFor("equipment");
    expect(e).toContain("goblet squat or Bulgarian");
    expect(e).toContain("pike push-ups");
    expect(e).toContain("work, not testing");
  });

  it("refer message never mentions AI and stays warm", () => {
    expect(REFER_MESSAGE).not.toMatch(/\bAI\b/i);
    expect(REFER_MESSAGE).toContain("Derek");
  });
});
