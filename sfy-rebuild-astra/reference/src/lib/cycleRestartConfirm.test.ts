import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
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

  it("Home asks, and the jump lives on the confirm button", () => {
    const src = readFileSync(new URL("../app/dashboard/page.tsx", import.meta.url), "utf8");
    const effect = src.slice(src.indexOf("Past Week 22"), src.indexOf("const showBlockIntro"));
    expect(effect).not.toContain("runProgramJump");
    expect(effect).toContain("setRestartAsk");
    expect(src).toContain("answerCycleRestart");
    const ask = src.slice(src.indexOf("{restartAsk && ("), src.indexOf("{newCycle && ("));
    expect(ask).toContain("You finished all 22 weeks 🏆");
    expect(ask).toContain("Start the next cycle, or stay on this week.");
    expect(ask).not.toContain("You finished the 22 weeks.");
    expect(ask).toContain("Start Week 1");
    expect(ask).toContain("Starting…");
    expect(ask).toContain("Stay on this week");
    expect(CYCLE_RESTART_FAIL).toBe("Couldn't start Week 1. Check your connection and tap Start Week 1 again.");
    expect(CYCLE_RESTART_QUIET_FAIL).toBe("Couldn't start the next cycle. Check your connection and try again.");
    expect(src).not.toContain("Still on this week.");
    expect(src).toContain("Start next cycle");
    expect(src).toContain("writeCycleRestartDeclined");
    expect(src).toContain("readCycleRestartDeclined");
    expect(src).not.toContain("restartDeclined = useRef");
    const choice = src.slice(src.indexOf("const onRestartChoice"), src.indexOf("Past Week 22"));
    expect(choice).toContain("restartAsk ? CYCLE_RESTART_FAIL : CYCLE_RESTART_QUIET_FAIL");
    const stay = choice.slice(choice.indexOf('choice === "stay"'));
    expect(stay.indexOf("setRestartErr(null)")).toBeGreaterThanOrEqual(0);
    expect(stay.indexOf("setRestartErr(null)")).toBeLessThan(stay.indexOf("answerCycleRestart"));
    expect(ask).toContain("minHeight: 44");
    expect(ask.match(/minHeight: 44/g)?.length).toBeGreaterThanOrEqual(2);
  });
});
