import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { TOUR_REPLAY_HREF, TOUR_STEPS, noteKeysToMarkSeen, shouldStartTour, tourSeenKey } from "./appTour";

describe("shouldStartTour", () => {
  const fresh = { seen: false, noteSeenToday: false, totalCheckIns: 0 };

  it("starts for a brand-new member", () => {
    expect(shouldStartTour(fresh)).toBe(true);
  });

  it("never starts twice", () => {
    expect(shouldStartTour({ ...fresh, seen: true })).toBe(false);
  });

  it("skips a member who already dismissed the Today note", () => {
    expect(shouldStartTour({ ...fresh, noteSeenToday: true })).toBe(false);
  });

  it("skips anyone with a check-in, and waits while the count is unknown", () => {
    expect(shouldStartTour({ ...fresh, totalCheckIns: 1 })).toBe(false);
    expect(shouldStartTour({ ...fresh, totalCheckIns: null })).toBe(false);
    expect(shouldStartTour({ ...fresh, totalCheckIns: undefined })).toBe(false);
  });
});

describe("TOUR_STEPS", () => {
  it("opens on a welcome card and closes on a finish card", () => {
    expect(TOUR_STEPS[0].anchor).toBeNull();
    expect(TOUR_STEPS.at(-1)!.anchor).toBeNull();
  });

  it("stays short", () => {
    expect(TOUR_STEPS.length).toBeLessThanOrEqual(9);
  });

  it("has unique ids and anchors", () => {
    const ids = TOUR_STEPS.map((s) => s.id);
    const anchors = TOUR_STEPS.map((s) => s.anchor).filter(Boolean);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(anchors).size).toBe(anchors.length);
  });

  it("never says AI (invariant 7)", () => {
    for (const s of TOUR_STEPS) {
      expect(`${s.title} ${s.body}`).not.toMatch(/\bAI\b|artificial|\bmodel\b|\bLLM\b|machine learning|powered by/i);
    }
  });

  it("does not promise an in-app community feed (APP_MAP)", () => {
    const community = TOUR_STEPS.find((s) => s.id === "community")!;
    expect(community.body).toMatch(/Skool/);
  });
});

describe("storage keys", () => {
  it("are uid-scoped", () => {
    expect(tourSeenKey("u1")).toBe("sfy_tour_seen_u1");
    expect(noteKeysToMarkSeen("u1")).toEqual([
      "sfy_note_seen_today_u1",
      "sfy_note_seen_workout_u1",
      "sfy_note_seen_nutrition_u1",
      "sfy_note_seen_longevity_u1",
    ]);
  });

  it("match the key FirstVisitNote reads, so finishing the tour silences the notes", () => {
    const note = readFileSync(resolve(__dirname, "../components/FirstVisitNote.tsx"), "utf8");
    expect(note).toContain("`sfy_note_seen_${screen}_${uid || \"anon\"}`");
    expect(note).toMatch(/NoteScreen = "today" \| "workout" \| "nutrition" \| "longevity"/);
  });
});

describe("every tour anchor exists on the dashboard", () => {
  const nav = readFileSync(resolve(__dirname, "../components/AppNav.tsx"), "utf8");
  const dash = readFileSync(resolve(__dirname, "../app/dashboard/page.tsx"), "utf8");

  it("tabs get data-tour from their href", () => {
    expect(nav).toContain("data-tour={`tab-${t.href.slice(1)}`}");
  });

  for (const s of TOUR_STEPS.filter((x) => x.anchor)) {
    it(`${s.id} → ${s.anchor}`, () => {
      const a = s.anchor!;
      if (a.startsWith("tab-")) expect(nav).toContain(`href: "/${a.slice(4)}"`);
      else expect(a==="settings" ? readFileSync(resolve(__dirname,"../components/MemberShell.tsx"),"utf8") : dash).toContain(`data-tour="${a}"`);
    });
  }
});

describe("dashboard wiring", () => {
  const dash = readFileSync(resolve(__dirname, "../app/dashboard/page.tsx"), "utf8");
  const review = readFileSync(resolve(__dirname, "../app/review/app-tour/page.tsx"), "utf8");

  it("starts the tour only through shouldStartTour", () => {
    expect(dash).toContain("shouldStartTour({");
    expect(dash).toContain("{tourOpen && <AppTour onClose={closeTour} />}");
  });

  it("only one thing talks at once: the Today note and Block Intro wait for the tour", () => {
    expect(dash).toContain('{!tourOpen && <FirstVisitNote screen="today"');
    expect(dash).toContain("{showBlockIntro && !tourOpen && (");
  });

  it("closing the tour marks it and every first-visit note seen", () => {
    const close = dash.slice(dash.indexOf("const closeTour"), dash.indexOf("const dismissBlockIntro"));
    expect(close).toContain("tourSeenKey(user.uid)");
    expect(close).toContain("noteKeysToMarkSeen(user.uid)");
  });

  it("the no-sign-in review page never serves in production", () => {
    expect(review).toContain("if (!localReview()) notFound()");
    const env = readFileSync(resolve(__dirname,"../server/environment.ts"),"utf8");
    expect(env).toContain('process.env.NODE_ENV === "development" && !process.env.VERCEL_ENV');
    expect(review).toContain("notFound()");
    expect(review).toContain("index: false");
  });
});

describe("replay from Settings", () => {
  const dash = readFileSync(resolve(__dirname, "../app/dashboard/page.tsx"), "utf8");
  const settings = readFileSync(resolve(__dirname, "../app/settings/page.tsx"), "utf8");

  it("Settings offers the replay, so the finish card's promise is true", () => {
    expect(TOUR_STEPS.at(-1)!.body).toMatch(/Settings/);
    expect(settings).toContain("router.push(TOUR_REPLAY_HREF)");
    expect(settings).toContain("Replay the tour");
    expect(TOUR_REPLAY_HREF).toBe("/dashboard?tour=1");
  });

  it("the dashboard honours ?tour=1 over the start rules, then drops it from the URL", () => {
    expect(dash).toContain('.get("tour") === "1"');
    expect(dash).toContain('window.history.replaceState(null, "", "/dashboard")');
    expect(dash).toContain("if (replay || shouldStartTour({");
  });
});
