// Independent fixture coordinates for the classic audit, including Week 0
// for the assessment boundary case. No runtime track selection here.
export const firstWeek = { push: 1, pull: 5, drive: 14, balance: 18 } as const;
export type Tier = "efficient" | "optimal";

export function sourceKeyFor(block: keyof typeof firstWeek, tier: Tier) {
  return `${block}_${tier}`;
}

export function absWeekFor(block: keyof typeof firstWeek | "assessment", week: number) {
  return block === "assessment" ? 0 : firstWeek[block] + week - 1;
}
