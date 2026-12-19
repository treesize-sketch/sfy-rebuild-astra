// C-history through the Firestore boundary: one batch copies a realistic saved
// session into sessionHistory (every field, plus supersededAt) and deletes the
// live doc. lastSets then finds that moved top set.

import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { lookupLastSet } from "./lastSets";

const FIXTURE = JSON.parse(
  readFileSync(new URL("./fixtures/c-history-session.json", import.meta.url), "utf8")
) as Record<string, unknown>;

const STAMP = "2026-10-08T15:04:05.123Z";

interface MemOp {
  op: "set" | "delete";
  ref: string;
  data?: Record<string, unknown>;
}

const mem = vi.hoisted(() => {
  const sessions = new Map<string, Record<string, unknown>>();
  const history = new Map<string, Record<string, unknown>>();
  const users = new Map<string, Record<string, unknown>>();
  const commits: MemOp[][] = [];
  return {
    sessions,
    history,
    users,
    commits,
    commitCount: 0,
    failAt: new Set<number>(),
    historyError: false,
  };
});

vi.mock("@/lib/firebase", () => ({ localFirebase: () => ({ db: { kind: "db" } }) }));

vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...parts: string[]) => parts.join("/"),
  doc: (_db: unknown, ...parts: string[]) => parts.join("/"),
  getDocs: async (ref: string) => {
    const path = String(ref);
    if (path.endsWith("/sessionHistory") && mem.historyError) {
      throw new Error("history unavailable");
    }
    const map = path.endsWith("/sessionHistory")
      ? mem.history
      : path.endsWith("/sessions")
        ? mem.sessions
        : new Map<string, Record<string, unknown>>();
    return {
      docs: [...map.entries()].map(([id, data]) => ({ id, data: () => data })),
    };
  },
  getDoc: async (ref: string) => ({ data: () => mem.users.get(ref.split("/")[1]) }),
  runTransaction: async (_db: unknown, run: (tx: unknown) => Promise<void>) => {
    const ops: MemOp[] = [];
    const batch = {
      async get(ref: string) {
        const [, uid, sub, id] = ref.split("/");
        const value = sub ? (sub === "sessions" ? mem.sessions : mem.history).get(id) : mem.users.get(uid);
        return { data: () => value, exists: () => !!value };
      },
      set(ref: string, data: Record<string, unknown>) {
        ops.push({ op: "set", ref, data });
      },
      delete(ref: string) {
        ops.push({ op: "delete", ref });
      },
      async commit() {
        mem.commits.push(ops);
        mem.commitCount += 1;
        if (mem.failAt.has(mem.commitCount)) throw new Error("commit failed");
        for (const op of ops) {
          const parts = op.ref.split("/");
          if (parts[0] === "users") {
            const prev = mem.users.get(parts[1]) ?? {};
            if (op.op === "set") mem.users.set(parts[1], { ...prev, ...(op.data ?? {}) });
            continue;
          }
          const col = parts[2];
          const id = parts.slice(3).join("/");
          const map = col === "sessionHistory" ? mem.history : mem.sessions;
          if (op.op === "set") map.set(id, op.data ?? {});
          else map.delete(id);
        }
      },
    };
    await run(batch);
    await batch.commit();
  },
}));

import { JumpCommitError } from "./sessionArchive";
import { clearLastSetsCache, loadLastSets } from "./lastSetsStore";
import { archiveSessionsForJump, commitProgramJump } from "./sessionArchiveStore";

beforeEach(() => {
  mem.sessions.clear();
  mem.history.clear();
  mem.users.clear();
  mem.commits.length = 0;
  mem.commitCount = 0;
  mem.failAt = new Set();
  mem.historyError = false;
  clearLastSetsCache();
});

describe("archiveSessionsForJump", () => {
  it("C-history: one batch keeps every field of a saved session, and lastSets still finds the moved top set", async () => {
    mem.sessions.set("week2_push_d0", FIXTURE);
    mem.sessions.set("week0_assessment_d0", { week: 0, block: "assessment", dayId: 0, note: "baseline" });
    mem.sessions.set("week1_push_d1", {
      week: 1,
      block: "push",
      dayId: 1,
      updatedAt: "2026-09-01T12:00:00.000Z",
      finishedAt: "2026-09-01T13:00:00.000Z",
      segments: [
        {
          kind: "exercises",
          exercises: [
            {
              name: "Bench Press",
              sets: [{ weight: "95", actualReps: "8", completed: true, targetReps: 8, repsLabel: "8" }],
            },
          ],
        },
      ],
    });

    await archiveSessionsForJump("derek", 1, STAMP);

    expect(mem.commits).toHaveLength(1);
    expect(mem.commits[0].map((op) => op.op)).toEqual(["set", "delete", "set", "delete"]);
    expect(mem.sessions.has("week0_assessment_d0")).toBe(true);
    expect(mem.sessions.has("week2_push_d0")).toBe(false);
    expect(mem.sessions.has("week1_push_d1")).toBe(false);
    expect([...mem.history.keys()].sort()).toEqual(
      [`week1_push_d1__${STAMP}`, `week2_push_d0__${STAMP}`].sort()
    );

    const saved = mem.history.get(`week2_push_d0__${STAMP}`);
    expect(saved).toEqual({ ...FIXTURE, supersededAt: STAMP });
    for (const key of Object.keys(FIXTURE)) {
      expect(saved?.[key]).toEqual(FIXTURE[key]);
    }
    expect(mem.commits[0].every((op) => !op.ref.includes("/meta/"))).toBe(true);

    const map = await loadLastSets("derek", "week2_push_d0");
    expect(lookupLastSet(map, "Back Squat")).toMatchObject({ weight: "185", reps: "5" });
    expect(lookupLastSet(map, "Bench Press")?.weight).toBe("95");
  });

  it("does not open a batch when every doc sits before the jump", async () => {
    mem.sessions.set("week1_push_d0", { week: 1 });
    await archiveSessionsForJump("derek", 5, STAMP);
    expect(mem.commits).toHaveLength(0);
    expect(mem.sessions.has("week1_push_d0")).toBe(true);
    expect(mem.history.size).toBe(0);
  });
});

function finishedDoc(weight: string): Record<string, unknown> {
  return {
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
  };
}

describe("commitProgramJump", () => {
  const start = "2026-09-01T00:00:00.000Z";

  it("writes the shelf and the program date in one batch", async () => {
    mem.sessions.set("week6_pull_d0", finishedDoc("225"));
    mem.sessions.set("week1_push_d0", finishedDoc("185"));
    const result = await commitProgramJump({
      uid: "derek",
      absWeek: 1,
      currentAbsWeek: 6,
      supersededAt: STAMP,
      programStartDate: start,
    });
    expect(result.noop).toBe(false);
    expect(result.movedIds.sort()).toEqual(["week1_push_d0", "week6_pull_d0"]);
    expect(mem.commits).toHaveLength(1);
    expect(mem.commits[0].map((op) => op.op)).toEqual(["set", "delete", "set", "delete", "set"]);
    expect(mem.commits[0].some((op) => op.ref === "users/derek")).toBe(true);
    expect(mem.users.get("derek")).toEqual({ programStartDate: start, assessmentCompleted: true, programCursorWeek: 1 });
    expect(mem.sessions.size).toBe(0);
    expect(mem.history.size).toBe(2);
  });

  it("a failed batch leaves sessions and the date untouched", async () => {
    mem.sessions.set("week6_pull_d0", finishedDoc("225"));
    mem.failAt = new Set([1]);
    await expect(
      commitProgramJump({
        uid: "derek",
        absWeek: 1,
        currentAbsWeek: 6,
        supersededAt: STAMP,
        programStartDate: start,
      })
    ).rejects.toMatchObject({ unchanged: true });
    expect(mem.sessions.has("week6_pull_d0")).toBe(true);
    expect(mem.history.size).toBe(0);
    expect(mem.users.size).toBe(0);
  });

  it("rolls a later chunk back when it fails, and only then is the place unchanged", async () => {
    for (let i = 0; i < 251; i++) mem.sessions.set(`week1_push_d${i}`, finishedDoc("100"));
    mem.failAt = new Set([2]);
    try {
      await commitProgramJump({
        uid: "derek",
        absWeek: 1,
        currentAbsWeek: 6,
        supersededAt: STAMP,
        programStartDate: start,
      });
      expect.fail("expected the second batch to throw");
    } catch (err) {
      expect(err).toBeInstanceOf(JumpCommitError);
      expect((err as JumpCommitError).unchanged).toBe(true);
    }
    expect(mem.sessions.size).toBe(251);
    expect(mem.history.size).toBe(0);
    expect(mem.users.size).toBe(0);
  });

  it("does not claim unchanged when the rollback itself fails", async () => {
    for (let i = 0; i < 251; i++) mem.sessions.set(`week1_push_d${i}`, finishedDoc("100"));
    mem.failAt = new Set([2, 3]);
    try {
      await commitProgramJump({
        uid: "derek",
        absWeek: 1,
        currentAbsWeek: 6,
        supersededAt: STAMP,
        programStartDate: start,
      });
      expect.fail("expected the rollback to throw");
    } catch (err) {
      expect(err).toBeInstanceOf(JumpCommitError);
      expect((err as JumpCommitError).unchanged).toBe(false);
    }
    expect(mem.history.size).toBeGreaterThan(0);
    expect(mem.users.size).toBe(0);
  });

  it("confirming the current week does not re-anchor the date or shelf this week", async () => {
    mem.sessions.set("week6_pull_d0", finishedDoc("225"));
    const result = await commitProgramJump({
      uid: "derek",
      absWeek: 6,
      currentAbsWeek: 6,
      supersededAt: STAMP,
      programStartDate: start,
    });
    expect(result).toEqual({ movedIds: [], noop: true });
    expect(mem.commits).toHaveLength(0);
    expect(mem.sessions.has("week6_pull_d0")).toBe(true);
    expect(mem.users.size).toBe(0);
  });

  it("leaves a half-logged session in place on a backward jump", async () => {
    mem.sessions.set("week5_pull_d0", finishedDoc("225"));
    mem.sessions.set("week6_pull_d0", {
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
    });
    const result = await commitProgramJump({
      uid: "derek",
      absWeek: 1,
      currentAbsWeek: 6,
      supersededAt: STAMP,
      programStartDate: start,
    });
    expect(result.movedIds).toEqual(["week5_pull_d0"]);
    expect(mem.sessions.has("week6_pull_d0")).toBe(true);
    expect(mem.sessions.has("week5_pull_d0")).toBe(false);
    expect(mem.history.has(`week5_pull_d0__${STAMP}`)).toBe(true);
  });
});

describe("lastSets history cache", () => {
  it("does not cache a failed sessionHistory read for the rest of the session", async () => {
    mem.sessions.set("week1_push_d0", finishedDoc("185"));
    mem.historyError = true;
    const first = await loadLastSets("derek", "week9_engine_d0");
    expect(lookupLastSet(first, "Back Squat")?.weight).toBe("185");
    mem.historyError = false;
    mem.history.set(`week2_push_d0__${STAMP}`, {
      ...finishedDoc("225"),
      updatedAt: "2026-09-12T14:22:08.000Z",
    });
    const second = await loadLastSets("derek", "week9_engine_d0");
    expect(lookupLastSet(second, "Back Squat")?.weight).toBe("225");
  });
});
