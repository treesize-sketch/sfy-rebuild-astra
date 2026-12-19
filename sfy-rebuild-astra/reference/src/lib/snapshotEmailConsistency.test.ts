// Critiquito follow-ups on PR #166 (2026-10-03).
// 1. When every test is above the mark, the plan-path email named the first
//    test in list order while the results page named the one closest to the
//    line. Both now read snapshotFocusTest, so they name the same test.
// 2. The Week 1 email's gear sentence follows the equipment card, and
//    "keep the finish" only appears when the sessions carry a Finish line.

import { readFileSync } from "node:fs";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { LONGEVITY_TESTS, scoredLongevityTests, snapshotFocusTest, weakestLongevityTest } from "./longevityTests";
import { WEEK1_FOCUS_DOSE, snapshotGapCopy, week1FocusHeadline } from "./snapshotHandoff";
import { WEEK1_EMAIL_FOCUS, buildWeek1Email, week1EmailFocus } from "./week1Email";
import { planPathCaptureBody, planPathEquipment } from "./snapshotPlanEmail";

const state = vi.hoisted(() => ({
  readHandoff: vi.fn(),
  saveHandoff: vi.fn(),
  sendEmail: vi.fn(),
  addDoc: vi.fn(),
  sendMeta: vi.fn(),
}));

vi.mock("@/lib/firebase", () => ({ db: {} }));
vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, name: string) => ({ name }),
  addDoc: (...args: unknown[]) => state.addDoc(...args),
}));
vi.mock("@/lib/rateLimit", () => ({ checkRateLimit: () => ({ ok: true }) }));
vi.mock("@/lib/snapshotCarryStore", () => ({
  readSnapshotHandoffForCapture: (id: string) => state.readHandoff(id),
  saveSnapshotHandoff: (input: unknown) => state.saveHandoff(input),
}));
vi.mock("@/lib/email", () => ({ sendEmail: (args: unknown) => state.sendEmail(args) }));
vi.mock("@/lib/metaCapi", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/metaCapi")>()),
  sendMetaConversion: (args: unknown) => state.sendMeta(args),
}));

const ONBOARDING = readFileSync(new URL("../app/onboarding/page.tsx", import.meta.url), "utf8");
const TRIAL = "https://sfy-coach.vercel.app/onboarding?source=snapshot";
const HANDOFF = "abcdefghijABCDEFGHIJ_-12";
const GEAR = "with a pair of adjustable dumbbells and something to hang from";

// Every test above the mark. Single-leg balance is first in list order;
// Reaction time (240ms against 250ms) is the closest to the line.
const ALL_ABOVE: Record<string, number> = {
  balanceSeconds: 50,
  floorSitRise: 9,
  deadHangSeconds: 70,
  chairStandSeconds: 5,
  reactionMs: 240,
};

// Every test above the mark, with Dead hang closest to the line.
const ALL_ABOVE_HANG: Record<string, number> = {
  balanceSeconds: 58,
  floorSitRise: 10,
  deadHangSeconds: 62,
  chairStandSeconds: 4,
  reactionMs: 180,
};

// Two of five entered, both above the mark.
const PARTIAL_ABOVE: Record<string, number> = { balanceSeconds: 60, chairStandSeconds: 5.5 };

const MIXED: Record<string, number> = {
  balanceSeconds: 50,
  floorSitRise: 9,
  deadHangSeconds: 15,
  chairStandSeconds: 5,
  reactionMs: 200,
};

const CASES: [string, Record<string, number>][] = [
  ["all above, reaction closest", ALL_ABOVE],
  ["all above, hang closest", ALL_ABOVE_HANG],
  ["partial, all above", PARTIAL_ABOVE],
  ["mixed", MIXED],
];

function keyFor(name: string | null): string | null {
  return LONGEVITY_TESTS.find((t) => t.name === name)?.key ?? null;
}

describe("one focus test across the results page and the Week 1 email", () => {
  it("names the test closest to the line, not the first in list order, when every test is above the mark", () => {
    expect(weakestLongevityTest(ALL_ABOVE)).toBe("Reaction time");
    expect(weakestLongevityTest(ALL_ABOVE)).not.toBe(LONGEVITY_TESTS[0].name);
    expect(weakestLongevityTest(ALL_ABOVE_HANG)).toBe("Dead hang");
    expect(snapshotGapCopy(ALL_ABOVE)).toContain("Reaction time is the closest to the line");
    expect(snapshotGapCopy(ALL_ABOVE_HANG)).toContain("Dead hang is the closest to the line");
  });

  it("keeps the lowest test below the mark when one exists", () => {
    expect(weakestLongevityTest(MIXED)).toBe("Dead hang");
    expect(snapshotFocusTest(scoredLongevityTests(MIXED))?.key).toBe("deadHangSeconds");
    expect(snapshotFocusTest([])).toBeNull();
    expect(weakestLongevityTest({})).toBeNull();
  });

  for (const [label, values] of CASES) {
    it(`gap line, Week 1 card, handoff weak area, and both emails agree (${label})`, () => {
      const name = weakestLongevityTest(values);
      const key = keyFor(name);
      expect(key).not.toBeNull();
      // Results page: gap line names it and the Week 1 card doses it.
      expect(snapshotGapCopy(values)).toContain(`${name} is the`);
      expect(week1FocusHeadline(values)).toBe(WEEK1_FOCUS_DOSE[key!]);
      // Results-card email (values on file).
      expect(week1EmailFocus(values)).toEqual(WEEK1_EMAIL_FOCUS[key!]);
      // Plan-path email (handoff weak area only, no values).
      const plan = buildWeek1Email({ score: 80, values: {}, planPath: true, weakArea: name, trialUrl: TRIAL });
      expect(plan.text).toContain(`Your lowest test was ${name!.replace(/\u00d7/g, "x")}.`);
      expect(plan.text).toContain(`Your Week 1 focus: ${WEEK1_EMAIL_FOCUS[key!].headline}`);
      expect(plan.text).toContain(`Finish: ${WEEK1_EMAIL_FOCUS[key!].exercise},`);
    });
  }

  it("shares one helper instead of three copies of the pick", () => {
    const handoff = readFileSync(new URL("./snapshotHandoff.ts", import.meta.url), "utf8");
    const week1 = readFileSync(new URL("./week1Email.ts", import.meta.url), "utf8");
    for (const src of [handoff, week1]) {
      expect(src).toContain("snapshotFocusTest");
      expect(src).not.toMatch(/function (lowestScored|marginAboveMark)\b/);
    }
  });
});

describe("Week 1 email gear wording follows the equipment card", () => {
  const build = (equipment?: string | null) =>
    buildWeek1Email({
      score: 72,
      values: {},
      planPath: true,
      weakArea: "Dead hang",
      tier: "efficient",
      equipment,
      trialUrl: TRIAL,
    }).text;

  it("names no dumbbells or hanging gear for Bodyweight", () => {
    const text = build("bodyweight");
    expect(text).toContain("Below is the whole first week. Most of it needs no equipment. Skip any line that needs gear you don't have. Three sessions, 35 to 45 minutes each.");
    expect(text).not.toContain(GEAR);
    expect(text).not.toMatch(/adjustable dumbbells|something to hang from/);
  });

  it("names no home gear for Full gym", () => {
    const text = build("full_gym");
    expect(text).toContain("You can run it from this email. Three sessions");
    expect(text).not.toContain(GEAR);
  });

  it("keeps the original sentence when no card was picked; Home basics names no hang", () => {
    for (const eq of [undefined, null, "something-else"]) {
      expect(build(eq)).toContain(`You can run it from this email ${GEAR}. Three sessions`);
    }
    // Home basics has no pull-up bar (Derek, 2026-10-03).
    expect(build("home_basic")).toContain("You'll need a pair of adjustable dumbbells. A few lines use a band or a bench; swap or skip those if you don't have them. Three sessions");
    expect(build("home_basic")).not.toMatch(/something to hang from/);
    // Results-card email (no equipment question there) is unchanged.
    const results = buildWeek1Email({ score: 72, values: MIXED, trialUrl: TRIAL }).text;
    expect(results).toContain(`You can run it from this email ${GEAR}. Four sessions`);
  });

  it("validates the equipment value", () => {
    expect(planPathEquipment("bodyweight")).toBe("bodyweight");
    expect(planPathEquipment("home_basic")).toBe("home_basic");
    expect(planPathEquipment("full_gym")).toBe("full_gym");
    expect(planPathEquipment("barbell")).toBeNull();
    expect(planPathEquipment(undefined)).toBeNull();
  });
});

describe("keep the finish only when a Finish line exists", () => {
  it("says keep the finish when the sessions have a Finish line", () => {
    const text = buildWeek1Email({ score: 72, values: {}, planPath: true, weakArea: "Dead hang", trialUrl: TRIAL }).text;
    expect(text).toMatch(/^Finish: /m);
    expect(text).toContain("Cut the numbered list to the first two exercises and keep the finish. A short session beats a skipped one.");
  });

  for (const [label, input] of [
    ["plan path, no handoff", { score: null, values: {}, planPath: true, weakArea: null }],
    ["plan path, fallback weak area", { score: 70, values: {}, planPath: true, weakArea: "Overall movement" }],
    ["results card, every test skipped", { score: 60, values: {} }],
  ] as const) {
    it(`drops keep the finish when no session has a Finish line (${label})`, () => {
      const text = buildWeek1Email({ ...input, trialUrl: TRIAL }).text;
      expect(text).not.toMatch(/^Finish: /m);
      expect(text).not.toMatch(/keep the finish/i);
      expect(text).toContain("Cut the numbered list to the first two exercises. A short session beats a skipped one.");
      expect(text).not.toMatch(/[\u2014\u2013]/);
    });
  }
});

describe("plan path carries the equipment card to the email", () => {
  let POST: (req: unknown) => Promise<{ status: number }>;
  const req = (body: unknown) => ({ json: async () => body, nextUrl: { origin: "https://sfy-coach.vercel.app" } });

  beforeAll(async () => {
    delete process.env.MAILCHIMP_API_KEY;
    delete process.env.MAILCHIMP_AUDIENCE_ID;
    ({ POST } = (await import("../app/api/snapshot-capture/route")) as unknown as { POST: typeof POST });
  });

  beforeEach(() => {
    state.readHandoff.mockReset().mockResolvedValue({ age: 54, score: 72, weakArea: "Dead hang" });
    state.saveHandoff.mockReset().mockResolvedValue("savedHandoffId_1234567890");
    state.sendEmail.mockReset().mockResolvedValue(true);
    state.addDoc.mockReset().mockResolvedValue({ id: "lead1" });
    state.sendMeta.mockReset().mockResolvedValue(undefined);
  });

  it("puts a valid equipment card in the capture body and drops anything else", () => {
    const base = { email: "ada@example.com", handoffId: HANDOFF, timeTier: "efficient", eventId: "Lead_abc12345" };
    expect(planPathCaptureBody({ ...base, equipmentTier: "bodyweight" })?.equipmentTier).toBe("bodyweight");
    expect(planPathCaptureBody({ ...base, equipmentTier: "rack" })).not.toHaveProperty("equipmentTier");
    expect(planPathCaptureBody(base)).not.toHaveProperty("equipmentTier");
    const pick = ONBOARDING.slice(ONBOARDING.indexOf("const pick ="), ONBOARDING.indexOf("const quizBack"));
    expect(pick).toContain("equipmentTier: value,");
  });

  it("sends the Bodyweight wording on the plan path", async () => {
    const res = await POST(
      req({ email: "ada@example.com", eventId: "Lead_abc12345", path: "plan", handoffId: HANDOFF, timeTier: "efficient", equipmentTier: "bodyweight" })
    );
    expect(res.status).toBe(200);
    const mail = state.sendEmail.mock.calls[0][0] as { text: string };
    expect(mail.text).toContain("Most of it needs no equipment. Skip any line that needs gear you don't have. Three sessions");
    expect(mail.text).not.toContain(GEAR);
    expect(mail.text).toContain("and keep the finish");
    // Not stored on the lead.
    expect(state.addDoc.mock.calls[0][1]).not.toHaveProperty("equipmentTier");
  });

  it("ignores equipment on the results-card path", async () => {
    const res = await POST(
      req({ email: "ada@example.com", eventId: "Lead_abc12345", score: 72, values: MIXED, equipmentTier: "bodyweight" })
    );
    expect(res.status).toBe(200);
    const mail = state.sendEmail.mock.calls[0][0] as { text: string };
    expect(mail.text).toContain(GEAR);
  });
});
