import type { Segment } from "./engineSession";

// Classic checklists carry zero when the author hasn't timed the routine.
export const DEFAULT_WARMUP_MINUTES = 10;
export function checklistMinutes(s:Extract<Segment,{kind:"checklist"}>) {
  return s.durationMin === 0 && (s.id === "warmup" || /warm/i.test(s.title))
    ? DEFAULT_WARMUP_MINUTES : s.durationMin;
}
