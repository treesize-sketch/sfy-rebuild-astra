import { describe, it, expect } from "vitest";
import { hasCompletedWork, isSessionFinished, isSessionInProgress } from "./sessionDone";

const set = (completed: boolean) => ({ targetReps: 8, weight: "", actualReps: "", completed });

describe("hasCompletedWork — opening or adjusting a session is not completing it", () => {
  it("a freshly opened session counts as NOT done", () => {
    // This is the exact shape the workout page persists when a day is opened:
    // real segments, zero completed work. It used to count as "1 / 12 · 8%".
    expect(
      hasCompletedWork({
        week: 1,
        block: "pull",
        segments: [
          { kind: "checklist", items: [{ label: "Bike 5 min", done: false }] },
          { kind: "exercises", exercises: [{ name: "Goblet Squat", sets: [set(false), set(false)] }] },
        ],
      })
    ).toBe(false);
  });

  it("an ADJUSTED but unperformed session counts as NOT done", () => {
    expect(
      hasCompletedWork({
        segments: [{ kind: "exercises", exercises: [{ name: "Band Lat Pulldown", sets: [set(false)] }] }],
        originalSegments: [{ kind: "exercises", exercises: [{ name: "Pull-Ups", sets: [set(false)] }] }],
      })
    ).toBe(false);
  });

  it("one completed set is enough", () => {
    expect(
      hasCompletedWork({ segments: [{ kind: "exercises", exercises: [{ name: "Goblet Squat", sets: [set(true), set(false)] }] }] })
    ).toBe(true);
  });

  it("counts supersets (paired a/b), checklists and intervals", () => {
    expect(
      hasCompletedWork({ segments: [{ kind: "superset", a: { name: "A", sets: [set(false)] }, b: { name: "B", sets: [set(true)] } }] })
    ).toBe(true);
    expect(hasCompletedWork({ segments: [{ kind: "checklist", items: [{ label: "Bike", done: true }] }] })).toBe(true);
    expect(hasCompletedWork({ segments: [{ kind: "interval", completed: true }] })).toBe(true);
  });

  it("never throws on junk, legacy or partial docs", () => {
    for (const junk of [undefined, null, {}, { segments: null }, { segments: "nope" }, { segments: [null, {}, { a: {} }] }]) {
      expect(() => hasCompletedWork(junk)).not.toThrow();
      expect(hasCompletedWork(junk)).toBe(false);
    }
  });
});

describe("isSessionFinished — a half-done session is not behind you", () => {
  // Derek, 2026-08-09: "when I start a workout and don't finish it in one
  // sitting, the app serves up the next workout when I open it again. It should
  // stay on the current workout until all the boxes get checked, or until the
  // 'finish workout' button at the bottom is clicked."
  const ex = (sets: boolean[]) => ({
    kind: "exercises",
    exercises: [{ name: "Bench Press", sets: sets.map((c) => set(c)) }],
  });

  it("is FALSE for the session that caused the report — some sets logged", () => {
    const data = { segments: [ex([true, true, false])] };
    expect(hasCompletedWork(data)).toBe(true); // they trained
    expect(isSessionFinished(data)).toBe(false); // …and they're not done
    expect(isSessionInProgress(data)).toBe(true);
  });

  it("is TRUE once every box is checked", () => {
    const data = {
      segments: [
        { kind: "checklist", items: [{ label: "Bike", done: true }] },
        ex([true, true]),
        { kind: "superset", a: { name: "A", sets: [set(true)] }, b: { name: "B", sets: [set(true)] } },
        { kind: "interval", completed: true },
      ],
    };
    expect(isSessionFinished(data)).toBe(true);
    expect(isSessionInProgress(data)).toBe(false);
  });

  it("one unticked warmup box or an unrun interval still holds the session open", () => {
    expect(
      isSessionFinished({
        segments: [{ kind: "checklist", items: [{ label: "Bike", done: true }, { label: "Hips", done: false }] }, ex([true])],
      })
    ).toBe(false);
    expect(isSessionFinished({ segments: [ex([true]), { kind: "interval", completed: false }] })).toBe(false);
  });

  it("honours the Finish Workout stamp over the structure", () => {
    // Invariant 20: a content fix rebuilds a saved day from the authored
    // structure and can add a row to a session the member already closed out.
    // Without the stamp, a finished workout would silently reopen weeks later.
    expect(isSessionFinished({ finishedAt: "2026-08-09T12:00:00Z", segments: [ex([true, false])] })).toBe(true);
    expect(isSessionInProgress({ finishedAt: "2026-08-09T12:00:00Z", segments: [ex([true, false])] })).toBe(false);
  });

  it("an opened-but-untouched session is neither finished nor in progress", () => {
    const data = { segments: [ex([false, false])] };
    expect(isSessionFinished(data)).toBe(false);
    expect(isSessionInProgress(data)).toBe(false);
  });

  it("never calls an empty or unrecognisable document finished", () => {
    for (const junk of [null, undefined, {}, { segments: [] }, { segments: null }, { segments: [null, 7, "x"] }, { finishedAt: "" }]) {
      expect(() => isSessionFinished(junk)).not.toThrow();
      expect(isSessionFinished(junk)).toBe(false);
    }
  });
});
