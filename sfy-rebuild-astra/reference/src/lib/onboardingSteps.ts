// Step counters: the "N of M" line over the questions, and the "N of M"
// line over the Snapshot tests.
//
// The questions screen counts the six questions only (Campaign A funnel walk,
// 2026-10-07). It used to count the name as step 1 of 7 while the goal
// subtitle said "Six short questions", and 7 sounds longer. The name now comes
// after the last question and shows "Last step" instead of a number, so the
// counter reads 1 of 6 through 6 of 6 and never says 7.
//
// /snapshot is the age screen plus one screen per test. It added 1 to the
// total twice, so it read 1 of 7 through 6 of 7 and never reached the end.
// It now uses the same rule: one total, and the last screen is N of N.

export type QuizStepCounter = { step: number; total: number };

function wholeCount(n: number): number {
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

/** Both counters clamp the same way: never below 1, never past the total. */
function counterAt(raw: number, total: number): QuizStepCounter {
  return { step: Math.min(total, Math.max(1, raw)), total };
}

/** Every question screen shows this total: the questions, nothing else. */
export function quizStepTotal(questionCount: number): number {
  return wholeCount(questionCount);
}

/**
 * Where this question sits. Question i (0-based) is i + 1. A question skipped
 * because Snapshot already answered it still keeps its number, so the total
 * never moves.
 */
export function quizStepCounter(input: { quizIndex: number; questionCount: number }): QuizStepCounter {
  const total = quizStepTotal(input.questionCount);
  const index = Number.isFinite(input.quizIndex) ? Math.floor(input.quizIndex) : 0;
  return counterAt(index + 1, total);
}

/** The label over the name screen, which comes after the questions. */
export const NAME_STEP_LABEL = "Last step";
/** The /snapshot age screen. It comes before the tests and counts as step 1. */
export const SNAPSHOT_AGE_STEP_COUNT = 1;

/** Every /snapshot test screen shows this total: the age screen plus the tests. */
export function snapshotStepTotal(testCount: number): number {
  return SNAPSHOT_AGE_STEP_COUNT + wholeCount(testCount);
}

/** Age is 1. Test i (0-based) is i + 2. The last test is N of N. */
export function snapshotStepCounter(input: {
  onAge: boolean;
  testIndex: number;
  testCount: number;
}): QuizStepCounter {
  const total = snapshotStepTotal(input.testCount);
  const index = Number.isFinite(input.testIndex) ? Math.floor(input.testIndex) : 0;
  const raw = input.onAge ? 1 : SNAPSHOT_AGE_STEP_COUNT + index + 1;
  return counterAt(raw, total);
}
