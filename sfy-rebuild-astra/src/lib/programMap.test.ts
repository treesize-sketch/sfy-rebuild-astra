import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ProgramMap from "../components/ProgramMap";
import { buildProgramMap, type MapWeekStatus } from "./programMap";

const SHAME = /\b(broke|broken|missed|skipped|guilt|nag)\b|red x|✗/i;
const EM = /—/;
const RED = /ff7a7a|sfy-red/i;

function finish(block: string, weeks: number[], days: number): string[] {
  const ids: string[] = [];
  for (const w of weeks) for (let d = 0; d < days; d++) ids.push(`week${w}_${block}_d${d}`);
  return ids;
}

describe("22-week fill map", () => {
  it("covers weeks 0 through 22 and mutes a past empty week", () => {
    const finished = new Set([
      ...finish("push", [1, 2, 3, 4], 3),
      ...finish("pull", [5], 3),
      "week6_pull_d0",
    ]);
    const model = buildProgramMap({
      currentWeek: 6,
      tier: "efficient",
      finishedIds: finished,
      startedIds: new Set(["week6_pull_d1"]),
    });

    expect(model.weeks.map((w) => w.absWeek)).toEqual(
      Array.from({ length: 23 }, (_, i) => i)
    );
    expect(model.completeWeeks).toBe(5);
    expect(model.line).toBe("5 weeks filled in. Week 6 of 22.");
    expect(model.line).not.toMatch(SHAME);
    expect(model.line).not.toMatch(EM);

    const status = (week: number) => model.weeks.find((w) => w.absWeek === week)?.status;
    expect(status(0)).toBe("open");
    expect(status(1)).toBe("complete");
    expect(status(4)).toBe("complete");
    expect(status(5)).toBe("complete");
    expect(status(6)).toBe("in_progress");
    expect(status(7)).toBe("upcoming");
    expect(status(13)).toBe("upcoming");
    expect(status(22)).toBe("upcoming");

    const html = renderToStaticMarkup(createElement(ProgramMap, { model }));
    expect(html).toContain('data-status="complete"');
    expect(html).toContain('data-status="in_progress"');
    expect(html).toContain('data-status="upcoming"');
    expect(html).toContain('data-status="open"');
    expect(html).toContain("5 weeks filled in. Week 6 of 22.");
    expect(html).not.toMatch(SHAME);
    expect(html).not.toMatch(RED);
    expect(html).not.toContain("skipped");
  });

  it("keeps a partial past week as progress, not an alarm", () => {
    const model = buildProgramMap({
      currentWeek: 6,
      tier: "optimal",
      finishedIds: new Set([
        ...finish("push", [1, 3, 4], 4),
        ...finish("push", [2], 1),
      ]),
    });
    const week2 = model.weeks.find((w) => w.absWeek === 2);
    expect(week2?.status).toBe("in_progress");
    expect(week2?.finished).toBe(1);
    expect(week2?.expected).toBe(4);
    const week1 = model.weeks.find((w) => w.absWeek === 1);
    expect(week1?.status).toBe("complete");
  });

  it("treats the flex week as quiet, never a miss", () => {
    const past = buildProgramMap({
      currentWeek: 16,
      tier: "efficient",
      finishedIds: new Set(finish("drive", [14, 15], 3)),
    });
    const flex = past.weeks.find((w) => w.absWeek === 13);
    expect(flex?.blockKey).toBe("flex");
    expect(flex?.status).toBe("open");
    expect(flex?.expected).toBe(0);

    const here = buildProgramMap({
      currentWeek: 13,
      tier: "efficient",
      finishedIds: new Set(),
    });
    expect(here.weeks.find((w) => w.absWeek === 13)?.status).toBe("in_progress");
    expect(here.line).toBe("Week 13 of 22. Fill it in as you go.");

    const statuses = new Set(past.weeks.map((w) => w.status));
    const allowed: MapWeekStatus[] = ["complete", "in_progress", "upcoming", "open"];
    for (const s of statuses) expect(allowed).toContain(s);
  });
});
