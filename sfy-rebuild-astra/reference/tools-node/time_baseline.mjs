// Regenerates tools-node/time_baseline.json: every LIVE session (BLOCK_SOURCES)
// that is currently over its tier cap, with its cost in seconds.
//   node tools-node/time_baseline.mjs
//
// programTime.test.ts (C-time) fails on any over-cap session that is NOT listed
// here, or that costs MORE than listed. So this file is a to-do list that can only
// shrink. Re-run it ONLY when:
//   - a trim fixed sessions (entries disappear; the test tells you when), or
//   - the cost MODEL changed (e.g. MOBILITY_MIN after the stopwatch run).
// Never re-run it to make a program PR pass: that silences the alarm (REVIEW.md
// check 3, "looser"). The diff of this file is part of the PR review.
import fs from "fs";
import { pathToFileURL } from "url";
import { costBlock, CAPS } from "./sfy_cost.mjs";

export const TIMED_BLOCKS = ["push", "pull", "drive", "balance"];
export const TIERS = ["efficient", "optimal"];

export function loadBlockSources() {
  const s = fs.readFileSync(new URL("../src/lib/blockData.ts", import.meta.url), "utf8");
  return JSON.parse(s.slice(s.indexOf("=") + 1).trim().replace(/;\s*$/, ""));
}

export const sessionId = (key, s) => `${key} | ${s.week} | ${s.head.split("·")[0].trim()}`;

export function overCap(sources) {
  const over = {};
  for (const b of TIMED_BLOCKS) for (const t of TIERS) {
    const key = `${b}_${t}`;
    for (const s of costBlock(sources[key])) {
      if (s.error) continue;
      if (s.seconds > CAPS[t]) over[sessionId(key, s)] = Math.round(s.seconds);
    }
  }
  return over;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const over = overCap(loadBlockSources());
  const out = new URL("./time_baseline.json", import.meta.url);
  fs.writeFileSync(out, JSON.stringify(over, null, 2) + "\n");
  console.log(`${Object.keys(over).length} live sessions over cap → ${out.pathname}`);
}
