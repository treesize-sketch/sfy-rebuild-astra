import { expect, it } from "vitest";
import { bracketCelebrationFor } from "@/lib/bracketCelebration";
import { metricForSlug, EXERCISE_METRIC_MAP } from "@/lib/exerciseMetricMap";
import { getMetric } from "@/lib/performanceStandards";
import { meetsMDC, celebrationFor } from "@/lib/performanceScoring";
import { resolveScoringProfile } from "@/lib/scoringProfile";

const now = new Date("2026-10-10T12:00:00Z");
const member = { birthYear: 1976, sex: "male" as const, weight: 180 };
const previous = { e1rm: 160, bodyweightLb: 180, date: "2025-10-10", age: 49 };
const attempt = { exercise: "Bench Press", e1rm: 220, previous };

it("limits lift comparisons to the direct squat, bench and deadlift tables", () => {
  const allowed = new Set(Object.keys(EXERCISE_METRIC_MAP).flatMap(slug =>
    [metricForSlug(slug),metricForSlug(slug,"serious")]).filter(Boolean));
  expect(allowed).toEqual(new Set(["bench_press_ratio_general","bench_press_1rm_powerlifting","deadlift_1rm","back_squat_1rm"]));
  for (const exercise of ["Push-Up","Dumbbell Bench Press","Pin Squat","Curl"])
    expect(bracketCelebrationFor({ member, now, attempt: { ...attempt, exercise } })).toBeNull();
  for (const exercise of ["Back Squat","Deadlift","Bench Press"])
    expect(bracketCelebrationFor({ member, now, attempt: { ...attempt, exercise } })).toBeTruthy();
});

it("does not invent inputs or use current bodyweight for a historical test", () => {
  for (const profile of [{ birthYear: undefined }, { sex: undefined }, { sex: "prefer_not_to_say" as const }, { weight: undefined }])
    expect(bracketCelebrationFor({ attempt, now, member: { ...member, ...profile } })).toBeNull();
  expect(resolveScoringProfile({ ...member, sex: "prefer_not_to_say" },now)).toMatchObject({
    sex: null, missing: [], declinedSex: true, canScoreRatioMetrics: false });
  for (const bodyweightLb of [undefined, 120])
    expect(bracketCelebrationFor({ now, member, attempt: { ...attempt, previous: { ...previous, bodyweightLb } } })).toBeNull();
});

it("rebases the same prior result across the birthday before choosing any trigger", () => {
  const compare = (age: number, value: number) => celebrationFor({
    current: { age: 50, sex: "female", metricId: "vo2max", value }, now: now.toISOString(),
    prior: { age, value: 32, date: previous.date },
  });
  expect(compare(49,32)).toBeNull();
  expect(compare(49,34.49)).toBeNull();
  expect(compare(49,35)).toBeTruthy();
  expect(compare(49,35)).toEqual(compare(50,35));
});

it("enforces the exact decimal floor, including the closest representable result below it", () => {
  for (const id of ["bench_press_ratio_general","bench_press_1rm_powerlifting","deadlift_1rm","back_squat_1rm"]) {
    const metric = getMetric(id)!;
    for (let i = 10; i < 19; i++) {
      const value = i * 105 / 1000;
      expect(meetsMDC(metric,i/10,value)).toBe(true);
      expect(meetsMDC(metric,i/10,value - Number.EPSILON)).toBe(false);
    }
  }
});
