import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import StartingNumbersCard from "../components/StartingNumbersCard";
import SessionOneWin from "../components/SessionOneWin";
import AgeGroupCompareOffer from "../components/AgeGroupCompare";
import { week0ScoreLine } from "./revealDepth";
import { REVEAL_COPY } from "./revealPolish";
import {
  WEEK0_GIFT,
  sessionOneCtaLabel,
  sessionOneWin,
  week0CardCopy,
} from "./postSignup";

const BANNED = /—|shame|behind|missed|fail|prove|confetti/i;

describe("week 0 gift", () => {
  it("keeps the B2 score sentence and omits it when there is no score", () => {
    const withScore = week0CardCopy(72);
    expect(withScore.mode).toBe("score");
    expect(withScore.body).toBe(week0ScoreLine(72));
    expect(withScore.body).toBe(
      "Your Snapshot gave you a Youthspan score of 72. Week 0 adds your lift baselines so Week 22 can show both moving."
    );

    const plain = week0CardCopy(null);
    expect(plain.mode).toBe("plain");
    expect(plain.body).toBe(WEEK0_GIFT.plain);
    expect(plain.body).not.toMatch(/Snapshot|Youthspan|score of/i);
    expect(week0CardCopy(undefined).body).toBe(WEEK0_GIFT.plain);
    expect(week0CardCopy(Number.NaN).mode).toBe("plain");
  });

  it("frames the card as a gift, with no em dashes", () => {
    expect(WEEK0_GIFT.title).toBe("Find your starting numbers.");
    const blob = [WEEK0_GIFT.title, WEEK0_GIFT.plain, WEEK0_GIFT.cta, WEEK0_GIFT.train, week0CardCopy(72).body].join("\n");
    expect(blob).not.toMatch(BANNED);
    expect(blob).not.toMatch(/Assessment Week/);
    expect(blob).toMatch(/Week 22/);
  });
});

describe("session one win", () => {
  it("names what they did and what is next, in one short beat", () => {
    const win = sessionOneWin({ sets: 12, movements: 6 });
    expect(win.headline).toBe("Session One complete 🏆");
    expect(win.did).toBe("You logged 12 sets across 6 movements.");
    expect(win.next).toBe("Week 1 builds on what you just did.");
    expect(win.next).not.toMatch(/straight/);
    expect(sessionOneWin({ sets: 1, movements: 1 }).did).toBe("You logged 1 set across 1 movement.");
    expect(sessionOneWin({ sets: 4, movements: 0 }).did).toBe("You logged 4 sets.");
    expect(sessionOneWin({ sets: 0, movements: 0 }).did).toBeNull();
    expect([win.headline, win.did, win.next].join(" ")).not.toMatch(BANNED);
  });

  it("offers one next step", () => {
    expect(sessionOneCtaLabel(true)).toBe("See how you stack up");
    expect(sessionOneCtaLabel(false)).toBe("Back to today");
    expect(sessionOneCtaLabel(true)).not.toMatch(BANNED);
  });
});

describe("rendered C1 cards", () => {
  it("prints the score on Week 0 and leaves it off when missing", () => {
    const scored = renderToStaticMarkup(
      createElement(StartingNumbersCard, { score: 72, onStart: () => {}, onTrain: () => {} })
    );
    expect(scored).toContain('data-week0="score"');
    expect(scored).toContain("Find your starting numbers.");
    expect(scored).toContain("Youthspan score of 72");
    expect(scored).toContain("Find my numbers");
    expect(scored).toContain("Just train today");
    expect(scored).toMatch(/overflow-x:\s*clip/);
    expect(scored).not.toMatch(/nowrap/);
    expect(scored).not.toMatch(/—/);

    const plain = renderToStaticMarkup(
      createElement(StartingNumbersCard, { score: null, onStart: () => {}, onTrain: () => {} })
    );
    expect(plain).toContain('data-week0="plain"');
    expect(plain).toContain(WEEK0_GIFT.plain);
    expect(plain).not.toContain("Youthspan");
    expect(plain).not.toContain("Snapshot");
  });

  it("renders the session-one win as one button and no confetti", () => {
    const html = renderToStaticMarkup(
      createElement(SessionOneWin, {
        sets: 8,
        movements: 4,
        ctaLabel: sessionOneCtaLabel(true),
        onCta: () => {},
      })
    );
    expect(html).toContain('data-session-one="win"');
    expect(html).toContain("Session One complete 🏆");
    expect(html).not.toContain("You did the first one.");
    expect(html).toContain("You logged 8 sets across 4 movements.");
    expect(html).toContain("See how you stack up");
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).not.toMatch(/confetti/i);
    expect(html).not.toMatch(/—/);
  });

  it("keeps the age-group reward as its own card", () => {
    const html = renderToStaticMarkup(
      createElement(AgeGroupCompareOffer, {
        offer: true,
        onSave: async () => {},
        onDismiss: () => {},
      })
    );
    expect(html).toContain("Track where you stand");
    expect(html).toContain(REVEAL_COPY.ageCompareBody);
    expect(html).toContain("Not now");
    expect(html).toContain('data-age-compare="reward"');
    expect(html).not.toMatch(/—/);
  });
});

describe("C1 wiring", () => {
  const src = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

  it("puts the gift on Home and the win on the first finished session", () => {
    const dash = src("../app/dashboard/page.tsx");
    expect(dash).toContain("StartingNumbersCard");
    expect(dash).toContain("snapshotScoreFromStorage");
    expect(dash).not.toContain("Take your five Longevity tests");

    const workout = src("../app/workout/page.tsx");
    expect(workout).toContain("sessionOneCtaLabel");
    expect(workout).toContain("sessionOne=");
    expect(workout).toContain("AgeGroupCompareOffer");

    const session = src("../components/EngineSession.tsx");
    expect(session).toContain("SessionOneWin");
    expect(session).not.toContain("PRCelebration");

    const longevity = src("../app/longevity/page.tsx");
    expect(longevity).toContain("WEEK0_GIFT.title");
    expect(longevity).toContain("week0CardCopy");
  });
});
