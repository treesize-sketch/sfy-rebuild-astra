import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseDay } from "./parseSession";
import { absWeekFor, listDays, sliceDay, sliceWeek, sourceKeyFor } from "./sessionPlan";
import { BLOCK_SOURCES } from "./blockData";
import {
  WEEK1_EMAIL_FOCUS,
  WEEK1_EMAIL_PREHEADER,
  buildWeek1Email,
  trialLinksIn,
  week1EmailFocus,
  week1EmailSubject,
} from "./week1Email";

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

const TRIAL = "https://sfy-coach.vercel.app/pricing";

describe("snapshot Day-0 Week 1 email", () => {
  it("uses the locked subject and preheader lengths", () => {
    const subject = week1EmailSubject(72);
    expect(subject).toBe("Your Youthspan is 72. Here's Week 1.");
    expect(subject.length).toBeLessThanOrEqual(50);
    expect(WEEK1_EMAIL_PREHEADER).toBe("The whole week is in this email. Nothing to download.");
    expect(WEEK1_EMAIL_PREHEADER.length).toBeLessThanOrEqual(90);
  });

  it("maps the lowest test to the outline focus and omits performing-age when not supplied", () => {
    expect(week1EmailFocus(MIXED)).toEqual(WEEK1_EMAIL_FOCUS.deadHangSeconds);
    const mail = buildWeek1Email({ score: 72, values: MIXED, age: 55, trialUrl: TRIAL });
    expect(mail.text).toContain("Your Youthspan score is 72 out of 100.");
    expect(mail.text).toContain("You are 55.");
    expect(mail.text).not.toMatch(/performing like age/i);
    expect(mail.text).toContain("Your Week 1 focus: Hang time.");
    expect(mail.text).toContain("Dead hang, 3 sets, 15 to 20 s, at the end of every session.");
  });

  it("uses closest-to-the-line wording when nothing is below the mark", () => {
    const mail = buildWeek1Email({ score: 88, values: ALL_ABOVE, trialUrl: TRIAL });
    expect(mail.text).toContain("closest to the line");
    expect(mail.text).toContain("Your Week 1 focus: Faster hands.");
  });

  it("pulls Push Block week 1 from the authored program and does not invent lifts", () => {
    const mail = buildWeek1Email({ score: 72, values: MIXED, trialUrl: TRIAL });
    expect(mail.text).toContain("Push · Week 1 of 4");
    expect(mail.text).toMatch(/Four sessions, 50 to 55 minutes each/);
    expect(mail.text).toMatch(/Bench Press/);
    expect(mail.text).toMatch(/Back Squat/);
    expect(mail.text).not.toMatch(/\[exercise/);
    expect(mail.text).not.toMatch(/Goblet squat, 3 x 8, pause at the bottom/);

    const key = sourceKeyFor("push", "optimal");
    const src = BLOCK_SOURCES[key!];
    const weekText = sliceWeek(src, absWeekFor("push", 1));
    const authoredNames = listDays(weekText).flatMap((d) =>
      parseDay(sliceDay(weekText, d.id)).exercises.map((e) => e.name)
    );
    expect(authoredNames.some((n) => /Bench Press/i.test(n))).toBe(true);
    expect(authoredNames.some((n) => /Back Squat/i.test(n))).toBe(true);
    // Every numbered lift line in the email is an authored name (focus Finish is extra).
    const numbered = [...mail.text.matchAll(/^\d+\. (.+)$/gm)].map((m) => m[1]);
    expect(numbered.length).toBeGreaterThan(8);
    for (const line of numbered) {
      const name = line.split(",")[0];
      expect(authoredNames.some((n) => name.startsWith(n) || n.startsWith(name))).toBe(true);
    }
  });

  it("has one trial CTA, the card-held line, and none of the banned email words", () => {
    const mail = buildWeek1Email({
      score: 72,
      values: MIXED,
      firstName: "Alex",
      trialUrl: TRIAL,
    });
    expect(mail.text.startsWith("Hi Alex,")).toBe(true);
    expect(trialLinksIn(mail.text)).toEqual([TRIAL]);
    expect(mail.html).toContain(`href="${TRIAL}"`);
    expect((mail.html.match(/href="/g) || []).length).toBe(1);
    expect(mail.text).toContain("Card held by Stripe, not charged during the trial.");
    expect(mail.text).not.toMatch(/No card needed/i);
    expect(mail.text).not.toMatch(/[—]/);
    expect(mail.text).not.toMatch(/!/);
    expect(mail.text).not.toMatch(/fantastic|amazing|great job|journey|unlock/i);
    expect(mail.subject.length).toBeLessThanOrEqual(50);
    expect(mail.html).toContain(WEEK1_EMAIL_PREHEADER);
  });

  it("links back to the assigned questions", () => {
    const week1 = readFileSync(new URL("./week1Email.ts", import.meta.url), "utf8");
    expect(week1).toContain("snapshotQuestionsUrl");
    expect(week1).not.toContain("`${APP_URL}/pricing`");
  });
});

const CAPTURE = readFileSync(new URL("../app/api/snapshot-capture/route.ts", import.meta.url), "utf8");
  it("keeps Mailchimp tag + SCORE/WEAKAREA and sends Week 1 via Resend, not Mailchimp Email 1", () => {
    expect(CAPTURE).toContain('const SNAPSHOT_TAG = "youthspan-snapshot-2026"');
    expect(CAPTURE).toContain("SCORE:");
    expect(CAPTURE).toContain("WEAKAREA:");
    expect(CAPTURE).toContain("sendWeek1Email");
    expect(CAPTURE).toMatch(/do not also fire her 6003 Email 1/);
    expect(CAPTURE).not.toMatch(/mailchimp.*campaign/i);
    expect(CAPTURE).toContain("saveSnapshotHandoff");
    expect(CAPTURE).toContain("handoffId");
  });
