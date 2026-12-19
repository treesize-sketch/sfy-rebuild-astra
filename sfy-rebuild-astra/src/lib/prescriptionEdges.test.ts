import { describe, expect, it } from "vitest";
import { parseDay } from "./parseSession";
import { listDays, sliceDay, sliceWeek } from "./sessionPlan";

describe("working prescriptions", () => {
  it("keeps the working dose ahead of a larger coaching example", () => {
    const day = parseDay("## Monday\n- **A. Push Press** — 2×6 @ RPE 7 — save energy for 4×4 intervals");
    expect(day.exercises).toMatchObject([{ name: "Push Press", sets: 2, reps: 6 }]);
  });

  it("uses the bare RM and explicit attempt count after a ramp", () => {
    const day = parseDay("## Tuesday\n- **A. Squat** — warm-up 1×10 @50%, 1×6 @70%; 5RM, 2 attempts");
    expect(day.exercises).toMatchObject([{ name: "Squat", sets: 2, reps: 5, repsText: "5" }]);
  });

  it.each([["max", "max reps"], ["AMRAP", "AMRAP"]])(
    "keeps the %s target independent of its partner", (target, label) => {
      const day = parseDay(
        "## Monday\n- **D. Vertical Superset:** Pull-Ups 3×" + target + " + Arnold Press 3×8",
      );
      expect(day.exercises).toMatchObject([
        { name: "Pull-Ups", sets: 3, reps: 0, repsText: label },
        { name: "Arnold Press", sets: 3, reps: 8 },
      ]);
    },
  );
});

describe("markdown boundaries", () => {
  it("keeps repeated week headings and nested work but excludes summary and later weeks", () => {
    const week = sliceWeek([
      "# WEEK 18",
      "## WEEK 18 — Monday",
      "### Warmup",
      "## WEEK 18 — Friday",
      "### Main lifts",
      "- **A. Row** — 2×8",
      "## Friday summary",
      "- **A. Curl** — 4×10",
      "# WEEK 19",
      "## Saturday",
    ].join("\n"), 18);
    expect(week).not.toContain("Saturday");
    expect(listDays(week)).toEqual([
      { id: 0, label: "WEEK 18 — Monday" },
      { id: 1, label: "WEEK 18 — Friday" },
    ]);
    expect(sliceDay(week, 0)).toBe("## WEEK 18 — Monday\n### Warmup");
    expect(sliceDay(week, 1)).toBe("## WEEK 18 — Friday\n### Main lifts\n- **A. Row** — 2×8");
  });
});
