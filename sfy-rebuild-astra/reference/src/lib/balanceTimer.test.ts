import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CAP_FLASH_MS,
  HIDDEN_TRY_NOTE,
  INTERRUPTED_TRY_NOTE,
  capFlashShowing,
  discardNote,
  formatClockSeconds,
  readCountUp,
  settleCountUp,
  shouldDiscardRunningTry,
  shouldRequestWakeLock,
  wakeLockAfterRelease,
  wakeLockIsActive,
  type WakeLockHandle,
} from "./countUpTimer";
import { LONGEVITY_TESTS } from "./longevityTests";
import {
  BALANCE_CAP_SEC,
  BALANCE_TRIES_PER_LEG,
  balanceReading,
  displayBest,
  doneButtonLabel,
  formatAttemptSeconds,
  formatStoredSeconds,
  legBest,
  recordAttempt,
  sameSeconds,
  triesUsed,
  undoLast,
  undoLeg,
} from "./balanceTimer";

const here = dirname(fileURLToPath(import.meta.url));

describe("count-up cap", () => {
  const start = 1_000_000;

  it("stops at the balance cap of 60s", () => {
    expect(BALANCE_CAP_SEC).toBe(60);
    expect(readCountUp(start, start + 60_000, 60)).toEqual({ seconds: 60, capped: true });
    expect(readCountUp(start, start + 90_000, 60)).toEqual({ seconds: 60, capped: true });
  });

  it("treats rounding onto the cap as the cap", () => {
    expect(readCountUp(start, start + 59_949, 60)).toEqual({ seconds: 59.9, capped: false });
    expect(readCountUp(start, start + 59_950, 60)).toEqual({ seconds: 60, capped: true });
  });

  it("counts up under the cap and ignores a clock that went backwards", () => {
    expect(readCountUp(start, start + 12_340, 60)).toEqual({ seconds: 12.3, capped: false });
    expect(readCountUp(start, start, 60)).toEqual({ seconds: 0, capped: false });
    expect(readCountUp(start, start - 500, 60)).toEqual({ seconds: 0, capped: false });
  });

  it("uses the same clock at the dead-hang cap of 120s", () => {
    expect(readCountUp(start, start + 90_000, 120)).toEqual({ seconds: 90, capped: false });
    expect(readCountUp(start, start + 120_000, 120)).toEqual({ seconds: 120, capped: true });
    expect(readCountUp(start, start + 130_000, 120)).toEqual({ seconds: 120, capped: true });
  });

  it("formats the clock with a stable tenth", () => {
    expect(formatClockSeconds(0)).toBe("0.0");
    expect(formatClockSeconds(60)).toBe("60.0");
    expect(formatClockSeconds(12.34)).toBe("12.3");
  });
});

describe("best of 3 per leg", () => {
  it("keeps each leg's best of three, and fills balanceSeconds with the better leg", () => {
    const reading = balanceReading([12, 40.2, 9], [33, 18, 21]);
    expect(reading.leftBest).toBe(40.2);
    expect(reading.rightBest).toBe(33);
    expect(reading.seconds).toBe(40.2);
    expect(reading.source).toBe("best");
  });

  it("does not fill from the weaker leg", () => {
    const reading = balanceReading([10, 12, 11], [50, 22, 18]);
    expect(reading.leftBest).toBe(12);
    expect(reading.rightBest).toBe(50);
    expect(reading.seconds).toBe(50);
  });

  it("caps each try at 60 before picking the best", () => {
    expect(legBest([61, 59, 70])).toBe(60);
    expect(legBest([10, 80, 40])).toBe(60);
    expect(balanceReading([75], [40]).seconds).toBe(60);
  });

  it("ignores a fourth try", () => {
    expect(BALANCE_TRIES_PER_LEG).toBe(3);
    expect(legBest([10, 20, 30, 99])).toBe(30);
    const full = recordAttempt(recordAttempt(recordAttempt([null, null, null], 10), 20), 30);
    expect(full).toEqual([10, 20, 30]);
    expect(recordAttempt(full, 99)).toEqual([10, 20, 30]);
    expect(triesUsed(full)).toBe(3);
  });

  it("uses whichever leg was actually tested", () => {
    expect(balanceReading([15], []).seconds).toBe(15);
    expect(balanceReading([], [8, 22]).rightBest).toBe(22);
    expect(balanceReading([], [8, 22]).seconds).toBe(22);
    expect(balanceReading([0, 0, 4], []).seconds).toBe(4);
  });

  it("does not mutate the tries it records", () => {
    const before = [null, null, null] as const;
    recordAttempt(before, 12);
    expect(before).toEqual([null, null, null]);
  });
});

describe("typed-value fallback", () => {
  it("uses a typed number when no try was timed", () => {
    const reading = balanceReading([], [], 27);
    expect(reading.seconds).toBe(27);
    expect(reading.source).toBe("typed");
    expect(reading.leftBest).toBeNull();
    expect(reading.rightBest).toBeNull();
  });

  it("does not cap a typed number", () => {
    expect(balanceReading([], [], 90).seconds).toBe(90);
    expect(balanceReading([], [], 0)).toMatchObject({ seconds: 0, source: "typed" });
  });

  it("does not let a typed number replace a timed best", () => {
    const reading = balanceReading([10, 42], [18], 7);
    expect(reading.seconds).toBe(42);
    expect(reading.source).toBe("best");
  });

  it("rejects an empty or unusable typed value", () => {
    expect(balanceReading([], [], null).source).toBe("none");
    expect(balanceReading([], [], undefined).seconds).toBeNull();
    expect(balanceReading([], [], Number.NaN).source).toBe("none");
    expect(balanceReading([], [], -1).source).toBe("none");
  });

  it("stores whole seconds without a trailing tenth", () => {
    expect(formatStoredSeconds(60)).toBe("60");
    expect(formatStoredSeconds(12.36)).toBe("12.4");
    expect(formatStoredSeconds(12)).toBe("12");
  });
});

describe("balance widget flag", () => {
  it("adds widget balance and leaves the stored key and the other tests alone", () => {
    const balance = LONGEVITY_TESTS.find((t) => t.key === "balanceSeconds");
    expect(balance?.widget).toBe("balance");
    expect(balance?.key).toBe("balanceSeconds");
    expect(balance?.better).toBe("higher");
    expect(balance?.protocol).toMatch(/3 tries on each leg/);
    expect(balance?.protocol).toMatch(/60 seconds/);
    expect(balance?.protocol).not.toMatch(/per leg/);
    const snapshot = readFileSync(join(here, "../app/snapshot/page.tsx"), "utf8");
    expect(snapshot).toContain("3 tries on each leg");
    expect(snapshot).not.toMatch(/Best of 3 per leg/);
    expect(LONGEVITY_TESTS.find((t) => t.key === "reactionMs")?.widget).toBe("reaction");
    expect(LONGEVITY_TESTS.find((t) => t.key === "deadHangSeconds")?.widget).toBeUndefined();
  });
});

describe("a hidden try is thrown away", () => {
  it("does not record the cap or ring the bell when the app was closed", () => {
    const atCap = readCountUp(0, 60_000, 60);
    expect(atCap).toEqual({ seconds: 60, capped: true });
    expect(settleCountUp(atCap, "hidden")).toEqual({
      record: false,
      seconds: null,
      chime: false,
      note: HIDDEN_TRY_NOTE,
    });
    expect(HIDDEN_TRY_NOTE).toContain("app was closed");
    expect(HIDDEN_TRY_NOTE).toContain("Tap Start");
  });

  it("a visible freeze does not say the app was closed", () => {
    expect(settleCountUp(readCountUp(0, 60_000, 60), "gap")).toEqual({
      record: false,
      seconds: null,
      chime: false,
      note: INTERRUPTED_TRY_NOTE,
    });
    expect(discardNote("gap")).not.toContain("app was closed");
    expect(INTERRUPTED_TRY_NOTE).toContain("Tap Start");
  });

  it("still records and chimes when the page stayed open through the cap", () => {
    const atCap = readCountUp(0, 60_000, 60);
    expect(settleCountUp(atCap, null)).toEqual({
      record: true,
      seconds: 60,
      chime: true,
      note: null,
    });
  });

  it("discards a hidden page immediately, and a visible page only after a long freeze", () => {
    expect(shouldDiscardRunningTry({ hidden: true, gapMs: 100 })).toBe(true);
    expect(shouldDiscardRunningTry({ hidden: false, gapMs: 2000 })).toBe(false);
    expect(shouldDiscardRunningTry({ hidden: false, gapMs: 5000 })).toBe(true);
    expect(shouldDiscardRunningTry({ hidden: false, gapMs: 100 })).toBe(false);
  });

  it("does not spend one of the three tries", () => {
    const kept = recordAttempt([12], 20);
    const hidden = settleCountUp(readCountUp(0, 60_000, 60), "hidden");
    const attempts = hidden.record && hidden.seconds != null ? recordAttempt(kept, hidden.seconds) : kept;
    expect(triesUsed(attempts)).toBe(2);
    expect(attempts).not.toContain(60);
  });
});

describe("undo and the finished label", () => {
  it("undo removes only the latest try on that leg", () => {
    expect(undoLast([10, 20, 30])).toEqual([10, 20, null]);
    expect(undoLast([10, 20, null])).toEqual([10, null, null]);
    expect(undoLast([null, null, null])).toEqual([null, null, null]);
    const right = [8, 9, 7];
    expect(undoLast([10, 20, 30])).not.toEqual(right);
  });

  it("the done label is the best, not the last try", () => {
    let left = [null, null, null] as (number | null)[];
    let right = [null, null, null] as (number | null)[];
    for (const s of [10, 40, 12]) left = recordAttempt(left, s);
    for (const s of [8, 9, 7]) right = recordAttempt(right, s);
    const reading = balanceReading(left, right);
    expect(reading.seconds).toBe(40);
    expect(doneButtonLabel(formatAttemptSeconds(reading.seconds ?? 0))).toBe("Done · Best 40.0s");
    expect(formatAttemptSeconds(1)).toBe("1.0");
  });
});

describe("typed values and timed values", () => {
  it("shows the typed number on the Best line, and a timed best only when the box is empty", () => {
    expect(displayBest("33", 40)).toBe("33.0s");
    expect(displayBest("60", 40)).toBe("60.0s");
    expect(displayBest("", 40)).toBe("40.0s");
    expect(displayBest("40.2", 40.2)).toBe("40.2s");
    expect(displayBest("", null)).toBeNull();
  });

  it("treats 60 and 60.0 as the same result, so clear-tries can leave a typed number alone", () => {
    expect(sameSeconds("60", 60)).toBe(true);
    expect(sameSeconds("60.0", 60)).toBe(true);
    expect(sameSeconds("33", 40)).toBe(false);
    expect(displayBest("33", null)).toBe("33.0s");
  });
});

describe("undo after the leg switches", () => {
  it("reaches back to the previous leg when this leg has no tries", () => {
    const left = [10, 20, 30];
    const right = [null, null, null];
    expect(undoLeg("right", left, right)).toBe("left");
    expect(undoLast(left)).toEqual([10, 20, null]);
    expect(undoLeg("left", left, right)).toBe("left");
    expect(undoLeg("left", [null, null, null], [null, null, null])).toBeNull();
  });
});

describe("the cap flash yields to Done", () => {
  it("keeps Time! until the flash is over, then the finished label wins", () => {
    expect(capFlashShowing({ capped: true, finished: true, flashOver: false })).toBe(true);
    expect(capFlashShowing({ capped: true, finished: true, flashOver: true })).toBe(false);
    expect(capFlashShowing({ capped: true, finished: false, flashOver: false })).toBe(true);
    expect(capFlashShowing({ capped: false, finished: true, flashOver: true })).toBe(false);
    expect(CAP_FLASH_MS).toBeGreaterThan(0);
  });
});

describe("wake lock after the page is hidden", () => {
  it("hides the page, returns, starts, and the lock is active again", () => {
    let lock: WakeLockHandle | null = null;
    let wanted = false;
    const finished = false;

    const start = () => {
      wanted = true;
      if (!shouldRequestWakeLock(lock, { wanted, finished })) return;
      lock = { released: false };
    };
    const browserReleasesOnHide = () => {
      if (!lock) return;
      const released = lock;
      released.released = true;
      lock = wakeLockAfterRelease(lock, released);
    };

    start();
    expect(wakeLockIsActive(lock)).toBe(true);

    browserReleasesOnHide();
    expect(wakeLockIsActive(lock)).toBe(false);
    expect(shouldRequestWakeLock(lock, { wanted, finished })).toBe(true);

    start();
    expect(wakeLockIsActive(lock)).toBe(true);
  });
});

describe("timer clock and announcements", () => {
  it("times with performance.now and does not put the live region inside the button", () => {
    const src = readFileSync(join(here, "../components/CountUpTimer.tsx"), "utf8");
    expect(src).toContain("performance.now()");
    expect(src).not.toContain("Date.now(");
    expect(src).toContain("visibilitychange");
    expect(src).toContain("wakeLock");
    expect(src).toContain("shouldRequestWakeLock");
    expect(src).toContain("wakeLockIsActive");
    expect(src).toContain('addEventListener?.("release"');
    expect(src).toContain("capFlashShowing");
    expect(src).toContain("holdWake");
    const balance = readFileSync(join(here, "../components/BalanceTimer.tsx"), "utf8");
    expect(balance).toContain("undoLeg");
    expect(balance).toContain("minHeight: 44");
    const longevity = readFileSync(join(here, "../app/longevity/page.tsx"), "utf8");
    expect(longevity).toContain('visibility: "hidden"');
    expect(longevity).toContain("`120 ${t.unit}`");
    expect(longevity).toContain('position: "absolute"');
    const button = src.slice(src.indexOf("<button"), src.indexOf("</button>"));
    expect(button).not.toContain("aria-live");
    expect(button).toContain("aria-label={accessibleName}");
    expect(button).toContain("aria-hidden");
  });
});
