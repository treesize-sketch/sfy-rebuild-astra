// injuryWiring.test.ts — a saved injury is asked for, editable, and used.
//
// The rules live in lib/injuries.ts and lib/injuryDays.ts (tested there).
// These pin the joins a refactor could quietly cut.

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { showInjuryPrompt } from "./InjuryPromptCard";

const src = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");

describe("the one-time Home question", () => {
  it("shows until she adds an injury or says there's none", () => {
    expect(showInjuryPrompt({})).toBe(true);
    expect(showInjuryPrompt({ injuryPromptSeen: true })).toBe(false);
    expect(showInjuryPrompt({ injuries: [{ region: "knee", since: "2026-10-12" }] })).toBe(false);
    // Junk in the field is not an answer.
    expect(showInjuryPrompt({ injuries: [{ region: "spleen" }] })).toBe(true);
    expect(showInjuryPrompt(null)).toBe(false);
  });

  it("is on Home, and in Settings for good", () => {
    expect(src("app/dashboard/page.tsx")).toMatch(/<InjuryPromptCard[\s\S]*?offer=\{showInjuryPrompt\(profile\)\}/);
    expect(src("app/settings/page.tsx")).toMatch(/<InjuryEditor[\s\S]*?injuries=\{profile\?\.injuries\}/);
  });

  it("stays out of the onboarding quiz (invariant 15; waiting on Marcella's team)", () => {
    const routes = ["app/page.tsx","lib/guestOnboarding.ts"];
    if (existsSync(resolve(__dirname,"../app/onboarding/page.tsx"))) routes.push("app/onboarding/page.tsx");
    for (const path of routes) expect(src(path)).not.toMatch(/InjuryEditor|injuries:/);
  });
});

describe("the Workout tab uses it", () => {
  const page = src("components/WorkoutAdjust.tsx");

  it("fits the day with the SAME pain adjustment 'Something hurts' runs", () => {
    expect(page).toMatch(/runAdjust\("pain", injuryNote\(injuriesToday\)\)/);
  });

  it("only offers on days Derek's rules say load it", () => {
    expect(page).toMatch(/injuriesTouchingDay\(engineSession\?\.segments, savedInjuries\)/);
  });

  it("asks at most once a day, and never over logged sets or an adjustment she made", () => {
    expect(page).toMatch(/injuryCheckedAt: new Date\(\)\.toISOString\(\)/);
    const due = page.slice(page.indexOf("const injuryFitDue"), page.indexOf("const markInjuryChecked"));
    for (const guard of ["!injuryChecked", "!hasOriginal", "!adjInfo", "!hasCompletedWork("]) expect(due).toContain(guard);
  });

  it("reset puts the day back as authored and does not re-fit it", () => {
    const reset = page.slice(page.indexOf("const resetToOriginal"), page.indexOf("const linkedAction"));
    expect(reset).toContain("setInjuryChecked(true)");
    expect(reset).toContain("injuryCheckedAt: new Date().toISOString()");
  });

  it("never runs alongside a Spotter deep link, and one adjustment at a time", () => {
    expect(page).toMatch(/if \(searchParams\.get\("adjust"\) \|\| searchParams\.get\("reset"\)\) return;/);
    expect(page).toMatch(/if \(!segs \|\| adjBusy \|\| adjInFlightRef\.current\) return false;/);
  });

  it("an answer for a day she has left is dropped, not landed on the new day", () => {
    expect(page).toMatch(/if \(currentDayRef\.current !== day\)/);
  });

  it("the Home card and the gold card use the short copy", () => {
    const home = src("components/InjuryPromptCard.tsx");
    expect(home).toContain("Tell us once. On days that load it, we&apos;ll offer Derek&apos;s swaps.");
    expect(home).toContain("Not now");
    expect(home).not.toContain("Nothing right now");
    expect(home).not.toContain("Any day that loads it offers to fit the session around it");
    expect(page).toContain("Want Derek&apos;s swaps for it today? You can undo with Reset to original.");
    expect(page).toContain("Always fit it, don&apos;t ask");
    expect(page).not.toContain("pain playbook");
    expect(page).not.toContain("don&apos;t ask again");
  });

  it("'don't ask again' switches the member to automatic", () => {
    expect(page).toMatch(/if \(always\) void updateProfile\(\{ injuryAutoAdjust: true \}\)/);
    expect(page).toMatch(/if \(!profile\?\.injuryAutoAdjust \|\| !injuryFitDue \|\| injuryAutoRan\.current\) return;/);
  });

  it("the adjust panel offers to remember a pain it just worked around", () => {
    expect(page).toContain("Remember this. Fit every session around it");
    expect(page).toMatch(/setLastPainNote\(mode === "pain" \? note : null\)/);
  });
});
