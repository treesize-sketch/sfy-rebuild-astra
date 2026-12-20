// appTour — the guided first-visit tour on the dashboard: a welcome card with
// Derek's avatar, then one pop-up per feature pointing at its tab, then a finish
// card. Pure and Firebase-free so the step copy and start rules are testable;
// AppTour.tsx renders it. Every step spotlights an element on the dashboard
// (`data-tour="<anchor>"`), so the tour never navigates between routes. A null
// anchor, or an anchor missing from the page, renders as a centred card.
//
// The tour replaces FirstVisitNote for whoever sees it: finishing or skipping
// marks every note seen (noteKeysToMarkSeen), so the same explanation never
// arrives twice. Copy rules: never "AI" (CLAUDE.md invariant 7), the coach is
// Spotter, and each step says one new thing.

export type TourStep = {
  id: string;
  anchor: string | null;
  title: string;
  body: string;
};

export const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    anchor: null,
    title: "Welcome to SFY",
    body: "Hi, I'm Derek. Spotter is my coaching in your pocket. Here's a 60-second look around.",
  },
  {
    id: "today",
    anchor: "today",
    title: "Today",
    body: "Your home base. The Next up card always shows your next move, so when in doubt, start there.",
  },
  {
    id: "workout",
    anchor: "tab-workout",
    title: "Workout",
    body: "Your 22-week program. Log sets as you go, and tap Adjust if you're short on time, missing gear, or something hurts.",
  },
  {
    id: "nutrition",
    anchor: "tab-nutrition",
    title: "Nutrition",
    body: "No counting. Check off your Daily Five, or snap a photo of a meal for coaching.",
  },
  {
    id: "youthspan",
    anchor: "tab-longevity",
    title: "Youthspan",
    body: "Five quick life tests that set your Youthspan score. You'll retest at Week 22 to watch it move.",
  },
  {
    id: "community",
    anchor: "tab-community",
    title: "Community",
    body: "Your doorway to the SFY group on Skool, where Derek posts every week and answers member questions.",
  },
  {
    id: "spotter",
    anchor: "tab-chat",
    title: "Spotter",
    body: "Ask me anything, any time. I can also adjust today's session or take you to the right screen.",
  },
  {
    id: "settings",
    anchor: "settings",
    title: "Settings",
    body: "Got new gear or training at home? Change your equipment here and your sessions adapt.",
  },
  {
    id: "finish",
    anchor: null,
    title: "You're set",
    body: "Replay this tour any time from Settings.",
  },
];

export const tourSeenKey = (uid?: string) => `sfy_tour_seen_${uid || "anon"}`;

// Settings → "Replay the tour" lands on the dashboard with this; it starts the
// tour regardless of shouldStartTour, since the member asked for it.
export const TOUR_REPLAY_HREF = "/dashboard?tour=1";

// Same format FirstVisitNote writes (pinned by appTour.test.ts).
export const NOTE_SCREENS = ["today", "workout", "nutrition", "longevity"] as const;
export const noteSeenKey = (screen: (typeof NOTE_SCREENS)[number], uid?: string) =>
  `sfy_note_seen_${screen}_${uid || "anon"}`;

export const noteKeysToMarkSeen = (uid?: string) => NOTE_SCREENS.map((s) => noteSeenKey(s, uid));

// New members only. A member who already dismissed the Today note, or has any
// check-in, is past orientation — a tour mid-block is chrome they don't need.
// An unknown check-in count (still loading) never starts it.
export function shouldStartTour(opts: {
  seen: boolean;
  noteSeenToday: boolean;
  totalCheckIns: number | null | undefined;
}): boolean {
  if (opts.seen || opts.noteSeenToday) return false;
  return opts.totalCheckIns === 0;
}
