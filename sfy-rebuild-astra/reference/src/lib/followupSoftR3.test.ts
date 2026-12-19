import { describe, expect, it } from "vitest";
import { dashFreeText } from "./dashFree";

// PR #176 round 3 (Critiquito HOLD on head 0e0b5809): B1b, a spaced dash
// between two numbers is left exactly as written; only an unspaced em dash
// between numbers reads "to".

const EM = "\u2014";
const EN = "\u2013";

describe("B1b. a spaced en dash between numbers stays as written", () => {
  it.each([
    `You scored 62 ${EN} 8 points up`,
    `Your Youthspan Snapshot is 71 ${EN} 4 higher`,
    `Week 1 of 4 ${EN} 3 sessions`,
    `You're at 62 ${EN} 70 is next`,
  ])("%s", (input) => {
    const out = dashFreeText(input);
    expect(out).toBe(input);
    expect(out).toContain(` ${EN} `);
    expect(out).not.toContain(" to ");
  });
});

describe("numbers next to dashes", () => {
  it("an unspaced em dash between numbers still reads to, with or without a percent sign", () => {
    expect(dashFreeText(`Aim for 8${EM}10 reps.`)).toBe("Aim for 8 to 10 reps.");
    expect(dashFreeText(`Drop the load 5%${EM}10% next week`)).toBe("Drop the load 5% to 10% next week");
    expect(dashFreeText(`Rest 60${EM}90s ${EM} then go`)).toBe("Rest 60 to 90s. Then go");
  });

  it("a spaced dash after a percentage stays as written", () => {
    expect(dashFreeText(`Drop 5% ${EM} 10% next week`)).toBe(`Drop 5% ${EM} 10% next week`);
  });

  it("a spaced dash between numbers is not read as the start of a comma aside", () => {
    const out = dashFreeText(`Rest 2 ${EM} 3 minutes between sets ${EM} then go again`);
    expect(out).not.toContain("Rest 2, 3");
    expect(out).toBe(`Rest 2 ${EM} 3 minutes between sets. Then go again`);
  });

  it("an unspaced en dash range keeps its en dash", () => {
    expect(dashFreeText(`pause 1${EN}2s`)).toBe(`pause 1${EN}2s`);
  });

  it("other dashes still become sentence breaks or commas as before", () => {
    expect(dashFreeText(`calm ${EN} then go`)).toBe("calm. Then go");
    expect(dashFreeText(`Strength is solid ${EM} balance is the gap ${EM} focus there.`)).toBe(
      "Strength is solid. Balance is the gap. Focus there."
    );
    expect(dashFreeText(`Your score ${EM} 62 (top 20%) ${EM} puts you ahead`)).toBe("Your score, 62 (top 20%), puts you ahead");
    expect(dashFreeText(`Your score ${EM} 62 ${EM} puts you ahead`)).toBe("Your score, 62, puts you ahead");
  });
});
