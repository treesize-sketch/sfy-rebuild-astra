// cooldownRoutine.ts — turn an authored cooldown line into checklist items a
// member can actually do: one row per movement, each with a prescription, a
// plain-English description, and a demo clip where one exists.
//
// WHY: the cooldown was the last un-fixed corner of the session. Every other
// part of the day had been through the "say it in the member's language" pass,
// while the cooldown was still shipped as ONE opaque checklist row holding the
// authored string verbatim — "dead hang, dynamic lat/pec flossing, breathing".
// Derek, 2026-08-06: "The cooldown doesn't make sense to our audience (I don't
// even know what lat/pec flossing is) and it has no description or
// demonstration, plus the dead hang and breathing have no prescription other
// than their names."
//
// Three failures in one line, so three fixes here:
//   1. SPLIT   — each movement becomes its own tickable row.
//   2. PRESCRIBE — a movement with no authored duration gets Derek's standard
//      one, rather than a bare noun. His call for the passive holds is 60s,
//      "accumulated or continuous".
//   3. EXPLAIN — every movement in the curated table carries a description, and
//      a demo clip when Derek has filmed one.
//
// Dependency-free apart from the demo lookup, so pure tests can import it.

import { findDemoUrl } from "./exerciseVideos";

export interface CooldownItem {
  label: string;
  /** Plain-English "how" — shown under the label, never behind a tap. */
  note?: string;
  videoUrl?: string;
}

/**
 * Derek's cooldown movements. The `target` is the DEFAULT prescription, used
 * only when the authored line doesn't state one — an authored "2×30s" always
 * wins, because that is programming and this table is not.
 */
const MOVES: { match: RegExp; label: string; target: string; note: string; videoUrl?: string }[] = [
  {
    match: /dead\s*-?\s*hang/,
    label: "Dead Hang",
    target: "60s",
    note: "Hang from a bar with straight arms and let your shoulders relax. Can be accumulated or continuous — a few short hangs adding up to a minute counts.",
  },
  {
    // The cooldown dead hang for members with no bar (Derek, 2026-10-03):
    // equipmentTier writes it into the cooldown line in place of the hang, so
    // the checklist row says what to do instead of "Hang from a bar".
    match: /door\s*(?:way|frame)\s*(?:lat\s*)?stretch/,
    label: "Doorway Lat Stretch",
    target: "60s",
    note: "Hold a door frame at shoulder height, sit your hips back, and let your lats lengthen. In one hold or a few short ones that add up to a minute.",
  },
  {
    // "Hold" is optional: balance and drive author the same movement as plain
    // "Deep squat 60s", which fell through to the unknown-movement path and so
    // shipped without its description.
    match: /(?:deep|passive|full|bottom)[\s-]*(?:depth\s*)?squat(?:\s*hold)?|squat\s*hold/,
    label: "Deep Squat Hold",
    target: "60s",
    note: "Sit all the way down into the bottom of a squat, heels flat, and relax there. Hold a doorframe or post if you need the balance. Accumulated or continuous.",
  },
  {
    match: /box\s*breathing|90\s*:\s*90\s*breathing|\bbreathing\b|\bbreathe\b/,
    label: "Box Breathing",
    target: "4 rounds",
    note: "In through the nose for 4 counts, hold 4, out for 4, hold 4 — that's one round. Shoulders down, jaw loose.",
  },
  {
    match: /cat\s*[-/]?\s*cow/,
    label: "Cat/Cow",
    target: "8 slow reps",
    note: "On all fours: round your back up toward the ceiling, then let it sag as you look up. Move with your breath, no rushing.",
    videoUrl: "/demos/mobility/cat-cow.mp4",
  },
  {
    match: /leg\s*swing/,
    label: "Leg Swings",
    target: "10 each way, each leg",
    note: "Hold something steady and swing one leg front-to-back, then side-to-side. Loose and relaxed — this is not a stretch you push into.",
    videoUrl: "/demos/mobility/hip-knee.mp4",
  },
  {
    match: /hip\s*cars|controlled\s*articular/,
    label: "Hip Circles",
    target: "5 each direction, each leg",
    note: "Stand tall, lift one knee up, and draw the biggest slow circle you can with it. Keep the rest of your body still.",
    videoUrl: "/demos/mobility/hip-knee.mp4",
  },
  {
    match: /hip\s*flow|hip\s*open/,
    label: "Hip Flow",
    target: "60s",
    note: "Move gently in and out of a deep squat, a lunge, and a 90/90 sit. Keep moving rather than holding any one position.",
    videoUrl: "/demos/mobility/hip-knee.mp4",
  },
];

/**
 * Derek's standard passive holds — the two movements he sanctions as static in
 * an otherwise-dynamic cooldown, at the dose he set on 2026-08-06.
 *
 * Used when a day authors the cooldown as a bare SLOT LABEL with no movements
 * under it: nine balance/efficient days are written "**F. Holds (2 min)**" and
 * nothing else, so the member's cooldown row read "Holds () — 2 min". The same
 * file spells the intended content out on its other days ("Deep squat 60s ·
 * Dead hang 60s"), which is what this reproduces — not an invention.
 */
const STANDARD_HOLDS = ["Deep Squat Hold 60s", "Dead Hang 60s"];

/**
 * The cooldown text a bare slot label stands for: "Holds (2 min)" is Derek's
 * standard holds, written out. Anything else comes back unchanged. Lets the
 * equipment swap see (and replace) the dead hang those days carry.
 */
export function expandCooldownCue(cue: string): string {
  return isBareSlotLabel(cue || "") ? STANDARD_HOLDS.join(" · ") : cue;
}

/** A cue that names a SLOT rather than any movement — "Holds (2 min)". */
function isBareSlotLabel(cue: string): boolean {
  const bare = cue
    .replace(/\([^)]*\)/g, " ")
    .replace(/\d+\s*[×x]\s*\d+\s*(?:s|sec|min)?/gi, " ")
    .replace(/\b\d+(?:[–-]\d+)?\s*(?:s|sec|min)\b/gi, " ")
    .replace(/[^a-z\s]/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  return /^(holds?|passive holds?|cool ?-?downs?|finish|stretch(ing)?|dynamic)?$/.test(bare);
}

/** A prescription already stated on the chunk: "2×30s", "60s", "3 min". */
function authoredTarget(chunk: string): string {
  // "Box Breathing 8 rounds": a dose in rounds is still an authored dose, and
  // it must beat the table's "4 rounds" default (invariant 18).
  const rounds = chunk.match(/\b(\d+)\s*rounds?\b/i);
  if (rounds) return `${rounds[1]} rounds`;
  const sets = chunk.match(/(\d+)\s*[×x]\s*(\d+\s*(?:s|sec|min)?)/i);
  if (sets) return `${sets[1]} × ${sets[2].replace(/\s+/g, "").replace(/sec/i, "s")}`;
  const one = chunk.match(/\b(\d+(?:[–-]\d+)?)\s*(s|sec|min)\b/i);
  if (one) return `${one[1]}${one[2].toLowerCase().startsWith("m") ? " min" : "s"}`;
  return "";
}

/** Split on ",", "+" and "·" that sit OUTSIDE a parenthetical — the authored
 *  notes carry all three ("Box Breathing 4×4 (in 4, hold 4, out 4, hold 4)"). */
function chunksOf(cue: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let buf = "";
  for (const ch of cue) {
    if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (depth === 0 && (ch === "," || ch === "+" || ch === "·")) {
      out.push(buf);
      buf = "";
      continue;
    }
    buf += ch;
  }
  out.push(buf);
  return out.map((c) => c.replace(/\*/g, "").trim()).filter(Boolean);
}

/** Title Case for an authored movement we have no curated entry for, so an
 *  unknown movement still reads as a name and not as a fragment of prose. */
function titleCase(s: string): string {
  return s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

/**
 * Authored cooldown cue → one checklist item per movement.
 *
 * A movement we don't have an entry for keeps its authored wording and simply
 * gets its own row — better than being glued to its neighbours, and honest
 * about the fact that we have nothing to add. Returns [] for an empty cue so
 * the caller can fall back.
 */
export function cooldownItems(cue: string): CooldownItem[] {
  const items: CooldownItem[] = [];
  const chunks = isBareSlotLabel(cue || "") ? STANDARD_HOLDS : chunksOf(cue || "");
  for (const chunk of chunks) {
    const flat = chunk.toLowerCase();
    // The authored line often prefixes "dynamic" as a style note, not a name.
    const bare = flat.replace(/\b(dynamic|passive|static|light|easy)\b/g, " ").replace(/\s+/g, " ").trim();
    if (!bare) continue;
    const move = MOVES.find((m) => m.match.test(flat));
    const target = authoredTarget(chunk);
    if (move) {
      // An explicit clip wins (the mobility cuts); otherwise look the movement
      // up under its own name. It is looked up by the CURATED label, never by
      // the authored text, so a cooldown row can only ever show a clip of
      // itself — the deep squat hold briefly borrowed the barbell full-squat
      // clip on the theory that it's the same bottom position, and Derek killed
      // it: a member shown a loaded barbell under "Deep Squat Hold" learns the
      // wrong movement. A missing demo is a gap; a wrong demo is a defect.
      const demo = move.videoUrl ?? findDemoUrl(move.label);
      items.push({
        label: `${move.label} — ${target || move.target}`,
        note: move.note,
        ...(demo ? { videoUrl: demo } : {}),
      });
      continue;
    }
    // Unknown movement: strip any prescription off the name so the row reads
    // "Name — 30s" like the curated ones, and look for a demo by name anyway.
    const name = chunk
      .replace(/\d+\s*[×x]\s*\d+\s*(?:s|sec|min)?/gi, "")
      .replace(/\b\d+(?:[–-]\d+)?\s*(?:s|sec|min)\b/gi, "")
      .replace(/\s{2,}/g, " ")
      .replace(/^[\s,·+-]+|[\s,·+-]+$/g, "")
      .trim();
    if (!name) continue;
    const demo = findDemoUrl(name);
    items.push({
      label: target ? `${titleCase(name)} — ${target}` : titleCase(name),
      ...(demo ? { videoUrl: demo } : {}),
    });
  }
  return items;
}
