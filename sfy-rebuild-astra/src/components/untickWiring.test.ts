// untickWiring.test.ts — a logged set can be unticked (Derek, 2026-10-20:
// "There is no way to uncheck those exercises, which is a problem for users
// who filled something in incorrectly"), and the untick reaches the PR rebuild.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";

const src = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");

describe("untick a logged set", () => {
  const engine = src("components/EngineSession.tsx");
  const page = src("components/WorkoutLog.tsx");

  it("the Done tick toggles and is never disabled once logged", () => {
    expect(engine).toMatch(/onChange\(\{ completed: !set\.completed \}\)/);
    expect(engine).not.toMatch(/onChange\(\{ completed: true \}\)\}\s*disabled=\{set\.completed\}/);
  });

  it("both weighted-row paths (straight sets and supersets) report an untick on a PR-tracked lift", () => {
    expect(engine).toContain('s.kind === "exercises" ? s.exercises : s.kind === "superset" ? [s.a,s.b]');
    expect(engine).toContain("onChange={patch => edit(segment,index,i,patch)}");
    expect(page).toContain("const row = segmentRows(next[which])[index]");
    expect(page).toContain("if (!row.prTracked) return");
    expect(page).toContain("persist(next,changed && old,changed ? record : undefined)");
  });

  it("the Workout tab rebuilds the PR from the day as it is after the untick", () => {
    expect(page.indexOf("Object.assign(set,patch)")).toBeGreaterThan(0);
    expect(page.indexOf("await revokePRForUnticked")).toBeGreaterThan(page.indexOf("Object.assign(set,patch)"));
    expect(page).toContain("revokePRForUnticked(uid,row.name,{weight:set.weight,reps:set.actualReps,unit}");
    expect(page).toContain("{id:workout.id,data:{segments:next,weightUnit:unit}}");
  });
});
