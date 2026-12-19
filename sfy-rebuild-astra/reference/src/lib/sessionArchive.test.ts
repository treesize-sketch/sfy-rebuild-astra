// Home Change jump (Derek, 2026-10-08).
//
// Session docs are keyed by program position only (`week{abs}_{block}_d{day}`).
// Change rewrote programStartDate and left those docs in place, so a jump back
// to Push week 1 treated the previous pass as this pass: Home skipped ahead and
// the block grid painted old days done. The archive moves every doc at or after
// the new absolute week into sessionHistory before the date changes.
//
// The same move is what a later "restart at week 1 after week 22" will call.

import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { collectLastSets, lookupLastSet } from "./lastSets";
import { getProgramPosition } from "./program";
import { nextDayInBlock } from "./progression";
import { isSessionFinished, isSessionInProgress } from "./sessionDone";
import {
  JUMP_PARTIAL_MESSAGE,
  JUMP_TIMEOUT_MESSAGE,
  JUMP_UNCHANGED_MESSAGE,
  JumpCommitError,
  archiveWrites,
  blockDayStatus,
  chunkArchiveWrites,
  clearJumpedSessionCache,
  displayedChangeTarget,
  historyCoversSession,
  historyDocId,
  jumpOutcomeMessage,
  jumpedSessionCacheKeys,
  markShelvedSessions,
  planSessionArchive,
  cycleRestartGate,
  programJumpBatches,
  programStartForAbsWeek,
  rollbackWrites,
  runProgramJump,
  SHELVED_SAVE_MESSAGE,
  noteSessionOpen,
  sessionSaveBlockMessage,
  sessionSaveBlocked,
  shelvedSessionKey,
  type StoredSessionDoc,
} from "./sessionArchive";

const STAMP = "2026-10-08T15:04:05.123Z";

const FIXTURE = JSON.parse(
  readFileSync(new URL("./fixtures/c-history-session.json", import.meta.url), "utf8")
) as Record<string, unknown>;

function finished(id: string, weight = "135"): StoredSessionDoc {
  return {
    id,
    data: {
      updatedAt: "2026-08-01T10:00:00.000Z",
      finishedAt: "2026-08-01T11:00:00.000Z",
      segments: [
        {
          kind: "exercises",
          exercises: [
            {
              name: "Back Squat",
              sets: [{ weight, actualReps: "5", completed: true, targetReps: 5, repsLabel: "5" }],
            },
          ],
        },
      ],
    },
  };
}

describe("planSessionArchive", () => {
  it("moves every session at or after the jump and leaves earlier ones put", () => {
    const docs = [
      finished("week0_assessment_d0"),
      finished("week1_push_d0"),
      finished("week4_push_d2"),
      finished("week5_pull_d0"),
      finished("week14_drive_d0"),
      { id: "not-a-session", data: { note: "keep me" } },
    ];
    const before = structuredClone(docs);
    const plan = planSessionArchive(docs, 5, STAMP);

    expect(docs).toEqual(before);
    expect(plan.keep.map((d) => d.id).sort()).toEqual(
      ["not-a-session", "week0_assessment_d0", "week1_push_d0", "week4_push_d2"].sort()
    );
    expect(plan.moves.map((m) => m.fromId).sort()).toEqual(["week14_drive_d0", "week5_pull_d0"]);
    for (const move of plan.moves) {
      expect(move.toId).toBe(historyDocId(move.fromId, STAMP));
      expect(move.toId).toBe(`${move.fromId}__${STAMP}`);
      expect(move.toId).not.toContain("/");
      const original = docs.find((d) => d.id === move.fromId)!;
      expect(move.data).toEqual({ ...original.data, supersededAt: STAMP });
    }
    for (const kept of plan.keep) {
      expect(kept.data).not.toHaveProperty("supersededAt");
    }
  });

  it("a jump back to Push week 1 shelves the old pass so Home starts at day 1", () => {
    // Derek's account: he had already trained Push, then Change put him on
    // week 1. The old docs still occupied week1_push_d* so next-up skipped
    // ahead and the grid marked those days done.
    const docs = [
      finished("week1_push_d0", "185"),
      finished("week1_push_d1", "135"),
      finished("week1_push_d2", "95"),
      finished("week2_push_d0", "195"),
      finished("week5_pull_d0", "225"),
    ];
    const stuck = nextDayInBlock(
      new Set(docs.map((d) => d.id)),
      "push",
      1,
      3
    );
    expect(stuck).toEqual({ blockKey: "push", weekInBlock: 2, dayId: 1 });

    const plan = planSessionArchive(docs, 1, STAMP);
    const live = new Set(plan.keep.map((d) => d.id));
    expect(live.size).toBe(0);
    expect(nextDayInBlock(live, "push", 1, 3)).toEqual({
      blockKey: "push",
      weekInBlock: 1,
      dayId: 0,
    });
    expect(plan.moves).toHaveLength(5);
    expect(plan.moves.every((m) => m.data.supersededAt === STAMP)).toBe(true);
  });

  it("restart at week 1 after week 22 uses the same cut: keep week 0, shelf the rest", () => {
    const docs = [
      finished("week0_assessment_d0"),
      finished("week1_push_d0"),
      finished("week22_retest_d0"),
    ];
    const plan = planSessionArchive(docs, 1, STAMP);
    expect(plan.keep.map((d) => d.id)).toEqual(["week0_assessment_d0"]);
    expect(plan.moves.map((m) => m.fromId).sort()).toEqual(["week1_push_d0", "week22_retest_d0"]);
  });

  it("does not archive anything when the week is not a real number", () => {
    const docs = [finished("week1_push_d0")];
    expect(planSessionArchive(docs, Number.NaN, STAMP).moves).toEqual([]);
    expect(planSessionArchive(docs, Number.NaN, STAMP).keep).toEqual(docs);
  });

  it("confirming the current week shelves nothing, including a half-logged day", () => {
    const docs = [finished("week6_pull_d0"), inProgress("week6_pull_d1"), finished("week5_pull_d0")];
    const plan = planSessionArchive(docs, 6, STAMP, { currentAbsWeek: 6 });
    expect(plan.moves).toEqual([]);
    expect(plan.keep.map((d) => d.id).sort()).toEqual(docs.map((d) => d.id).sort());
  });

  it("a backward jump leaves an in-progress session where it is and shelves finished days", () => {
    const docs = [
      finished("week1_push_d0"),
      finished("week5_pull_d0"),
      inProgress("week6_pull_d0"),
      { id: "week6_pull_d1", data: { segments: [] } },
    ];
    const plan = planSessionArchive(docs, 1, STAMP, { currentAbsWeek: 6 });
    expect(plan.keep.map((d) => d.id)).toEqual(["week6_pull_d0"]);
    expect(plan.moves.map((m) => m.fromId).sort()).toEqual(
      ["week1_push_d0", "week5_pull_d0", "week6_pull_d1"].sort()
    );
    expect(isSessionInProgress(docs[2].data)).toBe(true);
  });
});

function inProgress(id: string): StoredSessionDoc {
  return {
    id,
    data: {
      segments: [
        {
          kind: "exercises",
          exercises: [
            {
              name: "Deadlift",
              sets: [
                { weight: "135", actualReps: "3", completed: true, targetReps: 5 },
                { completed: false, targetReps: 5 },
              ],
            },
          ],
        },
      ],
    },
  };
}

describe("C-history fixture", () => {
  it("keeps every field of a realistic saved session, and lastSets still finds the moved top set", () => {
    expect(isSessionFinished(FIXTURE)).toBe(true);
    const plan = planSessionArchive([{ id: "week2_push_d0", data: FIXTURE }], 1, STAMP);
    expect(plan.keep).toEqual([]);
    expect(plan.moves).toHaveLength(1);
    const moved = plan.moves[0];
    expect(moved.fromId).toBe("week2_push_d0");
    expect(moved.toId).toBe(`week2_push_d0__${STAMP}`);

    for (const key of Object.keys(FIXTURE)) {
      expect(moved.data[key]).toEqual(FIXTURE[key]);
    }
    expect(moved.data.supersededAt).toBe(STAMP);
    expect(Object.keys(moved.data).sort()).toEqual([...Object.keys(FIXTURE), "supersededAt"].sort());

    // The new pass of the same day is excluded by its live id. The archived
    // doc has a different id, so "last time" is the previous pass's top set
    // (185), not the back-off (155) and not the opener (135).
    const map = collectLastSets([{ id: moved.toId, data: moved.data }], "week2_push_d0");
    expect(lookupLastSet(map, "Back Squat")).toMatchObject({
      weight: "185",
      reps: "5",
      docId: moved.toId,
    });
    expect(lookupLastSet(map, "Dumbbell Bench Press")?.weight).toBe("50");
    expect(lookupLastSet(map, "Dumbbell Row")?.weight).toBe("40");
  });
});

describe("archiveWrites", () => {
  it("copies into sessionHistory and deletes the live doc, as one paired list", () => {
    const plan = planSessionArchive([finished("week5_pull_d0"), finished("week6_pull_d1")], 5, STAMP);
    const writes = archiveWrites(plan.moves);
    expect(writes).toEqual([
      {
        op: "set",
        collection: "sessionHistory",
        id: `week5_pull_d0__${STAMP}`,
        data: { ...plan.moves[0].data },
      },
      { op: "delete", collection: "sessions", id: "week5_pull_d0" },
      {
        op: "set",
        collection: "sessionHistory",
        id: `week6_pull_d1__${STAMP}`,
        data: { ...plan.moves[1].data },
      },
      { op: "delete", collection: "sessions", id: "week6_pull_d1" },
    ]);
    expect(writes.some((w) => w.collection !== "sessions" && w.collection !== "sessionHistory")).toBe(false);
  });

  it("chunks on whole documents so a copy and its delete share a batch", () => {
    const writes = archiveWrites(
      Array.from({ length: 251 }, (_, i) => ({
        fromId: `week1_push_d${i}`,
        toId: `week1_push_d${i}__${STAMP}`,
        data: { supersededAt: STAMP },
      }))
    );
    const chunks = chunkArchiveWrites(writes, 500);
    expect(chunks.map((c) => c.length)).toEqual([500, 2]);
    for (const chunk of chunks) {
      expect(chunk.length % 2).toBe(0);
      for (let i = 0; i < chunk.length; i += 2) {
        expect(chunk[i].op).toBe("set");
        expect(chunk[i + 1].op).toBe("delete");
        expect(chunk[i + 1].id).toBe(chunk[i].id.split("__")[0]);
      }
    }
  });
});

describe("session cache", () => {
  it("drops sfy_sess entries at or after the jump and leaves earlier weeks and other keys", () => {
    const keys = [
      "sfy_sess_v14_push_w1_d0_efficient_full_gym",
      "sfy_sess_v14_push_w4_d2_optimal_r_home_basic",
      "sfy_sess_v13_pull_w5_d0_efficient_full_gym",
      "sfy_sess_v14_drive_w14_d1_optimal_full_gym",
      "sfy_cardio_member",
      "sfy_sess_notes",
      "sfy_today_member_2026-10-9",
    ];
    expect(jumpedSessionCacheKeys(keys, 5).sort()).toEqual(
      [
        "sfy_sess_v13_pull_w5_d0_efficient_full_gym",
        "sfy_sess_v14_drive_w14_d1_optimal_full_gym",
      ].sort()
    );
    // Restart at week 1 clears the whole session cache, still not cardio.
    expect(jumpedSessionCacheKeys(keys, 1).sort()).toEqual(
      [
        "sfy_sess_v13_pull_w5_d0_efficient_full_gym",
        "sfy_sess_v14_drive_w14_d1_optimal_full_gym",
        "sfy_sess_v14_push_w1_d0_efficient_full_gym",
        "sfy_sess_v14_push_w4_d2_optimal_r_home_basic",
      ].sort()
    );

    const storage = new Map<string, string>(keys.map((k) => [k, "{}"]));
    const removed = clearJumpedSessionCache(
      {
        get length() {
          return storage.size;
        },
        key(i: number) {
          return [...storage.keys()][i] ?? null;
        },
        removeItem(k: string) {
          storage.delete(k);
        },
      },
      5
    );
    expect(removed.sort()).toEqual(jumpedSessionCacheKeys(keys, 5).sort());
    expect([...storage.keys()]).toContain("sfy_sess_v14_push_w1_d0_efficient_full_gym");
    expect([...storage.keys()]).toContain("sfy_cardio_member");
    expect([...storage.keys()]).not.toContain("sfy_sess_v14_drive_w14_d1_optimal_full_gym");
  });
});

describe("programJumpBatches", () => {
  it("puts the profile write on the only batch when the shelf fits with it", () => {
    const writes = archiveWrites([
      { fromId: "week5_pull_d0", toId: `week5_pull_d0__${STAMP}`, data: { supersededAt: STAMP } },
    ]);
    expect(programJumpBatches(writes)).toEqual([{ writes, includeProfile: true }]);
  });

  it("keeps each batch within 500 ops and puts the profile write on the last chunk only", () => {
    const writes = archiveWrites(
      Array.from({ length: 251 }, (_, i) => ({
        fromId: `week1_push_d${i}`,
        toId: `week1_push_d${i}__${STAMP}`,
        data: { supersededAt: STAMP },
      }))
    );
    const batches = programJumpBatches(writes);
    expect(batches.map((b) => b.writes.length)).toEqual([498, 4]);
    expect(batches.map((b) => b.includeProfile)).toEqual([false, true]);
    for (const batch of batches) {
      expect(batch.writes.length % 2).toBe(0);
      expect(batch.writes.length + (batch.includeProfile ? 1 : 0)).toBeLessThanOrEqual(500);
    }
  });
});

describe("rollbackWrites", () => {
  it("puts the original session back and deletes the history copy", () => {
    const original = { week: 5, block: "pull", note: "keep" };
    const writes = rollbackWrites([
      {
        fromId: "week5_pull_d0",
        toId: `week5_pull_d0__${STAMP}`,
        data: { ...original, supersededAt: STAMP },
      },
    ]);
    expect(writes).toEqual([
      { op: "set", collection: "sessions", id: "week5_pull_d0", data: original },
      { op: "delete", collection: "sessionHistory", id: `week5_pull_d0__${STAMP}` },
    ]);
  });
});

describe("runProgramJump", () => {
  const nowMs = Date.parse("2026-10-09T15:00:00.000Z");

  function deps(over: Partial<Parameters<typeof runProgramJump>[0]> = {}) {
    const order: string[] = [];
    const commit = vi.fn(async () => {
      order.push("commit");
      return { movedIds: ["week5_pull_d0"], noop: false };
    });
    const mergeProfileLocal = vi.fn((iso: string) => {
      order.push(`local:${iso}`);
    });
    const clearSessionCache = vi.fn(() => {
      order.push("cache");
    });
    return {
      order,
      commit,
      mergeProfileLocal,
      clearSessionCache,
      input: {
        uid: "derek",
        absWeek: 5,
        currentAbsWeek: 6,
        nowMs,
        supersededAt: STAMP,
        commit,
        clearSessionCache,
        clearLastSets: () => order.push("last"),
        pruneBriefs: () => order.push("briefs"),
        mergeProfileLocal,
        markShelved: (ids: readonly string[]) => order.push(`mark:${ids.join(",")}`),
        ...over,
      },
    };
  }

  it("a failed commit leaves the date alone and says the place is unchanged", async () => {
    const { input, order, mergeProfileLocal, clearSessionCache } = deps({
      commit: vi.fn(async () => {
        order.push("commit");
        throw new Error("firestore unavailable");
      }),
    });
    const result = await runProgramJump(input);
    expect(result).toEqual({ ok: false, unchanged: true });
    expect(order).toEqual(["commit"]);
    expect(mergeProfileLocal).not.toHaveBeenCalled();
    expect(clearSessionCache).not.toHaveBeenCalled();
    if (!result.ok) expect(jumpOutcomeMessage(result)).toBe(JUMP_UNCHANGED_MESSAGE);
  });

  it("says the place changed only when a failed commit reports that sessions stayed shelved", async () => {
    const { input } = deps({
      commit: async () => {
        throw new JumpCommitError(false);
      },
    });
    const result = await runProgramJump(input);
    expect(result).toEqual({ ok: false, unchanged: false });
    if (!result.ok) expect(jumpOutcomeMessage(result)).toBe(JUMP_PARTIAL_MESSAGE);
    expect(JUMP_PARTIAL_MESSAGE).not.toMatch(/unchanged/i);
  });

  it("on success commits the shelf and the date together, then clears caches and merges local state", async () => {
    const { input, order } = deps();
    const result = await runProgramJump(input);
    const start = programStartForAbsWeek(5, nowMs);
    expect(order).toEqual([
      "commit",
      `mark:week5_pull_d0`,
      "cache",
      "last",
      "briefs",
      `local:${start}`,
    ]);
    expect(result).toEqual({
      ok: true,
      programStartDate: start,
      movedIds: ["week5_pull_d0"],
      noop: false,
    });
    const pos = getProgramPosition(start, new Date(nowMs), true);
    expect(pos.week).toBe(5);
    expect(pos.block.key).toBe("pull");
    expect(pos.weekInBlock).toBe(1);
  });

  it("confirming the current week writes nothing", async () => {
    const { input, commit, order } = deps();
    const result = await runProgramJump({ ...input, absWeek: 6, currentAbsWeek: 6 });
    expect(result).toMatchObject({ ok: true, noop: true, movedIds: [] });
    expect(commit).not.toHaveBeenCalled();
    expect(order).toEqual([]);
  });
});

describe("jump messages", () => {
  it("the timeout copy does not claim the place is unchanged", () => {
    expect(jumpOutcomeMessage("timeout")).toBe(JUMP_TIMEOUT_MESSAGE);
    expect(JUMP_TIMEOUT_MESSAGE).not.toMatch(/unchanged/i);
    expect(JUMP_UNCHANGED_MESSAGE).toMatch(/unchanged/i);
  });
});

describe("block day status", () => {
  it("a shelved day is upcoming, and a real miss is still skipped", () => {
    expect(
      blockDayStatus({ complete: false, started: false, absWeek: 5, calendarWeek: 6, shelved: true })
    ).toBe("upcoming");
    expect(
      blockDayStatus({ complete: false, started: false, absWeek: 5, calendarWeek: 6, shelved: false })
    ).toBe("skipped");
    expect(
      blockDayStatus({ complete: true, started: false, absWeek: 5, calendarWeek: 6, shelved: true })
    ).toBe("complete");
    expect(
      blockDayStatus({ complete: false, started: true, absWeek: 6, calendarWeek: 6, shelved: false })
    ).toBe("partial");
  });

  it("matches a history id to the live session id", () => {
    const ids = [`week5_pull_d0__${STAMP}`, "week1_push_d0"];
    expect(historyCoversSession(ids, "week5_pull_d0")).toBe(true);
    expect(historyCoversSession(ids, "week5_pull_d1")).toBe(false);
    expect(historyCoversSession(ids, "week1_push_d0")).toBe(true);
  });
});

describe("change panel selection", () => {
  it("is not confirmable until the profile has loaded", () => {
    const target = displayedChangeTarget({
      profileReady: false,
      posBlock: "assessment",
      posWeekInBlock: 1,
      posAbsWeek: 0,
      pick: null,
    });
    expect(target.ready).toBe(false);
  });

  it("follows the loaded profile and ignores a pick anchored to the loading frame", () => {
    const loaded = displayedChangeTarget({
      profileReady: true,
      posBlock: "pull",
      posWeekInBlock: 2,
      posAbsWeek: 6,
      pick: null,
    });
    expect(loaded).toEqual({ ready: true, block: "pull", week: 2, absWeek: 6 });
    const stale = displayedChangeTarget({
      profileReady: true,
      posBlock: "pull",
      posWeekInBlock: 2,
      posAbsWeek: 6,
      pick: { anchorAbsWeek: 0, block: "assessment", week: 1 },
    });
    expect(stale).toEqual({ ready: true, block: "pull", week: 2, absWeek: 6 });
    const chosen = displayedChangeTarget({
      profileReady: true,
      posBlock: "pull",
      posWeekInBlock: 2,
      posAbsWeek: 6,
      pick: { anchorAbsWeek: 6, block: "push", week: 1 },
    });
    expect(chosen).toEqual({ ready: true, block: "push", week: 1, absWeek: 1 });
  });
});

describe("open workout tab", () => {
  it("refuses to save a session this tab loaded before the jump shelved it", () => {
    const storage = new Map<string, string>();
    const mem = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storage.set(k, v);
      },
    };
    const loadedAt = Date.parse("2026-10-09T14:00:00.000Z");
    const shelvedAt = "2026-10-09T16:00:00.000Z";
    expect(sessionSaveBlocked(mem, "derek", "week6_pull_d0", loadedAt)).toBe(false);
    markShelvedSessions(mem, "derek", ["week6_pull_d0"], shelvedAt);
    expect(storage.get(shelvedSessionKey("derek", "week6_pull_d0"))).toBe(shelvedAt);
    expect(sessionSaveBlocked(mem, "derek", "week6_pull_d0", loadedAt)).toBe(true);
    expect(sessionSaveBlocked(mem, "derek", "week6_pull_d1", loadedAt)).toBe(false);
    const reopenedAt = Date.parse(shelvedAt) + 1000;
    expect(sessionSaveBlocked(mem, "derek", "week6_pull_d0", reopenedAt)).toBe(false);
  });

  it("a new visit after Home and back can save; the visit that stayed open cannot", () => {
    // Derek's path: open Push week 1 Monday, go Home, Change back to Push
    // week 1, tap Start workout. In-app navigation mounts the day again.
    // The page that was already open must still refuse, and say so.
    const storage = new Map<string, string>();
    const mem = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storage.set(k, v);
      },
    };
    const docId = "week1_push_d0";
    const lookedAt = Date.parse("2026-10-09T14:00:00.000Z");
    const shelvedAt = "2026-10-09T16:00:00.000Z";
    const cameBack = Date.parse(shelvedAt) + 60_000;

    let visit = noteSessionOpen(null, docId, lookedAt);
    visit = noteSessionOpen(visit, docId, lookedAt + 5000);
    expect(visit.at).toBe(lookedAt);

    markShelvedSessions(mem, "derek", [docId], shelvedAt);
    expect(sessionSaveBlocked(mem, "derek", docId, visit.at)).toBe(true);
    expect(sessionSaveBlockMessage(true)).toBe(SHELVED_SAVE_MESSAGE);

    const returned = noteSessionOpen(null, docId, cameBack);
    expect(returned.at).toBe(cameBack);
    expect(returned).not.toBe(visit);
    expect(sessionSaveBlocked(mem, "derek", docId, returned.at)).toBe(false);
    expect(sessionSaveBlockMessage(false)).toBeNull();

    const page = readFileSync(new URL("../app/workout/page.tsx", import.meta.url), "utf8");
    expect(page).toContain("noteSessionOpen");
    expect(page).toContain("SHELVED_SAVE_MESSAGE");
    expect(page).not.toContain("sessionOpenedAt");
  });
});

describe("completion readers stay on sessions", () => {
  it("workout and WorkoutBrowser do not read sessionHistory", () => {
    for (const rel of ["../app/workout/page.tsx", "../components/WorkoutBrowser.tsx"]) {
      const src = readFileSync(new URL(rel, import.meta.url), "utf8");
      expect(src).not.toContain("sessionHistory");
    }
  });

  it("Home reads sessionHistory only so a shelved day is not painted skipped", () => {
    const src = readFileSync(new URL("../app/dashboard/page.tsx", import.meta.url), "utf8");
    const ring = readFileSync(new URL("./phaseRing.ts", import.meta.url), "utf8");
    expect(src).toContain("SESSION_HISTORY_COLLECTION");
    expect(src).toContain("shelvedIds: sessionLogs?.shelved");
    // The paint moved with the phase ring. A shelved day is still not a miss.
    expect(ring).toContain("blockDayStatus");
    expect(ring).toContain("historyCoversSession");
  });

  it("Change commits the jump without a second profile write, and the button waits for the profile", () => {
    const src = readFileSync(new URL("../app/dashboard/page.tsx", import.meta.url), "utf8");
    const start = src.indexOf("const applySwitch");
    const end = src.indexOf("if (loading)");
    const fn = src.slice(start, end);
    expect(fn).toContain("runProgramJump");
    expect(fn).not.toContain("updateProfile");
    expect(fn).toContain("mergeProfileLocal");
    expect(src).toContain("Saving…");
    expect(src).toContain('role="alert"');
    expect(src).toContain("displayedChangeTarget");
    expect(src).toContain("!changeTarget.ready");
  });
});

describe("cycle restart after Week 22 (Derek, 2026-10-11)", () => {
  it("the Home card describes the Last time line, and Dismiss is a 44px target", () => {
    const src = readFileSync(new URL("../app/dashboard/page.tsx", import.meta.url), "utf8");
    const card = src.slice(src.indexOf("{newCycle && ("), src.indexOf("{showBlockIntro"));
    expect(card).toContain("Back to Push, Week 1");
    expect(card).toContain("Where you see 'Last time on this day', that's what you lifted last cycle. Your reference, not a target.");
    expect(card).not.toContain("Each weight box");
    expect(card).not.toContain("Beat it");
    expect(card).toContain("minHeight: 44");
  });

  it("the reference note is visible text, not a title phones never show", () => {
    const src = readFileSync(new URL("../components/EngineSession.tsx", import.meta.url), "utf8");
    expect(src).toContain("Your reference, not a target.");
    expect(src).not.toMatch(/title=\{[\s\S]{0,240}Your reference, not a target/);
  });

  it("shelves every program day from week 1 on, half-logged ones included; Week 0 stays", () => {
    const docs = [
      finished("week0_assessment_d0"),
      finished("week1_push_d0"),
      inProgress("week6_pull_d1"),
      finished("week22_retest_d3"),
    ];
    const plan = planSessionArchive(docs, 1, STAMP, { currentAbsWeek: 22, includeInProgress: true });
    expect(plan.keep.map((d) => d.id)).toEqual(["week0_assessment_d0"]);
    expect(plan.moves.map((m) => m.fromId).sort()).toEqual(["week1_push_d0", "week22_retest_d3", "week6_pull_d1"]);
    // Moved, never dropped: every original field rides along.
    expect(plan.moves.every((m) => m.data.supersededAt === STAMP)).toBe(true);
  });
});

describe("cycleRestartGate (review of #225)", () => {
  const start = "2026-01-05T08:00:00.000Z";
  const at = (weeks: number) => new Date(Date.parse(start) + weeks * 7 * 86400000);

  it("a tab holding the old date cannot restart twice: the stored date wins", () => {
    // Firestore already holds the new cycle's start (a week ago).
    const fresh = new Date(at(23).getTime() - 7 * 86400000).toISOString();
    expect(cycleRestartGate({ storedProgramStartDate: fresh, docs: [], now: at(23) })).toBe("stale");
  });

  it("waits for a half-logged Week 22 day, but only for the grace week", () => {
    const docs = [inProgress("week22_retest_d3")];
    expect(cycleRestartGate({ storedProgramStartDate: start, docs, now: at(23) })).toBe("retest_in_progress");
    expect(cycleRestartGate({ storedProgramStartDate: start, docs, now: at(24) })).toBe("go");
  });

  it("goes when Week 22 is finished or untouched", () => {
    expect(cycleRestartGate({ storedProgramStartDate: start, docs: [finished("week22_retest_d3")], now: at(23) })).toBe("go");
  });

  it("C-progress: a stored place decides, and 23 still waits on an open Week 22 day", () => {
    // A year of calendar time, but the member is still on Pull: no restart.
    expect(cycleRestartGate({ storedProgramStartDate: start, storedCursorWeek: 6, docs: [], now: at(52) })).toBe("stale");
    // Week 22 finished moves the place to 23, even a week after starting.
    expect(cycleRestartGate({ storedProgramStartDate: start, storedCursorWeek: 23, docs: [], now: at(1) })).toBe("go");
    // A tab that already restarted (place back at 1) cannot restart again.
    expect(cycleRestartGate({ storedProgramStartDate: start, storedCursorWeek: 1, docs: [], now: at(30) })).toBe("stale");
    // Place 23 still waits while any Week 22 day is open, past the grace week too.
    const open = [inProgress("week22_retest_d3")];
    expect(cycleRestartGate({ storedProgramStartDate: start, storedCursorWeek: 23, docs: open, now: at(1) })).toBe("retest_in_progress");
    expect(cycleRestartGate({ storedProgramStartDate: start, storedCursorWeek: 23, docs: open, now: at(30) })).toBe("retest_in_progress");
    expect(cycleRestartGate({ storedProgramStartDate: start, storedCursorWeek: 23, docs: [finished("week22_retest_d3")], now: at(1) })).toBe("go");
  });

  it("an on-ramp account at calendar week 22 goes after the retest; an active account is still early", () => {
    const done = [finished("week22_retest_d3")];
    const open = [inProgress("week22_retest_d3")];
    expect(cycleRestartGate({ storedProgramStartDate: start, docs: done, now: at(22), onRamp: true })).toBe("go");
    expect(cycleRestartGate({ storedProgramStartDate: start, docs: open, now: at(22), onRamp: true })).toBe("retest_in_progress");
    expect(cycleRestartGate({ storedProgramStartDate: start, docs: open, now: at(23), onRamp: true })).toBe("go");
    expect(cycleRestartGate({ storedProgramStartDate: start, docs: done, now: at(22), onRamp: false })).toBe("stale");
    expect(cycleRestartGate({ storedProgramStartDate: start, docs: done, now: at(22) })).toBe("stale");
    expect(cycleRestartGate({ storedProgramStartDate: start, docs: done, now: at(22), onRamp: true, retestFollowsShift: false })).toBe("stale");
  });
});
