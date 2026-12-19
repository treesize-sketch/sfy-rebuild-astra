// Finds movements that are authored in a block but never reach the member,
// by diffing the authored text against what parseDay actually returns.
// The app discards a line it does not recognise silently — no error, no warning.
import { parseDay } from "../src/lib/parseSession.ts";
import { classicSegmentsFor } from "../src/lib/classicDay.ts";
import fs from "fs";
import { pathToFileURL } from "node:url";
import { loadBlockSources } from "./lib/load_block_sources.mjs";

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

// Keep the historical candidate pass separate from verification. A cue
// alone cannot satisfy a required movement, even if the text matches.
function candidates(dayText, parsed) {
  const names = parsed.map(e => e.name);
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
      if (!matched(cand, names)) misses.push(cand);
    }
  }
  return [...new Set(misses)];
}

function movement(s) {
  return norm(s.replace(/^-\s*/, "").replace(/^[A-Z]\d?[.:]\s*/, "")
    .replace(/^(core|superset|accessory)\s*[:—]\s*/i, ""))
    .replace(/^sl /, "single leg ");
}

export function scanDay(dayText) {
  const day = parseDay(dayText);
  const rows = classicSegmentsFor(day).flatMap(s =>
    s.kind === "superset" ? [s.a, s.b] : s.kind === "exercises" ? s.exercises : []
  ).filter(e => e.sets.length > 0);
  return candidates(dayText, day.exercises).map(candidate => {
    const wanted = movement(candidate);
    const match = rows.find(e => movement(e.name) === wanted);
    if (match) return { candidate, row: match.name };
    // Indented shorthand must also appear in a named pair's detail bullet.
    if (candidate.startsWith("- ") && dayText.includes("  " + candidate)) {
      const expanded = rows.filter(row =>
        movement(row.name).startsWith(wanted) && movement(row.cues[0] ?? "").startsWith(wanted));
      if (expanded.length === 1) return { candidate, row: expanded[0].name };
    }
    if (/^or /i.test(candidate) && dayText.includes("*" + candidate)) {
      const primary = rows.find(e => e.cues.some(c => c.includes(candidate)));
      if (primary) return { candidate, alternativeFor: primary.name };
    }
    return { candidate };
  });
}

export function auditDump(dir) {
  const findings = [];
  let scanned = 0;
  for (const [key, source] of Object.entries(loadBlockSources())) {
    const f = key + ".md";
    const md = fs.readFileSync(dir + "/" + f, "utf8");
    if (md !== source) throw new Error("Stale block dump: " + f);
    for (const wk of md.split(/\n(?=## WEEK )/).slice(1)) {
      const week = wk.split("\n")[0].replace(/^##\s*/, "").split(/[—:]/)[0].trim();
      for (const d of wk.split(/\n(?=### )/).slice(1)) {
        const head = d.split("\n")[0].replace(/^###\s*/, "").split("·")[0].trim();
        if (!/mon|tues|wednes|thurs|fri|satur|sun/i.test(head)) continue;
        scanned++;
        for (const result of scanDay(d)) findings.push({ file: f, week, head, ...result });
      }
    }
  }
  if (!scanned) throw new Error("No authored days found");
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
