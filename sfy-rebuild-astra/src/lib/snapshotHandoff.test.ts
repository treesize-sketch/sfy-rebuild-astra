import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  SNAPSHOT_BUILDING_MS,
  SNAPSHOT_EVENTS,
  SNAPSHOT_HANDOFF,
  SNAPSHOT_JOURNEY_STEPS,
  WEEK1_FOCUS_DOSE,
  copyHasNoHype,
  firstPaintCopyStrings,
  handoffCopyIsClean,
  handoffCopyStrings,
  journeyCheckedCount,
  journeyStatusLine,
  performingAgeLine,
  legacySnapshotGapCopy as snapshotGapCopy,
  week1FocusHeadline,
} from "./snapshotHandoff";

const SNAPSHOT_PAGE = readFileSync(new URL("../app/snapshot/page.tsx", import.meta.url), "utf8");

const MIXED: Record<string, number> = {
  balanceSeconds: 50,
  floorSitRise: 9,
  deadHangSeconds: 15,
  chairStandSeconds: 5,
  reactionMs: 200,
};

const ALL_ABOVE: Record<string, number> = {
  balanceSeconds: 50,
  floorSitRise: 9,
  deadHangSeconds: 70,
  chairStandSeconds: 5,
  reactionMs: 240,
};

describe("snapshot handoff copy — Marcella locks", () => {
  it("uses the locked Send-my-Week-1 button, journey steps, and building beat", () => {
    expect(SNAPSHOT_HANDOFF.saveButton).toBe("Send my first week");
    expect(SNAPSHOT_HANDOFF.building).toBe("Building your Week 1 from your five scores…");
    expect(SNAPSHOT_HANDOFF.buildingMicro).toBe(
      "Matching today’s session to the gap that showed up largest."
    );
    expect(SNAPSHOT_HANDOFF.week1Eyebrow).toBe("Your Week 1 focus");
    expect(SNAPSHOT_HANDOFF.week1Body).toBe(
      "Week 1 builds this in four sessions of 35 to 55 minutes. You retest all five tests at Week 22."
    );
    expect(SNAPSHOT_HANDOFF.outOf100).toBe("out of 100");
    expect(SNAPSHOT_HANDOFF.journeyLineBeforeSave).toBe("Step 1 of 4 done. Week 1 is next.");
    expect(SNAPSHOT_HANDOFF.journeyLineAfterSave).toBe("Your first week is in your inbox. Session 1 is next.");
    expect(SNAPSHOT_JOURNEY_STEPS).toEqual(["Five tests", "Week 1", "Session 1", "Week 22 retest"]);
    expect(SNAPSHOT_HANDOFF.emailHeadline).toBe("Get your whole first week by email");
    expect(SNAPSHOT_HANDOFF.emailHelper).toBe(
      "Every Week 1 session, built from your score. Run it from your inbox. Trial stays optional."
    );
    expect(SNAPSHOT_HANDOFF.emailSaved).toBe("Sent. Your first week is in your inbox.");
    expect(SNAPSHOT_HANDOFF.momentumAfterSave).not.toMatch(/\u2014/);
    expect(SNAPSHOT_HANDOFF.momentumIncomplete).not.toMatch(/\u2014/);
    expect(SNAPSHOT_HANDOFF.planCta).toBe("Build my 22-week plan");
    expect(SNAPSHOT_HANDOFF.planHelper).toBe(
      "Takes about a minute. Your age and score come with you."
    );
    // Unused and stale wording, removed with the plan-path email (PR 166).
    expect("emailQuiet" in SNAPSHOT_HANDOFF).toBe(false);
  });

  it("keeps the building beat inside the 2–3s window", () => {
    expect(SNAPSHOT_BUILDING_MS).toBeGreaterThanOrEqual(2000);
    expect(SNAPSHOT_BUILDING_MS).toBeLessThanOrEqual(3000);
  });

  it("does not invent exercises, dollars, AI, a guarantee, or Efficient/Optimal in first-paint copy", () => {
    for (const text of firstPaintCopyStrings()) {
      expect(handoffCopyIsClean(text)).toBe(true);
      expect(copyHasNoHype(text)).toBe(true);
      expect(text).not.toMatch(/\$\d/);
      expect(text).not.toMatch(/No trial, no card/i);
    }
    for (const text of handoffCopyStrings()) {
      expect(copyHasNoHype(text)).toBe(true);
    }
    expect(SNAPSHOT_HANDOFF.week1Body).not.toMatch(/squat|bench|deadlift|pull-?up/i);
    expect(SNAPSHOT_HANDOFF.week1Body).not.toMatch(/Efficient|Optimal/i);
    expect(SNAPSHOT_HANDOFF.week1Body).not.toMatch(/we'll keep this mapped/i);
    expect(SNAPSHOT_HANDOFF.saveButton).not.toMatch(/projection/i);
    expect(SNAPSHOT_HANDOFF.emailHelper).toMatch(/trial stays optional/i);
    expect(SNAPSHOT_HANDOFF.planCta).not.toMatch(/\$\d/);
    expect(SNAPSHOT_HANDOFF.planHelper).not.toMatch(/\$\d/);
    expect(`${SNAPSHOT_HANDOFF.planCta} ${SNAPSHOT_HANDOFF.planHelper}`).not.toMatch(/\u2014/);
  });

  it("adds the handoff instrumentation without dropping mid-funnel events", () => {
    expect(SNAPSHOT_EVENTS.buildingBeatView).toBe("snapshot_building_beat_view");
    expect(SNAPSHOT_EVENTS.week1PreviewView).toBe("snapshot_week1_preview_view");
    expect(SNAPSHOT_EVENTS.week1PreviewSaveClick).toBe("snapshot_week1_preview_save_click");
    expect(SNAPSHOT_EVENTS.trialClick).toBe("snapshot_trial_click");
    expect(SNAPSHOT_EVENTS.saveBaselineSubmit).toBe("snapshot_save_baseline_submit");
    expect(SNAPSHOT_EVENTS.resultsView).toBe("snapshot_results_view");
    expect(SNAPSHOT_EVENTS.successMomentView).toBe("snapshot_success_moment_view");
    expect(SNAPSHOT_EVENTS.momentumView).toBe("snapshot_momentum_view");
    expect(SNAPSHOT_EVENTS.weakAreaCtaClick).toBe("snapshot_weakarea_cta_click");
    expect(SNAPSHOT_EVENTS.shareClick).toBe("snapshot_share_click");
  });

  it("keeps Ticket 7 aliases pointed at the stored funnel names", () => {
    expect(SNAPSHOT_PAGE).toContain("fireFunnelEvent");
    expect(SNAPSHOT_PAGE).toContain("captureSnapshotArrivalSource");
    expect(SNAPSHOT_PAGE).toContain('fireFunnelEvent("email_submitted"');
    expect(SNAPSHOT_PAGE).not.toContain('fireFunnelEvent("trial_cta_viewed"');
  });
});

describe("snapshot gap copy — ticket 1", () => {
  it("names the tests above the mark and the lowest test with real values and scoring targets", () => {
    const copy = snapshotGapCopy(MIXED);
    expect(copy).toBe(
      "Single-leg balance, Floor sit-to-stand, 5× chair sit-to-stand, and Reaction time are above the mark for your age. Dead hang is the one below it: 15s against a 60s target."
    );
    expect(copyHasNoHype(copy)).toBe(true);
    expect(copy).not.toMatch(/fantastic|amazing|great job|great work/i);
  });

  it("uses the all-five template when nothing is below the mark", () => {
    const copy = snapshotGapCopy(ALL_ABOVE);
    expect(copy).toBe(
      "All five are above the mark for your age. Reaction time is the closest to the line: 240ms against 250ms."
    );
    expect(copyHasNoHype(copy)).toBe(true);
  });

  it("does not invent a performing-age line from score + user age alone", () => {
    expect(performingAgeLine({ score: 72, label: "Solid base" }, "55")).toBeNull();
    expect(performingAgeLine({ performingAge: 47 }, "55")).toBe(
      "Performs like age 47. You are 55."
    );
  });
});

describe("snapshot Week 1 dose — ticket 2", () => {
  it("uses a concrete dose for the weakest test", () => {
    expect(week1FocusHeadline(MIXED)).toBe(WEEK1_FOCUS_DOSE.deadHangSeconds);
    expect(WEEK1_FOCUS_DOSE.deadHangSeconds).toBe("Dead hangs 45–60s total in short sets");
  });

  it("checks step 1 on results and step 2 after email save", () => {
    expect(journeyCheckedCount(false)).toBe(1);
    expect(journeyStatusLine(false)).toBe("Step 1 of 4 done. Week 1 is next.");
    expect(journeyCheckedCount(true)).toBe(2);
    expect(journeyStatusLine(true)).toBe("Your first week is in your inbox. Session 1 is next.");
  });
});

describe("snapshot page wires the locked handoff", () => {
  it("sends Build my plan to the questions and shows the Week 1 email card under it", () => {
    expect(SNAPSHOT_PAGE).not.toContain('router.push("/pricing")');
    expect(SNAPSHOT_PAGE).toContain("snapshotOnboardingHref");
    expect(SNAPSHOT_PAGE).toContain("SNAPSHOT_HANDOFF.planCta");
    expect(SNAPSHOT_PAGE).toContain("SNAPSHOT_HANDOFF.planHelper");
    expect(SNAPSHOT_PAGE).toContain("SNAPSHOT_HANDOFF.emailHeadline");
    expect(SNAPSHOT_PAGE).not.toContain("emailOpen");
    expect(SNAPSHOT_PAGE).not.toContain("SNAPSHOT_HANDOFF.emailQuiet");
    const planBar = SNAPSHOT_PAGE.indexOf("snapshot-plan-bar");
    const planCta = SNAPSHOT_PAGE.indexOf("SNAPSHOT_HANDOFF.planCta");
    const emailCard = SNAPSHOT_PAGE.indexOf("SNAPSHOT_HANDOFF.emailHeadline");
    expect(planBar).toBeGreaterThan(-1);
    expect(planCta).toBeGreaterThan(planBar);
    expect(emailCard).toBeGreaterThan(planCta);
    const emailChunk = SNAPSHOT_PAGE.slice(emailCard, SNAPSHOT_PAGE.indexOf("SNAPSHOT_HANDOFF.saveButton") + 40);
    expect(emailChunk).toContain("btn-ghost");
    expect(emailChunk).not.toContain("btn-gold");
    expect(SNAPSHOT_PAGE).toContain("SNAPSHOT_HANDOFF.saveButton");
    expect(SNAPSHOT_PAGE).toContain("SNAPSHOT_HANDOFF.week1Eyebrow");
    expect(SNAPSHOT_PAGE).toContain("SNAPSHOT_HANDOFF.building");
    expect(SNAPSHOT_PAGE).toContain("SNAPSHOT_HANDOFF.buildingMicro");
    expect(SNAPSHOT_PAGE).toContain("SNAPSHOT_HANDOFF.outOf100");
    expect(SNAPSHOT_PAGE).toContain("snapshotGapCopy");
    expect(SNAPSHOT_PAGE).toContain("week1FocusHeadline");
    expect(SNAPSHOT_PAGE).toContain("JourneyStepper");
    expect(SNAPSHOT_PAGE).not.toMatch(/Save baseline to keep Week 1/);
    expect(SNAPSHOT_PAGE).not.toMatch(/Reading your results/);
    expect(SNAPSHOT_PAGE).not.toMatch(/A few seconds\./);
    expect(SNAPSHOT_PAGE).not.toMatch(/>START HERE</);
    expect(SNAPSHOT_PAGE).not.toMatch(/id="start-here"/);
    expect(SNAPSHOT_PAGE).not.toMatch(/Save Your Baseline &amp; Get Your Week 22 Projection/);
    expect(SNAPSHOT_PAGE).not.toMatch(/Save Your Baseline/);
    expect(SNAPSHOT_PAGE).not.toMatch(/Start 7-day free trial/);
    expect(SNAPSHOT_PAGE).not.toMatch(/void startProgram\(/);
    const buildPlan = SNAPSHOT_PAGE.slice(SNAPSHOT_PAGE.indexOf("async function buildPlan"));
    expect(buildPlan.indexOf("SNAPSHOT_EVENTS.trialClick")).toBeGreaterThan(-1);
    expect(buildPlan.indexOf("SNAPSHOT_EVENTS.trialClick")).toBeLessThan(buildPlan.indexOf("router.push"));
    expect(SNAPSHOT_PAGE).toContain("SNAPSHOT_EVENTS.buildingBeatView");
    expect(SNAPSHOT_PAGE).toContain("SNAPSHOT_EVENTS.week1PreviewView");
    expect(SNAPSHOT_PAGE).toContain("buildingBeatRef");
    expect(SNAPSHOT_PAGE).toMatch(/scrollIntoView\(\{\s*block:\s*"center"/);
  });

  it("drops Baseline locked and the 1-of-3 momentum card; journey is not a card", () => {
    expect(SNAPSHOT_PAGE).not.toMatch(/Baseline locked\./);
    expect(SNAPSHOT_PAGE).not.toMatch(/You finished all five Youthspan tests/);
    expect(SNAPSHOT_PAGE).not.toMatch(/Snapshot complete — 1 of 3/);
    expect(SNAPSHOT_PAGE).not.toMatch(/aria-label="Snapshot momentum checklist"/);
    expect(SNAPSHOT_PAGE).not.toMatch(/success-moment-heading/);
    expect(SNAPSHOT_PAGE).toContain("SNAPSHOT_JOURNEY_STEPS");
    expect(SNAPSHOT_PAGE).toContain("journeyStatusLine");
    expect(SNAPSHOT_PAGE).not.toMatch(/Save\/email CTA is a step/);
    const stepper = SNAPSHOT_PAGE.slice(
      SNAPSHOT_PAGE.indexOf("function JourneyStepper"),
      SNAPSHOT_PAGE.length
    );
    expect(stepper).not.toMatch(/className="card/);
    expect(SNAPSHOT_PAGE).not.toMatch(/Efficient or Optimal/);
  });

  it("keeps dollars off the results screen and does not gate the plan button on email", () => {
    expect(SNAPSHOT_PAGE).not.toMatch(/no-?card trial/i);
    expect(SNAPSHOT_PAGE).not.toMatch(/No trial, no card/i);
    expect(SNAPSHOT_PAGE).not.toMatch(/\$\d/);
    expect(SNAPSHOT_PAGE).not.toMatch(/powered by AI|AI-coach|machine learning/i);
    expect(SNAPSHOT_PAGE).not.toContain("SNAPSHOT_HANDOFF.trialElevate");
    expect(SNAPSHOT_PAGE).not.toMatch(/week1Ready && emailSent/);
    const footer = SNAPSHOT_PAGE.slice(SNAPSHOT_PAGE.indexOf("snapshot-plan-bar"));
    expect(SNAPSHOT_PAGE.indexOf("snapshot-plan-bar")).toBeLessThan(
      SNAPSHOT_PAGE.indexOf("training-preview-heading"),
    );
    expect(SNAPSHOT_PAGE).not.toContain("fixed inset-x-0 bottom-0");
    expect(footer.indexOf("SNAPSHOT_HANDOFF.planCta")).toBeGreaterThan(-1);
    expect(footer.indexOf("SNAPSHOT_HANDOFF.planCta")).toBeLessThan(footer.indexOf("emailSent"));
  });
});
