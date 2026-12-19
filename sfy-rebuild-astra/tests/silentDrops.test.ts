import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { auditDump, scanDay } from "../tools-node/silent_drops.mjs";

it("accounts for all historical candidates without treating a cue as a logged lift", () => {
  const dir = mkdtempSync(join(tmpdir(), "sfy-dump-"));
  try {
    execFileSync(process.execPath, ["tools-node/dump_block_sources.mjs", dir]);
    const findings = auditDump(dir);
    expect(findings).toHaveLength(46);
    expect(findings.filter(f => f.row)).toHaveLength(45);
    expect(findings.filter(f => !f.row)).toMatchObject([{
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
