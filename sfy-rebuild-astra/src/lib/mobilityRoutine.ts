import instructions from "./mobilityInstructions.json";

// mobilityRoutine.ts — Derek's standard studio mobility routine, the SAME on
// every training day (his rule, Jul 17): after a brief cardio warm-up, work
// head to toe so it's easy to remember, then move to the floor.
//
// Each section maps to its own short clip cut from Derek's full studio video
// (public/demos/mobility/<slug>.mp4) so nobody has to sit through the full
// 5 minutes — tap a section name to watch just that piece.

export interface MobilitySection {
  slug: string;
  label: string;
  videoUrl: string;
}

const url = (slug: string) => `/demos/mobility/${slug}.mp4`;

export const MOBILITY_SECTIONS: MobilitySection[] = [
  { slug: "neck", label: "Neck mobility", videoUrl: url("neck") },
  { slug: "shoulder-wrist", label: "Shoulder & wrist mobility", videoUrl: url("shoulder-wrist") },
  { slug: "hip-knee", label: "Hip & knee mobility", videoUrl: url("hip-knee") },
  { slug: "ankle", label: "Ankle mobility", videoUrl: url("ankle") },
  { slug: "cat-cow", label: "Cat/Cow — spine & scapula", videoUrl: url("cat-cow") },
  { slug: "shin-box", label: "Shin box — hip rotation", videoUrl: url("shin-box") },
  { slug: "fish-eyed-baby", label: "Fish-Eyed Baby — thoracic rotation", videoUrl: url("fish-eyed-baby") },
];

/**
 * Standard warm-up checklist: the day's brief cardio (kept from the authored
 * session when it specifies one) + the standard head-to-toe mobility sections.
 */
export function standardWarmupItems(cardioLabel?: string): { label: string; done: boolean; videoUrl?: string; note?: string }[] {
  return [
    { label: cardioLabel || "Easy cardio — 3–5 min (bike, row, or jog)", done: false },
    ...MOBILITY_SECTIONS.map((s) => ({
      label: s.label, done: false, videoUrl: s.videoUrl,
      note: "Follow the guided clip once. " + instructions[s.slug as keyof typeof instructions],
    })),
  ];
}

/**
 * Pull the cardio portion out of an authored warm-up cue like
 * "10 min: bike/row, band pull-aparts, scap push-ups, …" → "Easy cardio — 10 min: bike/row".
 * Everything after the cardio phrase is the OLD mobility list, which the
 * standard routine replaces.
 */
export function cardioFromWarmupCue(cue: string): string | undefined {
  if (!cue) return undefined;
  const m = cue.match(/^\s*~?(\d+(?:\s*[-–]\s*\d+)?\s*min[^,;.·]*)/i);
  if (!m) return undefined;
  return `Easy cardio — ${m[1].trim()}`;
}
