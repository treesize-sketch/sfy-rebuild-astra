// parseSession.ts — DETERMINISTIC parser for Derek's curated block files.
// Turns a single day's markdown into a structured session with NO AI, so the
// Workout tab pulls straight from the files. Handles both the detailed week-1
// format (numbered + sub-bulleted supersets) and the compact later-week format
// (inline supersets), plus the older Push lettered-bullet format.
// The /api/session route only falls back to AI when this yields too little.

export interface ParsedExercise {
  /** Source slot, local to this day. Adjacent slots are never partners. */
  pairSlot?: number;
  name: string;
  role: string;
  sets: number;
  reps: number;
  /** The FULL authored target as text — range/per-side/time preserved
   * ("12–15/side", "30s", "6/side", "8–10"). Shown in the UI; `reps` is just the
   * numeric fallback. Empty when the source had no "N×M" (e.g. "work to 3RM"). */
  repsText?: string;
  /** A LADDER: one target per set, when the sets differ ("3 sets: 12 easy →
   * 8 moderate → 5RM PR attempt", Week 22). Absent for straight sets; `sets`,
   * `reps` and `repsText` still describe the lift for every other consumer. */
  setReps?: { reps: number; label: string }[];
  rest: string;
  cue: string;
  prTracked: boolean;
}
export interface ParsedDay {
  title: string;
  exercises: ParsedExercise[];
}

/**
 * Cues are stored whole. From the first parser (74244a2, 2026-07-02) every
 * cue was sliced to 150 characters, with no layout comment attached. The
 * card face is shortened later by shortCue (a word cap, cut on a dash) and
 * video subtitles have their own 10-word cap, so the slice was not guarding
 * the screen. "More detail" and a saved session can only show what was
 * stored, and the cut landed inside words — Week 22 Monday Back Squat kept
 * "compare to W". Do not put a character cap back on this string.
 */

/**
 * Does this fragment look like a MOVEMENT NAME rather than prose?
 *
 * Only consulted when keeping a part that carries no sets of its own (the
 * shared-prescription case). Without it, splitting a line on "+" hands back
 * sentence tails — "…(the RDL is + the missing hinge)" yielded an exercise
 * literally named "the missing hinge)", caught by the program audit 2026-08-05.
 */
function looksLikeMovement(s: string): boolean {
  const n = cleanName(s);
  if (n.length < 3) return false;
  // Balanced parens, and never a bare closing one — that means we cut a note.
  if ((n.match(/\(/g) || []).length !== (n.match(/\)/g) || []).length) return false;
  if (/\)/.test(n) && !/\(/.test(n)) return false;
  // Authored movement names are Title Case; prose fragments start lowercase.
  if (!/^[A-Z0-9]/.test(n)) return false;
  return n.split(/\s+/).length <= 6;
}

function cleanName(n: string): string {
  return n
    .replace(/\*\*/g, "")
    .replace(/\*\(.*?\)\*/g, "")
    .replace(/\*/g, "")
    // The slot's letter, in every shape Derek writes it: "A.", "A2:", "B1.".
    // The numbered form is how members ended up with cards titled "A2: Side Hip
    // Lift", "B1: Kazakhstan Crunch" and "E1: Suitcase Carry" — the label means
    // nothing to them and it is not part of the movement's name (found
    // 2026-08-07 by the missing-lift audit; it spans push/pull/balance).
    .replace(/^[A-Z]\d?\s*[.:]\s*/, "")
    .replace(/^(Light Power|Heavy Power|Power|Primary|Primer|Light Primer)\s*[—-]\s*/i, "")
    // Authoring MARKERS, not part of the movement's name: Derek stars the slot
    // carrying the week's high-rep PR ("Single-Leg Lateral Raise ★ 3×12–15") and
    // ticks a completed decision. Members were reading the star as part of the
    // exercise (push W1 Thu, reported 2026-08-06); it also has no meaning to
    // them, since the PR itself is already shown as its own tag.
    .replace(/[★☆✦✓✔✗🎯]/g, " ")
    // Drop a trailing " — <tag>" (em/en-dash separates the name from its
    // prescription: "Pin Bench — 3RM TEST" → "Pin Bench"). Exercise names never
    // contain a spaced em-dash; hyphenated names ("Close-Grip Bench") are safe.
    .replace(/\([^()]*[—–][^()]*\)/g, " ")
    .replace(/\s+[—–]\s+.*$/, "")
    .replace(/\(.*$/, "")
    .replace(/\s+/g, " ")
    // A DANGLING separator, left when the name is followed immediately by the
    // prescription with nothing between: "Cable Pushdown — 3×12 / 3×12, 60s"
    // splits to "Cable Pushdown —" and the rule above needs whitespace on BOTH
    // sides of the dash, so it doesn't fire. The member saw "Cable Pushdown —"
    // as the exercise title (drive block, found 2026-08-05). No authored name
    // legitimately ends in a separator.
    .replace(/[\s—–·:,]+$/, "")
    .replace(/\s+-\s*$/, "")
    .trim();
}
function restOf(text: string): string {
  const r = text.match(/rest\s+([0-9][0-9.\s–\-]*\s*(?:min|s))/i);
  if (r) return r[1].replace(/\s+/g, "").replace(/–/g, "-");
  const all = [...text.matchAll(/(\d+)\s*s\b/g)].map((m) => +m[1]).filter((n) => n >= 20);
  return all.length ? Math.max(...all) + "s" : "-";
}
/** An open-ended rep target. Derek authors both forms — "3×AMRAP" (push W4
 * Monday) and "3×max reps or 5RM test" (push efficient W4). Non-global on
 * purpose: it is used with .test(), which is stateful when /g is set. */
const OPEN_REPS = /max(?:\s+reps)?|AMRAP/i;

/** Capture the WHOLE target after "N×": a number, optional range, optional time
 * unit, optional per-side/leg/arm — so "3×12–15/side" keeps "12–15/side" and
 * "3×30s" keeps "30s" instead of collapsing to a bare number.
 * `min` is the same kind of unit as `s` ("1×12 min" is a twelve-minute effort,
 * not twelve reps). It is word-bounded so a later word like "minimum" is not
 * swallowed. `s` stays first in the alternation, which is what already turns
 * "12 sec" into "12s"; that match must not move. */
const NX_M = new RegExp(
  `(\\d+)\\s*[×x]\\s*\\(?\\s*(\\d+(?:\\s*[–-]\\s*\\d+)?\\s*(?:s|sec|min\\b)?(?:\\s*\\/\\s*(?:side|leg|arm))?|${OPEN_REPS.source})`,
  "gi"
);

function parenDepthAt(text: string, idx: number): number {
  let depth = 0;
  for (let i = 0; i < idx; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")") depth = Math.max(0, depth - 1);
  }
  return depth;
}

/** A warm-up ramp ("warm-up 1×10 @50%, 1×6 @70%; 4RM/side") — N×M tokens
 * between "warm-up" and the semicolon (or em dash) that starts the working
 * set. Those numbers are not the prescription the member logs. */
function inWarmupClause(text: string, idx: number): boolean {
  const before = text.slice(0, idx);
  let last = -1;
  const re = /warm(?:-|\s)?ups?\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(before))) last = m.index;
  if (last < 0) return false;
  return !/[;—]/.test(before.slice(last));
}

/** Working-set N×M tokens: first after the name, never a warm-up ramp and
 * never a number sitting inside a parenthetical (coaching examples). */
function workingNxM(text: string): RegExpMatchArray[] {
  const out: RegExpMatchArray[] = [];
  for (const m of text.matchAll(NX_M)) {
    const i = m.index ?? 0;
    if (parenDepthAt(text, i) > 0) continue;
    if (inWarmupClause(text, i)) continue;
    out.push(m);
  }
  return out;
}

/** An RM written as the working set. Order is the authoring forms, most
 * specific first: "work to 4RM", "4RM/side", "3RM TEST|MAX|RETEST", then a
 * bare "4RM". Attempts when Derek states them ("2 attempts"), else 3 — the
 * count he authors for the same thing in Drive ("3×3 @ RPE 10 · 3RM TEST").
 * `[*_]*` throughout: push optimal W3 writes "work to **5RM**". */
function rmTarget(text: string): { sets: number; reps: number; rest: string; repsText: string } | null {
  const rm =
    /(?:work|build)(?:ing)?\s+(?:up\s+)?to\s+[*_]*\s*(?:a\s+)?[*_]*\s*(?:top\s+|heavy\s+)?[*_]*\s*(\d+(?:\s*[–-]\s*\d+)?)\s*RM(\s*\/\s*(?:side|leg|arm))?/i.exec(text) ||
    /\b(\d+(?:\s*[–-]\s*\d+)?)\s*RM(\s*\/\s*(?:side|leg|arm))\b/i.exec(text) ||
    /\b(\d+(?:\s*[–-]\s*\d+)?)\s*RM\s+(?:TEST|MAX|RETEST)\b/i.exec(text) ||
    /\b(\d+(?:\s*[–-]\s*\d+)?)\s*RM\b/i.exec(text);
  if (!rm) return null;
  const att = /(\d+)\s*attempts?/i.exec(text);
  const repsText = rm[1].replace(/\s+/g, "") + (rm[2] ? rm[2].replace(/\s+/g, "") : "");
  return { sets: att ? +att[1] : 3, reps: parseInt(rm[1], 10), rest: restOf(text), repsText };
}

/** "3 sets: 12 easy → 8 moderate → 5RM PR attempt @ RPE 8–9" — a different
 * target on every set (Week 22, Derek 2026-10-11). Requires the arrows AND a
 * piece count equal to the stated sets, so straight-set prose can't trip it.
 * Each label is what the set row prints: "12 easy", "8 moderate", "5RM". */
function ladderOf(text: string): { sets: number; reps: number; rest: string; repsText: string; setReps: { reps: number; label: string }[] } | null {
  const m = /\b(\d+)\s*sets?\s*:\s*([^·]*→[^·]*)/i.exec(text);
  if (!m) return null;
  const pieces = m[2].split("→").map((p) => p.replace(/\*/g, "").trim());
  if (pieces.length < 2 || pieces.length !== +m[1]) return null;
  const setReps: { reps: number; label: string }[] = [];
  for (const p of pieces) {
    const pm = /^(\d+)\s*(RM)?\b\s*(.*)$/i.exec(p);
    if (!pm) return null;
    const desc = pm[3].replace(/\s*(?:\bPR\b|\battempt\b|@).*$/i, "").trim().split(/\s+/).slice(0, 2).join(" ");
    const label = pm[2] ? `${pm[1]}RM` : desc ? `${pm[1]} ${desc}` : pm[1];
    setReps.push({ reps: +pm[1], label });
  }
  return {
    sets: setReps.length,
    reps: setReps[setReps.length - 1].reps,
    rest: restOf(text),
    repsText: setReps.map((s) => s.label.split(" ")[0]).join(" / "),
    setReps,
  };
}

function setsReps(text: string): { sets: number; reps: number; rest: string; repsText: string; setReps?: { reps: number; label: string }[] } {
  // A staged working prescription may sit inside an outer count or a PR note.
  const stages = /(?:(\d+)\s*[×x]\s*\(\s*)?(\d+)\s*[×x]\s*(\d+)\s+then\s+(\d+)\s*[×x]\s*(\d+)\s+heavier(\/(?:arm|leg|side))?/i.exec(text);
  if (stages && !inWarmupClause(text, stages.index) &&
      (!parenDepthAt(text, stages.index) || /\(PR:[^()]*$/i.test(text.slice(0, stages.index))) &&
      !workingNxM(text.slice(0, stages.index)).length) {
    const sets = +stages[2] + +stages[4];
    if (sets <= 8 && (!stages[1] || +stages[1] === sets)) {
      const setReps = Array.from({ length: sets }, (_, i) => {
        const reps = +(i < +stages[2] ? stages[3] : stages[5]);
        return { reps, label: reps + (stages[6] ?? "") };
      });
      return { sets, reps: +stages[3], repsText: setReps[0].label, rest: restOf(text), setReps };
    }
  }
  const ladder = ladderOf(text);
  if (ladder) return ladder;
  // C-reps: the displayed sets/reps are the FIRST working N×M after the
  // name. The old "largest N on the line" pick let coaching prose
  // ("Norwegian 4×4") beat the authored 2×6 on Engine Push Press.
  const ms = workingNxM(text);
  if (!ms.length) {
    // A MAX TEST / bare RM states its target as an RM, never as sets × reps.
    // With no working N×M, the generic default used to serve 3×10 — so
    // "4RM/side" (Balance Suitcase DL) rendered as three sets of ten.
    const rm = rmTarget(text);
    if (rm) return rm;
    return { sets: 3, reps: 10, rest: restOf(text), repsText: "" };
  }
  const best = ms[0];
  // An OPEN target ("3×AMRAP", "3×max reps") has no number to hit. targetReps 0
  // is the app's existing "no numeric target" sentinel — a completed set counts
  // whatever the member logged. Without this, "3×AMRAP" rendered as a bare
  // "3 ×" with no rep target at all (push W4 Monday).
  if (OPEN_REPS.test(best[2])) {
    return { sets: +best[1], reps: 0, rest: restOf(text), repsText: /amrap/i.test(best[2]) ? "AMRAP" : "max reps" };
  }
  const repsText = best[2].replace(/\s+/g, "").replace(/sec$/i, "s");
  return { sets: +best[1], reps: parseInt(best[2], 10) || 10, rest: restOf(text), repsText };
}
// A shared trailing list indexes the partners in order. Keep slashes in
// per-side targets and inside coaching notes out of that decision.
function pairTarget(parts: string[], index: number, fallback: string) {
  if (parts.length === 2 && !workingNxM(parts[0]).length) {
    const doses = workingNxM(parts[1]);
    if (doses.length === 2) {
      const [a, b] = doses;
      const between = parts[1].slice(a.index! + a[0].length, b.index).trim();
      if (between === "/") return setsReps(doses[index][0] + parts[1].slice(b.index! + b[0].length));
    }
  }
  return setsReps(fallback);
}

function roleOf(text: string, pr: boolean): string {
  const t = text.toLowerCase();
  if (/heavy power/.test(t)) return "power-primary";
  if (/primer/.test(t) || /light power/.test(t)) return "power-primer";
  if (/\bnever supersetted\b/.test(t)) return "strength-primary";
  if (/\bss\d|superset|finisher|closing/.test(t)) return "superset";
  if (/cool ?-?down/.test(t)) return "cooldown";
  if (/throw|slam|\bjump|snatch|\bclean\b|ballistic|pogo|bound/.test(t)) return "power-primary";
  // A slot is PRIMARY because of where it sits in the day, NOT because we log a
  // PR for it. Derek's "maintenance/skill, NOT PR-tracked" deadlift is still the
  // day's heavy hinge; so is the drive block's hanging-band bench. Keying the
  // role off `pr` meant that fixing PR attribution (prIn, 2026-08-06) would have
  // relabelled a dozen heavy compounds as "Accessory" — cosmetic on the card,
  // but NOT downstream: invariant 6 protects power/strength-primary from a
  // time-trim, so those lifts would have become cuttable. The PR *vocabulary*
  // on the line is what marks the slot, whether or not it's disclaimed.
  if (pr || /\bPR\b|\b\d+RM\b/i.test(text)) return "strength-primary";
  return "accessory";
}
function isNote(s: string): boolean {
  const c = s.replace(/^[-*]\s*/, "").replace(/^\d+[a-z]\.\s*/, "").trim();
  return (
    c.startsWith("(") ||
    c.startsWith("*(") ||
    /^\*?\(?(week|intro|master|learn|pr tracking|note|intensity|technique|leg curl dropped|no deadlift|no squat)\b/i.test(c) ||
    // "**Session structure:** Warmup (10) → Power → Core (6) → …" describes the
    // day; it is not a lift. Without this it parsed as an exercise literally
    // named "Session structure:" (found 2026-07-26 by the program audit).
    /^\*{0,2}(session structure|structure|format|flow)\s*:/i.test(c) ||
    c.length < 3
  );
}

/** Split a superset line into its lifts on separators that sit OUTSIDE any
 * parenthetical. Authored cues routinely contain both separators — "Pull-Ups
 * 3×6–8 *(first — PR)* + Arnold Press 3×8/leg *(both arms; not PR'd · Arnold
 * W2)*" — so a naive split on "·" or "+" tears an exercise in half and leaves
 * fragments like "PR) + Arnold Press" as the name. Prefers "·" when the line
 * actually uses it at top level; falls back to " + ". */
function splitLifts(s: string): string[] {
  const dots = sepPositions(s, (c) => c === "·");
  const plus = sepPositions(s, (c, k) => c === "+" && s[k - 1] === " " && s[k + 1] === " ");
  const byDot = cutAt(s, dots);
  if (!dots.length) return cutAt(s, plus);
  // "·" is only the RIGHT separator when it actually stands between two priced
  // lifts. It does not when the single top-level middot introduces a TRAILING
  // NOTE instead:
  //     "Single-Leg Lateral Raise ★ 3×12–15 + DB Biceps Curl 3×12–15 · rest 60s"
  // Preferring it there glued both movements into one part, so the member got a
  // card titled with the first lift and the second surviving only inside the cue
  // text — no row to log it in, no set count, no PR credit, no demo video. The
  // curl is where that day's high-rep PR actually lives (push W1 Thursday,
  // reported 2026-08-06).
  //
  // Deliberately narrow: we only reach for "+" when the dot split leaves fewer
  // than two priced parts AND the plus split finds two. The shared-prescription
  // pair ("Hammer Curl + Cable Pushdown — 3×12 / 3×12, 60s"), where exactly ONE
  // part carries the sets, still falls through to the dot split untouched.
  if (countPriced(byDot) >= 2) return byDot;
  const byPlus = cutAt(s, plus);
  if (countPriced(byPlus) >= 2) return byPlus;
  return byDot;
}

/** A part that carries its own prescription. Open targets count: "Pull-Ups
 * 3×max reps" is a lift Derek programmed, not a note. Treating it as unpriced
 * made it inherit its PARTNER's sets and keep its prescription inside its own
 * name ("Pull-Ups 3×max reps or 5RM test"). */
const HAS_SETS = new RegExp(`\\d+\\s*[×x]\\s*\\(?(?:\\d|${OPEN_REPS.source})`, "i");
function countPriced(parts: string[]): number {
  return parts.filter((p) => HAS_SETS.test(p)).length;
}

/** Indexes of a separator that sits OUTSIDE any parenthetical. */
function sepPositions(s: string, isSep: (c: string, k: number) => boolean): number[] {
  const at: number[] = [];
  let depth = 0;
  for (let k = 0; k < s.length; k++) {
    const c = s[k];
    if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (depth === 0 && isSep(c, k)) at.push(k);
  }
  return at;
}

function dashPartsOf(text: string): string[] {
  return cutAt(text, sepPositions(text, c => c === "—"));
}

function cutAt(s: string, at: number[]): string[] {
  if (!at.length) return [s];
  const out: string[] = [];
  let start = 0;
  for (const idx of at) {
    out.push(s.slice(start, idx));
    start = idx + 1;
  }
  out.push(s.slice(start));
  return out;
}

/** A bold lead-in that ends in ":" is a SLOT LABEL, not the exercise's name —
 * "**Carry:** Suitcase Carry 2×40yd", "**A. Power+Core:** KB Clean 3×5 + Side
 * Plank 3×8". Returns the text after the label, or null when there's no label.
 * Before this, those labels rendered to members as exercises called "Carry:" and
 * "Power+Core:" (found 2026-07-26 by the program audit). */
function stripSlotLabel(s: string): string | null {
  const m = s.match(/^\s*(?:[-*]\s*)?\*\*\s*(?:[A-Z]\d?\.\s*)?[^*:]{1,40}:\s*\*\*\s*(.+)$/);
  return m && m[1].trim() ? m[1].trim() : null;
}

/** PR-tracked ONLY when the line claims it AND doesn't disclaim it — "Learn,
 * no PR yet", "(no PR — enjoy the balance gain)" etc. must NOT track.
 *
 * The disclaimer list used to require the article ("not A PR"), so Derek's far
 * more common phrasings — "NOT PR tracked", "not PR-tracked", "not PR'd" — all
 * fell through and the movement was tracked as a baseline anyway. That is ~50
 * authored rows across the four blocks, including two on push W1 Thursday
 * (DB Row and the Half-Kneeling DB OHP, whose own cue says "light maintenance,
 * NOT PR"). Consequences ran past the PR sheet: a wrongly-tracked lift is also
 * a bracket-comparison candidate (invariant 13). Reported 2026-08-06.
 */
function prIn(text: string): boolean {
  if (/\bno PR\b|\bnot?\s+(?:a\s+)?PR\b|\bnever PR\b|PR n\/a/i.test(text)) return false;
  return /\bPR\b/.test(text);
}
function ssItemName(s: string): string {
  const c = s.replace(/^[-*]\s*/, "").replace(/^\d+[a-z]\.\s*/, "");
  const b = c.match(/\*\*(.+?)\*\*/);
  if (b) return cleanName(b[1]);
  return cleanName(c.split(/\s+\d+\s*[×x]/)[0] || c.slice(0, 26));
}
function pushItem(raw: string): ParsedExercise[] {
  // Strip "- " and an unbolded letter label ("- C. Bench…"); bolded letters
  // ("- **A. Med Ball…**") are handled inside cleanName as before.
  const clean = raw.replace(/^[-]\s*/, "").replace(/^([A-Z])\.\s+/, "");
  // prIn already covers "8RM PR" and "PR ✓" — the old `||` short-circuited past
  // its disclaimer check, which is how "NOT PR tracked" rows stayed tracked.
  const pr = prIn(raw);

  // "**A. Power+Core:** KB Clean 3×5/side *(PR)* + Side Plank 3×8–10/side" —
  // a slot label followed by TWO lifts joined by "+". Handled before the
  // superset branch because the label itself isn't the word "superset".
  const labelled = stripSlotLabel(raw);
  if (labelled && !/superset/i.test(clean)) {
    const parts = splitLifts(labelled)
      .map((p) => p.trim())
      .filter((p) => HAS_SETS.test(p));
    if (parts.length > 1) {
      return parts.map((p) => ({
        name: cleanName(p.split(/\d+\s*[×x]/)[0]),
        role: "superset",
        ...setsReps(p),
        cue: labelled.replace(/\*/g, "").replace(/\s+/g, " ").trim(),
        prTracked: prIn(p),
      }));
    }
    if (parts.length === 1) {
      const p = parts[0];
      return [{
        name: cleanName(p.split(/\d+\s*[×x]/)[0]),
        role: roleOf(raw, pr),
        ...setsReps(p),
        cue: labelled.replace(/\*/g, "").replace(/\s+/g, " ").trim(),
        prTracked: pr,
      }];
    }
  }

  if (/superset/i.test(clean)) {
    const flat = clean.replace(/\*\*/g, "");
    // The em dash separates the slot LABEL from the lifts — but only at top
    // level. Derek writes em dashes inside his notes too ("*(hip-dominant — the
    // missing hinge)*"), and a naive split on every "—" cut that note in half,
    // then picked the tail as the body because the tail is where the "+" landed.
    // Everything before it — including the whole first lift — was thrown away:
    // push W1 Saturday slot D shipped with Single-Leg Hyperextension missing and
    // its partner mis-paired against the NEXT slot's lift (reported 2026-08-07).
    // Same day in W2 is written without that note, which is why it looked fine.
    const dashParts = cutAt(flat, sepPositions(flat, (c) => c === "—"));
    let body = dashParts.find((s) => /\+/.test(s) && /\d+\s*[×x]/.test(s)) || flat;
    // Drop the "Superset 1 (coil + mobile):" label before splitting. Its
    // parenthetical contains a "+", which the exercise splitter below treated as
    // an exercise separator — that's how the literal string "mobile):" ended up
    // rendering as an exercise name in live sessions (found 2026-07-26).
    // Handles every authored label shape: "Superset 1 (coil + mobile):",
    // "D. Superset:", "Vertical Superset:", "E. Isolation Superset:".
    body = body.replace(/^[^:]{0,40}\b(?:ss\s*\d*|superset|finisher|closing)\s*\d*\s*(?:\([^)]*\))?\s*:\s*/i, "");
    const parts = splitLifts(body);
    // A pair can share ONE trailing prescription: "Hammer Curl + Cable Pushdown
    // — 3×12 / 3×12, 60s". Only the last part carries a "N×M", so the old
    // filter dropped "Hammer Curl" and the member never saw an exercise Derek
    // programmed (drive block, found 2026-08-05). If ANY part has sets, a
    // part without them inherits the shared tail rather than vanishing.
    const shared = parts.find((p) => HAS_SETS.test(p));
    const lifts = parts.filter(
      (p) => HAS_SETS.test(p) || (shared && looksLikeMovement(p))
    );
    return lifts.map((p, index) => {
      const hasOwn = HAS_SETS.test(p);
      // "+ lengthened partials (technique)" is a note, not a lift — it has no
      // sets AND no shared tail to inherit, so it never reaches here.
      return {
        name: cleanName(hasOwn ? p.split(/\d+\s*[×x]/)[0] : p),
        role: "superset",
        ...pairTarget(lifts, index, hasOwn ? p : (shared as string)),
        // Each half carries its OWN half of the line. Handing both of them the
        // whole thing meant every superset card printed its partner's name and
        // prescription underneath itself — the "way too many words" Derek
        // reported on push W1 Thursday, where the lateral raise's cue was the
        // entire "Single-Leg Lateral Raise ★ 3×12–15 + DB Biceps Curl 3×12–15
        // (last set 15RM PR ✓) · rest 60s" (2026-08-06). A name-only half of a
        // shared-prescription pair keeps the shared tail, since that IS its cue.
        cue: (hasOwn ? p : (shared as string)).replace(/\*\*/g, "").replace(/\s+/g, " ").trim(),
        prTracked: prIn(p),
      };
    });
  }
  // The exercise NAME lives BEFORE the first sets token ("N×M"). A bold that
  // appears AFTER the sets is a PR/target tag ("— **8RM PR**", "— **5RM PR**"),
  // never the name — the old "first bold wins" grabbed those by mistake.
  const beforeSets = clean.split(/\d+\s*[×x]/)[0];
  const nmBold = beforeSets.match(/\*\*(.+?)\*\*/);
  const segs = dashPartsOf(clean.replace(/\*\*/g, "")).map((s) => s.trim()).filter(Boolean);
  const setsIdx = segs.findIndex((s) => /\d+\s*[×x]\s*\d/.test(s));
  let name: string;
  if (nmBold) {
    name = cleanName(nmBold[1]);
  } else {
    // Unbolded name before the sets ("Weighted Pull-Up — 3×5–6 — **5RM PR**"),
    // else it lives IN the sets segment ("Plyo Push-Up 3×4–5") or the one before.
    const pre = cleanName(beforeSets);
    if (pre.length >= 3) name = pre;
    else {
      const preSeg = setsIdx >= 0 ? cleanName(segs[setsIdx].split(/\d+\s*[×x]/)[0]) : "";
      name = preSeg.length >= 3 ? preSeg : cleanName(setsIdx > 0 ? segs[setsIdx - 1] : segs[0]);
    }
  }
  // If the bold was only a SLOT LABEL ("**A. Primer** — Clap Push-Up — 3×…"),
  // the real movement is the text after the bold, before the sets.
  //
  // "carry"/"core"/"holds" join the list because Derek labels those slots the
  // same way — "**F. Carry (3 min)** — SA Overhead Carry — 3×40 yd/arm" put a
  // row called "Carry" in front of the member and threw the movement away
  // (balance/efficient, every week).
  //
  // The length test covers the bare-letter bold: "- **F.** Rolling DB French
  // Press — 3×10–12" bolds ONLY "F.", which cleanName correctly reduces to the
  // empty string — and an exercise with no name is dropped downstream, so push
  // W1 Monday simply had no triceps slot at all. Both found 2026-08-07 by the
  // missing-lift audit below.
  if (
    name.length < 3 ||
    /^(primer|light primer|power|heavy power|light power|primary|strength|secondary|accessory|finisher|closing|carry|core|holds)$/i.test(name)
  ) {
    const afterBold = cleanName(beforeSets.replace(/\*\*.+?\*\*/, "").replace(/^[\s—–-]+/, ""));
    if (afterBold.length >= 3) name = afterBold;
  }
  // A slot that is nothing but passive holds IS the cooldown, however Derek
  // titled it. The efficient files write it three ways — "**F. Passive Hold** —
  // Dead Hang 60s", "**F. Passive Holds** — …", and the bare "- **F.** Deep
  // Squat Hold 60s · Dead Hang 60s" — and only the first two carried a title the
  // section parser recognised. Routing them all here puts each hold on its own
  // row with a dose and a plain-English description (invariant 18).
  const isHold = /^(?:passive\s+)?holds?\b|^(?:dead[\s-]?hang|(?:deep|full|passive|bottom)\s*squat\s*hold|squat\s*hold)\b/i.test(name);
  return [
    {
      // Named "Cooldown" like every other cooldown slot: the movements live in
      // the cue, and cooldownRoutine splits them into one row each.
      name: isHold ? "Cooldown" : name,
      role: isHold ? "cooldown" : roleOf(clean, pr),
      ...setsReps(clean),
      cue: clean
        .replace(/\*\*/g, "")
        .replace(isHold ? /^[A-Z]\d?\s*[.:]\s*/ : /(?!)/, "")
        .replace(/\s+/g, " ")
        .trim(),
      prTracked: pr,
    },
  ];
}

/** A lettered-section title that is a SUPERSET PAIR LABEL rather than a movement
 * — "SS1 (6 min)", "SS2". Deliberately narrow: only Derek's numbered `SS` form,
 * not the word "superset" (already handled where sub-bullets exist) and not
 * "finisher"/"closing" (already in the generic-slot-label list below). Widening
 * this is a behaviour change across every block and must be diffed against
 * PARSER_BASELINE before it ships. */
const SS_TITLE = /^ss\s*\d+\b/i;

/** A lettered slot that is a tick-off task rather than a loggable lift (Week
 * 22, 2026-10-11). Anchored and named, never a keyword hunt: Week 0's
 * "VO2 Benchmark: Cooper 12-Minute Run or Walk" keeps its existing row, and
 * no training-block slot uses these titles (the 112-day diff proves it). */
const CHECKLIST_TITLE = /^(?:youthspan snapshot|cooper 12-minute run or walk|fun movement|easy movement|everyday movement|celebrate)\b/i;

/** A glossary sentence that parsed as a name, not a long lift.
 * Only consulted past the old 42-character cutoff: every name that already
 * survived that cap still survives, including ones that happen to contain
 * "the" or a comma. Past it, clause punctuation or the word "the" means the
 * line is a note (balance optimal's "SL BANA LEG CURL = …" glossary, the
 * "TIME, NOT SLOT COUNT…" footer). A lift name is neither. The 120 ceiling
 * is a backstop for a paragraph that has neither marker. */
function isSentenceName(name: string): boolean {
  if (name.length <= 42) return false;
  if (name.length > 120) return true;
  if (/[,=;?.!]/.test(name)) return true;
  if (/\bthe\b/i.test(name)) return true;
  return false;
}

export function parseDay(dayText: string): ParsedDay {
  const lines = dayText.split("\n");
  const title = (lines[0] || "").replace(/^#+\s*/, "").replace(/\s*[·(]\s*~?\d+\s*min.*$/, "").trim();
  const slots: ParsedExercise[][] = [];
  for (let i = 0; i < lines.length; i++) {
    // A single pass consumes one heading and all of its detail bullets.
    const ex: ParsedExercise[] = [];
    slots.push(ex);
    const l = lines[i];
    if (/^\*\*Warm/i.test(l)) {
      ex.push({ name: "Warm-up", role: "warmup", sets: 1, reps: 1, rest: "-", cue: l.replace(/\*\*/g, "").replace(/^Warm[^—:]*[—:]/i, "").trim(), prTracked: false });
      continue;
    }
    if (/^\*\*Core/i.test(l)) {
      let cue = l.replace(/\*\*/g, "").replace(/^Core[^—:]*[—:]/i, "").trim();
      let j = i + 1;
      while (j < lines.length && /^\s*-\s/.test(lines[j])) { cue += " · " + lines[j].replace(/^\s*-\s/, "").replace(/\*/g, "").trim(); j++; }
      ex.push({ name: "Core", role: "core", sets: 1, reps: 1, rest: "-", cue: cue.trim(), prTracked: false });
      i = j - 1;
      continue;
    }
    if (/^\*\*Cool/i.test(l)) {
      ex.push({ name: "Cooldown", role: "cooldown", sets: 1, reps: 1, rest: "-", cue: l.replace(/\*\*/g, "").replace(/^Cool[^—:]*[—:]/i, "").trim(), prTracked: false });
      continue;
    }
    // Compact core bullet ("- Core (front): Side Plank + Ab Wheel Rollout").
    if (/^-\s*Core\b/i.test(l)) {
      ex.push({ name: "Core", role: "core", sets: 1, reps: 1, rest: "-", cue: l.replace(/^-\s*Core[^:—]*[:—]\s*/i, "").replace(/\*/g, "").trim(), prTracked: false });
      continue;
    }
    // Lettered SECTION format ("**A. Power (4 min)** — SA DB Snatch — 3×5/arm")
    // with optional "- A1:" item sub-bullets — the efficient + balance files.
    const sec = l.match(/^\*\*[A-Z]\.\s*([^*]+)\*\*\s*(.*)$/);
    if (sec) {
      const title = sec[1].replace(/🎯/g, "").trim();
      const after = sec[2].replace(/^[—:-]\s*/, "").replace(/\*/g, "").trim();
      const subs: string[] = [];
      let j = i + 1;
      while (j < lines.length && /^\s*-\s/.test(lines[j])) { subs.push(lines[j].trim()); j++; }
      i = j - 1;
      const itemSubs = subs.filter((s) => /^-\s*[A-Z]?\d\s*[:.]/.test(s) && !isNote(s));
      const noteSubs = subs.filter((s) => !itemSubs.includes(s));
      const full = [title, after, ...noteSubs.map((s) => s.replace(/\*/g, ""))].join(" · ");
      const secRest = restOf(full);
      const itemName = (s: string) => cleanName(dashPartsOf(s.replace(/^-\s*[A-Z]?\d\s*[:.]\s*/, "").split(/\s+\d+\s*[×x]/)[0])[0]);
      const itemOf = (s: string, role: string): ParsedExercise => {
        const sr = setsReps(s);
        return {
          name: itemName(s),
          role,
          ...sr,
          rest: sr.rest !== "-" ? sr.rest : secRest,
          // Drop the item's own slot label from its cue. A circuit item under a
          // "Core"-titled section is rendered by splitting that cue back into
          // movements, so the label rode along into the NAME the member saw:
          // "A2: Side Hip Lift", "B1: Kazakhstan Crunch", "E1: Suitcase Carry"
          // (push/balance efficient, found 2026-08-07).
          cue: s.replace(/^-\s*/, "").replace(/^[A-Z]?\d\s*[:.]\s*/, "").replace(/\*/g, "").replace(/\s+/g, " ").trim(),
          prTracked: prIn(s),
        };
      };

      if (/warm/i.test(title)) {
        ex.push({ name: "Warm-up", role: "warmup", sets: 1, reps: 1, rest: "-", cue: after || title, prTracked: false });
      } else if (CHECKLIST_TITLE.test(title)) {
        // Something to DO, not a lift to log: the Snapshot retest, the Cooper
        // run/walk, a fun-movement day. Rendered as a tick-off item; the cue is
        // kept whole because it IS the instruction.
        ex.push({ name: cleanName(title), role: "checklist", sets: 1, reps: 1, rest: "-", cue: after.slice(0, 400), prTracked: false });
      } else if (/^core\b/i.test(title)) {
        const cue = [after, ...itemSubs.map((s) => s.replace(/^-\s*/, "").replace(/\*/g, ""))].filter(Boolean).join(" · ");
        ex.push({ name: "Core", role: "core", sets: 1, reps: 1, rest: "-", cue: cue.slice(0, 200), prTracked: false });
      } else if (/hold|cool/i.test(title)) {
        ex.push({ name: "Cooldown", role: "cooldown", sets: 1, reps: 1, rest: "-", cue: (after || title), prTracked: false });
      } else if (itemSubs.length >= 2 && /superset/i.test(title)) {
        for (const s of itemSubs) ex.push(itemOf(s, "superset"));
      } else if (itemSubs.length >= 1) {
        // Circuit-style section: each item is its own entry; a "Power…" section
        // leads with the power movement, core-titled leftovers log as core.
        itemSubs.forEach((s, k) => {
          const role = k === 0 && /power/i.test(title) ? "power-primary" : /core/i.test(title) ? "core" : "accessory";
          ex.push(itemOf(s, role));
        });
      } else if (SS_TITLE.test(title)) {
        // A PAIR LABEL whose two lifts sit inline on the header, with no "- A1:"
        // sub-bullets to carry them:
        //     **D. SS1 (6 min)** — SA DB Press 4×8/arm + SL Hip Thrust 4×10/leg — rest 60s
        // Every branch above needs either the word "superset" in the title or
        // sub-bullets; "SS1" is neither, so this fell through to the single-
        // exercise `else`, where the bold label became the name. Members on
        // balance weeks 2 and 4 saw a superset of "SS1" and "SS2" with all four
        // movement names surviving only as cue text — no logging per movement,
        // no PR, no demo, no bracket (reported 2026-08-05).
        //
        // Deliberately placed AFTER both itemSubs branches: any day that carries
        // sub-bullets keeps its existing behaviour untouched. Balance week 1
        // authors the same sections WITH sub-bullets and already parsed
        // correctly — that path must not move.
        const parts = splitLifts(after).map((p) => p.trim()).filter(Boolean);
        // The pair may share ONE prescription ("A + B — 3×12 / 3×12, 60s"), the
        // same shape that silently dropped Hammer Curl in the drive block. A
        // part with no sets of its own inherits the sibling's rather than
        // vanishing; a true note is still rejected by isNote/looksLikeMovement.
        const shared = parts.find((p) => HAS_SETS.test(p));
        const lifts = parts.filter(
          (p) => !isNote(p) && (HAS_SETS.test(p) || (!!shared && looksLikeMovement(p)))
        );
        if (lifts.length > 1) {
          for (const [index, p] of lifts.entries()) {
            const hasOwn = HAS_SETS.test(p);
            const sr = pairTarget(lifts, index, hasOwn ? p : (shared as string));
            ex.push({
              name: cleanName(dashPartsOf(p.split(/\d+\s*[×x]/)[0])[0]),
              role: "superset",
              ...sr,
              rest: sr.rest !== "-" ? sr.rest : secRest,
              cue: p.replace(/\*/g, "").replace(/\s+/g, " ").trim(),
              prTracked: prIn(p),
            });
          }
        } else {
          // Only one real lift behind a pair label — fall back to the section's
          // single-exercise handling rather than emitting a half-pair.
          const pr = prIn(full);
          const cand = cleanName(dashPartsOf(after.split(/\s+\d+\s*[×x]/)[0])[0]);
          if (cand.length >= 3) {
            const sr = setsReps(full);
            ex.push({ name: cand, role: roleOf(full, pr), ...sr, cue: (after || title), prTracked: pr });
          }
        }
      } else {
        // Single exercise: the name is the title ("Back Squat (Seedman pause)")
        // unless the title is a generic slot label ("Power (4 min)", "Primary:
        // Bulgarian Split Squat" keeps the lift part) — then it's in `after`.
        const pr = prIn(full);
        let cand = cleanName(title.replace(/^primary:\s*/i, ""));
        // "Carry" joins the generic labels: "**F. Carry (3 min)** — SA Overhead
        // Carry — 3×40 yd/arm" titled the member's row "Carry" and dropped the
        // movement (balance/efficient, every week; found 2026-08-07).
        if (/^(power|strength|secondary|accessory|finisher|primary|carry|holds|circuit)\b/i.test(cand) || cand.length < 3) {
          cand = cleanName(dashPartsOf(after.split(/\s+\d+\s*[×x]/)[0])[0]);
        }
        if (cand && cand.length >= 3) {
          const sr = setsReps(full);
          ex.push({ name: cand, role: roleOf(full, pr), ...sr, cue: (after || title), prTracked: pr });
        }
      }
      continue;
    }
    const mm = l.match(/^(\d+)\.\s+(.*)$/);
    if (mm) {
      const block = mm[2];
      const subs: string[] = [];
      let j = i + 1;
      while (j < lines.length && /^\s*([-*]|\d+[a-z]\.)\s/.test(lines[j])) { subs.push(lines[j].trim()); j++; }
      const isSS = /^\*\*(SS\d|Superset|Finisher)/i.test(block);
      const exSubs = subs.filter((s) => !isNote(s));
      // "**Session structure:** Warmup (10) → Power → …" describes the day, not a
      // lift — it used to parse as an exercise called "Session structure:".
      if (isNote(block)) { i = j - 1; continue; }
      if (isSS) {
        // "**Superset 1** (coil + mobile): A 3×12 · B 3×10" — the label's
        // parenthetical carries a "+", which used to be treated as an exercise
        // separator and produced the literal exercise name "mobile): Cable
        // Woodchop" in live sessions (2026-07-26). Strip the label AND its
        // descriptor first, then prefer "·" as the separator when present so a
        // "+" inside a cue can't split a lift in half.
        const inline = block
          .replace(/^\*\*[^*]+\*\*\s*/, "") // "**Superset 1** "
          .replace(/^\([^)]*\)\s*/, "")     // "(coil + mobile)"
          .replace(/^[—:-]\s*/, "");        // leading ":" / "—"
        // Inline pairs may share ONE prescription: "**SS2:** Hammer Curl +
        // Cable Pushdown — 3×12 / 3×12, 60s". Requiring a digit in EVERY part
        // dropped "Hammer Curl" outright, so an exercise Derek programmed never
        // reached the member (found 2026-08-05). Keep a name-only part whenever
        // a sibling carries the shared sets; a true note ("+ lengthened
        // partials") still goes, because isNote catches it.
        const inlineParts = splitLifts(inline).map((s) => s.trim());
        const inlineShared = inlineParts.find((s) => /\d+\s*[×x]\s*\d/.test(s));
        const items = exSubs.length
          ? exSubs
          : inlineParts.filter(
              (s) => s && !isNote(s) && (/\d/.test(s) || (!!inlineShared && looksLikeMovement(s)))
            );

        // When the pair is authored as a HEADER plus shorthand detail bullets
        //   5. **SS1 (antagonist arms):** Single-Arm Preacher Curl + Rolling Tricep Extension
        //      - Preacher 3×10/arm, 75s — strict, full stretch
        //      - Rolling Tri 3×12
        // the header carries Derek's real movement names and the bullets carry
        // his shorthand. We were titling the card from the bullet, so members
        // saw "Preacher" and "Rolling Tri" (reported 2026-08-05 as names being
        // cut short). Only applies when there ARE bullets — the one-line form
        // already has its names in `items`.
        const headerNames = exSubs.length
          ? splitLifts(inline)
              .map((s) => cleanName(s))
              .filter((s) => s.length >= 3 && !/\d+\s*[×x]/.test(s))
          : [];
        const fullName = (short: string, idx: number): string => {
          if (!headerNames.length) return short;
          const hits = headerNames.filter((h) => h.toLowerCase().includes(short.toLowerCase()));
          if (hits.length === 1) return hits[0];
          // Unambiguous positional fallback: same number of names as bullets.
          if (headerNames.length === items.length) return headerNames[idx];
          return short;
        };

        items.forEach((s, idx) => {
          const short = ssItemName(s);
          // A name-only part inherits the pair's shared prescription.
          const target = /\d+\s*[×x]\s*\d/.test(s) ? s : inlineShared ?? s;
          const sr = exSubs.length ? setsReps(target) : pairTarget(items, idx, target);
          ex.push({
            name: fullName(short, idx),
            role: "superset",
            ...sr,
            cue: s.replace(/\*/g, "").trim(),
            prTracked: prIn(s),
          });
        });
      } else {
        // A bold slot label ending in ":" names the SLOT, not the lift —
        // "**Carry:** Suitcase Carry 2×40yd" is a carry, and the exercise is the
        // Suitcase Carry. Taking the bold verbatim produced exercises literally
        // called "Carry:" in live sessions (2026-07-26).
        const afterLabel = stripSlotLabel(block);
        const nm = block.match(/\*\*(.+?)\*\*/);
        const name = afterLabel
          ? cleanName(afterLabel.split(/\d+\s*[×x]/)[0])
          : cleanName(nm ? nm[1] : dashPartsOf(block)[0]);
        const full = block + " " + exSubs.join(" ");
        const pr = prIn(full);
        // A numbered line with NO sets×reps anywhere is authoring prose, not a
        // lift — "1. **Coil pulled into resistance** on every day (woodchop Mon,
        // …)" was rendering to members as an exercise by that name (2026-07-26).
        // Warmup/core/cooldown are matched by title above and never reach here.
        if (/\d+\s*[×x]\s*\d|\d+\s*(?:sec|s|min|yd|m)\b/i.test(full)) {
          ex.push({ name, role: roleOf(full, pr), ...setsReps(full), cue: full.replace(/\*/g, "").replace(/\s+/g, " ").trim(), prTracked: pr });
        }
      }
      i = j - 1;
      continue;
    }
    // Dash-lettered items, bolded or not: "- **A. Med Ball…**", "- A. Primer — …",
    // "- C. **Bench (Seedman)** — 4×8…" (the compact push_optimal W2+ format).
    if (/^-\s+(\*\*)?[A-Z]\.\s/.test(l) || /^-\s+\*\*[A-Z][.\s]/.test(l)) {
      pushItem(l).forEach((e) => ex.push(e));
      continue;
    }
  }
  // Drop junk: empty names, or a sentence that slipped through as a name.
  // A hard 42-character cap used to do the second job, and it also deleted
  // real lifts. "VO2 Benchmark: Cooper 12-Minute Run or Walk" is 43
  // characters, so the whole movement never reached the member, while the
  // same line with a shorter name parsed. Length is not what makes a name
  // prose. A sentence has clause punctuation or the word "the" (the audit's
  // own rule: a movement name never contains "the"). Those still go. A name
  // that is only long does not.
  const cleaned = slots.flatMap((rows, pairSlot) => rows.map(row =>
    row.role === "superset" ? { ...row, pairSlot } : row
  )).filter(
    (e) =>
      e.name &&
      e.name.length >= 2 &&
      !isSentenceName(e.name) &&
      !/\b(today|covers|below|dropped)\b/i.test(e.name) &&
      !/intensity|technique|item \d/i.test(e.name) // technique notes are cues, not exercises
  );
  return { title, exercises: cleaned };
}

/** Does /api/session serve this parse, or fall back to the model?
 * Week 0 and Week 22 are short by design — a Snapshot day, a run/walk day,
 * a fun-movement day — so the 3-lift gate handed every one of them to the
 * model, which then invented a session (Week 22, reported 2026-10-11). Those
 * weeks are served as written or not at all (invariant 1). */
export function servesParsed(parsed: ParsedDay, srcKey: string | null | undefined): boolean {
  if (srcKey === "assessment" || srcKey === "retest") return parsed.exercises.length > 0;
  return liftCount(parsed) >= 3;
}

/** Count of real (loggable) exercises, excluding warmup/core/cooldown and
 * tick-off checklist slots. */
export function liftCount(d: ParsedDay): number {
  return d.exercises.filter((e) => !["warmup", "core", "cooldown", "checklist"].includes(e.role)).length;
}
