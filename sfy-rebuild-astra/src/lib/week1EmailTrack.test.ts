import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WEEK1_SESSIONS_BY_TRACK, week1Track } from "./snapshotHandoff";
import { buildWeek1Email, trialLinksIn } from "./week1Email";

const CAPTURE = readFileSync(new URL("../app/api/snapshot-capture/route.ts", import.meta.url), "utf8");
const SNAPSHOT_PAGE = readFileSync(new URL("../app/snapshot/page.tsx", import.meta.url), "utf8");

const MIXED: Record<string, number> = {
  balanceSeconds: 50,
  floorSitRise: 9,
  deadHangSeconds: 15,
  chairStandSeconds: 5,
  reactionMs: 200,
};

const TRIAL = "https://sfy-coach.vercel.app/pricing";

function sessionCount(text: string): number {
  return [...text.matchAll(/^Session \d+: /gm)].length;
}

describe("Week 1 email follows the chosen track", () => {
  it("says three sessions on the 3-day track and lists three", () => {
    const mail = buildWeek1Email({ score: 72, values: MIXED, tier: "efficient", trialUrl: TRIAL });
    expect(mail.text).toContain("Three sessions, 35 to 45 minutes each.");
    expect(mail.text).not.toMatch(/Four sessions/);
    expect(sessionCount(mail.text)).toBe(WEEK1_SESSIONS_BY_TRACK.efficient);
  });

  it("says four sessions on the 4-day track and lists four", () => {
    const mail = buildWeek1Email({ score: 72, values: MIXED, tier: "optimal", trialUrl: TRIAL });
    expect(mail.text).toContain("Four sessions, 50 to 55 minutes each.");
    expect(mail.text).not.toMatch(/Three sessions/);
    expect(sessionCount(mail.text)).toBe(WEEK1_SESSIONS_BY_TRACK.optimal);
  });

  it("keeps the existing four-session email when there is no track", () => {
    const none = buildWeek1Email({ score: 72, values: MIXED, trialUrl: TRIAL });
    const optimal = buildWeek1Email({ score: 72, values: MIXED, tier: "optimal", trialUrl: TRIAL });
    expect(none.text).toBe(optimal.text);
    expect(none.text).toContain("Four sessions, 50 to 55 minutes each.");
    const routeNoTrack = buildWeek1Email({
      score: 72,
      values: MIXED,
      tier: week1Track(null) ?? undefined,
      trialUrl: TRIAL,
    });
    expect(routeNoTrack.text).toBe(none.text);
  });

  it("keeps the 3-day email inside the email copy rules", () => {
    const mail = buildWeek1Email({ score: 72, values: MIXED, tier: "efficient", trialUrl: TRIAL });
    expect(mail.subject).toBe("Your Youthspan is 72. Here's Week 1.");
    expect(trialLinksIn(mail.text)).toEqual([TRIAL]);
    expect((mail.html.match(/href="/g) || []).length).toBe(1);
    expect(mail.text).toContain("Card held by Stripe, not charged during the trial.");
    expect(mail.text).not.toMatch(/[—]/);
    expect(mail.text).not.toMatch(/!/);
    expect(mail.text).not.toMatch(/fantastic|amazing|great job|journey|unlock/i);
    expect(mail.text).not.toMatch(/Efficient|Optimal/);
  });
});

describe("week1Track", () => {
  it("accepts only the two track answers the questions store", () => {
    expect(week1Track("efficient")).toBe("efficient");
    expect(week1Track("optimal")).toBe("optimal");
    for (const value of [undefined, null, "", "Efficient", "OPTIMAL", "full_gym", 3, {}, ["efficient"]]) {
      expect(week1Track(value)).toBeNull();
    }
  });
});

describe("the track reaches the Week 1 email and nothing else", () => {
  it("sends the same track the Week 1 card shows", () => {
    const sendResults = SNAPSHOT_PAGE.slice(
      SNAPSHOT_PAGE.indexOf("async function sendResults"),
      SNAPSHOT_PAGE.indexOf("async function buildPlan")
    );
    expect(sendResults).toContain("timeTier: track,");
  });

  it("passes the checked track to sendWeek1Email only", () => {
    expect(CAPTURE).toContain('import { week1Track } from "@/lib/snapshotHandoff"');
    const sendAt = CAPTURE.indexOf("sendWeek1Email({");
    const send = CAPTURE.slice(sendAt, CAPTURE.indexOf("}).catch", sendAt));
    expect(send).toContain("tier: week1Track(timeTier) ?? undefined,");
    // Destructure, body type, and the email call. Nowhere else.
    expect(CAPTURE.match(/timeTier/g)).toHaveLength(3);
    const leadsAt = CAPTURE.indexOf('localAdmin().db.collection("leads").add(');
    expect(CAPTURE.slice(leadsAt, CAPTURE.indexOf("storedInFirestore = true", leadsAt))).not.toMatch(/tier/i);
    const mergeAt = CAPTURE.indexOf("merge_fields: {");
    expect(CAPTURE.slice(mergeAt, CAPTURE.indexOf("signal:", mergeAt))).not.toMatch(/tier/i);
    const handoffAt = CAPTURE.indexOf("saveSnapshotHandoff({");
    expect(CAPTURE.slice(handoffAt, CAPTURE.indexOf("});", handoffAt))).not.toMatch(/tier/i);
  });
});
