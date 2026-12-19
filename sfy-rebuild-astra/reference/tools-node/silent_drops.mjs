// Finds movements that are authored in a block but never reach the member,
// by diffing the authored text against what parseDay actually returns.
// The app discards a line it does not recognise silently — no error, no warning.
import { parseDay } from "../src/lib/parseSession.ts";
import fs from "fs";

const norm = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const STOP = /^(rest|set|sets|reps|rep|each|side|leg|arm|min|sec|s|per|and|or|the|a|to|with|at|rpe|amrap|max|bw|load|light|heavy|moderate|deload|empty|bar|then|total|yd|yds)$/;
const words = s => norm(s).split(" ").filter(w => w && !STOP.test(w) && !/^\d+$/.test(w));

// loose containment: do the candidate's content words appear in some parsed name?
function matched(cand, parsedNames) {
  const cw = words(cand);
  if (!cw.length) return true;
  return parsedNames.some(pn => {
    const pw = words(pn);
    const hits = cw.filter(w => pw.some(p => p.startsWith(w) || w.startsWith(p))).length;
    return hits >= Math.min(2, cw.length) || hits === cw.length;
  });
}

export function scanDay(dayText) {
  let parsed;
  try { parsed = parseDay(dayText).exercises; } catch { return []; }
  const names = parsed.map(e => e.name);
  const cues = parsed.map(e => e.cue || "").join(" | ");
  const misses = [];
  for (const raw of dayText.split("\n")) {
    const l = raw.trim();
    if (!l || /^#{2,}/.test(l) || /^\*\*(Warmup|Core|Session|Holds|Cooldown)/i.test(l)) continue;
    if (!/^(\*\*[A-Z]\d?\.|\d+\.|-|\*)/.test(l)) continue;
    if (/warm-?up|cool-?down|\bhold\b|deep squat|dead hang/i.test(l)) continue;
    // split the line into segments that each carry their own prescription
    for (const seg of l.split(/\s+\+\s+|\s+·\s+|\s+\/\s+/)) {
      const m = /^(.*?)(\d+\s*[×x]\s*\d)/.exec(seg);
      if (!m) continue;
      let cand = m[1].replace(/\*\*/g, "").replace(/\*/g, "")
        .replace(/^\s*\d+[a-z]?[.:]\s*/i, "")
        .replace(/^[A-Z]\d?[.:]\s*/, "")
        .replace(/^(SS\d*|Superset\s*\d*|Finisher|Closing|Primary|Secondary|Accessory|Carry|Power|Heavy Power|Primer)\s*[:—-]?\s*/i, "")
        .replace(/\([^)]*\)/g, "").replace(/[—–-]\s*$/, "").trim();
      if (cand.length < 4 || cand.length > 46) continue;
      if (/^(empty|plus|then|finish|add|drop|total|approx)\b/i.test(cand)) continue;
      if (!matched(cand, names)) misses.push(matched(cand, [cues]) ? cand + "  [survives only inside a cue]" : cand);
    }
  }
  return [...new Set(misses)];
}

{
  const dir = process.argv[2];
  let total = 0;
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".md"))) {
    const md = fs.readFileSync(dir + "/" + f, "utf8");
    const out = [];
    for (const wk of md.split(/\n(?=## WEEK )/).slice(1)) {
      const week = wk.split("\n")[0].replace(/^##\s*/, "").split(/[—:]/)[0].trim();
      for (const d of wk.split(/\n(?=### )/).slice(1)) {
        const head = d.split("\n")[0].replace(/^###\s*/, "").split("·")[0].trim();
        if (!/mon|tues|wednes|thurs|fri|satur|sun/i.test(head)) continue;
        const miss = scanDay(d);
        if (miss.length) { out.push(`  ${week} | ${head}\n      never reaches the member: ${miss.join(" ; ")}`); total += miss.length; }
      }
    }
    if (out.length) console.log(`=== ${f.replace(/\.md$/, "")} ===\n${out.join("\n")}\n`);
  }
  console.log(`TOTAL candidate silent drops: ${total}`);
}
