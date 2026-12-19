import { describe, expect, it, vi } from "vitest";
import {
  answerCycleRestart,
  cycleRestartDeclineKey,
  readCycleRestartDeclined,
  shouldAskCycleRestart,
  shouldOfferQuietRestart,
  writeCycleRestartDeclined,
  CYCLE_RESTART_FAIL,
  CYCLE_RESTART_QUIET_FAIL,
} from "./cycleRestartConfirm";
import { cycleRestartDue } from "./program";

const startIso = "2026-01-05T08:00:00.000Z";
const week23 = new Date(Date.parse(startIso) + 23 * 7 * 86400000);

describe("cycle restart confirm", () => {
  it("confirm runs the jump, and only a real commit starts the new cycle", async () => {
    const jump = vi.fn(async () => ({ ok: true, noop: false }));
    expect(cycleRestartDue(startIso, week23)).toBe(true);
    expect(shouldAskCycleRestart(startIso, false, true)).toBe(true);
    expect(await answerCycleRestart("start", jump)).toBe("started");
    expect(jump).toHaveBeenCalledOnce();
  });

  it("after a decline, a remount does not show the card", () => {
    const mem = new Map<string, string>();
    const storage = {
      getItem: (key: string) => mem.get(key) ?? null,
      setItem: (key: string, value: string) => { mem.set(key, value); },
    };
    const uid = "ada";
    expect(readCycleRestartDeclined(storage, uid, startIso)).toBe(false);
    expect(shouldAskCycleRestart(startIso, false, cycleRestartDue(startIso, week23))).toBe(true);
    writeCycleRestartDeclined(storage, uid, startIso);
    expect(mem.get(cycleRestartDeclineKey(uid, startIso))).toBe("1");
    // A new read is a remount. The full card stays down for this cycle.
    const declined = readCycleRestartDeclined(storage, uid, startIso);
    expect(shouldAskCycleRestart(startIso, declined, true)).toBe(false);
    expect(shouldOfferQuietRestart(true, declined, false, false)).toBe(true);
    const nextCycle = "2026-08-01T00:00:00.000Z";
    expect(readCycleRestartDeclined(storage, uid, nextCycle)).toBe(false);
    expect(shouldAskCycleRestart(nextCycle, false, true)).toBe(true);
  });

  it("the quiet link still runs the jump after a decline", async () => {
    const jump = vi.fn(async () => ({ ok: true, noop: false }));
    expect(shouldOfferQuietRestart(true, true, false, false)).toBe(true);
    expect(shouldAskCycleRestart(startIso, true, true)).toBe(false);
    expect(await answerCycleRestart("start", jump)).toBe("started");
    expect(jump).toHaveBeenCalledOnce();
  });

  it("declining leaves the member where they are", async () => {
    let programStartDate = startIso;
    const jump = vi.fn(async () => {
      programStartDate = "moved";
      return { ok: true, noop: false };
    });
    expect(await answerCycleRestart("stay", jump)).toBe("stayed");
    expect(jump).not.toHaveBeenCalled();
    expect(programStartDate).toBe(startIso);
    expect(cycleRestartDue(programStartDate, week23)).toBe(true);
    expect(shouldAskCycleRestart(programStartDate, true, true)).toBe(false);
  });

  it("a no-op or a failed jump does not count as started", async () => {
    expect(await answerCycleRestart("start", async () => ({ ok: true, noop: true }))).toBe("failed");
    expect(await answerCycleRestart("start", async () => ({ ok: false }))).toBe("failed");
    expect(await answerCycleRestart("start", async () => { throw new Error("offline"); })).toBe("failed");
  });

  it("includes recovery instructions", () => {
    expect(CYCLE_RESTART_FAIL).toContain("tap Start Week 1 again");
    expect(CYCLE_RESTART_QUIET_FAIL).toContain("try again");
  });
});
