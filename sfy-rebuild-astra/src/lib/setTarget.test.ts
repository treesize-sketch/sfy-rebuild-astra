import { describe, it, expect } from "vitest";
import { plainReps, targetLine, lastTimeLine } from "./setTarget";

const sets = (...labels: string[]) => labels.map((repsLabel) => ({ repsLabel }));

describe("target line: the prescription once, under the card title", () => {
  it("matches the approved mockup wording", () => {
    expect(targetLine(sets("4/side", "4/side", "4/side"))).toEqual({ line: "3 sets × 4 per side", perRow: false });
    expect(targetLine(sets("8/arm", "8/arm", "8/arm")).line).toBe("3 sets × 8 per arm");
    expect(targetLine(sets("10", "10")).line).toBe("2 sets × 10");
    expect(targetLine(sets("30s/side")).line).toBe("1 set × 30s per side");
  });

  it("no numeric target says the set count only", () => {
    expect(targetLine(sets("", "", "")).line).toBe("3 sets");
    expect(targetLine(sets("0", "0")).line).toBe("2 sets");
  });

  it("a ladder keeps its per-row labels", () => {
    expect(targetLine(sets("12 easy", "8 moderate", "5RM"))).toEqual({ line: "3 sets", perRow: true });
  });

  it("RM labels read as 'heaviest N'", () => {
    expect(plainReps("5RM")).toBe("heaviest 5");
    expect(plainReps("4RM/side")).toBe("heaviest 4 per side");
  });

  it("last time is a read-only line, top set weight × reps", () => {
    expect(lastTimeLine({ weight: "50", reps: "6" })).toBe("Last time 50 × 6");
    expect(lastTimeLine({ weight: "BW", reps: "12" })).toBe("Last time BW × 12");
    expect(lastTimeLine(null)).toBe("");
    expect(lastTimeLine({ weight: "", reps: "" })).toBe("");
    expect(lastTimeLine({ weight: "135", reps: "8", samePosition: true })).toBe("Last time on this day 135 × 8");
  });

  it("a stored 0 is not a load, so it never prints as 0 × 8", () => {
    expect(lastTimeLine({ weight: "0", reps: "8" })).toBe("");
    expect(lastTimeLine({ weight: "0", reps: "8", samePosition: true })).toBe("");
    expect(lastTimeLine({ weight: "0.0", reps: "8" })).toBe("");
    expect(lastTimeLine({ weight: " 0 ", reps: "8" })).toBe("");
    expect(lastTimeLine({ weight: "BW", reps: "8" })).toBe("Last time BW × 8");
  });
});
