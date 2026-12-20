import type { Segment } from "./engineSession";

export function finishAll(segments:Segment[]) {
  const next = structuredClone(segments);
  for (const s of next) {
    if (s.kind === "checklist") s.items.forEach(item => { item.done = true; });
    else if (s.kind === "interval") s.completed = true;
    else for (const row of s.kind === "superset" ? [s.a,s.b] : s.exercises)
      for (const set of row.sets) set.completed = true;
  }
  return next;
}
