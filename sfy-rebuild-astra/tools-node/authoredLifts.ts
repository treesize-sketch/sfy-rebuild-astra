/** Split on " + " or "·" that sits outside any parenthetical. */
function topLevelParts(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (depth === 0 && (c === "·" || (c === "+" && s[k - 1] === " " && s[k + 1] === " "))) {
      out.push(s.slice(start, k));
      start = k + 1;
    }
  }
  out.push(s.slice(start));
  return out;
}

/** A prescription token: "3×12", "3×30s", "3×AMRAP", "3×max reps". */
export const PRICED = /\d+\s*[×x]\s*\(?(?:\d|max|amrap)/i;

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Names a SLOT, not a movement — either a bare slot word, or anything ending
 * in "Superset" ("Vertical Superset", "Isolation Superset", "Superset 2"). */
const SLOT_WORD =
  /^(?:ss\s*\d*|closing|finisher|primer|light primer|power|heavy power|light power|primary|strength|secondary|accessory|isolation|vertical|horizontal|carry|core|holds|resistance|power\+core)$|superset\s*\d*$/i;

const LABEL_PREFIX =
  /^(?:[A-Z]\d?|primary|secondary|power|core|carry|holds|primer|accessory|isolation|finisher|closing|resistance|vertical|horizontal|superset\s*\d*|ss\s*\d*)\s*[.:]\s*/i;

const tidySeg = (s: string) =>
  s
    .replace(/^\s*[-*]\s*/, "")
    .replace(/^\s*\d+[a-z]?[.)]\s*/i, "")
    .replace(LABEL_PREFIX, "")
    .replace(/[★☆✦✓✔✗🎯]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Does this fragment read like a movement name rather than a note, a target,
 * or a sentence? Movement names are Title Case, short, and never contain "the"
 * — decision-log bullets ("Hinge added to the single-leg slot") do. */
function isMovementShaped(s: string): boolean {
  return (
    s.length >= 3 &&
    // Title Case. A fragment that OPENS with a number is a dose continuation
    // ("… 2×35s + 10/side · Ab Wheel"), never a movement name.
    /^[A-Z]/.test(s) &&
    s.split(" ").length <= 6 &&
    !SLOT_WORD.test(s) && !/\bW\d+\/W\d+/.test(s) &&
    !/\bthe\b/i.test(s) &&
    !/^\d+\s*RM\b|\b(?:TEST|RETEST|PR|BONUS|deload)\b/i.test(s) &&
    (s.match(/\(/g) || []).length === (s.match(/\)/g) || []).length
  );
}

/** The movement name in one authored chunk, or "" when the chunk is prose.
 *
 * Derek BOLDS the movement, so the bold span wins when it holds one. When it
 * holds only a slot ("**D. Superset**", "**F. Carry (3 min)**", or the bare
 * "**F.**"), fall back to reading the segments: a chunk is "<label> — <Movement>
 * <prescription> <note>", and both labels AND trailing qualifiers ("Box Jump —
 * light, 2×4") are separated by " — ", so take the LAST movement-shaped one. */
function movementIn(chunk: string): string {
  // Only a bold BEFORE the prescription can be the name — one after it is a
  // target tag ("— **PR baseline**", "— **8RM RETEST 🔥**"), the same rule the
  // parser itself follows.
  const boldHead = chunk.split(PRICED)[0];
  const bold = boldHead.match(/\*\*(.+?)\*\*/);
  if (bold && !/:\s*$/.test(bold[1])) {
    const inner = tidySeg(bold[1].replace(/\([^)]*\)/g, " ")).replace(/\s*[—–:]\s*$/, "");
    // "**Bench — 5RM TEST**", "**Deadlift — 8RM RETEST 🔥**": the tail is the
    // week's target, not the movement. Take the last part that isn't one.
    const named = inner.split(/\s[—–]\s/).map(tidySeg).filter(isMovementShaped);
    if (named.length) return named[named.length - 1];
  }
  const head = boldHead.replace(/\*\*/g, "").replace(/\([^)]*\)/g, " ");
  const named = head.split(/\s[—–]\s|:\s/).map(tidySeg).filter(isMovementShaped);
  return named.length ? named[named.length - 1] : "";
}

/** Every movement an authored SLOT line puts in front of the member.
 *
 * Top-level lines only. The detailed week-1 format writes the real names on the
 * numbered slot and repeats them ABBREVIATED on indented sub-bullets ("SL Hyper
 * 3×12/leg" under "SS1: Single-Leg Hyperextension + Leg Extension"), so an
 * indented line is a detail of its parent, not a movement in its own right. */
export function authoredLifts(dayText: string): string[] {
  const names: string[] = [];
  const lines = dayText.split("\n");
  for (const [index, raw] of lines.entries()) {
    if (/^\s/.test(raw)) continue;
    if (!/^(?:[-*]\s|\d+\.\s|\*\*)/.test(raw)) continue;
    if (/^[>|]/.test(raw)) continue;
    if (/^\*\*(warm|cool)/i.test(raw)) continue;
    // Footer / changelog headings ride on the last day's sliceWeek tail
    // (no next day header). #83's pull_optimal footer bolds
    // "Open question for Derek:" and then mentions "2×10" as volume prose.
    // Bold + a later N×M is the priced-line trigger; the heading is Title
    // Case and movement-shaped. Same class as the italics-are-notes rule —
    // a document heading is not a lift. Do not exception-list the name.
    if (/^\*\*(?:Document status|Open question|Open follow-ups|v\d|Base:)/i.test(raw)) continue;
    // Bold marks NAMES (keep it, markers and all); italic marks NOTES (drop
    // them whole). Derek's notes are full of movement-shaped capitals —
    // "*HEAVY BALLISTIC PRIMARY, PR: SNATCH 8RM/arm*" — and of "+" separators,
    // so reading them as programming is how an audit like this drowns in noise.
    const BOLD = "\u0001";
    const line = raw.replace(/\*\*/g, BOLD).replace(/\*[^*]*\*/g, " ").split(BOLD).join("**");
    const chunks = topLevelParts(line);
    // Only a line that prices something is a lift line at all. Once it does,
    // EVERY movement-shaped chunk on it counts — a pair may share one trailing
    // prescription ("Hammer Curl + Cable Pushdown — 3×12 / 3×12"), and the
    // unpriced half is exactly the one that went missing in the drive block.
    let priced = chunks.some((c) => PRICED.test(c));
    for (let j = index + 1; !priced && /^\s+-/.test(lines[j]); j++) {
      priced = PRICED.test(lines[j]);
    }
    if (!priced) continue;
    for (const chunk of chunks) {
      const name = movementIn(chunk);
      if (name) names.push(name);
    }
  }
  return names;
}
