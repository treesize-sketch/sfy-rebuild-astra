import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GUEST_ANSWER_KEYS } from "./guestOnboarding";
import { NAME_STEP_LABEL, quizStepCounter, quizStepTotal } from "./onboardingSteps";

const PAGE = readFileSync(new URL("../app/onboarding/page.tsx", import.meta.url), "utf8");

const QUESTIONS = GUEST_ANSWER_KEYS.length;

function label(c: { step: number; total: number }): string {
  return `${c.step} of ${c.total}`;
}

// Campaign A funnel walk (2026-10-07): the counter counts the six questions
// only. The name is asked after them and is labelled "Last step", so a
// visitor never sees "of 7".
describe("onboarding step counter", () => {
  it("counts the six questions only, one total", () => {
    expect(QUESTIONS).toBe(6);
    expect(quizStepTotal(QUESTIONS)).toBe(6);
  });

  it("reads 1 of 6 through 6 of 6 across the questions, and never 7", () => {
    const labels = Array.from({ length: QUESTIONS }, (_, i) =>
      label(quizStepCounter({ quizIndex: i, questionCount: QUESTIONS }))
    );
    expect(labels).toEqual(["1 of 6", "2 of 6", "3 of 6", "4 of 6", "5 of 6", "6 of 6"]);
    expect(labels.join(" ")).not.toMatch(/7/);
  });

  it("keeps the same total on every screen, whatever index the screen is at", () => {
    const totals = new Set<number>();
    for (let i = -1; i <= QUESTIONS + 1; i++) {
      const c = quizStepCounter({ quizIndex: i, questionCount: QUESTIONS });
      totals.add(c.total);
      expect(c.step).toBeGreaterThanOrEqual(1);
      expect(c.step).toBeLessThanOrEqual(c.total);
    }
    expect([...totals]).toEqual([6]);
  });

  it("starts on the goal, and a Snapshot-answered age keeps its number", () => {
    expect(GUEST_ANSWER_KEYS[0]).toBe("primaryGoal");
    expect(label(quizStepCounter({ quizIndex: 0, questionCount: QUESTIONS }))).toBe("1 of 6");
    // Age (question 3) carried from the Snapshot: activity is 2 of 6, diet is 4 of 6.
    const ageAt = GUEST_ANSWER_KEYS.indexOf("ageBand");
    expect(ageAt).toBe(2);
    expect(label(quizStepCounter({ quizIndex: ageAt - 1, questionCount: QUESTIONS }))).toBe("2 of 6");
    expect(label(quizStepCounter({ quizIndex: ageAt + 1, questionCount: QUESTIONS }))).toBe("4 of 6");
  });

  it("never runs past the total on the nothing-left-to-ask screen", () => {
    expect(label(quizStepCounter({ quizIndex: QUESTIONS, questionCount: QUESTIONS }))).toBe("6 of 6");
  });

  it("labels the name screen 'Last step', with no number", () => {
    expect(NAME_STEP_LABEL).toBe("Last step");
    expect(NAME_STEP_LABEL).not.toMatch(/\d/);
  });
});

describe("onboarding page wires the one counter", () => {
  const quiz = PAGE.slice(
    PAGE.indexOf("// ---------- QUIZ (fast path) ----------"),
    PAGE.indexOf("// ---------- CHAT (default) ----------")
  );

  it("asks the same six questions, in the same order, that guest progress stores", () => {
    const block = PAGE.slice(PAGE.indexOf("const STEPS: ChoiceStep[] = ["), PAGE.indexOf("function ageChoiceLabel"));
    const keys = [...block.matchAll(/^\s{4}key: "([a-zA-Z]+)",$/gm)].map((m) => m[1]);
    expect(keys).toEqual([...GUEST_ANSWER_KEYS]);
  });

  it("renders the label and the bar from quizStepCounter only", () => {
    expect(quiz).toContain("quizStepCounter({ quizIndex, questionCount: quizSteps.length })");
    expect(quiz).toContain("onNameStep ? NAME_STEP_LABEL : `${counter.step} of ${counter.total}`");
    expect(quiz).toContain("(counter.step / counter.total) * 100");
    expect(quiz).not.toContain("stepNum");
    expect(quiz).not.toMatch(/Math\.max\(total/);
    expect(quiz).not.toMatch(/Step \{|of 7/);
    expect(quiz.match(/\$\{counter\.step\} of \$\{counter\.total\}/g)).toHaveLength(1);
  });

  it("asks the name after the last question, never before the first", () => {
    expect(quiz).not.toContain("First up, what should we call you?");
    expect(PAGE).toContain("if (last && !merged.name) setOnNameStep(true);");
    // The name screen hands straight to the reveal.
    const submit = PAGE.slice(PAGE.indexOf("const submitName = () => {"), PAGE.indexOf("const pick = ("));
    expect(submit).toContain("beginReveal();");
  });

  it("puts the opening card in front of the first question", () => {
    const intro = quiz.indexOf("if (showIntro)");
    const firstQuestion = quiz.indexOf("{/* choice steps */}");
    expect(intro).toBeGreaterThan(-1);
    expect(intro).toBeLessThan(firstQuestion);
  });
});
