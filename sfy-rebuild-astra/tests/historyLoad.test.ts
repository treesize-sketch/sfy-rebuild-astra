import { expect, it } from "vitest";
import { reopenDay, sessionId, type SavedSession } from "@/stores/history";
import { sessionCacheKey } from "@/lib/sessionCache";
import { classicSegmentsFor } from "@/lib/classicDay";
import { parseDay } from "@/lib/parseSession";
import history from "@/lib/fixtures/c-history-session.json";

const current = classicSegmentsFor(parseDay("### Monday\n- **A. Back Squat** — 3×6, rest 120s"));
const fixture = history as SavedSession;

it("prefers adjusted segments and preserves the immutable original and unrelated fields", () => {
  const result = reopenDay(current, fixture);
  expect(result).toEqual(history.segments);
  result[0].title = "changed";
  expect(history.segments[0].title).toBe("Warm-up");
  expect(history.originalSegments[0].id).toBe("a");
});

it("adopts corrected targets by name for unadjusted saves with stale segment IDs", () => {
  const saved = { originalSegments: null, segments: [fixture.segments![1]] };
  const restored = reopenDay(current, saved);
  const lift = restored.find(s => s.title === "Back Squat");
  if (lift?.kind !== "exercises") throw Error("Missing lift");
  expect(lift.exercises[0].sets.map(s => [s.weight, s.targetReps])).toEqual([["135", 6], ["185", 6], ["155", 6]]);
  expect(lift.exercises[0].restSec).toBe(120);
});

it("loads a legacy summary without fabricating two more completed sets", () => {
  const result = reopenDay(current, { exercises: fixture.exercises });
  const lift = result.find(s => s.title === "Back Squat");
  if (lift?.kind !== "exercises") throw Error("Missing lift");
  expect(lift.exercises[0].sets.map(s => [s.weight, s.completed])).toEqual([["185", true], ["", false], ["", false]]);
});

it("invalidates v25 while retaining the document key and cache dimensions", () => {
  const day = { block: "push", week: 2, dayId: 0 } as const;
  expect(sessionId(day)).toBe("week2_push_d0");
  const options = { tier: "efficient", equipmentTier: "home_basic", regressionsOn: true, onRamp: true } as const;
  expect(sessionCacheKey(day, options)).toBe("sfy_sess_v26_push_w2_d0_efficient_r_home_basic_onramp");
  expect(sessionCacheKey(day, { ...options, onRamp: false, regressionsOn: false })).toBe("sfy_sess_v26_push_w2_d0_efficient_home_basic");
});
