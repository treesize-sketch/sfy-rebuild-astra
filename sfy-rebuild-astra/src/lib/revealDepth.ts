export function week0ScoreLine(score: number | null | undefined, onRamp = false): string | null {
  if (typeof score !== "number" || !Number.isFinite(score)) return null;
  const n = Math.round(score);
  if (n < 0 || n > 100) return null;
  // On-ramp members' Week 0 is the Snapshot only: no lift baselines (audit item 23).
  if (onRamp) return `Your Snapshot gave you a Youthspan score of ${n}. Week 22 retests it so you can see it move.`;
  return `Your Snapshot gave you a Youthspan score of ${n}. Week 0 adds your lift baselines so Week 22 can show both moving.`;
}
