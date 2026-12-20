// spotterActions.ts — the typed contract for Spotter's function-calling actions.
// Pure + dependency-free so the chat CLIENT can import it (validation, hrefs,
// confirmation copy) without dragging in the Gemini SDK or knowledge bases.
// The server-side function declarations that mirror these live in the chat route.

import { detectRedFlags } from "./adjustPlaybook";
import { INJURY_REGIONS, MAX_NOTE, injuryLabel, type InjuryRegion, type InjurySide } from "./injuries";

export type ScreenKey = "today" | "workout" | "nutrition" | "longevity" | "community" | "pricing" | "chat" | "settings";

export type AdjustMode = "pain" | "time" | "equipment";

export type SpotterAction =
  | { name: "navigate"; screen: ScreenKey }
  | { name: "adjust_workout"; mode: AdjustMode; note: string }
  | { name: "reset_workout" }
  | { name: "set_nutrition_level"; level: 0 | 1 | 2 | 3; reason: string }
  /** Remember an injury on the profile so every session is fitted around it (injuries.ts). */
  | { name: "save_injury"; region: InjuryRegion; side?: InjurySide; note?: string }
  /** She says it's better: forget it. "all" clears every saved injury. */
  | { name: "clear_injury"; region: InjuryRegion | "all" };

const SCREEN_HREF: Record<ScreenKey, string> = {
  today: "/dashboard",
  workout: "/workout",
  nutrition: "/nutrition",
  longevity: "/longevity",
  community: "/community",
  pricing: "/pricing",
  chat: "/chat",
  settings: "/settings",
};

const SCREENS = Object.keys(SCREEN_HREF) as ScreenKey[];
const MODES: AdjustMode[] = ["pain", "time", "equipment"];

/** Validate a raw functionCall {name, args} from Gemini into a typed action (or null). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseSpotterAction(name: string, args: any): SpotterAction | null {
  if (!args || typeof args !== "object") args = {};
  if (name === "navigate") {
    const screen = String(args.screen || "").toLowerCase() as ScreenKey;
    if (SCREENS.includes(screen)) return { name: "navigate", screen };
    return null;
  }
  if (name === "adjust_workout") {
    const mode = String(args.mode || "").toLowerCase() as AdjustMode;
    if (!MODES.includes(mode)) return null;
    const note = String(args.note || "").slice(0, 200);
    return { name: "adjust_workout", mode, note };
  }
  if (name === "reset_workout") {
    return { name: "reset_workout" };
  }
  if (name === "set_nutrition_level") {
    const level = Number(args.level);
    if (![0, 1, 2, 3].includes(level)) return null;
    const reason = String(args.reason || "").slice(0, 200);
    return { name: "set_nutrition_level", level: level as 0 | 1 | 2 | 3, reason };
  }
  if (name === "save_injury") {
    const region = normalizeRegion(args.region);
    if (!region) return null;
    const fullNote = String(args.note || "").trim();
    const note = fullNote.slice(0, MAX_NOTE);
    // A red flag is a referral, never something to train around (invariant 6).
    if (detectRedFlags(fullNote)) return null;
    const sideRaw = String(args.side || "").toLowerCase();
    const sided = INJURY_REGIONS.find((r) => r.key === region)?.sided;
    const side = sided && (sideRaw === "left" || sideRaw === "right" || sideRaw === "both") ? sideRaw : undefined;
    return { name: "save_injury", region, ...(side ? { side } : {}), ...(note ? { note } : {}) };
  }
  if (name === "clear_injury") {
    const raw = String(args.region || "").toLowerCase().trim();
    if (raw === "all") return { name: "clear_injury", region: "all" };
    const region = normalizeRegion(raw);
    return region ? { name: "clear_injury", region } : null;
  }
  return null;
}

/** Where the client should route for an action. */
export function actionHref(action: SpotterAction): string | null {
  if (action.name === "navigate") return SCREEN_HREF[action.screen];
  if (action.name === "adjust_workout")
    return `/workout?adjust=${action.mode}&note=${encodeURIComponent(action.note)}`;
  if (action.name === "reset_workout") return `/workout?reset=1`;
  return null; // set_nutrition_level, save_injury and clear_injury are handled in place
}

/** Short confirmation line shown in chat when the model returned an action without text. */
export function actionConfirmation(action: SpotterAction): string {
  if (action.name === "navigate") {
    const label: Record<ScreenKey, string> = {
      today: "your Today screen",
      workout: "your workout",
      nutrition: "the Nutrition tab",
      longevity: "the Youthspan tests",
      community: "the Community tab",
      pricing: "the plans page",
      chat: "chat",
      settings: "Settings",
    };
    return `Taking you to ${label[action.screen]}.`;
  }
  if (action.name === "adjust_workout") {
    const why =
      action.mode === "pain"
        ? "working around what hurts"
        : action.mode === "time"
        ? "fitting it into the time you've got"
        : "swapping for the equipment you have";
    return `On it. Opening today's session and ${why}. You'll see exactly what changed and why, with one tap to undo.`;
  }
  if (action.name === "reset_workout") {
    return `Done. I've put today's session back exactly the way it was authored, with none of the earlier changes.`;
  }
  if (action.name === "save_injury") {
    return `Saved: ${injuryLabel(action)}. Every session will check for it from now on, and you can change it in Settings.`;
  }
  if (action.name === "clear_injury") {
    return action.region === "all"
      ? "Cleared. Your sessions are back to the program as written."
      : `Cleared your ${injuryLabel({ region: action.region })}. Glad it's better.`;
  }
  return `Done. Your nutrition level is now Level ${action.level}. ${action.reason}`.trim();
}

/** The model's region words onto our keys: "lower back" to "low back", "wrist" to "elbow/wrist". */
function normalizeRegion(raw: unknown): InjuryRegion | null {
  const s = String(raw || "").toLowerCase().trim();
  if (!s) return null;
  const exact = INJURY_REGIONS.find((r) => r.key === s);
  if (exact) return exact.key;
  if (/knee/.test(s)) return "knee";
  if (/back|lumbar|spine/.test(s)) return "low back";
  if (/shoulder/.test(s)) return "shoulder";
  if (/elbow|wrist|forearm/.test(s)) return "elbow/wrist";
  if (/hip/.test(s)) return "hip";
  if (/ankle|foot|feet|achilles/.test(s)) return "ankle";
  if (/other|else/.test(s)) return "other";
  return null;
}

/** Compact app map injected into Spotter's system prompt so "where do I…" gets a real answer. */
export const APP_MAP = `APP MAP (what each screen does — use this to troubleshoot and to pick navigate targets):
- today (/dashboard): daily quote, four rings (Block progress · PRs · Nourish · Youthspan), Spotter's note + focus card, NEXT UP card with Start button, "Change" control to jump to a different program block/week.
- workout (/workout): browse blocks → weeks → days; each session has set-by-set logging, voice logging ("135 for 8"), rest timers, PR call-outs, and an ADJUST button (something hurts / short on time / missing equipment).
- nutrition (/nutrition): the Daily Five checklist, snap-a-meal photo coaching, barcode scan, weekly pattern note. Level 0 by default — no numbers anywhere.
- longevity (/longevity): the Youthspan Snapshot, the five Youthspan tests and their score.
- community (/community): the doorway to the Stronger. Faster. Younger. group on Skool — where Derek posts weekly and answers member questions. The in-app feed is not open yet; if someone asks where other members are, send them here. Do NOT promise an in-app feed by a date.
- pricing (/pricing): plans + free trial.
- settings (/settings): change your EQUIPMENT (full gym / dumbbells+bands / bodyweight — sessions adapt automatically), and "Message Derek" to reach the real coach directly.
HOME/BODYWEIGHT PROGRESSION (saved equipment tier): swapped lifts are PR-tracked as THEIR OWN lifts ("Goblet Squat", "Push-Up: 23 reps") — never mixed with the barbell lift's history; rows and banded work never hold PRs. Bodyweight lifts progress on variation ladders (e.g. Incline Push-Up → Push-Up → Feet-Elevated → Archer): hit the target reps on every set and the next session steps up automatically — frame a rung change as leveling up, never a regression. Bodyweight PRs are REP records (most reps in one set, weight left blank). Pulling work feels thin at bodyweight → the honest fix is ~$25 of resistance bands (ideally + a doorway pull-up bar), then switch tier in Settings.
COMMON FIXES: "wrong week/block" → the Change control on Today; "session looks wrong for my equipment/pain/time" → the Adjust button in the session (or call adjust_workout); "change it back / undo the changes / I didn't need that adjustment / put it back to normal" → call reset_workout (restores the untouched original — NEVER re-adjust or rebuild the session to "undo"); "change my training days per week" → time tier lives in Workout browse view; "I got new equipment / joined a gym / only have dumbbells now" → Settings → Equipment (navigate settings); "how do I reach Derek / talk to a real person" → Settings → Message Derek (navigate settings).`;
