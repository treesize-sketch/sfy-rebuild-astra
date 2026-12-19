import { expect, it, vi } from "vitest";
import { dayWriter } from "@/stores/saveSession";
import type { Segment } from "@/lib/engineSession";
import { isSessionInProgress } from "@/lib/sessionDone";

const day = { week: 2, block: "push", dayId: 0 } as const;
const now = () => new Date("2026-10-01T10:00:00Z");
function edit(done: boolean) {
  const segments: Segment[] = [{ kind: "checklist", id: "task", title: "Task", subtitle: "", durationMin: 0,
    items: [{ label: "First", done: true }, { label: "Second", done }] }];
  return { segments, weightUnit: "kg" as const };
}

it("serializes overlapping saves and stamps only committed finish and reopen transitions", async () => {
  let release!: () => void;
  const block = new Promise<void>(resolve => { release = resolve; });
  const commit = vi.fn().mockReturnValueOnce(block).mockResolvedValue(undefined);
  const write = dayWriter(day, null, commit, now);
  const first = edit(false);
  const saving = write(first);
  first.segments.length = 0;
  const finish = write(edit(true));
  await Promise.resolve();
  expect(commit).toHaveBeenCalledTimes(1);
  release();
  await saving;
  const result = await finish;
  expect(isSessionInProgress(commit.mock.calls[0][0])).toBe(true);
  expect(commit.mock.calls[0][0]).not.toHaveProperty("finishedAt");
  expect(result.justFinished).toBe(true);
  expect(commit.mock.calls[1][0].finishedAt).toBe(result.updatedAt);
  expect((await write(edit(true))).finishedAt).toBe(result.finishedAt);
  expect(commit.mock.calls[2][0]).not.toHaveProperty("finishedAt");
  expect((await write(edit(false))).finishedAt).toBeNull();
  expect(commit.mock.calls[3][0]).toMatchObject({ finishedAt: null, weightUnit: "kg" });
});

it("retries transitions after interrupted saves and never reports a failed commit as finished", async () => {
  const commit = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
  const write = dayWriter(day, null, commit, now);
  await expect(write(edit(true))).rejects.toThrow("offline");
  expect((await write(edit(true))).justFinished).toBe(true);
  expect(commit.mock.calls[1][1]).toBeNull();
  commit.mockRejectedValueOnce(new Error("interrupted"));
  await expect(write(edit(false))).rejects.toThrow("interrupted");
  await write(edit(false));
  expect(commit.mock.calls[3][0].finishedAt).toBeNull();
});

it("preserves a stamp after authored additions until the member undoes work", async () => {
  const commit = vi.fn().mockResolvedValue(undefined);
  const saved = { ...edit(true), finishedAt: now().toISOString() };
  const write = dayWriter(day, saved, commit, now);
  const corrected = edit(true);
  const row = corrected.segments[0];
  if (row.kind !== "checklist") throw Error("fixture");
  row.items.push({ label: "New task", done: false });
  expect((await write(corrected)).finishedAt).toBe(saved.finishedAt);
  expect(commit.mock.calls[0][0]).not.toHaveProperty("finishedAt");
  row.items[0].done = false;
  expect((await write(corrected)).finishedAt).toBeNull();
});
