// On-ramp Training slider + Home "This phase" ring.
//
// The 3/4-day slider stays up for an on-ramp account whenever the days line
// is null, and Optimal does nothing because those members are held on
// Efficient. Week 0 (and a failed phase lookup) left the Home ring on a dash
// with its modal unable to open, because the grid was never built.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { trainingDaysLabel } from "./onRamp";
import { positionFromProfile } from "./program";
import { buildPhaseRing } from "./phaseRing";

const HOME = readFileSync(resolve(__dirname, "../app/dashboard/page.tsx"), "utf8");
const TRAINING = readFileSync(resolve(__dirname, "../components/WorkoutBrowser.tsx"), "utf8");

/** WCAG contrast of two #rrggbb colors. */
function contrast(fg: string, bg: string): number {
  const lin = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [a, b] = [lin(fg), lin(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

/** Paige: on-ramp, no sessions yet, program started 2026-10-20. */
const PAIGE = {
  onRamp: true as const,
  programStartDate: "2026-10-20",
  timeTier: "efficient" as const,
};
const PAIGE_NOW = new Date("2026-10-21T16:00:00.000Z");

describe("on-ramp tier slider", () => {
  it("Paige lands on Push Week 1 and the 3/4-day slider is hidden", () => {
    const pos = positionFromProfile(PAIGE, PAIGE_NOW);
    expect(pos.week).toBe(1);
    expect(pos.block.key).toBe("push");
    expect(pos.weekInBlock).toBe(1);
    const line = trainingDaysLabel(true, pos.block.key);
    expect(line).toBe("On-ramp: 2 sessions a week to start");
    expect(line).not.toMatch(/Efficient|Optimal|3 days\/wk|4 days\/wk|days a week/);
  });

  it("hides the slider for an on-ramp account even when the phase lookup is Week 0", () => {
    expect(trainingDaysLabel(true, "assessment")).toBe("On-ramp: 2 sessions a week to start");
    expect(trainingDaysLabel(true, "pull")).toBe("On-ramp: 3 sessions a week");
    // Through Engine the Optimal tap is ignored, so the slider stays locked.
    expect(trainingDaysLabel(true, "engine")).toBe("3 sessions a week");
    expect(trainingDaysLabel(true, "engine")).not.toMatch(/Efficient|Optimal/);
  });

  it("renders that line only in the Training slider's place, never on Home", () => {
    expect(TRAINING).toContain('data-days-line="onramp"');
    expect(TRAINING).toContain("trainingDaysLabel(onRamp, pos.block.key)");
    expect(HOME).not.toContain("trainingDaysLabel");
    expect(HOME).not.toContain("sessions a week to start");
    expect(HOME).not.toContain('data-days-line');
  });

  it("leaves the slider in place for everyone who is not on the on-ramp", () => {
    expect(trainingDaysLabel(false, "push")).toBeNull();
    expect(trainingDaysLabel(false, "assessment")).toBeNull();
    expect(trainingDaysLabel(false, "pull")).toBeNull();
    expect(trainingDaysLabel(false, "engine")).toBeNull();
    expect(trainingDaysLabel(false, "drive")).toBeNull();
    // After Engine the saved choice applies, so the slider comes back.
    expect(trainingDaysLabel(true, "drive")).toBeNull();
    expect(trainingDaysLabel(true, "balance")).toBeNull();
  });
});

describe("This phase ring", () => {
  it("is a real fraction in Week 0 and the modal can open", () => {
    const ring = buildPhaseRing({
      week: 0,
      blockKey: "assessment",
      onRamp: false,
      tier: "efficient",
      finishedIds: new Set(),
    });
    expect(ring).not.toBeNull();
    expect(ring.value).toBe("0/12");
    expect(ring.value).not.toBe("—");
    expect(ring.openable).toBe(true);
    expect(ring.total).toBe(12);
    expect(ring.grid).toHaveLength(4);
    expect(ring.grid[0].cells).toHaveLength(3);
  });

  it("counts an on-ramp Push Week 1 with no sessions as 0/8 and opens", () => {
    const pos = positionFromProfile(PAIGE, PAIGE_NOW);
    const ring = buildPhaseRing({
      week: pos.week,
      blockKey: pos.block.key,
      onRamp: true,
      tier: "efficient",
      finishedIds: new Set(),
    });
    expect(ring.value).toBe("0/8");
    expect(ring.openable).toBe(true);
    expect(ring.done).toBe(0);
    expect(ring.grid).toHaveLength(4);
    expect(ring.grid.every((row) => row.cells.length === 2)).toBe(true);
  });

  it("a Week 0 lookup for an on-ramp account still describes Push, not a blank", () => {
    const ring = buildPhaseRing({
      week: 0,
      blockKey: "assessment",
      onRamp: true,
      tier: "optimal",
      finishedIds: new Set(),
    });
    expect(ring.value).toBe("0/8");
    expect(ring.openable).toBe(true);
  });

  it("counts a finished Push day, including one logged during Week 0", () => {
    const ring = buildPhaseRing({
      week: 0,
      blockKey: "assessment",
      onRamp: false,
      tier: "efficient",
      finishedIds: new Set(["week1_push_d0"]),
      startedIds: new Set(["week1_push_d1"]),
    });
    expect(ring.value).toBe("1/12");
    expect(ring.done).toBe(1);
    expect(ring.grid[0].cells[0].status).toBe("complete");
    expect(ring.grid[0].cells[1].status).toBe("partial");
    expect(ring.openable).toBe(true);
  });

  it("does not paint a shelved day in a past week as skipped", () => {
    const ring = buildPhaseRing({
      week: 3,
      blockKey: "push",
      onRamp: false,
      tier: "efficient",
      finishedIds: new Set(),
      shelvedIds: ["week1_push_d0__2026-10-08T00:00:00.000Z"],
    });
    expect(ring.grid[0].cells[0].status).toBe("upcoming");
    expect(ring.grid[0].cells[1].status).toBe("skipped");
  });

  it("Home renders that fraction and opens the modal from it", () => {
    expect(HOME).toContain("buildPhaseRing(");
    expect(HOME).toContain("value={block.value}");
    expect(HOME).toContain('modal === "block" && block.openable');
    expect(HOME).not.toContain('value={block ? `${block.done}/${block.total}` : "—"');
  });

  it("the consistency panel is a solid dark surface and the tip clears 4.5:1", () => {
    const start = HOME.indexOf('{modal === "block" && block.openable && (');
    const end = HOME.indexOf('{modal === "prs" && (', start);
    const modal = HOME.slice(start, end);
    expect(modal).toContain('background: "#0c4a2a"');
    expect(modal).toContain('color: "#ffffff"');
    expect(modal).not.toContain("rgba(167,244,50,0.08)");
    expect(modal).not.toContain("opacity: 0.9");
    const shell = HOME.slice(HOME.indexOf("function Modal("));
    expect(shell).toContain('background: "rgba(0,0,0,0.7)"');
    expect(shell).toContain('background: "#072e1c"');
    expect(shell).toContain("backdropFilter: \"none\"");
    expect(shell).toContain("minHeight: 44");
    expect(contrast("#ffffff", "#0c4a2a")).toBeGreaterThanOrEqual(4.5);
  });
});
