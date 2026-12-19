import { expect, it } from "vitest";
import { progressFor } from "@/stores/progress";
import { trackForWeek } from "@/lib/sessionPlan";
import { cursorWeekFor } from "@/lib/program";

const now = new Date("2026-04-02T00:00:00Z");
const member = { onRamp: false, programStartDate: "2026-01-01T00:00:00Z" };

it("separates direct Engine tail, legacy block seed, Flex and Next Up", () => {
  expect(trackForWeek(member, 13, now)).toMatchObject({ sourceWeek: 12, weekInBlock: 4, week: 13 });
  expect(cursorWeekFor(member, now)).toBe(9);
  const result = progressFor({ ...member, programCursorWeek: 12 }, [
    { id: "week12_engine_d2", data: { finishedAt: now.toISOString() } },
  ], [], [], now);
  expect(result.week).toBe(14);
  expect(result.position.block.key).toBe("drive");
  expect(result.map.weeks[13]).toMatchObject({ expected: 0, blockKey: "flex", status: "open" });
});

it("holds unfinished training and owed intervals and respects a later skip", () => {
  const profile = { programCursorWeek: 1, onRamp: false };
  const logs = [0,1,2].map(day => ({ id: "week1_push_d" + day, data: { finishedAt: "done" } }));
  const partial = { id: logs[2].id, data: { segments: [{ items: [{ done: true }, { done: false }] }] } };
  expect(progressFor(profile, [...logs.slice(0,2), partial], [], [], now).place.pointer?.dayId).toBe(2);
  expect(progressFor(profile, logs, [], [], now)).toMatchObject({ owed: 1, week: 1 });
  expect(progressFor(profile, logs, [], [1], now).week).toBe(2);
  const ramp = progressFor({ ...profile, onRamp: true, timeTier: "optimal" }, logs, [], [], now);
  expect(ramp.week).toBe(2);
  expect(ramp.map.weeks[1].expected).toBe(3);
  expect(ramp.map.weeks[14].expected).toBe(4);
});
