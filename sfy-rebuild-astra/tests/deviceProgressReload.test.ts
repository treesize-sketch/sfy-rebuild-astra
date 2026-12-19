import { afterEach, expect, it, vi } from "vitest";
import type { Segment } from "@/lib/engineSession";
import { clearSignedOutPersonalState } from "@/lib/deviceKeys";
import { cardioCoachBlock, cardioStatus } from "@/lib/cardioMaintenance";

afterEach(() => vi.unstubAllGlobals());
const now = new Date(2026, 11, 20, 12);
const ladder = () => ({ id: "hpress", index: 1, steps: ["Incline Push-Up", "Push-Up", "Feet-Elevated Push-Up"] });

it("keeps ladder, skip and cardio state through sign out and reload per account", async () => {
  const saved = new Map([["sfy_ladder_rungs_a", '{"other":2}']]);
  const localStorage = { getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => saved.set(k,v), removeItem: (k: string) => saved.delete(k) };
  vi.stubGlobal("window", { localStorage });
  const { advanceLadders } = await import("@/lib/deviceProgress");
  const { logCardio, skipIntervalsFor } = await import("@/lib/cardioLog");
  logCardio("a", "hiit", "Bike", now, 5);
  logCardio("a", "hiit", "Bike", now, 5);
  skipIntervalsFor("a", 4);
  skipIntervalsFor("a", 4);
  const set = { targetReps: 8, repsLabel: "8", weight: "", actualReps: "7", completed: true };
  const segments: Segment[] = [{ kind: "exercises", id: "x", title: "", subtitle: "", durationMin: 1,
    exercises: [{ name: "Push-Up", cues: [], restSec: 45, logType: "weights", sets: [{ ...set, actualReps: "9" }, set] }] }];
  expect(advanceLadders("a","bodyweight",segments,ladder)).toEqual([]);
  set.actualReps = "8";
  expect(advanceLadders("a","home_basic",segments,ladder)).toEqual([]);
  expect(advanceLadders("a","bodyweight",segments,ladder)).toEqual([{ from: "Push-Up", to: "Feet-Elevated Push-Up" }]);
  expect(advanceLadders("a","bodyweight",segments,ladder)).toEqual([]);
  clearSignedOutPersonalState(localStorage);
  vi.resetModules();
  const { readLadderRungs } = await import("@/lib/deviceProgress");
  const { readCardioLog, readIntervalSkips, unlogCardio } = await import("@/lib/cardioLog");
  expect(readLadderRungs("a")).toEqual({ hpress: 2, other: 2 });
  expect(readIntervalSkips("a")).toEqual([4]);
  expect(readCardioLog("a")).toEqual([{ kind: "hiit", what: "Bike", date: "2026-12-20", absWeek: 5 }]);
  expect(readLadderRungs("b")).toEqual({});
  expect(readCardioLog("b")).toEqual([]);
  expect(readIntervalSkips("b")).toEqual([]);
  expect(unlogCardio("a","hiit",now)).toEqual([]);
  saved.set("sfy_ladder_rungs_a", "{");
  expect(readLadderRungs("a")).toEqual({});
});

it("prescribes standalone HIIT in lifting blocks and never escalates easy cardio", () => {
  for (const block of ["push","pull","drive","balance"] as const) {
    const input = { block, weekInBlock: 3, now };
    const status = cardioStatus({ ...input, entries: [] });
    expect(status.next).toBe("hiit");
    expect(cardioCoachBlock({ status, block })).toContain("STANDALONE");
    expect(cardioStatus({ ...input, entries: [{ kind: "hiit", date: "2026-12-20" }] }))
      .toMatchObject({ next: "liss", urgency: "available" });
  }
});
