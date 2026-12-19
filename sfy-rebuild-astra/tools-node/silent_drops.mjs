// Finds movements that are authored in a block but never reach the member,
// by diffing the authored text against what parseDay actually returns.
// The app discards a line it does not recognise silently — no error, no warning.
import { parseDay } from "../src/lib/parseSession.ts";
import { classicSegmentsFor } from "../src/lib/classicDay.ts";
import fs from "fs";
import { pathToFileURL } from "node:url";
import { loadBlockSources } from "./lib/load_block_sources.mjs";

import { authoredLifts, norm } from "./authoredLifts.ts";

export function scanDay(dayText) {
  const segments = classicSegmentsFor(parseDay(dayText));
  const rows = segments.flatMap(s =>
    s.kind === "superset" ? [s.a, s.b] : s.kind === "exercises" && !s.id.endsWith("-remaining") ? s.exercises : []
  ).filter(e => e.sets.length > 0);
  const available = rows.map(e => e.name);
  for (const s of segments) {
    if (s.kind === "checklist" && s.id.startsWith("task-") && s.items.length) available.push(s.title);
  }
  const results = [];
  for (const name of authoredLifts(dayText)) {
    const candidate = dayText.includes("\n- " + name + " ") ? "- " + name : name;
    const i = available.findIndex(e => norm(e) === norm(name));
    if (i < 0) results.push({ candidate });
    else results.push({ candidate, row: available.splice(i, 1)[0] });
  }
  for (const [, candidate] of dayText.matchAll(/\*(or [^*\n]+?)\s+\d+[×x]\d/gi)) {
    const primary = rows.find(e => e.cues.some(c => c.includes(candidate)));
    results.push(primary ? { candidate, alternativeFor: primary.name } : { candidate });
  }
  return results;
}

// Independent heading walk. Balance Efficient repeats WEEK in its day headings.
/** @param {string} dir
 * @param {(day: {file: string, week: string, head: string, day: string, classic: boolean, weekday: string}) => void} [visit]
 */
export function auditDump(dir, visit) {
  const findings = [];
  for (const [key, source] of Object.entries(loadBlockSources())) {
    const f = key + ".md";
    const md = fs.readFileSync(dir + "/" + f, "utf8");
    if (md !== source) throw new Error("Stale block dump: " + f);
    const classic = /^(push|pull|drive|balance)_(optimal|efficient)$/.test(key);
    if (!classic && !/^## WEEK \d/m.test(md)) continue;
    const weeks = md.split(/(?=^#{1,2} WEEK \d)/m).filter(w => /^#{1,2} WEEK \d/.test(w));
    if (classic && weeks.length !== 4) throw new Error("Missing week in " + f);
    for (const wk of weeks) {
      const week = wk.match(/^#{1,2} (WEEK \d+)/)[1];
      const seen = new Set();
      for (const d of wk.split(/\n(?=#{2,3} )/).slice(1)) {
        const head = d.split("\n")[0].replace(/^#+\s*/, "").split("·")[0].trim();
        const weekday = head.match(/\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/i)?.[0].toLowerCase();
        if (!weekday) continue;
        if (classic && seen.has(weekday)) throw new Error("Duplicate weekday in " + f + " " + week);
        seen.add(weekday);
        const results = scanDay(d);
        visit?.({ file: f, week, head, day: d, classic, weekday });
        for (const result of results) findings.push({ file: f, week, head, ...result });
      }
      if (classic && seen.size !== (key.endsWith("optimal") ? 4 : 3))
        throw new Error("Incomplete weekdays in " + f + " " + week);
    }
  }
  if (!findings.length) throw new Error("No authored movements found");
  return findings;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const findings = auditDump(process.argv[2]);
  for (const { file, week, head, candidate, row, alternativeFor } of findings) {
    const result = row ?? (alternativeFor ? "alternative for " + alternativeFor : "MISSING");
    console.log([file, week, head, candidate, result].join(" | "));
  }
  const missing = findings.filter(f => !f.row && !f.alternativeFor);
  console.log("Candidates:", findings.length, "Unresolved:", missing.length);
  if (missing.length) process.exitCode = 1;
}
