// dashFree.ts: render-time copy guard for member-facing text that can carry an
// em dash we do not author in app code: Derek's program headings and cues
// (BLOCK_SOURCES, never edited here), cue joiners, and Spotter's generated
// notes. The source text is left alone; only what the member reads changes.
//
// Ranges keep their en dash (1 to 2s written with U+2013). Only an em dash
// (U+2014), or an en dash with a space on both sides (used as a dash), is
// replaced, except a spaced dash between two numbers, which stays as written.

const DASH_AS_SEPARATOR = /\s*\u2014\s*|\s+\u2013\s+/g;

/** The day heading "Monday", em dash, "Lower Body" becomes "Monday: Lower Body".
 * A second dash becomes a comma. */
export function dashFreeTitle(title: string): string {
  if (!title) return title;
  let n = 0;
  return title
    .replace(DASH_AS_SEPARATOR, () => (n++ === 0 ? ": " : ", "))
    .replace(/^[:,]\s*|[:,]\s*$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// Numbers. Only an unspaced em dash between two numbers is a range and reads
// "to" ("8\u201410" reads "8 to 10", "5%\u201410%" reads "5% to 10%"). A
// spaced dash, em or en, between two numbers ("You scored 62 \u2013 8 points
// up") is left exactly as written, because "to" would change the meaning. An
// unspaced en-dash range ("1\u20132s") keeps its en dash, as above.
const RANGE_EM = /(\d%?)\u2014(?=\d)/g;
const NUM_SPACED_DASH = /(\d%?)(\s+[\u2013\u2014]\s*|[\u2013\u2014]\s+)(?=\d)/g;
const KEPT = "\uE000";
// A pair of dashes around an aside in one sentence, where the sentence
// carries on after it in lower case or a digit. The aside has no sentence
// punctuation or third dash; a bracketed note inside it is fine.
const DASH_PAIR =
  /([^\s.!?;:,\u2014])\s*\u2014\s*((?:[^.!?;:()\u2014]|\([^()]*\)){1,60}?)\s*\u2014\s*(?=[a-z0-9])/g;
// Words that make the text between two dashes a clause of its own ("balance
// is the gap", "you want to stop") rather than an aside ("62", "the weakest
// marker").
const CLAUSE_WORD =
  /\b(?:is|are|was|were|am|be|been|isn't|aren't|wasn't|weren't|has|have|had|hasn't|haven't|do|does|did|don't|doesn't|didn't|will|won't|would|wouldn't|can|can't|could|couldn't|should|shouldn't|must|might|may|i|you|we|they|he|she|it|i'm|you're|we're|they're|it's|that's|there's|here's|let's)\b/i;

/**
 * A short aside reads well between commas ("Your score, 62, puts you ahead").
 * It starts with a lower-case letter or a digit, runs to six words or fewer
 * (a bracketed note does not count), has no comma of its own and is not a
 * clause. Anything else between two dashes is treated as two sentence breaks,
 * which keeps Derek's dense prescription rows grouped the way main shows them.
 */
function isShortAside(aside: string): boolean {
  const bare = aside.replace(/\([^()]*\)/g, " ").trim();
  if (!/^[a-z0-9]/.test(aside.trim())) return false;
  if (!bare || bare.includes(",")) return false;
  if (bare.split(/\s+/).length > 6) return false;
  return !CLAUSE_WORD.test(bare.replace(/\u2019/g, "'"));
}

/**
 * Prose and cue lines. A dash that only joins a bracketed note is dropped
 * ("leave 2 reps in the tank (Foundation: box jump for height)"). A pair of
 * dashes around a short aside becomes a pair of commas ("Your score, 62, puts
 * you ahead"), and an unspaced em dash between numbers becomes "to" ("8 to
 * 10"). A spaced dash between numbers stays as written. Any other dash
 * between clauses becomes a sentence break ("Match effort, not the number.
 * Expect higher reps"). A dash after other punctuation or at either end is
 * dropped.
 */
export function dashFreeText(text: string): string {
  if (!text) return text;
  const kept: string[] = [];
  return text
    .replace(NUM_SPACED_DASH, (_m, n: string, dash: string) => {
      kept.push(dash);
      return n + KEPT;
    })
    .replace(RANGE_EM, "$1 to ")
    .replace(/\s+\u2013\s+/g, " \u2014 ")
    .replace(/\s*\u2014\s*(?=[([])/g, " ")
    // Inside a bracketed note the dash joins two short clauses, so a
    // semicolon reads better than a sentence break: "(W1 tricep; fly runs W2/W4)".
    .replace(/\(([^()]*?\S)\s*\u2014\s*(?=[^()]*\))/g, "($1; ")
    .replace(DASH_PAIR, (m, before: string, aside: string) => (isShortAside(aside) ? `${before}, ${aside}, ` : m))
    .replace(/^\s*\u2014\s*|\s*\u2014\s*$/g, "")
    .replace(/([.:;,!?])\s*\u2014\s*/g, "$1 ")
    .replace(/\s*\u2014\s*(\S)/g, (_m, c: string) => `. ${c.toUpperCase()}`)
    .replace(/\s{2,}/g, " ")
    .trim()
    .replace(/\uE000/g, () => kept.shift() ?? "");
}

// ---------------------------------------------------------------------------
// Day titles. One helper for every screen that shows a day heading (Today's
// NEXT UP card and the Workout tab day list), so they match.
// Derek's headings stay as authored in BLOCK_SOURCES; only the display changes.
// ---------------------------------------------------------------------------

const WEEKDAY = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i;
const titleWord = (w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();

// Em dash, en dash or hyphen used as a separator (spaced). Unspaced hyphens
// ("Bench-led", "30-20-10") and unspaced en-dash ranges are left alone.
const SEPARATOR = /\s*\u2014\s*|\s+[\u2013-]\s+/;
const DURATION_DOT = /\s*\u00b7\s*~?\s*\d+\s*min\b(?:\s*\([^)]*\))?/gi;
const DURATION_PAREN = /\s*\(\s*~?\s*\d+\s*min\s*\)/gi;

/** The session length the heading carries ("44 min", "~58 min"), if any. */
export function dayDuration(raw: string): string | null {
  if (!raw) return null;
  const m = raw.match(/\u00b7\s*(~?)\s*(\d+)\s*min\b/i) ?? raw.match(/\(\s*(~?)\s*(\d+)\s*min\s*\)/i);
  return m ? `${m[1]}${m[2]} min` : null;
}

/**
 * Display form of a day heading:
 * "Monday \u2014 Full Body A: Deadlift Emphasis \u00b7 44 min" becomes
 * "Monday: Full Body A, Deadlift Emphasis". Drops the "Session A" prefix, the
 * minutes, markdown asterisks, arrows and pipes; the first separator becomes a
 * colon and any later one a comma.
 */
export function dayTitleForDisplay(raw: string): string {
  if (!raw) return raw;
  let t = raw.replace(/\*+/g, "").replace(/^#+\s*/, "").replace(/\s+/g, " ").trim();

  // SESSION 3 (Friday), dash, "Day 3: Benchmark + Your Plan" -> Friday: Benchmark + Your Plan
  const intro = t.match(/^session\s+\w+\s*\(\s*([A-Za-z]+)\s*\)\s*(?:\u2014|\u2013|-|:)\s*(.*)$/i);
  if (intro && WEEKDAY.test(intro[1])) {
    const rest = intro[2].replace(/^["\u201c]|["\u201d]$/g, "").replace(/^day\s+\d+\s*:\s*/i, "");
    t = `${titleWord(intro[1])} \u2014 ${rest}`;
  }
  // WEEK 18, dash, MONDAY (PR: ...) -> Monday (PR: ...)
  const week = t.match(/^week\s+\d+\s*(?:\u2014|\u2013|-|:)\s*([A-Za-z]+)\b(.*)$/i);
  if (week && WEEKDAY.test(week[1])) t = `${titleWord(week[1])}${week[2]}`;

  // "Session A" prefix, on its own or after the weekday.
  t = t.replace(/^session\s+[A-Za-z0-9]+\s*(?:\u2014|\u2013|-|:|\u00b7)\s*/i, "");
  const day = t.match(/^([A-Za-z]+)\s*(?:\u2014|\s[\u2013-]\s)\s*session\s+[A-Za-z0-9]+\s*(?:\u2014|\u2013|-|:|\u00b7)\s*/i);
  if (day && WEEKDAY.test(day[1])) t = `${day[1]} \u2014 ${t.slice(day[0].length)}`;

  t = t
    .replace(DURATION_DOT, "")
    .replace(DURATION_PAREN, "")
    .replace(/\s+(build|optimal|efficient)\s*$/i, "")
    .replace(/\s*\u00b7\s*\(/g, " (")
    .replace(/\s*\u2192\s*into\b/gi, ", into")
    .replace(/\s*\u2192\s*/g, " to ")
    .replace(/\s*\|\s*/g, ", ")
    // "PR: Walking Lunge (peak)" -> "Walking Lunge PR (peak)", so the heading
    // never stacks two colons.
    .replace(/\bPR:\s*([^(),:\u2014]+?)(?=\s*[(),]|\s*\u2014|\s+[\u2013-]\s|$)/g, "$1 PR");

  // Separators: inside brackets a comma; at the top level the first is a
  // colon and later ones commas. Then any second top-level colon becomes a comma.
  let out = "";
  let depth = 0;
  let topSeps = 0;
  let i = 0;
  while (i < t.length) {
    const ch = t[i];
    if (ch === "(") depth++;
    if (ch === ")") depth = Math.max(0, depth - 1);
    const m = t.slice(i).match(new RegExp(`^(?:${SEPARATOR.source})`));
    if (m && m[0].length) {
      out += depth > 0 ? ", " : topSeps++ === 0 ? ": " : ", ";
      i += m[0].length;
      continue;
    }
    if (ch === ":" && depth === 0) {
      out += topSeps++ === 0 ? ":" : ",";
      i++;
      continue;
    }
    out += ch;
    i++;
  }

  return out
    .replace(/\)\s*\(/g, ", ")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/\s+([,:])/g, "$1")
    .replace(/,\s*,/g, ",")
    .replace(/^[:,\s]+|[:,\s\u00b7]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

const LEADING_WEEKDAY = /^(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;

/**
 * Today's NEXT UP title with the weekday the Workout tab day list shows.
 * Engine sessions are titled "Session A", dash, "Total Body + ..." with no
 * weekday, while the day list labels the same day "Monday: Total Body + ...".
 * `title` is the display title; `dayLabel` is the day list's raw label. When
 * the title already starts with a weekday, or the label has none, the title
 * is returned unchanged.
 */
export function withDayListWeekday(title: string, dayLabel?: string | null): string {
  if (!title || LEADING_WEEKDAY.test(title) || !dayLabel) return title;
  const day = dayTitleForDisplay(dayLabel).match(LEADING_WEEKDAY);
  if (!day) return title;
  return dayTitleForDisplay(`${titleWord(day[1])} \u2014 ${title}`);
}

/**
 * Warmup checklist rows. The stored label stays as built (it is the done-state
 * key and other code matches it); the row reads "Cat/Cow: spine & scapula" and
 * "Easy cardio: 3 to 5 min (bike, row, or jog)". Never used for the cooldown.
 */
export function warmupItemLabel(label: string): string {
  if (!label) return label;
  let seps = 0;
  return label
    .replace(/(\d+)\s*\u2013\s*(\d+)/g, "$1 to $2")
    .replace(/(\d+)\s+-\s+(\d+)/g, "$1 to $2")
    .replace(/\s*\u2014\s*|\s+\u2013\s+|\s+-\s+|\s*:\s+/g, () => (seps++ === 0 ? ": " : ", "))
    .replace(/\s{2,}/g, " ")
    .trim();
}
