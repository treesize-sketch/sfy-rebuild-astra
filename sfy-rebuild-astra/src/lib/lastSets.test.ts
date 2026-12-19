// lastSets.test.ts — the faint "what did I use last time?" reference.
//
// Derek, 2026-08-09. The bar here is that a wrong number is worse than no
// number: it is read at the moment the member decides how much to load, and it
// sits in the box she is about to type into.

import { describe, it, expect } from "vitest";
import { collectLastSets, lookupLastSet, lastSetKey } from "./lastSets";

const set = (weight: string, reps: string, completed = true) => ({
  targetReps: 8,
  repsLabel: "8",
  weight,
  actualReps: reps,
  completed,
});

const straight = (name: string, sets: ReturnType<typeof set>[]) => ({
  kind: "exercises",
  exercises: [{ name, sets }],
});

const row = (id: string, updatedAt: string, segments: unknown[]) => ({
  id,
  data: { updatedAt, segments },
});

describe("collectLastSets", () => {
  it("returns the TOP set of the session, not the last one", () => {
    // She works up and then backs off. "What did I use?" means the top.
    const map = collectLastSets([
      row("week1_push_d0", "2026-08-01T10:00:00Z", [
        straight("Bench Press", [set("95", "8"), set("135", "6"), set("85", "10")]),
      ]),
    ]);
    expect(lookupLastSet(map, "Bench Press")).toMatchObject({ weight: "135", reps: "6" });
  });

  it("takes the most RECENT session that contained the movement", () => {
    const map = collectLastSets([
      row("week1_push_d0", "2026-08-01T10:00:00Z", [straight("Bench Press", [set("135", "6")])]),
      row("week2_push_d0", "2026-08-08T10:00:00Z", [straight("Bench Press", [set("115", "10")])]),
    ]);
    // Lighter, but later — the question is "last time", not "best ever". The PR
    // sheet is where best-ever lives.
    expect(lookupLastSet(map, "Bench Press")?.weight).toBe("115");
  });

  it("ignores sets that were never completed or never given a weight", () => {
    const map = collectLastSets([
      row("week1_push_d0", "2026-08-01T10:00:00Z", [
        straight("Bench Press", [set("225", "1", false), set("135", "6")]),
        straight("Reverse Crunch", [set("", "18")]),
      ]),
    ]);
    // 225 was typed in and abandoned — it is not a record of anything lifted.
    expect(lookupLastSet(map, "Bench Press")?.weight).toBe("135");
    // Bodyweight core has no weight to remember; the box stays blank.
    expect(lookupLastSet(map, "Reverse Crunch")).toBeNull();
  });

  it("excludes the day currently being logged", () => {
    // Reopening a half-finished session must not show her own in-progress
    // numbers back to her as "last time" — that's circular, and on a day she is
    // deliberately going lighter it is actively misleading.
    const rows = [
      row("week1_push_d0", "2026-08-01T10:00:00Z", [straight("Bench Press", [set("135", "6")])]),
      row("week2_push_d0", "2026-08-08T10:00:00Z", [straight("Bench Press", [set("95", "8")])]),
    ];
    expect(lookupLastSet(collectLastSets(rows, "week2_push_d0"), "Bench Press")?.weight).toBe("135");
  });

  it("reads supersets, where half the session's weighted work lives", () => {
    const map = collectLastSets([
      row("week1_engine_d0", "2026-08-01T10:00:00Z", [
        {
          kind: "superset",
          a: { name: "Dumbbell Bench Press", sets: [set("50", "8")] },
          b: { name: "Dumbbell One-Arm Snatch", sets: [set("35", "5")] },
        },
      ]),
    ]);
    expect(lookupLastSet(map, "Dumbbell Bench Press")?.weight).toBe("50");
    expect(lookupLastSet(map, "Dumbbell One-Arm Snatch")?.weight).toBe("35");
  });

  it("keeps a bodyweight entry as a reference but never lets it outrank load", () => {
    const map = collectLastSets([
      row("week1_push_d0", "2026-08-01T10:00:00Z", [
        straight("Push-Up", [set("BW", "20"), set("25", "12")]),
      ]),
    ]);
    expect(lookupLastSet(map, "Push-Up")?.weight).toBe("25");
    const bwOnly = collectLastSets([
      row("week1_push_d0", "2026-08-01T10:00:00Z", [straight("Push-Up", [set("BW", "20")])]),
    ]);
    expect(lookupLastSet(bwOnly, "Push-Up")).toMatchObject({ weight: "BW", reps: "20" });
  });

  it("orders logs that predate `updatedAt` by their program position", () => {
    const map = collectLastSets([
      { id: "week5_pull_d0", data: { segments: [straight("Deadlift", [set("225", "5")])] } },
      { id: "week2_pull_d0", data: { segments: [straight("Deadlift", [set("185", "5")])] } },
    ]);
    expect(lookupLastSet(map, "Deadlift")?.weight).toBe("225");
  });

  it("orders an archived id by the position before the stamp, not as an undated zero", () => {
    // History ids are `week{n}_{block}_d{n}__{ISO}`. Both rows lack updatedAt.
    // If the stamp hides the position, both sort as "0" and the later ARRAY
    // row (the earlier week) wins. Week 5 is the later session.
    const map = collectLastSets([
      { id: "week5_pull_d0__2026-09-01T00:00:00.000Z", data: { segments: [straight("Deadlift", [set("225", "5")])] } },
      { id: "week2_pull_d0__2026-10-01T00:00:00.000Z", data: { segments: [straight("Deadlift", [set("185", "5")])] } },
    ]);
    expect(lookupLastSet(map, "Deadlift")?.weight).toBe("225");
  });

  it("does not hide an archived pass behind the live id of the day being logged", () => {
    const map = collectLastSets(
      [row("week1_push_d0__2026-10-08T00:00:00.000Z", "2026-08-01T10:00:00.000Z", [straight("Bench Press", [set("135", "5")])])],
      "week1_push_d0"
    );
    expect(lookupLastSet(map, "Bench Press")?.weight).toBe("135");
  });

  it("prefers any DATED log over an undated one", () => {
    const map = collectLastSets([
      { id: "week5_pull_d0", data: { segments: [straight("Deadlift", [set("225", "5")])] } },
      row("week2_pull_d0", "2026-08-08T10:00:00Z", [straight("Deadlift", [set("185", "5")])]),
    ]);
    expect(lookupLastSet(map, "Deadlift")?.weight).toBe("185");
  });

  it("never throws on the several vintages of stored session", () => {
    for (const junk of [null, undefined, {}, { segments: null }, { segments: [null, 3, "x"] }, { segments: [{ kind: "interval", completed: true }] }]) {
      expect(() => collectLastSets([{ id: "week1_push_d0", data: junk }])).not.toThrow();
    }
    expect(lookupLastSet(null, "Bench Press")).toBeNull();
  });
});

describe("lastSetKey — matching is exact, never fuzzy", () => {
  it("matches across the punctuation and casing the blocks vary", () => {
    expect(lastSetKey("Bench Press")).toBe(lastSetKey("bench  press"));
    expect(lastSetKey("Bench (Seedman)")).toBe(lastSetKey("Bench"));
    expect(lastSetKey("Single-Arm DB Row")).toBe(lastSetKey("single arm db row"));
  });

  it("keeps genuinely different movements apart", () => {
    // Showing a member the wrong movement's weight is worse than showing none —
    // she loads the bar off it.
    expect(lastSetKey("Leg Curl")).not.toBe(lastSetKey("Nordic Leg Curl"));
    expect(lastSetKey("Back Squat")).not.toBe(lastSetKey("Goblet Squat"));
    expect(lastSetKey("Push-Up")).not.toBe(lastSetKey("Pike Push-Up"));
  });
});

describe("a new cycle: the same day from the previous pass is the number to beat (Derek, 2026-10-11)", () => {
  const rows = [
    // Cycle 1 Push W1 Monday, shelved to history at the restart.
    row("week1_push_d0__2026-10-19T08:00:00.000Z", "2026-05-11T10:00:00Z", [straight("Bench Press", [set("135", "12")])]),
    // Cycle 1 Week 22: a more recent, heavier 5RM.
    row("week22_retest_d2__2026-10-19T08:00:00.000Z", "2026-10-15T10:00:00Z", [straight("Bench Press", [set("185", "5")]), straight("Hip Thrust", [set("225", "5")])]),
  ];

  it("Push W1 Monday shows last cycle's Push W1 Monday, not the Week 22 5RM", () => {
    const hit = lookupLastSet(collectLastSets(rows, "week1_push_d0"), "Bench Press");
    expect(hit).toMatchObject({ weight: "135", reps: "12", samePosition: true });
  });

  it("a movement the previous pass of this day didn't have still falls back to the most recent session", () => {
    const hit = lookupLastSet(collectLastSets(rows, "week1_push_d0"), "Hip Thrust");
    expect(hit).toMatchObject({ weight: "225" });
    expect(hit?.samePosition).toBeFalsy();
  });

  it("two earlier passes: the newer one wins", () => {
    const more = [...rows, row("week1_push_d0__2027-03-22T08:00:00.000Z", "2026-10-20T10:00:00Z", [straight("Bench Press", [set("145", "12")])])];
    expect(lookupLastSet(collectLastSets(more, "week2_push_d0"), "Bench Press")?.samePosition).toBeFalsy();
    expect(lookupLastSet(collectLastSets(more, "week1_push_d0"), "Bench Press")).toMatchObject({ weight: "145" });
  });
});
