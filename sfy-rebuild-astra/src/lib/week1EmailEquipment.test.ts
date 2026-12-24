import {beforeAll,beforeEach,vi} from "vitest";
const HANDOFF="abcdefghijABCDEFGHIJ_-12";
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


// The plan-path Week 1 email runs its session lifts through the same equipment
// swap the app uses for the plan (applyEquipmentTier, as on the workout page),
// so a Bodyweight or Home basics member sees the Week 1 lifts they will see in
// the app. Lift lines read like Full gym (name, sets x reps, rest), with no
// swap notes. The focus and Finish lines are email-only and print as written,
// except that a Dead hang focus on a geared card names the app's grip hold.
// Full gym and the no-card results-card email are unchanged.

import { describe, expect, it } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import type { ClassicExercise } from "./classicSegments";
import { applyEquipmentTier, prescribeEquipment, type EquipmentTier } from "./equipmentTier";
import { parseDay } from "./parseSession";
import { absWeekFor, listDays, sliceDay, sliceWeek, sourceKeyFor, type Tier } from "./sessionPlan";
import { WEEK1_EMAIL_FOCUS, legacyWeek1Preview, buildWeek1Email as currentEmail, pushWeek1Sessions } from "./week1Email";

const TRIAL = "https://sfy-coach.vercel.app/onboarding?source=snapshot";
const TRACKS: Tier[] = ["efficient", "optimal"];
const GEARED: EquipmentTier[] = ["home_basic", "bodyweight"];
const NOT_LIFTS = ["warmup", "core", "cooldown", "power-primer"];

describe.each([
  { version: "October", buildWeek1Email: legacyWeek1Preview, prescribe: applyEquipmentTier, body: "Single-Leg Hip Thrust", home: "Single-Leg DB Hip Thrust" },
  { version: "lesson 25c", buildWeek1Email: currentEmail, prescribe: prescribeEquipment, body: "Glute Bridge", home: "DB Hip Thrust" },
])("$version", ({buildWeek1Email, prescribe, body, home}) => {
/** Match the same revision of the workout playbook. */
function appWeek1(tier: Tier, equipment: EquipmentTier) {
  const src = BLOCK_SOURCES[sourceKeyFor("push", tier)!];
  const week = sliceWeek(src, absWeekFor("push", 1));
  return listDays(week).map((d) => {
    const parsed = parseDay(sliceDay(week, d.id));
    const classic: ClassicExercise[] = parsed.exercises.map((e) => ({
      name: e.name,
      role: e.role,
      rest: e.rest,
      coachingCue: e.cue,
      prTracked: e.prTracked,
      sets: [],
    }));
    const out = prescribe(classic, equipment).exercises;
    return {
      primer: out.find((e) => e.role === "power-primer")?.name ?? null,
      lifts: out.filter((e) => !NOT_LIFTS.includes(e.role)).map((e) => e.name),
      cooldown: out.find((e) => e.role === "cooldown")?.coachingCue ?? null,
    };
  });
}

/** The email's sessions, read back line by line. */
function emailWeek1(text: string) {
  const block = text.split("Push · Week 1 of 4")[1].split("\nHow to run it")[0];
  return block
    .split(/\n(?=Session \d+: )/)
    .filter((s) => s.trim().startsWith("Session "))
    .map((s) => {
      const lines = s.trim().split("\n");
      const primer = lines.find((l) => l.startsWith("Power primer: "));
      return {
        primer: primer ? primer.slice("Power primer: ".length) : null,
        lifts: lines.filter((l) => /^\d+\. /.test(l)).map((l) => l.replace(/^\d+\. /, "")),
        cooldown: lines.find((l) => l.startsWith("Cooldown: "))?.slice("Cooldown: ".length) ?? null,
        finish: lines.find((l) => l.startsWith("Finish: ")) ?? null,
      };
    });
}

/** Name part of a lift line: everything before ", <sets> x". */
const liftName = (line: string) => line.replace(/, \d+ x .*$/, "");

/** A spaced hyphen used as a dash, a real dash, or an arrow. */
const DASH_OR_ARROW = /[\u2014\u2013\u2192]| - /;

const ascii = (s: string) => s.replace(/[\u2014\u2013]/g, "-").replace(/\u00d7/g, "x").replace(/\*/g, "").replace(/\s+/g, " ").trim();

function plan(equipment: string | null, tier: Tier, weakArea: string | null = "Dead hang") {
  return buildWeek1Email({ score: 72, values: {}, planPath: true, weakArea, tier, equipment, trialUrl: TRIAL }).text;
}

describe("plan-path Week 1 email follows the app's equipment swap", () => {
  for (const equipment of GEARED) {
    for (const tier of TRACKS) {
      it(`lists the same Week 1 lifts, primers, and cooldowns the app shows (${equipment}, ${tier})`, () => {
        const app = appWeek1(tier, equipment);
        const email = emailWeek1(plan(equipment, tier));
        expect(email).toHaveLength(app.length);
        email.forEach((day, i) => {
          // Each email line is the app's name, then the authored dose and rest.
          expect(day.lifts.map(liftName)).toEqual(app[i].lifts.map(ascii));
          expect(day.primer ? liftName(day.primer) : null).toBe(app[i].primer ? ascii(app[i].primer!) : null);
          expect(day.cooldown).toBe(app[i].cooldown ? ascii(app[i].cooldown!) : null);
        });
      });
    }
  }

  it("Bodyweight drops the barbell, kettlebell, and pull-up names the app swaps out", () => {
    const text = plan("bodyweight", "efficient");
    for (const name of ["KB Clean", "Back Squat", "Barbell Hip Thrust", "Barbell Row", "Pull-Ups", "Med Ball"]) {
      expect(text).not.toContain(name);
    }
    expect(text).not.toMatch(/^\d+\. (Pin )?Bench Press,/m);
    for (const line of ["1. Squat Jump, 3 x 5, rest 90s", "2. Bulgarian Split Squat, 3 x 8", `3. ${body}`, "2. Push-Up, 3 x 8", "3. Inverted Row", "4. Pike Push-Up"]) {
      expect(text).toContain(line);
    }
    // Same shape as a Full gym lift line: no ladder note.
    expect(text).toContain("\n2. Push-Up, 3 x 8, rest 2-3min\n");
    expect(text).not.toMatch(/Ladder \d|Full range|No bar\/rings|Match effort/);
  });

  it("Home basics gets the dumbbell and band versions with no swap notes", () => {
    const text = plan("home_basic", "optimal");
    for (const name of ["KB Clean", "KB Swing", "Back Squat", "Pin Squat", "Weighted Pull-Up", "Med Ball"]) {
      expect(text).not.toContain(name);
    }
    expect(text).not.toMatch(/^\d+\. (Pin )?Bench Press,/m);
    for (const name of ["DB Clean", "Goblet Squat", home, "DB Bench Press", "Band Lat Pulldown", "Skater Hop"]) {
      expect(text).toContain(name);
    }
    if (prescribe === prescribeEquipment) expect(text).not.toContain("Single-Leg DB Hip Thrust");
    // Same shape as a Full gym lift line: no effort note.
    expect(text).toContain("\n2. DB Bench Press, 3 x 10, rest 2-2.5min\n");
    expect(text).not.toMatch(/Match effort|Floor press|Ladder \d|Anchor a band/);
    expect(plan("home_basic", "efficient")).toContain("1-Arm DB Row");
  });

  it("prints the focus and Finish lines as written, with the grip hold for a Dead hang on geared cards", () => {
    const focus = WEEK1_EMAIL_FOCUS.deadHangSeconds;
    const finish = `Finish: ${focus.exercise}, ${focus.dose}`;
    expect(finish).toBe("Finish: Dead hang, 3 sets, 15 to 20 s, at the end of every session. Target 45 to 60 s total.");
    const HOLD: Record<string, string> = { home_basic: "DB Farmer Hold", bodyweight: "Anchored Towel Row Hold" };
    for (const equipment of ["home_basic", "bodyweight", "full_gym", null]) {
      const exercise = HOLD[equipment ?? ""] ?? focus.exercise;
      const focusLines = `Your Week 1 focus: ${focus.headline}\n${equipment === "home_basic" ? "No bar needed: a heavy hold trains the grip your hang test measures.\n" : ""}${exercise}, ${focus.dose.replace(/\.+$/, "")}.`;
      for (const tier of TRACKS) {
        const text = plan(equipment, tier);
        expect(text).toContain(focusLines);
        const days = emailWeek1(text);
        expect(days.length).toBeGreaterThan(0);
        for (const day of days) expect(day.finish).toBe(finish.replace("Dead hang", exercise));
        // The cooldown hang becomes a Doorway Lat Stretch on geared cards
        // (Derek, 2026-10-03); the focus and Finish lines never do.
        const focusAndFinish = text.split("\n").filter((l) => /^(Finish: |Your Week 1 focus: |Dead hang, |DB Farmer Hold, |Anchored Towel Row Hold, )/.test(l)).join("\n");
        expect(focusAndFinish).not.toContain("Doorway Lat Stretch");
        if (equipment === "full_gym" || equipment === null) expect(text).not.toContain("Doorway Lat Stretch");
        expect(text).toContain("and keep the finish");
      }
    }
    // Another focus test, same rule.
    const chair = WEEK1_EMAIL_FOCUS.chairStandSeconds;
    const text = buildWeek1Email({ score: 72, values: {}, planPath: true, weakArea: "5\u00d7 chair sit-to-stand", tier: "efficient", equipment: "bodyweight", trialUrl: TRIAL }).text;
    expect(text).toContain(`Finish: ${chair.exercise}, ${chair.dose}`);
  });

  it("Bodyweight says most of it needs no equipment; other cards keep their sentence", () => {
    const line = "Below is the whole first week. Most of it needs no equipment. Skip any line that needs gear you don't have. Three sessions";
    expect(plan("bodyweight", "efficient")).toContain(line);
    expect(plan("bodyweight", "optimal")).toContain("Skip any line that needs gear you don't have. Four sessions");
    expect(plan("full_gym", "efficient")).toContain("Below is the whole first week. You can run it from this email. Three sessions");
    const gear = "You can run it from this email with a pair of adjustable dumbbells and something to hang from. Three sessions";
    expect(plan(null, "efficient")).toContain(gear);
    // Home basics has no pull-up bar (Derek, 2026-10-03).
    expect(plan("home_basic", "efficient")).toContain("You'll need a pair of adjustable dumbbells. A few lines use a band or a bench; swap or skip those if you don't have them. Three sessions");
    for (const equipment of ["home_basic", "full_gym", null]) expect(plan(equipment, "efficient")).not.toContain("Most of it needs no equipment");
  });

  it("drops the pick-a-weight line for Bodyweight only", () => {
    const line = "- Pick a weight you could do 2 more reps with.";
    expect(plan("bodyweight", "efficient")).not.toContain(line);
    for (const equipment of ["home_basic", "full_gym", null]) expect(plan(equipment, "efficient")).toContain(line);
    expect(buildWeek1Email({ score: 72, values: { deadHangSeconds: 10 }, trialUrl: TRIAL }).text).toContain(line);
  });

  it("leaves Full gym and the no-card email exactly as before", () => {
    for (const tier of TRACKS) {
      // Only the gear sentence from the equipment card differs (PR #168).
      expect(plan("full_gym", tier)).toBe(plan(null, tier).replace(" with a pair of adjustable dumbbells and something to hang from", ""));
      const focus = WEEK1_EMAIL_FOCUS.deadHangSeconds;
      expect(pushWeek1Sessions(tier, focus, "full_gym")).toBe(pushWeek1Sessions(tier, focus));
      expect(plan(null, tier)).toContain("Finish: Dead hang, 3 sets, 15 to 20 s, at the end of every session. Target 45 to 60 s total.");
    }
    const results = buildWeek1Email({ score: 72, values: { deadHangSeconds: 10 }, trialUrl: TRIAL }).text;
    expect(results).toContain("KB Clean");
    expect(results).toContain("Bench Press");
  });

  it("adds no dash or arrow on any card", () => {
    for (const tier of TRACKS) {
      const fullGym = plan("full_gym", tier);
      // The authored session titles, warmups, and core lines already carry
      // " - " and an arrow on every card (since #166). The swap must add none.
      const authored = fullGym.split("\n").filter((l) => DASH_OR_ARROW.test(l));
      for (const equipment of ["home_basic", "bodyweight", "full_gym", null]) {
        const text = plan(equipment, tier);
        expect(text).not.toMatch(/[\u2014\u2013]/);
        expect(text.split("\n").filter((l) => DASH_OR_ARROW.test(l))).toEqual(authored);
        // Lift, primer, focus, and Finish lines never carry one.
        for (const line of text.split("\n")) {
          if (/^(\d+\. |Power primer: |Finish: |Your Week 1 focus: )/.test(line)) expect(line).not.toMatch(DASH_OR_ARROW);
        }
      }
    }
  });
});
});

describe("capture route sends the swapped week for the equipment card", () => {
  let POST: (req: unknown) => Promise<{ status: number }>;
  const req = (body: unknown) => ({ json: async () => body, nextUrl: { origin: "https://sfy-coach.vercel.app" } });

  beforeAll(async () => {
    vi.stubEnv("SFY_MAIL_EMULATOR",undefined);
  vi.stubEnv("MAILCHIMP_API_KEY",undefined);
    vi.stubEnv("MAILCHIMP_AUDIENCE_ID",undefined);
    ({ POST } = (await import("../app/api/snapshot-capture/route")) as unknown as { POST: typeof POST });
  });

  beforeEach(() => {
    state.readHandoff.mockReset().mockResolvedValue({ age: 54, score: 72, weakArea: "Dead hang" });
    state.saveHandoff.mockReset().mockResolvedValue("savedHandoffId_1234567890");
    state.sendEmail.mockReset().mockResolvedValue(true);
    state.addDoc.mockReset().mockResolvedValue({ id: "lead1" });
    state.sendMeta.mockReset().mockResolvedValue(undefined);
  });

  it("Bodyweight on the plan path gets the bodyweight week", async () => {
    const res = await POST(
      req({ email: "ada@example.com", eventId: "Lead_abc12345", path: "plan", handoffId: HANDOFF, timeTier: "efficient", equipmentTier: "bodyweight" })
    );
    expect(res.status).toBe(200);
    const mail = state.sendEmail.mock.calls[0][0] as { text: string };
    expect(mail.text).toContain("1. Squat Jump");
    expect(mail.text).not.toContain("Back Squat");
    expect(mail.text).toContain("Finish: Anchored Towel Row Hold, 3 sets, 15 to 20 s");
  });

  it("the results-card path keeps the authored week even if a card is sent", async () => {
    const res = await POST(
      req({ email: "ada@example.com", eventId: "Lead_abc12345", score: 72, values: { deadHangSeconds: 10 }, equipmentTier: "bodyweight" })
    );
    expect(res.status).toBe(200);
    const mail = state.sendEmail.mock.calls[0][0] as { text: string };
    expect(mail.text).toContain("Back Squat");
    expect(mail.text).toContain("Finish: Dead hang");
  });
});
