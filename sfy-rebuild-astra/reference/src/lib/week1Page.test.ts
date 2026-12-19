import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { BLOCK_SOURCES } from "./blockData";
import { parseDay } from "./parseSession";
import { absWeekFor, listDays, sliceDay, sliceWeek } from "./sessionPlan";
import {
  WEEK1_COPY,
  WEEK1_ONBOARDING_HREF,
  week1CarriedUtms,
  week1FunnelPayload,
  week1LiftsWithWeights,
  week1ScoreFromLocation,
  week1SessionLabel,
  week1Tracks,
  week1TrialHref,
  type Week1Session,
  type Week1Track,
} from "./week1Page";

const HTML_PATH = resolve(__dirname, "../../public/week1/index.html");

const HIGH_SKILL =
  /box jump|depth jump|broad jump|clap|plyo|clean|snatch|jerk|push press|jump lunge|skater|bound|barbell back squat|back squat/i;

function html(): string {
  return readFileSync(HTML_PATH, "utf8");
}

function loggedNames(key: string): string[][] {
  const week = sliceWeek(BLOCK_SOURCES[key], absWeekFor("push", 1));
  return listDays(week).map((d) => {
    const parsed = parseDay(sliceDay(week, d.id));
    return parsed.exercises
      .filter((e) => e.role !== "warmup" && e.role !== "cooldown" && !(e.role === "core" && !/\bcarry\b/i.test(e.name)))
      .map((e) => e.name);
  });
}

function namesOf(sessions: Week1Session[]): string[][] {
  return sessions.map((s) => [...s.power, ...s.lifts].map((m) => m.name));
}

function day(track: Week1Track, pattern: RegExp): Week1Session {
  const found = track.sessions.find((s) => pattern.test(s.label));
  if (!found) throw new Error("missing " + pattern);
  return found;
}

describe("week 1 page sessions", () => {
  const tracks = week1Tracks();

  it("starting out, gym: two on-ramp sessions, Thursday is Lat Pulldown and Suitcase Carry", () => {
    const gym = tracks.start.gym;
    expect(gym.sourceKey).toBe("push_onramp_gym");
    expect(gym.sessions).toHaveLength(2);
    expect(gym.days).toEqual([1, 4]);
    expect(gym.sessions.map((s) => s.label)).toEqual(listDays(sliceWeek(BLOCK_SOURCES[gym.sourceKey], 1)).map((d) => d.label));
    expect(namesOf(gym.sessions)).toEqual(loggedNames("push_onramp_gym"));
    const thu = day(gym, /^Thursday/);
    expect(thu.lifts.map((m) => m.name)).toEqual(["DB Bench Press", "Lat Pulldown", "Goblet Squat", "Suitcase Carry"]);
    expect(thu.power.map((m) => m.name)).toEqual(["Med Ball Rotational Throw"]);
    expect(thu.lifts.find((m) => m.name === "Lat Pulldown")?.sets).toBe(2);
    expect(thu.lifts.find((m) => m.name === "Suitcase Carry")?.sets).toBe(2);
    for (const s of gym.sessions) {
      expect(s.min).toMatch(/\d+\s*min/);
      const mins = Number(s.min.match(/\d+/)?.[0]);
      expect(mins).toBeGreaterThanOrEqual(20);
      expect(mins).toBeLessThanOrEqual(30);
      for (const m of [...s.power, ...s.lifts, ...s.core]) expect(m.name).not.toMatch(HIGH_SKILL);
    }
  });

  it("starting out, home: two on-ramp sessions, Thursday is DB Reverse Fly and Suitcase Carry", () => {
    const home = tracks.start.home;
    expect(home.sourceKey).toBe("push_onramp_home");
    expect(home.sessions).toHaveLength(2);
    expect(home.days).toEqual([1, 4]);
    expect(namesOf(home.sessions)).toEqual(loggedNames("push_onramp_home"));
    const thu = day(home, /^Thursday/);
    expect(thu.lifts.map((m) => m.name)).toEqual(["DB Bench Press", "Suitcase Carry", "Goblet Squat", "DB Reverse Fly"]);
    expect(thu.power.map((m) => m.name)).toEqual(["Pogo Hop"]);
    expect(thu.power[0].bodyweight).toBe(true);
    expect(thu.lifts.find((m) => m.name === "DB Reverse Fly")?.sets).toBe(2);
    expect(thu.lifts.find((m) => m.name === "Suitcase Carry")?.sets).toBe(2);
    const mon = day(home, /^Monday/);
    expect(mon.lifts.map((m) => m.name)).toContain("1-Arm DB Row");
    expect(mon.lifts.map((m) => m.name)).not.toContain("DB Reverse Fly");
    for (const s of home.sessions) {
      const mins = Number(s.min.match(/\d+/)?.[0]);
      expect(mins).toBeGreaterThanOrEqual(20);
      expect(mins).toBeLessThanOrEqual(30);
      for (const m of [...s.power, ...s.lifts, ...s.core]) expect(m.name).not.toMatch(HIGH_SKILL);
    }
  });

  it("already active, 3 days: efficient Push week 1, authored order and names", () => {
    const three = tracks.active["3"];
    expect(three.sourceKey).toBe("push_efficient");
    expect(three.sessions).toHaveLength(3);
    expect(three.days).toEqual([1, 3, 5]);
    expect(three.sessions.map((s) => s.label)).toEqual(
      listDays(sliceWeek(BLOCK_SOURCES["push_efficient"], absWeekFor("push", 1))).map((d) => d.label)
    );
    expect(namesOf(three.sessions)).toEqual(loggedNames("push_efficient"));
    expect(three.sessions.map((s) => s.title)).toEqual(["Lower Body", "Upper Body", "Full Body"]);
  });

  it("already active, 4 days: optimal Push week 1, authored order and names", () => {
    const four = tracks.active["4"];
    expect(four.sourceKey).toBe("push_optimal");
    expect(four.sessions).toHaveLength(4);
    expect(four.days).toEqual([1, 2, 4, 6]);
    expect(four.sessions.map((s) => s.label)).toEqual(
      listDays(sliceWeek(BLOCK_SOURCES["push_optimal"], absWeekFor("push", 1))).map((d) => d.label)
    );
    expect(namesOf(four.sessions)).toEqual(loggedNames("push_optimal"));
  });

  it("every logged move has a bubble count and a line to read", () => {
    const all = [tracks.start.gym, tracks.start.home, tracks.active["3"], tracks.active["4"]];
    for (const track of all) {
      for (const s of track.sessions) {
        expect(s.wu.length).toBeGreaterThan(0);
        expect(s.cd.length).toBeGreaterThan(0);
        expect(s.lifts.length).toBeGreaterThan(0);
        for (const m of [...s.power, ...s.lifts]) {
          expect(m.sets).toBeGreaterThan(0);
          expect(m.rx.length).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("week 1 utm merge and trial link", () => {
  const visit = "?utm_medium=email&utm_campaign=x&utm_content=y&utm_source=newsletter";

  it("keeps the defaults when the visit has no utm values", () => {
    expect(week1TrialHref(null)).toBe(WEEK1_ONBOARDING_HREF);
    expect(week1TrialHref(null, "")).toBe(WEEK1_ONBOARDING_HREF);
    expect(week1TrialHref(week1ScoreFromLocation("?s=64", ""), "?s=64")).toBe(WEEK1_ONBOARDING_HREF + "&s=64");
    expect(week1TrialHref(week1ScoreFromLocation("?s=64&utm_medium=email", ""), "?s=64&utm_medium=email")).toBe(
      WEEK1_ONBOARDING_HREF + "&utm_medium=email&s=64"
    );
    expect(week1CarriedUtms("")).toEqual({ utm_campaign: "week1_launch" });
    expect(week1CarriedUtms("?source=fb&plan=annual")).toEqual({ utm_campaign: "week1_launch" });
  });

  it("overrides utm_campaign and adds medium, content, and source when the visit has them", () => {
    expect(week1TrialHref(null, visit)).toBe(
      "https://sfy-coach.vercel.app/onboarding?plan=monthly&source=week1&utm_campaign=x&utm_medium=email&utm_content=y&utm_source=newsletter"
    );
    expect(week1TrialHref("64", "?utm_medium=email&utm_campaign=x&utm_content=y")).toBe(
      WEEK1_ONBOARDING_HREF.replace("utm_campaign=week1_launch", "utm_campaign=x") +
        "&utm_medium=email&utm_content=y&s=64"
    );
    expect(week1TrialHref(null, "?utm_content=y")).toBe(WEEK1_ONBOARDING_HREF + "&utm_content=y");
    const withSource = new URL(week1TrialHref(null, "?utm_source=ig"));
    expect(withSource.searchParams.get("source")).toBe("week1");
    expect(withSource.searchParams.get("plan")).toBe("monthly");
    expect(withSource.searchParams.get("utm_campaign")).toBe("week1_launch");
    expect(withSource.searchParams.get("utm_source")).toBe("ig");
  });

  it("drops an empty or dirty override and keeps week1_launch", () => {
    expect(week1TrialHref(null, "?utm_campaign=&utm_medium=")).toBe(WEEK1_ONBOARDING_HREF);
    expect(week1TrialHref(null, "?utm_campaign=%20%20")).toBe(WEEK1_ONBOARDING_HREF);
    expect(week1TrialHref(null, "?utm_campaign=%3Cscript%3Ealert")).toBe(
      WEEK1_ONBOARDING_HREF.replace("utm_campaign=week1_launch", "utm_campaign=scriptalert")
    );
    expect(week1CarriedUtms("?utm_medium=email&utm_campaign=x&utm_content=y")).toEqual({
      utm_campaign: "x",
      utm_medium: "email",
      utm_content: "y",
    });
  });

  it("puts the same carried utms on the page view and the start click", () => {
    const view = week1FunnelPayload({
      name: "landing_view",
      search: visit,
      anonId: "anon-id-1",
      sessionId: "sid-1",
      ts: "2026-10-24T00:00:00.000Z",
    });
    const click = week1FunnelPayload({
      name: "trial_click",
      search: visit,
      anonId: "anon-id-1",
      sessionId: "sid-1",
      uid: "uidAbc123XYZ",
      ts: "2026-10-24T00:00:01.000Z",
    });
    expect(view).toEqual({
      event: "landing_view",
      source: "week1",
      path: "/week1",
      ts: "2026-10-24T00:00:00.000Z",
      anonId: "anon-id-1",
      sessionId: "sid-1",
      utm_campaign: "x",
      utm_medium: "email",
      utm_content: "y",
      utm_source: "newsletter",
    });
    expect(click).toMatchObject({
      event: "trial_click",
      source: "week1",
      plan: "monthly",
      utm_campaign: "x",
      utm_medium: "email",
      utm_content: "y",
      utm_source: "newsletter",
      uid: "uidAbc123XYZ",
    });
    expect(click).not.toHaveProperty("path");
    const plain = week1FunnelPayload({
      name: "landing_view",
      search: "",
      anonId: "anon-id-1",
      sessionId: "sid-1",
      ts: "2026-10-24T00:00:00.000Z",
    });
    expect(plain.utm_campaign).toBe("week1_launch");
    expect(plain).not.toHaveProperty("utm_medium");
    expect(plain).not.toHaveProperty("utm_content");
    expect(plain).not.toHaveProperty("utm_source");
  });
});

describe("week 1 score passes through to the trial link", () => {
  it("?s= is appended, and the link keeps source=week1", () => {
    expect(week1TrialHref(null)).toBe(WEEK1_ONBOARDING_HREF);
    expect(week1TrialHref("")).toBe(WEEK1_ONBOARDING_HREF);
    expect(WEEK1_ONBOARDING_HREF).toContain("/onboarding?plan=monthly&source=week1&utm_campaign=week1_launch");
    expect(week1TrialHref(week1ScoreFromLocation("?s=64", ""))).toBe(WEEK1_ONBOARDING_HREF + "&s=64");
    expect(week1TrialHref(72)).toContain("source=week1");
    expect(week1TrialHref(72)).toContain("utm_campaign=week1");
    expect(week1TrialHref(72)).toContain("s=72");
    expect(week1TrialHref("007")).toBe(WEEK1_ONBOARDING_HREF + "&s=7");
    expect(week1TrialHref(101)).toBe(WEEK1_ONBOARDING_HREF);
    expect(week1TrialHref("nope")).toBe(WEEK1_ONBOARDING_HREF);
  });

  it("counts the eyebrow from that path's session list", () => {
    const tracks = week1Tracks();
    expect(week1SessionLabel("Mon", 0, tracks.start.gym.sessions)).toBe("Mon · Session 1 of 2");
    expect(week1SessionLabel("Thu", 1, tracks.start.gym.sessions)).toBe("Thu · Session 2 of 2");
    expect(week1SessionLabel("Mon", 0, tracks.start.home.sessions)).toBe("Mon · Session 1 of 2");
    expect(week1SessionLabel("Thu", 1, tracks.start.home.sessions)).toBe("Thu · Session 2 of 2");
    expect(week1SessionLabel("Mon", 0, tracks.active["3"].sessions)).toBe("Mon · Session 1 of 3");
    expect(week1SessionLabel("Fri", 2, tracks.active["3"].sessions)).toBe("Fri · Session 3 of 3");
    expect(week1SessionLabel("Mon", 0, tracks.active["4"].sessions)).toBe("Mon · Session 1 of 4");
    expect(week1SessionLabel("Sat", 3, tracks.active["4"].sessions)).toBe("Sat · Session 4 of 4");
    expect(tracks.start.gym.sessions).toHaveLength(2);
    expect(tracks.start.home.sessions).toHaveLength(2);
    expect(tracks.active["3"].sessions).toHaveLength(3);
    expect(tracks.active["4"].sessions).toHaveLength(4);
  });

  it("pluralizes the logged-lift summary", () => {
    expect(week1LiftsWithWeights(1)).toBe("lift with weights");
    expect(week1LiftsWithWeights(2)).toBe("lifts with weights");
    expect(week1LiftsWithWeights(0)).toBe("lifts with weights");
  });

  it("reads ?s= first, then ?score=, then #s", () => {
    expect(week1ScoreFromLocation("?s=55", "")).toBe("55");
    expect(week1ScoreFromLocation("?s=55&score=10", "#s3")).toBe("55");
    expect(week1ScoreFromLocation("?score=40", "")).toBe("40");
    expect(week1ScoreFromLocation("", "#s18")).toBe("18");
    expect(week1ScoreFromLocation("?s=101", "")).toBe("");
    expect(week1ScoreFromLocation("?s=", "#s9")).toBe("9");
  });
});

describe("week 1 page file", () => {
  const page = html();
  const text = page.replace(/<[^>]+>/g, "");

  it("embeds the parser tracks and the same score helpers", () => {
    const m = page.match(/<script type="application\/json" id="week1-data">([\s\S]*?)<\/script>/);
    expect(m).toBeTruthy();
    expect(JSON.parse(m![1])).toEqual(week1Tracks());

    const fns = page.slice(page.indexOf("function week1TrialHref"), page.indexOf("function liftState"));
    const context: {
      URLSearchParams: typeof URLSearchParams;
      week1TrialHref?: (s: unknown, search?: string) => string;
      week1CarriedUtms?: (search?: string) => Record<string, string>;
      week1FunnelPayload?: (
        name: string,
        search: string,
        anonId: string,
        sessionId: string,
        uid: string,
        ts: string
      ) => Record<string, string>;
      week1ScoreFromLocation?: (a: string, b: string) => string;
      week1SessionLabel?: (day: string, index: number, sessions: unknown[]) => string;
      week1LiftsWithWeights?: (n: number) => string;
    } = { URLSearchParams };
    vm.runInNewContext(
      fns +
        "\nthis.week1TrialHref = week1TrialHref;\nthis.week1CarriedUtms = week1CarriedUtms;\nthis.week1FunnelPayload = week1FunnelPayload;\nthis.week1ScoreFromLocation = week1ScoreFromLocation;\nthis.week1SessionLabel = week1SessionLabel;\nthis.week1LiftsWithWeights = week1LiftsWithWeights;",
      context,
    );
    const searches = [
      undefined,
      "",
      "?utm_medium=email&utm_campaign=x&utm_content=y",
      "?utm_medium=email&utm_campaign=x&utm_content=y&utm_source=newsletter",
      "?utm_source=ig",
      "?utm_campaign=",
      "?utm_campaign=%20%20",
      "?utm_campaign=%3Cscript%3Ealert",
      "?source=fb&plan=annual",
    ];
    for (const score of [null, "", "72", 72, 101, "nope", "007", 0]) {
      for (const search of searches) {
        expect(context.week1TrialHref!(score, search)).toBe(
          week1TrialHref(score as string | number | null, search)
        );
      }
    }
    expect(context.week1CarriedUtms!("?utm_medium=email&utm_campaign=x&utm_content=y")).toEqual(
      week1CarriedUtms("?utm_medium=email&utm_campaign=x&utm_content=y")
    );
    const payloadArgs = {
      name: "trial_click" as const,
      search: "?utm_medium=email&utm_campaign=x&utm_content=y&utm_source=newsletter",
      anonId: "anon-id-1",
      sessionId: "sid-1",
      uid: "uidAbc123XYZ",
      ts: "2026-10-24T00:00:00.000Z",
    };
    expect(
      context.week1FunnelPayload!(
        payloadArgs.name,
        payloadArgs.search,
        payloadArgs.anonId,
        payloadArgs.sessionId,
        payloadArgs.uid,
        payloadArgs.ts
      )
    ).toEqual(week1FunnelPayload(payloadArgs));
    expect(
      context.week1FunnelPayload!("landing_view", "", "anon-id-1", "sid-1", "", "2026-10-24T00:00:00.000Z")
    ).toEqual(
      week1FunnelPayload({
        name: "landing_view",
        search: "",
        anonId: "anon-id-1",
        sessionId: "sid-1",
        uid: "",
        ts: "2026-10-24T00:00:00.000Z",
      })
    );
    expect(context.week1ScoreFromLocation!("?s=64", "")).toBe("64");
    expect(context.week1TrialHref!(context.week1ScoreFromLocation!("?s=64", ""))).toBe(week1TrialHref("64"));
    const tracks = week1Tracks();
    expect(context.week1SessionLabel!("Mon", 0, tracks.start.gym.sessions)).toBe(
      week1SessionLabel("Mon", 0, tracks.start.gym.sessions),
    );
    expect(context.week1SessionLabel!("Thu", 1, tracks.start.home.sessions)).toBe("Thu · Session 2 of 2");
    expect(context.week1SessionLabel!("Mon", 0, tracks.active["3"].sessions)).toBe("Mon · Session 1 of 3");
    expect(context.week1SessionLabel!("Mon", 0, tracks.active["4"].sessions)).toBe("Mon · Session 1 of 4");
    expect(context.week1LiftsWithWeights!(1)).toBe(week1LiftsWithWeights(1));
    expect(context.week1LiftsWithWeights!(2)).toBe("lifts with weights");
    expect(page).toContain("week1SessionLabel(dayFor(cur), cur, sessions)");
    expect(page).toContain("sessions.forEach(function(x, i){");
    expect(page).toContain('href="https://sfy-coach.vercel.app/onboarding?plan=monthly&source=week1&utm_campaign=week1_launch"');
    expect(page).toContain('id="cta"');
    expect(page).toContain("$159 a year");
    expect(page).toContain('src="/_vercel/insights/script.js"');
    expect(page).toContain("window.va");
    expect(page).toContain('"sfy_funnel_anon"');
    expect(page).toContain('"sfy_funnel_sid"');
    expect(page).toContain('"sfy_funnel_uid"');
    expect(page).toContain('"/api/funnel-event"');
    expect(page).toContain("sendBeacon");
    expect(page).toContain("keepalive: true");
    expect(page).toContain("week1SendFunnel('trial_click', true)");
    expect(page).toContain("week1SendFunnel('landing_view', false)");
    expect(page).toContain("week1TrialHref(st.score, location.search)");
  });

  it("asks where you are starting and does not claim the on-ramp bypasses the assessment week", () => {
    for (const line of Object.values(WEEK1_COPY)) expect(text).toContain(line);
    expect(text).not.toMatch(/skips?\s+week\s*0/i);
    expect(text).not.toMatch(/no explosive lifts/i);
    expect(text).not.toMatch(/\bAI\b|machine learning|\bLLM\b/i);
    const tracks = week1Tracks();
    const blob = JSON.stringify(tracks);
    expect(blob).not.toMatch(/skips?\s+week\s*0/i);
  });
});
