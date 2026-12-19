// Costs every session in a block file against its tier cap.
//   node cost_block.mjs <block.md> <efficient|optimal>
//   DETAIL=1 ... to print the per-slot breakdown.
//
// The tier is REQUIRED. It used to be optional, and without it the cap was NaN,
// so no session could ever compare as over: the summary printed "0 OVER" for any
// file. That silent pass is how blocks were recorded as fitting when they didn't.
// Line endings are normalized inside costBlock — a CRLF checkout used to make
// some layouts parse to an empty session (Push Efficient W1 costed as 11 min).
import { costBlock, CAPS } from "./sfy_cost.mjs";
import fs from "fs";

const [file, tier] = process.argv.slice(2);
if (!file || !(tier in CAPS)) {
  console.error(`usage: node cost_block.mjs <block.md> <${Object.keys(CAPS).join("|")}>  (tier is required)`);
  process.exit(2);
}
const cap = CAPS[tier] / 60;

let over = 0, n = 0;
for (const s of costBlock(fs.readFileSync(file, "utf8"))) {
  if (s.error) { console.log(`SKIP ${s.head.slice(0, 44)} -> ${s.error}`); continue; }
  const mins = s.seconds / 60;
  const claim = /[·~]\s*(\d{2,3})\s*min/.exec(s.head);
  n++;
  if (mins > cap) over++;
  console.log(`${mins > cap ? "OVER" : "ok  "} ${mins.toFixed(1).padStart(5)} min  (claims ${claim ? claim[1] : "--"})  ${s.week} ${s.head.split("·")[0].trim().slice(0, 52)}`);
  if (process.env.DETAIL) for (const [l, v] of s.rows) console.log(`         ${(v / 60).toFixed(1).padStart(5)}  ${l}`);
}
console.log(`\n${n} sessions, cap ${cap} min, ${over} OVER`);
process.exitCode = over ? 1 : 0;
