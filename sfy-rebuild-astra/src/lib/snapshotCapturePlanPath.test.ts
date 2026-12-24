import {legacySnapshotGapCopy} from "./snapshotHandoff";
// Plan-path Week 1 email (PR 166 HOLD fix, 2026-10-03). The route used to send
// the plan path empty test values, so the email said the five tests still
// needed numbers right after someone finished all five. The handoff holds age,
// score, and weak area (never the five values), so the route now passes the
// weak area through. With no handoff the email mentions no score at all.

import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  readHandoff: vi.fn(),
  saveHandoff: vi.fn(),
  sendEmail: vi.fn(),
  addDoc: vi.fn(),
  sendMeta: vi.fn(),
}));

vi.mock("@/server/identity",()=>({localAdmin:()=>({db:{collection:(name:string)=>({add:(row:unknown)=>state.addDoc({name},row)})}})}));
vi.mock("@/server/rateLimit", () => ({ checkRateLimit: () => ({ ok: true }) }));
vi.mock("@/lib/snapshotCarryStore", () => ({
  readSnapshotHandoffForCapture: (id: string) => state.readHandoff(id),
  saveSnapshotHandoff: (input: unknown) => state.saveHandoff(input),
}));
vi.mock("@/lib/email", () => ({ sendEmail: (args: unknown) => state.sendEmail(args) }));


vi.mock("@/lib/metaCapi",()=>({sendMetaConversion:state.sendMeta}));
type SentEmail = { to: string; subject: string; text: string; html: string };
type RouteRes = { status: number; json: () => Promise<Record<string, unknown>> };
let POST: (req: unknown) => Promise<RouteRes>;

const HANDOFF = "abcdefghijABCDEFGHIJ_-12";

function req(body: unknown) {
  return { json: async () => body, nextUrl: { origin: "https://sfy-coach.vercel.app" } };
}

async function capture(body: Record<string, unknown>): Promise<{ status: number; mail: SentEmail }> {
  const res = await POST(req({ email: "ada@example.com", eventId: "Lead_abc12345", ...body }));
  expect(state.sendEmail).toHaveBeenCalledTimes(1);
  return { status: res.status, mail: state.sendEmail.mock.calls[0][0] as SentEmail };
}

beforeAll(async () => {
  vi.stubEnv("SFY_MAIL_EMULATOR",undefined);
  vi.stubEnv("MAILCHIMP_API_KEY",undefined);
  vi.stubEnv("MAILCHIMP_AUDIENCE_ID",undefined);
  ({ POST } = (await import("../app/api/snapshot-capture/route")) as unknown as { POST: typeof POST });
});

beforeEach(() => {
  state.readHandoff.mockReset();
  state.saveHandoff.mockReset().mockResolvedValue("savedHandoffId_1234567890");
  state.sendEmail.mockReset().mockResolvedValue(true);
  state.addDoc.mockReset().mockResolvedValue({ id: "lead1" });
  state.sendMeta.mockReset().mockResolvedValue(undefined);
});

describe("plan path with a handoff", () => {
  it("uses the handoff score, age, and weak area, and never says the tests need numbers", async () => {
    state.readHandoff.mockResolvedValue({ age: 54, score: 72, weakArea: "Dead hang" });
    const { status, mail } = await capture({ path: "plan", handoffId: HANDOFF, timeTier: "efficient" });
    expect(status).toBe(200);
    expect(state.readHandoff).toHaveBeenCalledWith(HANDOFF);
    expect(mail.subject).toBe("Your Youthspan is 72. Here's Week 1.");
    expect(mail.text).toContain("Your Youthspan score is 72 out of 100. You are 54.");
    expect(mail.text).toContain("Your lowest test was Dead hang. That is where Week 1 starts.");
    expect(mail.text).toContain("Your Week 1 focus: Hang time.");
    expect(mail.text).toMatch(/^Finish: Dead hang, 3 sets/m);
    expect(mail.text).toContain("Three sessions, 35 to 45 minutes each.");
    expect(mail.text).not.toMatch(/still need numbers|need numbers|in this email\./i);
    expect(mail.text).toContain("You got this email because you asked for your first week at");
    expect(mail.text).not.toMatch(/[\u2014\u2013]/);
    // The handoff link is the one already on the questions screen. No second handoff write.
    expect(state.saveHandoff).not.toHaveBeenCalled();
    expect(mail.text).toContain(`snap=${HANDOFF}`);
  });

  it("maps every test name the results page can store to its Week 1 focus", async () => {
    const cases: [string, string, string][] = [
      ["Single-leg balance", "Single-leg balance", "Stand on one leg longer."],
      ["Floor sit-to-stand", "Floor sit-to-stand", "Get up off the floor with fewer hands."],
      ["Dead hang", "Dead hang", "Hang time."],
      ["5\u00d7 chair sit-to-stand", "5x chair sit-to-stand", "Faster out of the chair."],
      ["Reaction time", "Reaction time", "Faster hands."],
    ];
    for (const [stored, shown, headline] of cases) {
      state.sendEmail.mockClear();
      state.readHandoff.mockResolvedValue({ age: 60, score: 64, weakArea: stored });
      const { mail } = await capture({ path: "plan", handoffId: HANDOFF });
      expect(mail.text).toContain(`Your lowest test was ${shown}. That is where Week 1 starts.`);
      expect(mail.text).toContain(`Your Week 1 focus: ${headline}`);
    }
  });

  it("keeps the score but names no test when the handoff has only the fallback weak area", async () => {
    state.readHandoff.mockResolvedValue({ age: 54, score: 70, weakArea: "Overall movement" });
    const { mail } = await capture({ path: "plan", handoffId: HANDOFF });
    expect(mail.text).toContain("Your Youthspan score is 70 out of 100.");
    expect(mail.text).toContain("Your Youthspan score is 70 out of 100. You are 54.\n\nBelow is the whole first week.");
    expect(mail.text).not.toMatch(/Your Week 1 focus|lowest test|need numbers|Thanks for taking/i);
  });
});

describe("plan path with no handoff", () => {
  for (const [label, body] of [
    ["no snap id on the page", { path: "plan" }],
    ["a snap id the lookup cannot find", { path: "plan", handoffId: HANDOFF }],
  ] as const) {
    it(`mentions no score and no missing numbers (${label})`, async () => {
      state.readHandoff.mockResolvedValue(null);
      const { status, mail } = await capture({ ...body });
      expect(status).toBe(200);
      expect(mail.subject).toBe("Your first week of training is here.");
      expect(mail.text.startsWith("Hi,\n\nThanks for taking the Youthspan Snapshot.\n\nBelow is the whole first week.")).toBe(true);
      expect(mail.text).not.toMatch(/score/i);
      expect(mail.text).not.toMatch(/numbers|baseline|lowest test|Week 1 focus/i);
      expect(mail.subject).not.toMatch(/score/i);
      expect(mail.text).toContain("Push · Week 1 of 4");
      expect(mail.text).toContain("Everything above is in the app already. It picks today's session");
      expect(mail.text).not.toMatch(/[\u2014\u2013]/);
    });
  }
});

describe("results-card path is unchanged", () => {
  it("still builds the gap line from the five values it was sent", async () => {
    const values = { balanceSeconds: 50, floorSitRise: 9, deadHangSeconds: 15, chairStandSeconds: 5, reactionMs: 200 };
    const { mail } = await capture({ score: 72, age: 55, values });
    expect(state.readHandoff).not.toHaveBeenCalled();
    expect(state.saveHandoff).toHaveBeenCalledTimes(1);
    expect(mail.subject).toBe("Your Youthspan is 72. Here's Week 1.");
    expect(mail.text).toContain("Your Youthspan score is 72 out of 100. You are 55.");
    expect(legacySnapshotGapCopy(values)).toContain("Dead hang is the one below it");
    expect(mail.text).toContain("Dead hang is the one to work on first: 15s against a 60s target.");
    expect(mail.text).toContain("Your Week 1 focus: Hang time.");
    expect(mail.text).toContain("You got this email because you saved your Youthspan Snapshot at");
  });
});

it("keeps a saved lead on delivery failure and counts only saved leads",async()=>{
  state.sendEmail.mockResolvedValue(false);
  const body={email:"test@example.test",eventId:"Lead_abc12345"};
  const saved=await POST(req(body));
  expect(await saved.json()).toMatchObject({ok:true,storedInFirestore:true,week1EmailSent:false});
  expect(state.sendMeta).toHaveBeenCalledWith({event:expect.objectContaining({eventId:body.eventId})});
  state.addDoc.mockRejectedValue(new Error("offline"));
  expect((await POST(req(body))).status).toBe(502);
  expect(state.sendMeta).toHaveBeenCalledTimes(1);
});
