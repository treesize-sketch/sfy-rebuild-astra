import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import historical from "./historicalCandidates.json";
import { firstWeek } from "./classicWeeks";
import { listDays, sliceWeek } from "@/lib/sessionPlan";
import { BLOCK_SOURCES } from "@/lib/blockData";
import { auditDump, scanDay } from "../tools-node/silent_drops.mjs";

it("accounts for all historical candidates without treating a cue as a logged lift", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfy-dump-"));
  try {
    execFileSync(process.execPath, ["tools-node/dump_block_sources.mjs", dir]);
    const days: string[] = [];
    const findings = auditDump(dir, ({ file, week, weekday, classic }: {
      file: string; week: string; weekday: string; classic: boolean;
    }) => {
      if (classic) days.push([file, week, weekday].join("/"));
    });
    const expected: string[] = [];
    for (const [block, start] of Object.entries(firstWeek)) {
      for (const tier of ["optimal", "efficient"]) {
        const key = block + "_" + tier;
        for (let w = start; w < start + 4; w++) {
          for (const { label } of listDays(sliceWeek(BLOCK_SOURCES[key], w))) {
            expected.push([key + ".md", "WEEK " + w, label.match(/\b\w+day\b/i)![0].toLowerCase()].join("/"));
          }
        }
      }
    }
    expect(days).toHaveLength(112);
    expect(days.sort()).toEqual(expected.sort());
    expect(findings.filter(f => !f.row && !f.alternativeFor)).toEqual([]);
    // Pin the reviewed evidence separately from the live inventory.
    const remaining = [...findings];
    expect(historical).toHaveLength(46);
    expect(historical.filter(f => f.row)).toHaveLength(45);
    for (const h of historical) {
      const i = remaining.findIndex(f => f.file === h.file && f.week === h.week && f.head === h.head &&
        f.row === h.row && f.alternativeFor === h.alternativeFor);
      expect(i, JSON.stringify(h)).toBeGreaterThanOrEqual(0);
      remaining.splice(i, 1);
    }
    expect(historical.filter(f => !f.row)).toMatchObject([{
      file: "assessment.md", week: "WEEK 0", candidate: "or Lat Pulldown", alternativeFor: "Pull-Ups",
    }]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it("reports an unrendered required movement even if its name occurs in a note", () => {
  const findings = scanDay("### Monday\n- **A. Bench Press** — 3×8 (follow with Cable Curl)\n- Cable Curl 3×12");
  expect(findings).toContainEqual({ candidate: "- Cable Curl" });
});

it.each(["DB Incline Bench Press", "DB Bench Press", "DB Bench Press Machine"])(
  "requires a distinct loggable row for %s", name => {
    const findings = scanDay("### Monday\n- **A. DB Bench Press** — 3×8\n- " + name + " 3×8");
    expect(findings).toContainEqual({ candidate: "- " + name });
  }
);

it("counts priced middot movements outside coaching parentheses", () => {
  const findings = scanDay("### Monday\n- **A. DB Bench Press** — 3×8 (slow · pause + hold) · Cable Curl 3×12");
  expect(findings).toContainEqual({ candidate: "Cable Curl" });
  expect(findings).toHaveLength(2);
});
