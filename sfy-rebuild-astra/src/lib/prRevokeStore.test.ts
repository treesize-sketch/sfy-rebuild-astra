// The Firestore half of the bogus-PR cleanup: one merge write, stale optional
// fields deleted, and a failed read never touches the record.

import { beforeEach, describe, expect, it, vi } from "vitest";

const mem = vi.hoisted(() => ({
  prs: {} as Record<string, unknown>,
  sessions: [] as { id: string; data: Record<string, unknown> }[],
  writes: [] as unknown[],
  failRead: false,
  changed: false,
}));

vi.mock("@/lib/firebase", () => ({ localFirebase: () => ({ db: {} }) }));
vi.mock("./firebase", () => ({ localFirebase: () => ({ db: {} }) }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...p: string[]) => p.join("/"),
  doc: (_db: unknown, ...p: string[]) => p.join("/"),
  deleteField: () => "__DELETE__",
  getDoc: async () => ({ exists: () => true, data: () => ({ records: mem.prs }) }),
  runTransaction: async (_db: unknown, run: (tx: unknown) => Promise<unknown>) => run({
    get: async () => ({ data: () => ({ records: mem.changed ? {} : mem.prs }) }),
    set: (_ref: string, data: unknown) => mem.writes.push(data),
  }),
  getDocs: async (ref: string) => {
    if (mem.failRead) throw new Error("offline");
    const rows = String(ref).endsWith("/sessions") ? mem.sessions : [];
    return { docs: rows.map((r) => ({ id: r.id, data: () => r.data })) };
  },
  setDoc: async (_ref: string, data: unknown) => {
    mem.writes.push(data);
  },
}));

import { revokePRForUnticked, checkAndRecordPR } from "./prs";

const day = (sets: { weight: string; actualReps: string; completed: boolean }[]) => ({
  segments: [{ kind: "exercises", exercises: [{ name: "Back Squat", sets }] }],
});

beforeEach(() => {
  mem.prs = { "Back Squat": { weight: 1350, reps: 5, e1rm: 1575, date: "x", bodyweightLb: 180, entered: { value: 1350, unit: "lb" } } };
  mem.sessions = [{ id: "week1_push_d0", data: day([{ weight: "135", actualReps: "8", completed: true }]) }];
  mem.writes = [];
  mem.failRead = false;
  mem.changed = false;
});

describe("revokePRForUnticked", () => {
  it("rewrites the record from the best logged set and clears the bogus day's bodyweight", async () => {
    const open = { id: "week2_push_d0", data: day([{ weight: "1350", actualReps: "5", completed: false }]) };
    const out = await revokePRForUnticked("derek", "Back Squat", { weight: "1350", reps: "5", unit: "lb" }, open);
    expect(out).toMatchObject({ weight: 135, reps: 8 });
    expect(mem.writes).toHaveLength(1);
    expect(mem.writes[0]).toMatchObject({
      records: { "Back Squat": { weight: 135, reps: 8, bodyweightLb: "__DELETE__", ageAtPR: "__DELETE__" } },
    });
  });

  it("a failed read leaves the record alone", async () => {
    mem.failRead = true;
    const open = { id: "week2_push_d0", data: day([]) };
    expect(await revokePRForUnticked("derek", "Back Squat", { weight: "1350", reps: "5", unit: "lb" }, open)).toBe("keep");
    expect(mem.writes).toHaveLength(0);
  });

  it("an untracked lift never reaches Firestore", async () => {
    const open = { id: "week2_push_d0", data: day([]) };
    expect(await revokePRForUnticked("derek", "Band Pull-Apart", { weight: "10", reps: "15", unit: "lb" }, open)).toBe("keep");
    expect(mem.writes).toHaveLength(0);
  });
});

it("does not overwrite a concurrent record change", async () => {
  mem.changed = true;
  const open = { id: "week2_push_d0", data: day([]) };
  expect(await revokePRForUnticked("derek", "Back Squat", { weight: "1350", reps: "5", unit: "lb" }, open)).toBe("keep");
  expect(mem.writes).toHaveLength(0);
});

it("deletes only the affected record when the remaining session is explicitly untracked", async () => {
  const excluded = day([{ weight: "350", actualReps: "5", completed: true }]);
  Object.assign(excluded.segments[0].exercises[0], { prTracked: false });
  const open = { id: "week1_push_d0", data: excluded };
  expect(await revokePRForUnticked("derek", "Back Squat", { weight: "1350", reps: "5", unit: "lb" }, open)).toBeNull();
  expect(mem.writes).toEqual([{ records: { "Back Squat": "__DELETE__" } }]);
});

it("compares with the live record, then clears old context on a new record", async () => {
  expect((await checkAndRecordPR("derek","Back Squat",100,5,{})).isPR).toBe(false);
  expect(mem.writes).toHaveLength(0);
  expect((await checkAndRecordPR("derek","Back Squat",1400,5,{})).isPR).toBe(true);
  expect(mem.writes[0]).toMatchObject({ records: { "Back Squat": {
    bodyweightLb: "__DELETE__", ageAtPR: "__DELETE__", entered: { value:1400, unit:"lb" }
  } } });
});
