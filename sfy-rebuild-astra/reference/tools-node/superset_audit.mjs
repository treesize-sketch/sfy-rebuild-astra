import { parseDay } from "../src/lib/parseSession.ts";
import fs from "fs";
const dir = (process.argv[2] || ".").replace(/\\/g, "/").replace(/\/?$/, "/");
const blocks = ["push_efficient","push_optimal","pull_efficient","pull_optimal","drive_efficient","drive_optimal","balance_efficient","balance_optimal"];
let orphans=0, ragged=0;
for (const b of blocks) {
  if (!fs.existsSync(dir+b+".md")) continue;   // audit whatever the directory holds
  const md = fs.readFileSync(dir+b+".md","utf8");
  const out=[];
  for (const wk of md.split(/\n(?=## WEEK )/).slice(1)) {
    const week = wk.split("\n")[0].replace(/^##\s*/,"").trim().slice(0,40);
    for (const d of wk.split(/\n(?=### )/).slice(1)) {
      const title = d.split("\n")[0].replace(/^###\s*/,"").trim();
      let ex; try { ex = parseDay(d).exercises; } catch { continue; }
      if (!ex?.length) continue;
      // orphan: a superset-role exercise that exercisesToSegments leaves unpaired
      for (let i=0;i<ex.length;i++){
        if (ex[i].role!=="superset") continue;
        if (ex[i+1]?.role==="superset") { 
          const a=ex[i], c=ex[i+1];
          const sa=+a.sets||0, sc=+c.sets||0;
          if (sa!==sc){ ragged++; out.push(`  RAGGED  ${week} | ${title}\n            "${a.name}" ${sa} sets + "${c.name}" ${sc} sets -> ${Math.max(sa,sc)} rounds, last ${Math.abs(sa-sc)} half-empty`); }
          i++; continue;
        }
        orphans++; out.push(`  ORPHAN  ${week} | ${title}\n            "${ex[i].name}" renders as a solo card subtitled "superset"`);
      }
    }
  }
  if (out.length) console.log("=== "+b+" ===\n"+out.join("\n")+"\n");
}
console.log(`TOTAL: ${orphans} orphan superset cards, ${ragged} ragged pairs`);
