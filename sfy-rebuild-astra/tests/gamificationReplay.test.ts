import { expect, it } from "vitest";
import { applyActivity, checkedInToday, EMPTY, earnedBadges } from "@/lib/gamification";

it("counts a local day once across sources and keeps meal events distinct", () => {
  const d = new Date(2026, 2, 8, 0, 1);
  const first = applyActivity({ nutritionCheckIns: 9 }, "nutrition", d);
  expect(first.newBadges.map(b => b.id)).toEqual(["first_step","fueled_10"]);
  const later = new Date(2026, 2, 8, 23, 59);
  const second = applyActivity(first.state,"nutrition",later);
  const last = applyActivity(second.state,"workout",later);
  expect(last.state).toMatchObject({ currentStreak: 1, longestStreak: 1, totalCheckIns: 1,
    workoutCheckIns: 1, nutritionCheckIns: 11, lastDate: "2026-03-08" });
  expect(checkedInToday(last.state, d)).toBe(true);
  expect(second.newBadges).toEqual([]);
  expect(last.newBadges).toEqual([]);
  expect(first.state.nutritionCheckIns).toBe(10);
});

it("replays transaction inputs without mutation, crosses months and retains milestones after a gap", () => {
  let current = { ...EMPTY, badges: ["legacy"] };
  for (let day = 0; day < 100; day++) {
    const now = new Date(2026,0,1 + day,12);
    const change = applyActivity(current,"community",now);
    expect(applyActivity(current,"community",now)).toEqual(change);
    current = change.state;
  }
  expect(earnedBadges(current).map(b => b.id)).toContain("streak_100");
  const after = applyActivity(current,"manual",new Date(2026,5,1));
  expect(after.state).toMatchObject({ currentStreak: 1, longestStreak: 100, totalCheckIns: 101 });
  expect(after.state.badges).toContain("legacy");
  expect(after.newBadges).toEqual([]);
  expect(applyActivity(after.state,"manual",new Date(2026,4,31)).state).toEqual(after.state);
});
