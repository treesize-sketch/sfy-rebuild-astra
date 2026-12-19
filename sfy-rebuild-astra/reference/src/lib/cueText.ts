// cueText.ts — turn Derek's authored prescription shorthand into something a
// first-time member can act on. Dependency-free so pure tests can import it.
//
// WHY: the app was showing members the programming spreadsheet instead of
// telling them what to do. The Goblet Squat cue ran to 45 words with five
// undefined terms and never answered the member's only real question ("how
// heavy?"), and the same string was painted across the bottom third of the demo
// video, covering the demonstrator's legs (beta passes 1 and 2, Jul 2026).
//
// The authored text is NOT wrong — it's a coach's shorthand row, correct and
// dense, and it stays available behind a tap. This module decides what a member
// sees FIRST.

/** Internal bookkeeping and coach shorthand that no member should ever read. */
const DROP_PATTERNS: RegExp[] = [
  // Shouting a negative about a concept they don't know. Every phrasing Derek
  // uses, not just the "tracked" one — "light maintenance, NOT PR (shoulder
  // space)" was reaching members verbatim (push W1 Thu, reported 2026-08-06).
  //
  // "Learn, no PR yet." and "Learn/groove, no PR yet." are the whole sentence
  // (Balance Optimal Week 18 Step-Down, Snatch, Walking Lunge). Taking only
  // "no PR" left "Learn, yet." on More detail. Take that sentence. A "yet"
  // that belongs to the coaching ("Heaviest yet. Not PR tracked.") stays,
  // and so does a real instruction in the same clause ("Learn balance, no PR.").
  /(?:^|(?<=[.!?]\s))Learn(?:\/groove)?,\s+not?\s+(?:a\s+)?PR(?:[- ]?tracked|'?d)?(?:\s+yet)?\.?\s*/gi,
  /\bnot?\s+(?:a\s+)?PR(?:[- ]?tracked|'?d)?(?:\s+yet)?\b/gi,
  // "Tier: KB SA swing/snatch → DB snatch / landmine C&P." is an internal
  // swap ladder (Balance Optimal Week 18 SA DB Snatch). A sentence or line
  // that begins with "Tier:" goes entirely. "Time tier:" does not.
  /(?:^\s*|\n\s*|(?<=[.!?·]\s))Tier:\s*[^.\n·]*\.?/g,
  // A parenthetical whose payload is a section reference is a note to Derek.
  // Deleting only the "§21" left "(shoulder space, )" on the member's screen —
  // a dropped clause that reads as a typo. Take the whole bracket.
  /\s*\([^)]*§\d+[a-z]?[^)]*\)/gi,
  // "PR: 8RM baseline", "PR: 10/8RM attempt", AND the lift-name form
  // "PR: SNATCH 8RM/arm" / "PR: HANG CLEAN" / "PR: JUMP LUNGE (BW reps)".
  // The original required a digit immediately after PR:, so the named form
  // leaked onto the card face under Watch video (Marcella, Balance Efficient
  // W2 Mon SA DB Snatch — issue #32). Everything after PR: is Derek's
  // scoring note; the lift already wears a PR tag.
  /\bPR:\s*[^·—.]+/gi,
  // "PR 8RM" without the colon — keep the old digit+RM path for that shape.
  /\bPR\s+[\d]+(?:\s*[\/–-]\s*\d+)*\s*RM[^·—.,]*/gi,
  // Slot labels Derek writes in caps to himself. Not a cue a member can act on.
  // "HEAVY BALLISTIC", "HEAVY BALLISTIC PRIMARY (locked)", "HEAVY BALLISTIC TEST",
  // "HEAVY POWER", "HEAVY POWER (push)".
  /\bHEAVY\s+(?:BALLISTIC|POWER)(?:\s+PRIMARY)?(?:\s+TEST)?\b(?:\s*\([^)]*\))?/gi,
  // "8RM PR", "3RM TEST", and the "(cap)" qualifier that trailed them — leaving
  // a bare "(cap)" behind read as a typo.
  /\b\d+RM (?:PR|TEST|baseline)\b(?:\s*\((?:cap|capped)\))?/gi,
  // Authoring notes italicised in the source markdown: "*(rotates in for
  // Walking Lunge this week)*". cleanName already strips this shape from
  // exercise NAMES; the cue never got the same treatment, so the member was
  // reading Derek's note-to-self, asterisks and all.
  /\*\([^)]*\)\*/g,
  // Leading item letter from the authored list: "B. Bulgarian Split Squat …".
  /^\s*[A-Z]{1,2}\d?\.\s+/,
  /\bPR tracked\b/gi,
  // "PR baseline" / "PR test" — the whole cue on several power slots, so the
  // member's one line of coaching was a note about our scoring (push W1 Thu:
  // Med Ball Rotational Throw read simply "PR baseline"). The lift already
  // wears a PR tag; this says nothing a member can act on.
  /\bPR\s*(?:baseline|test)\b/gi,
  // Authoring marks. The star flags the week's high-rep PR slot for Derek and
  // the tick flags a settled decision; neither means anything to a member, and
  // both survived into the cue as loose glyphs.
  /[★☆✦✓✔]/g,
  /\bBeginner:\s*[^·—]*/gi,            // "Beginner: Goblet Squat" shown ON the goblet squat
  /\bIntermediate:\s*[^·—]*/gi,
  /\bAdvanced:\s*[^·—]*/gi,
  /\brest\s*\d+(?:[–-]\d+)?\s*(?:min|s|sec)[^·—]*/gi, // rest is its own UI element
  /\bLadder \d+\/\d+\b[^·—]*/gi,       // ladder progress has its own line
  /\(\s*W\d+\s*(?:rotation|bicep|arnold)?\s*\)/gi,    // "(W2 rotation)" — authoring note
  /\b§\d+[a-z]?\b/gi,                  // program-audit section refs
];

/**
 * Dropped from the FIRST line only — still shown under "More detail".
 *
 * "optional 10–12RM high-rep PR on final back-off set" is a real instruction
 * (the high-rep PR protocol is part of the program), so it must not be deleted
 * outright the way pure bookkeeping is. But it is an *optional extra* at the end
 * of the last set, and it was crowding out the thing the member needs before
 * their first rep. The earlier \d+RM patterns miss it because words sit between
 * the RM and the PR. Derek's call, 2026-08-04.
 */
const SHORT_ONLY_DROP: RegExp[] = [
  // BRACKETED FIRST, and applied before DROP_PATTERNS — "(last set 15RM PR ✓)".
  // Whichever pattern fires first decides how much comes out, and taking only
  // the inner clause left "(last set )" on the member's first line: reads as a
  // typo, and still says nothing she can act on before her first rep. Take the
  // bracket whole while the "PR" that identifies it is still inside it.
  /\s*\([^)]*\bPR\b[^)]*\)/gi,
  /\b(?:optional\s+)?\d+(?:[–-]\d+)?\s*RM[^·—]*?\bPR\b[^·—]*/gi,

  // ---- week-over-week PROGRAMMING BOOKKEEPING (Derek, 2026-08-09) ----------
  //
  // "still too many words on some of the exercise logs" — Engine W2 Wednesday's
  // core was the example. Its two movements led with "Rep increase (15 → 18)"
  // and "Rep increase (10 → 12)": the member's one visible line of coaching
  // spent on a delta against a week she has to remember, when the new number is
  // already printed on the Set button she is about to tap. These are notes
  // Derek writes to himself while authoring the block, and every one of them
  // survives behind "More detail" — this list only decides what leads.
  //
  // The load half of the same problem ("Same weight as Week 2") is answered
  // properly now by the faint last-time number in the weight box, which tells
  // her what she actually lifted instead of asking her to recall it.

  // "Rep increase (15 → 18)" — whole clause; the target is on the button.
  /\brep\s+(?:increase|decrease|change)\s*\(\s*\d+\s*(?:→|->|to)\s*\d+\s*\)\s*/gi,
  // A bare delta bracket left inside a real instruction: "Reduced reps (5 → 4)
  // and lighter load" keeps its instruction and loses the arithmetic.
  /\s*\(\s*\d+\s*(?:→|->)\s*\d+\s*\)/g,
  // A leading set/round count used as a label: "2 sets — maintenance". The set
  // count is the row of Set buttons directly underneath. Requires the dash
  // immediately after the count, so "2 sets of 5 with 3-second pause" — which
  // carries a real tempo instruction — is untouched.
  /^\s*\d+\s*(?:sets?|rounds?)\b(?:\s+this week)?\s*[—–-]\s*/i,
  // A LEADING comparative against an earlier week, up to the first separator:
  // "Same weight as Week 2 — peak INTERVALS not peak lifting" keeps the half
  // that coaches. Anchored and restricted to four opening words on purpose:
  // "Extend further if Week 1 felt comfortable" and "Lower intensity than Week
  // 1 tempo" are instructions that happen to name a week, and must survive.
  /^\s*(?:same|consistent|no increase|back to)\b[^,—–]*\bweek\s*\d+\b[^,—–]*(?:\s*[,—–]\s*|$)/i,

  // A warm-up ramp ("warm-up 1×10 @50%, 1×6 @70%;") leading the line pushed
  // the working-set effort past the word cap (S11). The ramp is real, so it
  // moves to More detail, where it reads "warm up: 10 light reps, then 6
  // moderate"; the face keeps how hard.
  /^\s*warm[- ]?up:?\s*1\s*[×x]\s*\d+\s*@\s*~?\d+\s*%\s*,\s*1\s*[×x]\s*\d+\s*@\s*~?\d+\s*%\s*[;,]?\s*/i,

  // "Note 9" — a pointer into Derek's own design notes (Balance W3, S20:
  // "(carve-out — Note 9)"). Means nothing on a member's first line; the
  // bracket goes whole, a bare "Note N." goes on its own.
  /\s*\([^)]*\bNote\s+\d+\b[^)]*\)/gi,
  /\bNote\s+\d+\b\.?\s*/gi,
];

/**
 * Effort in plain words — Derek's wording, approved 2026-10-11 (UI wording
 * sweep). Members saw "RPE 7–8" or our earlier one-size "leave 2 reps in the
 * tank" for every effort level. The band is decided by the TOP of the authored
 * range: 6–7 → moderate, 7–8 (and a bare 8) → hard, 9–10 (and 8–9) → close to
 * max. Below 6 is a warm-up or cardio pace, so it just says easy.
 */
export const EFFORT = {
  easy: "easy effort",
  moderate: "moderate, 3 to 4 reps left",
  hard: "hard, stop with 2 or 3 reps left",
  max: "close to your max, 1 or 2 reps left",
} as const;

function effortFor(top: number): string {
  if (top <= 5) return EFFORT.easy;
  if (top <= 7) return EFFORT.moderate;
  if (top <= 8) return EFFORT.hard;
  return EFFORT.max;
}

/** "@ RPE 8–9 (0–1 RIR)" → ", close to your max, 1 or 2 reps left". The "@"
 * goes too: "heaviest 4 per side @ close to your max" doesn't read. */
function plainEffort(s: string): string {
  return s
    .replace(
      /(\s*@\s*)?\bRPE\s*(\d+(?:\.\d)?)(?:\s*[–-]\s*(\d+(?:\.\d)?))?(?:\s*\(\s*[\d–-]+\s*RIR\s*\))?/gi,
      (_m, at: string | undefined, lo: string, hi: string | undefined) =>
        `${at ? ", " : ""}${effortFor(Number(hi ?? lo))}`
    )
    // A bare "N RIR" (reps in reserve), after the RPE form has taken its
    // brackets: "stop at 1 RIR" → "stop at 1 rep left".
    .replace(/\b(\d+)\s*RIR\b/gi, (_m, n: string) => `${n} ${n === "1" ? "rep" : "reps"} left`);
}

/** Jargon → plain English. Only terms a first-timer genuinely can't infer. */
const PLAIN: [RegExp, string][] = [
  // The phrase our own earlier table produced for EVERY bare RPE (mostly 7–8),
  // and it means 2 reps left, which is Derek's "hard" band. Still in saved and
  // Spotter-adjusted days' cues.
  [/\bleave 2 reps in the tank\b/gi, EFFORT.hard],
  // "warm-up 1×10 @50%, 1×6 @70%" — a ramp, as an instruction.
  [/\bwarm[- ]?up:?\s*1\s*[×x]\s*(\d+)\s*@\s*~?\d+\s*%\s*,\s*1\s*[×x]\s*(\d+)\s*@\s*~?\d+\s*%/gi, "warm up: $1 light reps, then $2 moderate"],
  // "4RM/side" → "heaviest 4 per side". After DROP_PATTERNS, so "8RM PR" and
  // "3RM TEST" bookkeeping is already gone.
  // A range ("optional 10–12RM high-rep PR") is left alone: "10–heaviest 12"
  // is worse than the shorthand.
  // "build to a heavy 5RM" already says heavy.
  [/\bheavy\s+(\d+)\s*RM\b/gi, "heavy $1"],
  [/(?<![\d–\/-])\b(\d+)\s*RM\s*\/\s*(side|arm|leg)\b/gi, "heaviest $1 per $2"],
  [/(?<![\d–\/-])\b(\d+)\s*RM\b/gi, "heaviest $1"],
  [/\bstop \d+[–-]\d+ reps shy of failure\b/gi, "stop before you'd fail"],
  [/\bshy of failure\b/gi, "before you'd fail"],
  [/\beccentric\b/gi, "lowering"],
  [/\bconcentric\b/gi, "lifting"],
  [/\bunilateral\b/gi, "single-side"],
  [/\bat parallel\b/gi, "when your thighs are level"],
  [/\bto parallel\b/gi, "until your thighs are level"],
];

/** Fragments that are meaningless or wrong to a member. */
const NONSENSE = [/\bbig chest toward the bar down\b/gi];

/** Delete closing brackets that have no opener. A cue split on a middot that sat
 * INSIDE an authoring note keeps the tail — "*(knee · ME var.)*" left the member
 * reading "… · ME var.)" on the Pin Squat card. */
function dropOrphanBrackets(s: string): string {
  let depth = 0;
  let out = "";
  for (const c of s) {
    if (c === "(") depth++;
    else if (c === ")") {
      if (depth === 0) continue;
      depth--;
    }
    out += c;
  }
  return out;
}

function tidy(s: string): string {
  return dropOrphanBrackets(s)
    // Raw markdown emphasis must never reach a member's screen. UNWRAP rather
    // than delete: "*light maintenance*" is real information about the day, so
    // the asterisks are the bug, not the words. (Authoring notes in the
    // "*(… )*" shape are removed wholesale by DROP_PATTERNS before this runs.)
    .replace(/\*+/g, "")
    .replace(/\s*·\s*·\s*/g, " · ")
    // A dropped clause leaves its punctuation behind: "— **8RM PR; optional…**"
    // became "— ; optional…", which reads as a typo in the member's face.
    // Collapse a separator followed by orphaned punctuation back to one mark,
    // and two adjacent separators down to one.
    .replace(/\s*([·—])\s*[;,.]+\s*/g, " $1 ")
    .replace(/\s*[·—]\s*(?=[·—])/g, " ")
    // A dropped mid-clause leaves "tank, — Explosive" or "tank — . Explosive".
    // Collapse the orphaned comma, then run the separator pass again so a
    // leftover "— ." from "HEAVY BALLISTIC, PR: …" does not reach More detail.
    .replace(/\s*[,;]\s*([·—])\s*/g, " $1 ")
    .replace(/\s*[,;]\s+\./g, ".")
    .replace(/\s*([·—])\s*[;,.]+\s*/g, " $1 ")
    // "/" joins a superset pair's two prescriptions ("3×12 / 3×12, 60s"); once
    // the first half is stripped as a duplicate of the row label, the slash is
    // left leading the line.
    .replace(/^\s*[·—\-,;./]+\s*/, "")
    // Drop an unclosed trailing bracket and whatever fragment follows it
    // ("…light maintenance, ("). Half a note is worse than no note. A dropped
    // clause can leave the opener behind; the parser used to do the same by
    // slicing every cue at 150 characters.
    .replace(/\s*\([^()]*$/, "")
    // A dropped clause can leave slack INSIDE a bracket — "(last set 15RM PR ✓)"
    // becomes "(last set )" once the PR bookkeeping goes. Close the gap, and
    // delete the bracket outright when nothing survived inside it.
    .replace(/\(\s+/g, "(")
    .replace(/[\s,;·—]+\)/g, ")")
    .replace(/\s*\(\s*\)/g, "")
    // Same for a quoted coaching phrase whose contents were dropped: Derek's
    // bench cue rendered as: pause 1–2s at chest, "" · rest 2–2.5 min.
    .replace(/\s*["“”]\s*["“”]/g, "")
    .replace(/\s*\.\s*\.\s*$/, ".")
    .replace(/\s*[·—\-,;]+\s*$/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * The exercise card already shows the movement name as its title and the
 * set×rep scheme on the badge AND on every logging row. A cue that opens by
 * restating both spends the member's first line telling them what they can
 * already see — reported by a member as "incredibly wordy" (2026-08-04).
 *
 * Only the LEADING echo is removed, and only up to the first separator; a cue
 * that mentions the lift mid-sentence ("match your Bench tempo") is untouched.
 * The intensity is deliberately KEPT — "@ ~78%" is the one thing on that line
 * the buttons don't already say, and it answers the member's actual question.
 */
function stripLeadingEcho(s: string, name?: string): string {
  let out = s;
  const flat = (t: string) =>
    t.toLowerCase().replace(/\(.*?\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
  const n = name ? flat(name) : "";

  /** Length of the leading segment when it is just an echo of the name, else 0. */
  const echoLen = (t: string): number => {
    const m = t.match(/^([^—·]{1,60})[—·]\s*/);
    if (!m) return 0;
    const head = flat(m[1]);
    // Either containing the other counts as an echo: the cue may be more
    // specific than the title ("Med Ball Rotational Throw" under "Rotational
    // Throw") or less ("Bench (Seedman)" under "Bench").
    if (!head || !(head.includes(n) || n.includes(head))) return 0;
    // …but only when the head is essentially just the name. Two spare words is
    // a qualifier; more than that is a real instruction that happens to start
    // with the movement, and deleting it would cost the member the cue.
    const words = new Set(n.split(" "));
    const extra = head.split(" ").filter((w) => w && !words.has(w));
    return extra.length <= 2 ? m[0].length : 0;
  };

  if (n) {
    const direct = echoLen(out);
    if (direct) {
      out = out.slice(direct);
    } else {
      // The echo often hides behind a SECTION label: "Heavy Power — Med Ball
      // Rotational Throw — 3×6/side …". The card already prints the role
      // ("Power", "Strength", "Accessory") under the title, so the label is a
      // second thing the member is being told twice. Look past exactly one
      // short, digit-free label — and only when an echo actually follows, so a
      // real opening clause is never sacrificed.
      const lead = out.match(/^([^—·]{1,40})[—·]\s*/);
      if (lead && !/\d/.test(lead[1]) && flat(lead[1]).split(" ").length <= 3) {
        const rest = out.slice(lead[0].length);
        const after = echoLen(rest);
        if (after) out = rest.slice(after);
      }
    }

    // Third shape, used throughout the DRIVE block: the name runs straight into
    // the prescription with NO separator at all — "Back Squat 4×6 @ ~72%",
    // "Preacher 3×10/arm, 75s". Neither rule above fires (both need a — or ·),
    // so the title was being repeated on the line beneath itself. Match the
    // text before the first sets token against the name.
    const upto = out.match(/^([^—·]{1,60}?)(?=\d+\s*[×x]\s*\d)/);
    if (upto && upto[1].trim()) {
      const head = flat(upto[1]);
      const words = new Set(n.split(" "));
      const extra = head.split(" ").filter((w) => w && !words.has(w));
      // Shorthand counts: the card may be titled "Single-Arm Preacher Curl"
      // while the cue opens with Derek's "Preacher".
      if (head && (head.includes(n) || n.includes(head)) && extra.length <= 2) {
        out = out.slice(upto[1].length);
      }
    }
  }
  // "4×8 @ ~78%" → "~78%"; "3×6 each side" → "each side". The scheme is on the
  // badge and on every logging row; the intensity is not.
  //
  // The "/leg" tail is part of the scheme and MUST come off with it: the row
  // label is built from repsText and already reads "×8/leg", and leaving it
  // behind stranded the cue as "/leg @ leave 2 reps in the tank" — reported as
  // nonsense text on Bulgarian Split Squat (push W2, 2026-08-04).
  // The unit comes off WITH the number: "3×40yd/side" must not leave "yd/side"
  // stranded at the front of the cue (drive block Suitcase Carry, 2026-08-05).
  out = out.replace(
    /^\s*\d+\s*[×x]\s*\d+(?:\s*[–-]\s*\d+)?\s*(?:yd|yds|m|s|sec|min)?(?:\s*\/\s*(?:leg|side|arm|ea|each(?:\s+side)?))?\s*(?:@\s*)?/i,
    ""
  );
  return out;
}

/**
 * The one line a member reads first: what to do, in their language.
 * Returns "" when nothing useful survives — callers should then show nothing
 * rather than an empty label.
 */
export function shortCue(cue: string, opts?: { maxWords?: number; exerciseName?: string }): string {
  const max = opts?.maxWords ?? 14;
  let s = cue || "";
  for (const p of NONSENSE) s = s.replace(p, "");
  // SHORT_ONLY first — see the note on that list; DROP_PATTERNS would otherwise
  // strip the "15RM PR" that identifies the bracket and orphan its remains.
  for (const p of SHORT_ONLY_DROP) s = s.replace(p, "");
  for (const p of DROP_PATTERNS) s = s.replace(p, "");
  s = plainEffort(s);
  for (const [p, to] of PLAIN) s = s.replace(p, to);
  s = tidy(s);
  s = tidy(stripLeadingEcho(s, opts?.exerciseName));
  if (!s) return "";

  // Keep the first one or two instructional clauses — the doing part — and drop
  // the trailing conditionals ("Bulgarian split squat if a single DB runs
  // light") that name lifts the member isn't doing today.
  const clauses = s.split(/\s*·\s*/).map(tidy).filter(Boolean);
  const kept: string[] = [];
  let words = 0;
  for (const c of clauses) {
    const n = c.split(/\s+/).length;
    if (kept.length && words + n > max) break;
    kept.push(c);
    words += n;
    if (words >= max) break;
  }
  let out = kept.join(" · ");

  // Hard word cap — a cue that runs long is a cue nobody finishes reading.
  // Cut at a dash boundary when one lands near the cap, so the plain effort
  // phrase ("close to your max, 1 or 2 reps left") is never sliced mid-sentence;
  // the rest is still under More detail.
  const w = out.split(/\s+/);
  if (w.length > max + 4) {
    const parts = out.split(/\s+—\s+/);
    let head = "";
    for (const p of parts) {
      const next = head ? `${head} — ${p}` : p;
      if (next.split(/\s+/).length > max + 2) break;
      head = next;
    }
    out = head || w.slice(0, max).join(" ") + "…";
  }
  out = tidy(out);

  // A cue that says nothing but the exercise's own name is noise. Happens on
  // the name-only half of a shared-prescription pair ("Hammer Curl + Cable
  // Pushdown — 3×12 / 3×12"), where the part IS just the name.
  if (opts?.exerciseName) {
    const f = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (f(out) === f(opts.exerciseName)) return "";
  }
  return out;
}

/** Everything the authored cue said, cleaned of pure bookkeeping but otherwise
 * intact — for the "more" tap, where detail is welcome. */
export function fullCue(cue: string): string {
  let s = cue || "";
  for (const p of NONSENSE) s = s.replace(p, "");
  for (const p of DROP_PATTERNS) s = s.replace(p, "");
  s = plainEffort(s);
  for (const [p, to] of PLAIN) s = s.replace(p, to);
  return tidy(s);
}

/** "3 sets of 8" — the prescription as a sentence, not a formula. Members read
 * "3×8" as a spreadsheet cell; per-side work needs saying out loud. */
export function setsLine(sets: number, reps: number | string, perSide?: boolean): string {
  const r = typeof reps === "number" ? String(reps) : reps;
  if (!sets || !r) return "";
  return `${sets} ${sets === 1 ? "set" : "sets"} of ${r}${perSide ? " each side" : ""}`;
}
