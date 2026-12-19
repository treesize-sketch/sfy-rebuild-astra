import { describe, it, expect } from "vitest";
import {
  blockNeedsMaintenanceCardio,
  hiitProtocolFor,
  hiitSteps,
  schedulingNoteFor,
  weekKey,
  daysLeftInWeek,
  cardioStatus,
  cardioNudge,
  cardioCoachBlock,
  LISS_SESSION,
  type CardioEntry,
} from "./cardioMaintenance";
import type { BlockKey } from "./program";

// Dates are constructed with explicit local components (new Date(y, m, d)) —
// an ISO string would be parsed as UTC and silently shift the weekday for
// anyone west of Greenwich, which is exactly the bug this module must not have.
const MON = new Date(2026, 7, 3); // Mon Aug 3 2026
const WED = new Date(2026, 7, 5);
const FRI = new Date(2026, 7, 7);
const SAT = new Date(2026, 7, 8);
const SUN = new Date(2026, 7, 9);
const NEXT_MON = new Date(2026, 7, 10);

describe("which blocks carry a maintenance prescription", () => {
  it("covers exactly the four lifting blocks", () => {
    for (const b of ["push", "pull", "drive", "balance"] as BlockKey[]) {
      expect(blockNeedsMaintenanceCardio(b)).toBe(true);
    }
  });

  it("excludes Engine — during Engine, cardio IS the program (KB §5.3)", () => {
    expect(blockNeedsMaintenanceCardio("engine")).toBe(false);
  });

  it("excludes the measurement weeks", () => {
    expect(blockNeedsMaintenanceCardio("assessment")).toBe(false);
    expect(blockNeedsMaintenanceCardio("retest")).toBe(false);
  });
});

describe("HIIT rotation — copied from vo2_maintenance_integration.md", () => {
  it("matches the doc's 4-week rotation", () => {
    expect(hiitProtocolFor(1).id).toBe("tempo");
    expect(hiitProtocolFor(2).id).toBe("norwegian");
    expect(hiitProtocolFor(3).id).toBe("bangsbo");
    expect(hiitProtocolFor(4).id).toBe("benchmark");
  });

  it("puts the benchmark on peak week, the same week the lifts are tested", () => {
    expect(hiitProtocolFor(4).name).toMatch(/benchmark/i);
    expect(hiitProtocolFor(4).modalityNote).toMatch(/same machine and the same test/i);
  });

  it("keeps every session inside the doc's 18–28 minute envelope", () => {
    for (const wk of [1, 2, 3, 4]) {
      const p = hiitProtocolFor(wk);
      expect(p.minutes).toBeGreaterThanOrEqual(16);
      expect(p.minutes).toBeLessThanOrEqual(28);
    }
  });

  it("never throws on a junk week index — a buffer week must not crash Today", () => {
    for (const wk of [0, -3, 5, 99, NaN]) {
      expect(hiitProtocolFor(wk as number).id).toBeTruthy();
    }
  });
});

describe("week maths", () => {
  it("treats the week as Monday–Sunday", () => {
    expect(weekKey(MON)).toBe("2026-08-03");
    expect(weekKey(WED)).toBe("2026-08-03");
    expect(weekKey(SUN)).toBe("2026-08-03"); // Sunday closes the SAME week
    expect(weekKey(NEXT_MON)).toBe("2026-08-10");
  });

  it("counts days left inclusive of today", () => {
    expect(daysLeftInWeek(MON)).toBe(7);
    expect(daysLeftInWeek(FRI)).toBe(3);
    expect(daysLeftInWeek(SAT)).toBe(2);
    expect(daysLeftInWeek(SUN)).toBe(1);
  });
});

describe("cardioStatus", () => {
  const base = { block: "push" as BlockKey, weekInBlock: 2, entries: [] as CardioEntry[] };

  it("asks for the hard session first — LISS is recommended, not required", () => {
    const s = cardioStatus({ ...base, now: MON });
    expect(s.next).toBe("hiit");
  });

  it("moves to fun movement once the hard session is in", () => {
    const s = cardioStatus({ ...base, entries: [{ kind: "hiit", date: "2026-08-04" }], now: WED });
    expect(s.hiitDone).toBe(true);
    expect(s.next).toBe("liss");
  });

  it("asks for nothing more once both are done", () => {
    const s = cardioStatus({
      ...base,
      entries: [
        { kind: "hiit", date: "2026-08-04" },
        { kind: "liss", date: "2026-08-06" },
      ],
      now: FRI,
    });
    expect(s.next).toBeNull();
    expect(s.urgency).toBe("none");
  });

  it("escalates the hard session as the week runs out", () => {
    expect(cardioStatus({ ...base, now: MON }).urgency).toBe("available");
    expect(cardioStatus({ ...base, now: FRI }).urgency).toBe("due");
    expect(cardioStatus({ ...base, now: SUN }).urgency).toBe("overdue");
  });

  it("NEVER escalates fun movement — nagging about the optional walk is the grindy voice", () => {
    const done = [{ kind: "hiit" as const, date: "2026-08-04" }];
    for (const now of [MON, FRI, SAT, SUN]) {
      const s = cardioStatus({ ...base, entries: done, now });
      expect(s.next).toBe("liss");
      expect(s.urgency).toBe("available");
    }
  });

  it("resets on Monday — last week's session does not satisfy this week", () => {
    const s = cardioStatus({ ...base, entries: [{ kind: "hiit", date: "2026-08-05" }], now: NEXT_MON });
    expect(s.hiitDone).toBe(false);
    expect(s.next).toBe("hiit");
  });

  it("stays silent during Engine and the measurement weeks", () => {
    for (const block of ["engine", "assessment", "retest"] as BlockKey[]) {
      const s = cardioStatus({ ...base, block, now: SUN });
      expect(s.applies).toBe(false);
      expect(s.next).toBeNull();
      expect(s.urgency).toBe("none");
      expect(cardioNudge(s, block)).toBeNull();
    }
  });

  it("survives a garbage entry without throwing", () => {
    const junk = [{ kind: "hiit", date: "not-a-date" }, null, undefined] as unknown as CardioEntry[];
    expect(() => cardioStatus({ ...base, entries: junk, now: MON })).not.toThrow();
  });
});

describe("on-ramp cardio is the easy walk, regular cardio stays the rotation", () => {
  it("regular Push week 1 still offers tempo intervals", () => {
    const s = cardioStatus({ block: "push", weekInBlock: 1, entries: [], now: MON });
    const n = cardioNudge(s, "push")!;
    expect(s.lissOnly).toBe(false);
    expect(s.next).toBe("hiit");
    expect(n.title).toBe("Tempo intervals this week");
    expect(n.cta).toBe("Start · 20 min");
    expect(`${n.title} ${n.cta}`).toContain("Tempo intervals this week");
  });

  it("on-ramp Push offers the easy walk and never tempo intervals", () => {
    const s = cardioStatus({ block: "push", weekInBlock: 1, entries: [], now: MON, onRamp: true });
    const n = cardioNudge(s, "push")!;
    expect(s.lissOnly).toBe(true);
    expect(s.next).toBe("liss");
    expect(s.urgency).toBe("available");
    expect(n.kind).toBe("liss");
    expect(`${n.title} ${n.text} ${n.cta}`).toMatch(/walk/i);
    expect(`${n.title} ${n.text} ${n.cta}`).not.toMatch(/tempo|interval|Norwegian|benchmark|4×4/i);
    expect(cardioStatus({ ...{ block: "push" as BlockKey, weekInBlock: 1, entries: [], now: SUN }, onRamp: true }).urgency).toBe("available");
  });

  it("on-ramp Pull is the walk too; an on-ramp member in Drive is back on the hard session", () => {
    const pull = cardioNudge(cardioStatus({ block: "pull", weekInBlock: 2, entries: [], now: FRI, onRamp: true }), "pull")!;
    expect(pull.kind).toBe("liss");
    expect(pull.title).toBe("Easy walk this week");
    const drive = cardioStatus({ block: "drive", weekInBlock: 1, entries: [], now: MON, onRamp: true });
    expect(drive.lissOnly).toBe(false);
    expect(drive.next).toBe("hiit");
    expect(cardioNudge(drive, "drive")!.title).toBe("Tempo intervals this week");
  });

  it("a logged walk finishes the on-ramp week, and Spotter is not told to assign intervals", () => {
    const done = cardioStatus({
      block: "push",
      weekInBlock: 1,
      entries: [{ kind: "liss", date: "2026-08-04" }],
      now: WED,
      onRamp: true,
    });
    expect(done.next).toBeNull();
    expect(cardioNudge(done, "push")).toBeNull();
    const open = cardioStatus({ block: "push", weekInBlock: 1, entries: [], now: FRI, onRamp: true });
    const told = cardioCoachBlock({ status: open, block: "push" });
    expect(told).toMatch(/easy walk/i);
    expect(told).not.toMatch(/Tempo intervals|work the hard session/i);
  });
});

describe("cardioNudge copy", () => {
  const status = (over: Partial<Parameters<typeof cardioStatus>[0]> = {}) =>
    cardioStatus({ block: "pull", weekInBlock: 2, entries: [], now: MON, ...over });

  it("leads with the why early in the week and with the prescription once it's due", () => {
    const early = cardioNudge(status(), "pull")!;
    expect(early.title).toMatch(/Norwegian/);
    expect(early.text).toMatch(/gold-standard/);

    const due = cardioNudge(status({ now: FRI }), "pull")!;
    expect(due.text).toMatch(/4 minutes hard/);
  });

  it("says out loud that the hard session is standalone", () => {
    expect(cardioNudge(status({ now: FRI }), "pull")!.text).toMatch(/not tacked onto a lifting day/);
  });

  it("frames fun movement as permission, never as a chore", () => {
    const n = cardioNudge(status({ entries: [{ kind: "hiit", date: "2026-08-03" }] }), "pull")!;
    expect(n.kind).toBe("liss");
    expect(n.text).toMatch(/pace where you could still talk/);
    expect(LISS_SESSION.why).toMatch(/not a workout/);
  });

  it("carries the block's own scheduling note", () => {
    expect(schedulingNoteFor("pull")).toMatch(/day BEFORE deadlifts/i);
    expect(cardioNudge(status(), "pull")!.text).toMatch(/day BEFORE deadlifts/i);
  });

  it("never uses the banned outward vocabulary", () => {
    for (const block of ["push", "pull", "drive", "balance"] as BlockKey[]) {
      for (const wk of [1, 2, 3, 4]) {
        const n = cardioNudge(cardioStatus({ block, weekInBlock: wk, entries: [], now: MON }), block)!;
        expect(`${n.title} ${n.text} ${n.cta}`).not.toMatch(/\bAI\b|machine learning|\bLLM\b|algorithm/i);
      }
    }
  });
});

describe("cardioCoachBlock — what Spotter is told", () => {
  it("forbids folding intervals into a lifting session", () => {
    const s = cardioStatus({ block: "push", weekInBlock: 1, entries: [], now: MON });
    expect(cardioCoachBlock({ status: s, block: "push" })).toMatch(/STANDALONE/);
  });

  it("promotes the hard session to a real assignment once it's due", () => {
    const s = cardioStatus({ block: "push", weekInBlock: 1, entries: [], now: FRI });
    expect(cardioCoachBlock({ status: s, block: "push" })).toMatch(/ACTION: work the hard session into today's brief/);
  });

  it("tells the coach to stop asking once the week is satisfied", () => {
    const s = cardioStatus({
      block: "push",
      weekInBlock: 1,
      entries: [
        { kind: "hiit", date: "2026-08-03" },
        { kind: "liss", date: "2026-08-04" },
      ],
      now: WED,
    });
    expect(cardioCoachBlock({ status: s, block: "push" })).toMatch(/both are done/i);
  });

  it("tells the coach NOT to stack maintenance cardio on top of the Engine block", () => {
    const s = cardioStatus({ block: "engine", weekInBlock: 2, entries: [], now: MON });
    expect(cardioCoachBlock({ status: s, block: "engine" })).toMatch(/cardio IS their program/);
  });

  it("emits nothing at all for the measurement weeks", () => {
    const s = cardioStatus({ block: "retest", weekInBlock: 1, entries: [], now: MON });
    expect(cardioCoachBlock({ status: s, block: "retest" })).toBe("");
  });
});

// UI wording sweep PR 3 (S15, Sep 29): the open card repeated itself and spoke
// in jargon. One heading, one paragraph, plain words.
describe("cardio card copy is said once, in plain words", () => {
  it("a benchmark week names the test, never 'the intervals'", () => {
    expect(hiitSteps(hiitProtocolFor(4))).toEqual([
      "5 minutes easy to warm up.",
      "The test: 12 minutes for max distance, or a 20-minute time trial. Start at 85%, build to 90% by minute 4, finish at max.",
      "2 minutes walking it down.",
      "3 minutes box breathing: in 4, hold 4, out 4, hold 4.",
    ]);
  });

  it("an interval week puts the intervals in the steps, once", () => {
    const steps = hiitSteps(hiitProtocolFor(2));
    expect(steps[0]).toBe("3 minutes easy to warm up.");
    expect(steps[1]).toBe("The intervals: 4 minutes hard (RPE 8 to 9), 3 minutes easy. 3 rounds.");
    for (let wk = 1; wk <= 4; wk++) expect(hiitSteps(hiitProtocolFor(wk)).join(" ")).not.toMatch(/above/);
  });

  it("no member-facing cardio line says block, systemically or bilateral", () => {
    const jargon = /\bblocks?\b|systemic|bilateral/i;
    for (const block of ["push", "pull", "drive", "balance"] as const) {
      expect(schedulingNoteFor(block) ?? "", block).not.toMatch(jargon);
      for (let wk = 1; wk <= 4; wk++) {
        const p = hiitProtocolFor(wk);
        expect([p.name, p.why, p.prescription, p.modalityNote ?? "", ...hiitSteps(p)].join(" ")).not.toMatch(jargon);
        for (const now of [MON, FRI]) {
          const n = cardioNudge(cardioStatus({ block, weekInBlock: wk, entries: [], now }), block)!;
          expect(`${n.title} ${n.text} ${n.cta}`, `${block} W${wk}`).not.toMatch(jargon);
        }
      }
    }
  });
});
