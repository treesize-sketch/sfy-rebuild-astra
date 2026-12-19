// The Firestore half of the bogus-PR cleanup: one merge write, stale optional
// fields deleted, and a failed read never touches the record.

import { beforeEach, describe, expect, it, vi } from "vitest";

const mem = vi.hoisted(() => ({
  prs: {} as Record<string, unknown>,
  sessions: [] as { id: string; data: Record<string, unknown> }[],
  writes: [] as unknown[],
  failRead: false,
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("./firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, ...p: string[]) => p.join("/"),
  doc: (_db: unknown, ...p: string[]) => p.join("/"),
  deleteField: () => "__DELETE__",
  getDoc: async () => ({ exists: () => true, data: () => ({ records: mem.prs }) }),
  getDocs: async (ref: string) => {
    if (mem.failRead) throw new Error("offline");
    const rows = String(ref).endsWith("/sessions") ? mem.sessions : [];
    return { docs: rows.map((r) => ({ id: r.id, data: () => r.data })) };
  },
  setDoc: async (_ref: string, data: unknown) => {
    mem.writes.push(data);
  },
}));

import { revokePRForUnticked } from "./prs";

const day = (sets: { weight: string; actualReps: string; completed: boolean }[]) => ({
  segments: [{ kind: "exercises", exercises: [{ name: "Back Squat", sets }] }],
});

beforeEach(() => {
  mem.prs = { "Back Squat": { weight: 1350, reps: 5, e1rm: 1575, date: "x", bodyweightLb: 180, entered: { value: 1350, unit: "lb" } } };
  mem.sessions = [{ id: "week1_push_d0", data: day([{ weight: "135", actualReps: "8", completed: true }]) }];
  mem.writes = [];
  mem.failRead = false;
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
