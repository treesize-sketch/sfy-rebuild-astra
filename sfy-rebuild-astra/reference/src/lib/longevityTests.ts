// longevityTests.ts — the SFY longevity test DEFINITIONS, dependency-free.
//
// Split out of longevity.ts (2026-07-27) for the same reason prRules.ts was
// split out of prs.ts: longevity.ts imports Firebase, so pure tests couldn't
// import the test table without booting the Firebase SDK. This file holds data
// only; longevity.ts re-exports it, so every existing import keeps working.

export interface LongevityTestDef {
  key: string;
  name: string;
  unit: string;
  measures: string;
  protocol: string;
  excellent: string;
  /** Which direction is improvement — used for delta coloring. */
  better: "higher" | "lower";
  /** If set, render a special widget. "reaction" replaces the number box.
   * "balance" adds the count-up timer and keeps the box. */
  widget?: "reaction" | "balance";
  /** Shown to members whose equipment tier can't perform the canonical protocol.
   * The assessment is the app's designated FIRST move, so a test that silently
   * requires gear the member told us they don't own is a dead end on day one
   * (2026-07-26 beta test: a dumbbells-and-bands member was asked for a dead
   * hang). This does NOT change scoring — same field, same scale — it names an
   * accepted field substitute for the same underlying quality. */
  noGearAlt?: { needs: "bar"; text: string };
}

// The tests, in the canonical order. Copy that states a COUNT must match
// LONGEVITY_TESTS.length — the app claimed "six" in ~10 places while this list
// held five, so the app couldn't count its own tests (found 2026-07-26).
// Pinned by longevity.test.ts.
export const LONGEVITY_TESTS: LongevityTestDef[] = [
  {
    key: "balanceSeconds",
    name: "Single-leg balance",
    unit: "sec",
    measures: "Balance · fall risk",
    protocol:
      "Hands on hips, eyes open. Tap Start as you lift one foot, and tap again the moment it touches down or your hands leave your hips. 3 tries on each leg — we stop at 60 seconds and keep your best. (<10s links to ~2× mortality risk.)",
    excellent: "45–60s",
    better: "higher",
    widget: "balance",
  },
  {
    key: "floorSitRise",
    name: "Floor sit-to-stand",
    unit: "/10",
    measures: "Strength + flexibility + coordination",
    protocol: "Lower to the floor and stand back up without using hands. Start at 10; subtract 1 per hand/knee/forearm used, 0.5 per wobble. Best of 3.",
    excellent: "8–10",
    better: "higher",
  },
  {
    key: "deadHangSeconds",
    name: "Dead hang",
    unit: "sec",
    measures: "Grip endurance · shoulder health",
    protocol: "Hang from a bar, overhand grip, as long as you can. One attempt (grip is best tested once). Cap 120s.",
    excellent: "90–120s",
    better: "higher",
    noGearAlt: {
      needs: "bar",
      text: "No bar? Do a farmer hold instead: stand tall holding your heaviest dumbbells at your sides, and time how long your grip lasts. One attempt, cap 120s. It measures the same thing — grip endurance — so use it every time, including the Week 22 retest, to keep the comparison honest.",
    },
  },
  {
    key: "chairStandSeconds",
    name: "5× chair sit-to-stand",
    unit: "sec",
    measures: "Lower-body power · fall risk",
    protocol: "Arms crossed, no hands. Stand fully and sit 5 times as fast as good form allows. Best of 2 (record the time).",
    excellent: "under 6s",
    better: "lower",
  },
  {
    key: "reactionMs",
    name: "Reaction time",
    unit: "ms",
    measures: "Reaction time · neural speed",
    protocol: "Tap-when-it-turns-green game below. Five rounds; we keep your average. Faster (lower ms) is better.",
    excellent: "under 250ms",
    better: "lower",
    widget: "reaction",
  },
];

// Points on the same 0/1/2 scale the Youthspan fallback narrative uses
// (app/api/youthspan/route.ts:fallbackYouthspan). Duplicated here, not
// imported, so this file stays dependency-free per the header comment above
// and the Snapshot email capture doesn't have to import a route module that
// also pulls in Gemini.
const WEAKAREA_THRESHOLDS: Record<string, { strong: number; ok: number; lower: boolean }> = {
  balanceSeconds: { strong: 45, ok: 20, lower: false },
  floorSitRise: { strong: 8, ok: 6, lower: false },
  deadHangSeconds: { strong: 60, ok: 20, lower: false },
  chairStandSeconds: { strong: 6, ok: 9, lower: true },
  reactionMs: { strong: 250, ok: 400, lower: true },
};

export type ScoredLongevityTest = {
  key: string;
  name: string;
  unit: string;
  value: number;
  /** The scoring "strong" mark — same number fallbackYouthspan uses. */
  target: number;
  p: number;
  lower: boolean;
};

function pointsFor(value: number, band: { strong: number; ok: number; lower: boolean }): number {
  return band.lower
    ? value <= band.strong
      ? 2
      : value <= band.ok
        ? 1
        : 0
    : value >= band.strong
      ? 2
      : value >= band.ok
        ? 1
        : 0;
}

/** Scored rows for the five tests only, using the existing 0/1/2 bands.
 * Skipped tests are omitted. Does not change scoring math. */
export function scoredLongevityTests(values: Record<string, number | undefined>): ScoredLongevityTest[] {
  return LONGEVITY_TESTS.map((t) => {
    const band = WEAKAREA_THRESHOLDS[t.key];
    const v = values[t.key];
    if (!band || v == null || Number.isNaN(v)) return null;
    return {
      key: t.key,
      name: t.name,
      unit: t.unit,
      value: v,
      target: band.strong,
      p: pointsFor(v, band),
      lower: band.lower,
    };
  }).filter((x): x is ScoredLongevityTest => x !== null);
}

export function formatLongevityReading(value: number, unit: string): string {
  if (unit === "/10") return `${value}/10`;
  if (unit === "ms") return `${value}ms`;
  return `${value}s`;
}

function marginAboveMark(t: ScoredLongevityTest): number {
  const delta = t.lower ? t.target - t.value : t.value - t.target;
  return delta / t.target;
}

/** The one test the Snapshot names as the gap. The lowest-scoring test below
 * the mark; when every scored test is above the mark, the one closest to the
 * line. The results page gap line and Week 1 card, the Week 1 email, the
 * handoff weak area, and the WEAKAREA merge field all read this, so they
 * always name the same test. Null when nothing was entered. */
export function snapshotFocusTest(scored: ScoredLongevityTest[]): ScoredLongevityTest | null {
  if (!scored.length) return null;
  const below = scored.filter((t) => t.p < 2);
  if (below.length) return below.slice().sort((a, b) => a.p - b.p)[0];
  return scored.slice().sort((a, b) => marginAboveMark(a) - marginAboveMark(b))[0];
}

/** The single LONGEVITY_TESTS name the Snapshot names as the gap, picked by
 * snapshotFocusTest (lowest below the mark, else closest to the line).
 * Deterministic and restricted to the five real tests -- never a
 * supporting marker like push-ups, and never model-generated text. Feeds the
 * Snapshot email capture's WEAKAREA Mailchimp merge field (A1,
 * claude/app-dev-handoff.md, spec 2026-08-30, wired 2026-08-31) and the
 * handoff weak area the plan-path Week 1 email names. Returns null
 * if nothing was entered, e.g. every test was skipped. */
export function weakestLongevityTest(values: Record<string, number | undefined>): string | null {
  return snapshotFocusTest(scoredLongevityTests(values))?.name ?? null;
}
