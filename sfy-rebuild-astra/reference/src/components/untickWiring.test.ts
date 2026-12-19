// untickWiring.test.ts — a logged set can be unticked (Derek, 2026-10-20:
// "There is no way to uncheck those exercises, which is a problem for users
// who filled something in incorrectly"), and the untick reaches the PR rebuild.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";

const src = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");

describe("untick a logged set", () => {
  const engine = src("components/EngineSession.tsx");
  const page = src("app/workout/page.tsx");

  it("the Done tick toggles and is never disabled once logged", () => {
    expect(engine).toMatch(/onPatch\(\{ completed: !set\.completed \}\)/);
    expect(engine).not.toMatch(/onPatch\(\{ completed: true \}\)\}\s*disabled=\{set\.completed\}/);
  });

  it("both weighted-row paths (straight sets and supersets) report an untick on a PR-tracked lift", () => {
    const calls = engine.match(/patch\.completed === false && set\.completed && ex\.prTracked\) onSetUnlogged\?\.\(/g) ?? [];
    expect(calls).toHaveLength(2);
  });

  it("the Workout tab rebuilds the PR from the day as it is after the untick", () => {
    expect(page).toMatch(/onSetUnlogged=\{\(name, weight, reps, segs\) => void uncheckPR\(name, weight, reps, segs\)\}/);
    expect(page).toMatch(/revokePRForUnticked\(\s*user\.uid,\s*exercise,\s*\{ weight, reps, unit \},\s*\{ id: logDocId/);
  });
});
