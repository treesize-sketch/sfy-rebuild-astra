// Precise silent-drop detector. A slot title of the form "A + B" names both
// movements explicitly; if only one reaches the member, the other was discarded.
import { parseDay } from "../src/lib/parseSession.ts";
import fs from "fs";
const clean = s => s.replace(/\*\*/g, "").replace(/\*?\([^)]*\)\*?/g, "")
  .replace(/[—–-]\s*\d+[×x].*$/, "").replace(/\s*[★🎯]\s*/g, "").trim();
const key = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const ABBREV = { sl:"singleleg", sa:"singlearm", db:"dumbbell", bb:"barbell", kb:"kettlebell",
                 ext:"extension", hyper:"hyperextension", tri:"tricep", ohp:"overheadpress" };
const expand = s => key(s.toLowerCase().split(/\s+/).map(w => ABBREV[w] || w).join(""));
function present(nameRaw, delivered) {
  const n = expand(nameRaw);
  if (!n) return true;
  return delivered.some(d => { const k = expand(d); return k.includes(n) || n.includes(k); });
}
const dir = process.argv[2];
let total = 0;
for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".md"))) {
  const md = fs.readFileSync(dir + "/" + f, "utf8"); const out = [];
  for (const wk of md.split(/\n(?=## WEEK )/).slice(1)) {
    const week = wk.split("\n")[0].replace(/^##\s*/, "").split(/[—:]/)[0].trim();
    for (const d of wk.split(/\n(?=### )/).slice(1)) {
      const head = d.split("\n")[0].replace(/^###\s*/, "").split("·")[0].trim();
      if (!/mon|tues|wednes|thurs|fri|satur|sun/i.test(head)) continue;
      let delivered; try { delivered = parseDay(d).exercises.map(e => e.name); } catch { continue; }
      for (const raw of d.split("\n")) {
        const m = /^\s*(?:\d+\.|[-*])\s*\*\*([^*]+?)\*\*\s*(.*)$/.exec(raw);
        if (!m) continue;
        const body = (m[1] + " " + m[2]).replace(/^[^:]{0,40}:\s*/, "");
        if (/warm|core|hold|cool/i.test(m[1])) continue;
        const halves = clean(body).split(/\s+\+\s+/);
        if (halves.length !== 2) continue;
        const miss = halves.filter(h => h.length > 2 && !present(h, delivered));
        if (miss.length) { out.push(`  ${week} | ${head}\n      authored: ${clean(body).slice(0,86)}\n      NOT DELIVERED: ${miss.join(" ; ")}`); total += miss.length; }
      }
    }
  }
  if (out.length) console.log(`=== ${f.replace(/\.md$/, "")} ===\n${out.join("\n")}\n`);
}
console.log(`TOTAL confirmed silent drops: ${total}`);
