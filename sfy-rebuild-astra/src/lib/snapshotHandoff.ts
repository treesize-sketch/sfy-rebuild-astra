// Locked Snapshot results handoff copy (Marcella, 2026-09-15).
// Incremental on the PR #30 / #40 results flow — not a redesign.
//
// These strings are the source of truth for /snapshot after scoring.
// Keep them mechanism-first: no AI-coach language, no guarantee, no
// no-card trial. First-paint copy has no dollar amounts. The post-submit
// trial block may name $19 only (Ticket 3); the $19/$159/$99 trio is Ticket 4.

import {
  formatLongevityReading,
  scoredLongevityTests,
  snapshotFocusTest,
  type ScoredLongevityTest,
} from "./longevityTests";

export const SNAPSHOT_BUILDING_MS = 2500;

export const SNAPSHOT_JOURNEY_STEPS = [
  "Five tests",
  "Week 1",
  "Session 1",
  "Week 22 retest",
] as const;

/** Concrete Week 1 dose per longevity test key — matches the weakest scored test. */
export const WEEK1_FOCUS_DOSE: Record<string, string> = {
  balanceSeconds: "Single-leg stands 20–30s per side in short sets",
  floorSitRise: "Floor sit-to-stand, 3–5 slow reps",
  deadHangSeconds: "Dead hangs 45–60s total in short sets",
  chairStandSeconds: "Chair stands, 2–3 sets of 5",
  reactionMs: "Tap-when-green, 5 rounds in short sets",
};

export const SNAPSHOT_HANDOFF = {
  saveButton: "Send my first week",
  outOf100: "out of 100",
  momentum1: "Snapshot complete",
  momentum2: "Save your baseline",
  momentum3: "See your Week 1",
  momentumAfterSave: "Baseline saved. 2 of 3",
  momentumIncomplete: "Snapshot complete. 1 of 3",
  building: "Building your Week 1 from your five scores…",
  buildingMicro: "Matching today’s session to the gap that showed up largest.",
  week1Eyebrow: "Your Week 1 focus",
  week1Body:
    "Week 1 builds this in four sessions of 35 to 55 minutes. You retest all five tests at Week 22.",
  journeyLineBeforeSave: "Step 1 of 4 done. Week 1 is next.",
  journeyLineAfterSave: "Your first week is in your inbox. Session 1 is next.",
  emailHeadline: "Get your whole first week by email",
  emailHelper: "Every Week 1 session, built from your score. Run it from your inbox. Trial stays optional.",
  emailSaved: "Sent. Your first week is in your inbox.",
  planCta: "Build my 22-week plan",
  planHelper: "Takes about a minute. Your age and score come with you.",
} as const;

/**
 * Push Week 1 sessions on each track. snapshotWeek1Track.test.ts counts the
 * authored Push week 1 days in BLOCK_SOURCES and fails if this drifts.
 */
export const WEEK1_SESSIONS_BY_TRACK = { efficient: 3, optimal: 4 } as const;

export type Week1Track = keyof typeof WEEK1_SESSIONS_BY_TRACK;

/**
 * The track from a questions answer, or null when there is none. The /snapshot
 * Week 1 card and the Week 1 email both read the answer through this.
 */
export function week1Track(value: unknown): Week1Track | null {
  return value === "efficient" || value === "optimal" ? value : null;
}

const SESSION_COUNT_WORD: Record<number, string> = { 3: "three", 4: "four" };

/**
 * Minutes per Week 1 session on each track. The 3-day range matches the
 * Week 1 email. The 4-day range keeps the locked line word for word.
 */
const WEEK1_MINUTES_BY_TRACK: Record<Week1Track, string> = { efficient: "35 to 45", optimal: "35 to 55" };

/**
 * The Week 1 line for the track picked in the questions ("About 3 days" is
 * efficient, "About 4 days" is optimal). No track picked yet keeps the
 * locked line as written.
 */
export function week1BodyForTrack(timeTier?: string | null): string {
  const track = week1Track(timeTier);
  if (!track) return SNAPSHOT_HANDOFF.week1Body;
  const word = SESSION_COUNT_WORD[WEEK1_SESSIONS_BY_TRACK[track]];
  return `Week 1 builds this in ${word} sessions of ${WEEK1_MINUTES_BY_TRACK[track]} minutes. You retest all five tests at Week 22.`;
}

/** Keys that may appear only after email submit. Excluded from first-paint checks. */
export const SNAPSHOT_POST_SUBMIT_KEYS = [] as const;

export const SNAPSHOT_EVENTS = {
  resultsView: "snapshot_results_view",
  successMomentView: "snapshot_success_moment_view",
  momentumView: "snapshot_momentum_view",
  weakAreaCtaClick: "snapshot_weakarea_cta_click",
  saveBaselineSubmit: "snapshot_save_baseline_submit",
  trialClick: "snapshot_trial_click",
  shareClick: "snapshot_share_click",
  buildingBeatView: "snapshot_building_beat_view",
  week1PreviewView: "snapshot_week1_preview_view",
  week1PreviewSaveClick: "snapshot_week1_preview_save_click",
} as const;

// Ticket 7 stored names live in funnelEvents.ts. Aliases:
//   snapshot_results_view → results_viewed
//   snapshot_trial_click  → trial_cta_clicked
// email_submitted / trial_cta_viewed are new (success + post-submit visibility).

const FORBIDDEN_HANDOFF = [
  /\bai\b/i,
  /artificial intelligence/i,
  /machine learning/i,
  /\bllm\b/i,
  /\bmodel\b/i,
  /data center/i,
  /guarantee/i,
  /\$\d/,
  /no-?card trial/i,
];

const BANNED_HYPE = /fantastic|amazing|great job|keep up the great work|great work/i;

export function firstPaintCopyStrings(): string[] {
  const post = new Set<string>(SNAPSHOT_POST_SUBMIT_KEYS);
  return [
    ...Object.entries(SNAPSHOT_HANDOFF)
      .filter(([key]) => !post.has(key))
      .map(([, value]) => value),
    ...SNAPSHOT_JOURNEY_STEPS,
    ...Object.values(WEEK1_FOCUS_DOSE),
  ];
}

export function handoffCopyStrings(): string[] {
  return firstPaintCopyStrings();
}

export function handoffCopyIsClean(text: string): boolean {
  return !FORBIDDEN_HANDOFF.some((re) => re.test(text));
}

export function copyHasNoHype(text: string): boolean {
  return !BANNED_HYPE.test(text);
}

/** Performing-age line only when scoring already exposes a number. Never invent. */
export function performingAgeLine(
  result: object | null | undefined,
  userAge: string
): string | null {
  if (!result || typeof result !== "object") return null;
  const rec = result as Record<string, unknown>;
  const raw = rec.performingAge ?? rec.performing_age ?? rec.ageEquivalent ?? rec.age_equivalent;
  const performing = typeof raw === "number" ? raw : Number(raw);
  const age = Number(userAge);
  if (!Number.isFinite(performing) || performing <= 0) return null;
  if (!Number.isFinite(age) || age <= 0) return null;
  return `Performs like age ${Math.round(performing)}. You are ${Math.round(age)}.`;
}

function joinNames(names: string[]): string {
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

function readingAgainst(t: ScoredLongevityTest): { value: string; target: string } {
  return {
    value: formatLongevityReading(t.value, t.unit),
    target: formatLongevityReading(t.target, t.unit),
  };
}

/** Gap summary from the five test values + existing scoring marks. No model prose. */
export function snapshotGapCopy(values: Record<string, number | undefined>): string {
  const scored = scoredLongevityTests(values);
  if (!scored.length) return "Enter at least one result to see your starting point.";
  const focus = snapshotFocusTest(scored)!;
  const { value, target } = readingAgainst(focus);
  const passed = scored.filter(row=>row.p >= 2);
  if (scored.length === 1) return `${focus.name} is the test you recorded. Your result was ${value} against a fixed target of ${target}.`;
  if (!passed.length) return `${focus.name} is the place to start: ${value} against a fixed target of ${target}.`;
  if (passed.length === scored.length) {
    const subject = scored.length===5 ? "All five tests" : "The tests you completed";
    return `${subject} meet the fixed targets. ${focus.name} is the closest to the line: ${value} against ${target}.`;
  }
  return `${joinNames(passed.map(row=>row.name))} ${passed.length===1?"meets its fixed target":"meet their fixed targets"}. ${focus.name} is the one to work on first: ${value} against a ${target} target.`;
}

/** Historical copy only. The five tests have fixed thresholds, not age norms. */
export function legacySnapshotGapCopy(values: Record<string, number | undefined>): string {
  const scored = scoredLongevityTests(values);
  if (!scored.length) {
    return "The five tests still need numbers before we can name the gap.";
  }

  const below = scored.filter((t) => t.p < 2);
  const above = scored.filter((t) => t.p >= 2);
  // One pick for the whole Snapshot: lowest below the mark, else closest to it.
  const focus = snapshotFocusTest(scored) as ScoredLongevityTest;

  if (below.length === 0) {
    const closest = focus;
    const close = readingAgainst(closest);
    if (scored.length === 5) {
      return `All five are above the mark for your age. ${closest.name} is the closest to the line: ${close.value} against ${close.target}.`;
    }
    return `The tests you completed are above the mark for your age. ${closest.name} is the closest to the line: ${close.value} against ${close.target}.`;
  }

  const lowest = focus;
  const { value, target } = readingAgainst(lowest);

  if (above.length === 0) {
    return `${lowest.name} is the one below the mark for your age: ${value} against a ${target} target.`;
  }

  const verb = above.length === 1 ? "is" : "are";
  return `${joinNames(above.map((t) => t.name))} ${verb} above the mark for your age. ${lowest.name} is the one below it: ${value} against a ${target} target.`;
}

export function week1FocusHeadline(values: Record<string, number | undefined>): string {
  const scored = scoredLongevityTests(values);
  const focus = snapshotFocusTest(scored);
  if (!focus) return "Short sessions that train the five tests you just ran";
  return WEEK1_FOCUS_DOSE[focus.key] ?? `Short sessions that train ${focus.name.toLowerCase()}`;
}

export function journeyCheckedCount(emailSent: boolean): number {
  return emailSent ? 2 : 1;
}

export function journeyStatusLine(emailSent: boolean): string {
  return emailSent ? SNAPSHOT_HANDOFF.journeyLineAfterSave : SNAPSHOT_HANDOFF.journeyLineBeforeSave;
}
