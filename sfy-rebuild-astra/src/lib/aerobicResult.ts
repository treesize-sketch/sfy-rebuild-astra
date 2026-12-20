import { celebrationFor } from "./performanceScoring";
import { resolveScoringProfile, type ScoringProfileInput } from "./scoringProfile";
import { RHR_ESTIMATE_LABEL, type VO2Estimate } from "./vo2Estimate";

export function aerobicResult(current: VO2Estimate, profile: ScoringProfileInput,
  previous?: { estimate: VO2Estimate; date: string }, now = new Date()) {
  if (current.vo2max == null || !current.source) return null;
  if (current.source === "rhr_estimate")
    return { value: current.vo2max, label: RHR_ESTIMATE_LABEL, celebration: null };
  const result = { value: current.vo2max, label: "12-minute run or walk" };
  const { age, sex } = resolveScoringProfile(profile, now);
  if (!current.celebrationEligible || !age || !sex || previous?.estimate.source !== "cooper_run" ||
      !previous.estimate.celebrationEligible || previous.estimate.vo2max == null)
    return { ...result, celebration: null };
  const prior = resolveScoringProfile(profile, new Date(previous.date));
  if (!Number.isFinite(prior.age) || prior.age == null) return { ...result, celebration: null };
  return { ...result, celebration: celebrationFor({
    current: { metricId: "vo2max", age, sex, value: current.vo2max },
    prior: { value: previous.estimate.vo2max, date: previous.date, age: prior.age },
    now: now.toISOString(),
  }) };
}
