// extraDetailCues.ts — what "More detail" may show on an exercise card.
//
// Issue #62 (Marcella, 390px, Balance Efficient W2 Mon SA DB Snatch): Hide
// detail opened a bullet that restated the card face —
//   "SA DB Snatch — 3×6/arm @ leave 2 reps in the tank — Explosive, catch locked out."
// Title, 6/arm, and the face cue were already on the card. More detail must
// not restate name + sets/reps + the same face cue. Hide the toggle when
// nothing extra remains; otherwise show only the leftover (author notes,
// optional high-rep protocol, clauses shortCue dropped from the lead).

import { shortCue, fullCue } from "@/lib/cueText";

function flatten(s: string): string {
  return (s || "")
    .toLowerCase()
    .replace(/[×x]/g, "x")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Drop a leading name echo and the set×rep scheme so we can compare to the face. */
function stripCardEcho(s: string, name: string): string {
  let out = (s || "").trim();
  const n = flatten(name);
  if (n) {
    const lead = out.match(/^([^—·]{1,80})[—·]\s*/);
    if (lead) {
      const head = flatten(lead[1]);
      const extra = head.split(" ").filter((w) => w && !n.split(" ").includes(w));
      if (head && (head.includes(n) || n.includes(head)) && extra.length <= 2) {
        out = out.slice(lead[0].length);
      }
    }
    const upto = out.match(/^([^—·]{1,80}?)(?=\d+\s*[×x]\s*\d)/);
    if (upto && upto[1].trim()) {
      const head = flatten(upto[1]);
      const extra = head.split(" ").filter((w) => w && !n.split(" ").includes(w));
      if (head && (head.includes(n) || n.includes(head)) && extra.length <= 2) {
        out = out.slice(upto[1].length);
      }
    }
  }
  out = out.replace(
    /^\s*\d+\s*[×x]\s*\d+(?:\s*[–-]\s*\d+)?\s*(?:yd|yds|m|s|sec|min)?(?:\s*\/\s*(?:leg|side|arm|ea|each(?:\s+side)?))?\s*(?:@\s*)?/i,
    ""
  );
  return out.replace(/^\s*[—·,;./]+\s*/, "").replace(/\s*[—·,;]+\s*$/, "").trim();
}

/** Clauses of leftover that the face does not already say. */
function leftoverBeyondFace(leftover: string, face: string): string {
  const faceFlat = flatten(face);
  const leftFlat = flatten(leftover);
  if (!leftFlat) return "";
  if (faceFlat && (leftFlat === faceFlat || faceFlat.includes(leftFlat))) return "";

  const clauses = leftover.split(/\s*[—·]\s*/).map((c) => c.trim()).filter(Boolean);
  const extra = clauses.filter((c) => {
    const cf = flatten(c);
    if (!cf) return false;
    if (faceFlat && (faceFlat.includes(cf) || cf === faceFlat)) return false;
    return true;
  });
  return extra.join(" — ").trim();
}

/**
 * Extra lines for the More detail list. Empty → hide the toggle.
 * Face is shortCue of the first cue — the line already printed on the card.
 */
export function extraDetailCues(
  cues: string[],
  opts: { exerciseName: string }
): string[] {
  const face = cues.length ? shortCue(cues[0], { exerciseName: opts.exerciseName }) : "";
  return cues
    .map((c) => leftoverBeyondFace(stripCardEcho(fullCue(c), opts.exerciseName), face))
    .filter(Boolean);
}
