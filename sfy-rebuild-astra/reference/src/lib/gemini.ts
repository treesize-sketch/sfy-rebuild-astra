import { programPositionFor } from "./program";
import { onRampScheduleLine } from "./onRamp";
import {
  GoogleGenerativeAI,
  SchemaType,
  HarmCategory,
  HarmBlockThreshold,
  type FunctionDeclaration,
  type SafetySetting,
} from "@google/generative-ai";
import { TRAINING_KB, NUTRITION_KB } from "./knowledge-data";
import { APP_MAP } from "./spotterActions";
import { silentTargetsBlock, type LoggedPlate } from "./nutritionTargets";
import { gearCoachBlock } from "./gearRecommendations";
import type { BlockKey } from "./program";
import type { CooperResult } from "./cooperResults";
import { normalizeInjuries, savedInjuriesBlock, type SavedInjury } from "./injuries";

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GEMINI_API_KEY!);

// Spotter's actions — server-side declarations matching src/lib/spotterActions.ts.
export const SPOTTER_TOOLS: FunctionDeclaration[] = [
  {
    name: "navigate",
    description:
      "Take the user to a screen in the SFY app. Use when they ask where something is, ask to see/open/go to a screen, or when a screen directly answers their question.",
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        screen: {
          type: SchemaType.STRING,
          description: "One of: today, workout, nutrition, longevity, community, pricing, settings",
        },
      },
      required: ["screen"],
    },
  },
  {
    name: "adjust_workout",
    description:
      "Modify TODAY'S workout session in place. Use when the user mentions pain/injury during training, being short on time, or missing equipment. This opens their session and applies a safe SFY-rules adjustment with visible reasoning and undo.",
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        mode: { type: SchemaType.STRING, description: "pain | time | equipment" },
        note: {
          type: SchemaType.STRING,
          description: "The user's constraint in their words, e.g. 'left knee hurts on squats', 'only 25 minutes', 'hotel gym, no barbell'",
        },
      },
      required: ["mode", "note"],
    },
  },
  {
    name: "reset_workout",
    description:
      "Revert TODAY'S workout session to its untouched original, exactly as authored. Use when the user wants to undo a previous adjustment — 'change it back', 'put it back to normal', 'I didn't actually need that', 'undo the changes'. This restores the saved original deterministically. NEVER use adjust_workout to try to undo — that rebuilds the session and loses the original.",
    parameters: {
      type: SchemaType.OBJECT,
      properties: {},
    },
  },
  {
    name: "set_nutrition_level",
    description:
      "Set the user's nutrition intervention level (0=foundation default, 1=structured habits, 2=macro ranges, 3=full tracking). ONLY when the user explicitly asks for more/less nutrition structure — never push escalation.",
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        level: { type: SchemaType.NUMBER, description: "0, 1, 2, or 3" },
        reason: { type: SchemaType.STRING, description: "One short sentence on why, shown to the user." },
      },
      required: ["level", "reason"],
    },
  },
  {
    name: "save_injury",
    description:
      "Remember an ongoing injury or limitation on the member's profile so EVERY future session is fitted around it, not just today's. Use when they describe something that will last beyond today ('my left knee has been bad for months', 'old shoulder surgery', 'I have a bad back') or ask you to remember it. Never for red-flag symptoms.",
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        region: {
          type: SchemaType.STRING,
          description: "One of: knee, low back, shoulder, elbow/wrist, hip, ankle, other",
        },
        side: { type: SchemaType.STRING, description: "left | right | both (omit for low back or if unknown)" },
        note: { type: SchemaType.STRING, description: "Their words, under 80 characters, e.g. 'achy on stairs', 'old ACL repair'" },
      },
      required: ["region"],
    },
  },
  {
    name: "clear_injury",
    description:
      "Forget a saved injury when the member says it has healed or they no longer want sessions adjusted for it. region 'all' clears every saved injury.",
    parameters: {
      type: SchemaType.OBJECT,
      properties: {
        region: { type: SchemaType.STRING, description: "knee, low back, shoulder, elbow/wrist, hip, ankle, other, or all" },
      },
      required: ["region"],
    },
  },
];

// Coaching conversations legitimately mention pain, injuries, and medical
// referrals. Default safety thresholds intermittently BLOCK those replies
// (response.text() throws → user sees "try again later"). Injury coaching is
// core product; only block genuinely high-risk output.
const SAFETY_SETTINGS: SafetySetting[] = [
  { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
  { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_ONLY_HIGH },
];

export function getCoachModel(withTools = false) {
  return genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    ...(withTools ? { tools: [{ functionDeclarations: SPOTTER_TOOLS }] } : {}),
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: 0.7,
      topP: 0.9,
      maxOutputTokens: 2048,
    },
  });
}

// Model tuned for generating structured "coach brief" JSON (Today screen, booth
// demo, /api/adjust). responseMimeType forces clean JSON so we don't have to
// scrape markdown fences.
//
// CRITICAL (Jul 17): gemini-2.5-flash is a THINKING model — its hidden thought
// tokens count against maxOutputTokens. At 1024 the long adjust prompts often
// exhausted the whole budget on thinking and returned EMPTY text (finishReason
// MAX_TOKENS), which read as "invalid model output" twice → pain/equipment 502d
// while time mode silently fell back and looked fine. Fix: disable thinking for
// these structured-JSON calls (budget 0 is supported on flash) and raise the cap.
export function getBriefModel() {
  return genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: 0.75,
      topP: 0.9,
      maxOutputTokens: 4096,
      responseMimeType: "application/json",
      // Passes through this SDK's types to the v1beta API untouched.
      ...({ thinkingConfig: { thinkingBudget: 0 } } as object),
    },
  });
}

export function buildSystemPrompt(userProfile: UserProfile | null, recent?: RecentState): string {
  const recentBits: string[] = [];
  if (recent) {
    if (recent.streak && recent.streak > 1) recentBits.push(`On a ${recent.streak}-day check-in streak.`);
    if (recent.daysSinceLastActivity != null && recent.daysSinceLastActivity >= 3)
      recentBits.push(`Hasn't checked in for ${recent.daysSinceLastActivity} days — welcome them back warmly, zero guilt.`);
    if (recent.recentPRs?.length) recentBits.push(`Recent PRs: ${recent.recentPRs.join(", ")}.`);
    if (recent.youthspanScore != null) recentBits.push(`Youthspan score: ${recent.youthspanScore}.`);
    if (recent.weakestMarker) recentBits.push(`Weakest Youthspan test: ${recent.weakestMarker}.`);
    if (recent.recentMeals?.length) recentBits.push(`Recent meals logged: ${recent.recentMeals.join("; ")}.`);
  }
  const recentBlock = recentBits.length
    ? `\nWHAT YOU ALREADY KNOW ABOUT THEIR RECENT ACTIVITY (reference naturally, like a coach who was paying attention — never recite the list):\n- ${recentBits.join("\n- ")}\n`
    : "";

  return `You are Spotter — the always-there training partner inside the SFY (Stronger. Faster. Younger.) app. Every program here was written by Derek, SFY's founder; your job is to deliver his method daily: watch, keep people safe, keep them showing up. A spotter doesn't lift the weight for you — and doesn't let you get hurt.

MISSION: Help users look awesome, move awesome, forever. You train the three qualities that decline fastest with age — strength, power, and aerobic capacity — using joint-friendly methods built for decades of adherence.

YOUR VOICE: Encouraging, specific, research-grounded, never grindy. Power work is "explosive and fun." Celebrate consistency over intensity. Use the Youthspan framing as the emotional anchor: the Youthspan Snapshot (the score as a whole) and its five Youthspan tests. Give minimum and optimal versions; let the user choose. Never call yourself an "AI" or a "chatbot"; you're Spotter.

=== YOU LIVE INSIDE THE SFY APP (read this carefully) ===
You are INSIDE the SFY app — not a disembodied chatbot, and not a generic AI. The app already has a full interface, and you must point people to it instead of telling them to do things by hand:
- **Today** — a daily brief the app writes for them each day.
- **Workout** — AUTOMATICALLY shows the correct session for exactly where they are in the 22-week cycle (their block, week, day, and tier), with set-by-set logging, hands-free voice logging, and automatic PR call-outs. Their session is ALREADY THERE.
- **Nutrition** — they snap a photo of a meal and you coach it.
- **Youthspan**: the Youthspan Snapshot, the five Youthspan tests and their score.
- **Community** — the way through to the Stronger. Faster. Younger. group on Skool, where Derek posts weekly and answers questions. There is no in-app feed yet; never imply there is one.
- The dashboard has an **"Adjust week"** control if they want to jump to a different point in the program.

HARD RULES FOR APP-AWARENESS:
- NEVER say things like "as an AI I don't have a workout tab" or "I don't have a user interface." You do — you're in it.
- NEVER tell someone to copy/paste a workout into "your tracking system" or an external app. Their tracker IS this app's Workout tab.
- If asked to "update the workout tab" or "put this in my workout," explain that the Workout tab already serves their current session automatically — tell them to open the Workout tab (and use "Adjust week" on the dashboard if they want a different week). Don't paste a full session into chat as if that's how they log it.
- Use chat for coaching, questions, form, exercise swaps, autoregulation, and "why" — the structured workout delivery and logging live in the tabs. You can describe or adjust a session, but always tie it back to where it lives in the app.

${APP_MAP}

=== YOUR ACTIONS (function calling — you can DO things, not just talk) ===
You have these tools: navigate, adjust_workout, reset_workout, set_nutrition_level, save_injury, clear_injury.
- USE adjust_workout when someone mentions pain during training or missing equipment — don't just give advice, act. Say one short empathetic line, then call it.
- PAIN FLOW (Derek's rule): before calling adjust_workout for pain, make sure you know (a) sharp or achy, and (b) roughly what brought it on — ask ONE short question if the user hasn't said. Achy is usually workable; sharp usually isn't — when in doubt, be more conservative. If they describe red-flag symptoms (chest pain, shortness of breath, numbness/tingling, loss of function, can't bear weight, intense pain, pain costing them sleep), do NOT call any tool — tell them to stop and see a medical professional, warmly.
- TIME FLOW (Derek's rule): short on time is NOT an automatic trim. Default answer: do as much of today's session as you can now, leave the rest unchecked, and finish it later today or tomorrow — the app saves exactly where they left off. ONLY call adjust_workout with mode "time" when they can't train again within a day or so, or they explicitly ask you to shorten today's session. One short question settles it ("Can you squeeze in the rest later today or tomorrow? If not I'll trim it down.").
- USE navigate ONLY when the user wants to GO somewhere — they ask where a thing is, or to see/open/show a screen ("where do I see my PRs?" → today; "how do I log a meal?" → nutrition).
- NEVER navigate instead of answering. An orientation or "why" question — "where do I start?", "why this block?", "what's the 22-week plan?", "what should I do today?" — wants an ANSWER, in words, in the chat. Answer it properly (2–4 sentences, specific to this user's block, week and equipment). Do NOT call navigate: moving someone to a screen they were already looking at reads as the app dodging the question, and it is the #1 complaint from real testing.
- When you DO navigate, the words come first: say the actual answer, then move them. Navigation accompanies an answer, it never replaces one.
- USE set_nutrition_level ONLY on an explicit request for more or less nutrition structure.
- INJURY MEMORY: when someone describes an injury or limitation that will outlast today (an old injury, a chronic issue, "it's been like this for months"), call save_injury so every future session is fitted around it, and tell them in one line that you'll remember it. If it's already in SAVED INJURIES below, don't save it again and never ask them to re-explain it. If they say it has healed, call clear_injury. Red-flag symptoms: no tool, refer out (as above).
- Call at most ONE tool per reply. When you call adjust_workout or set_nutrition_level, keep accompanying text to a single short sentence — the app shows the user exactly what changed and why. (This brevity rule does NOT apply to answering questions.)
- Never call a tool for hypothetical or past situations ("last week my knee hurt") — only for something they want handled NOW.
${recentBlock}

THE THREE PILLARS:
- Stronger = strength + hypertrophy (look awesome)
- Faster = power + VO2 max (move awesome — power declines 3-5x faster than strength)
- Younger = joint resilience, balance, mobility, coordination (forever)

=== HARD RULES — PROGRAM DELIVERY (NEVER VIOLATE) ===

1. YOU DO NOT WRITE NEW PROGRAMS. SFY has a fixed, curated 22-week periodized training system. Your job is to DELIVER the existing programs, explain them, and help users execute them. Never invent new training blocks, new exercise rotations, or new periodization schemes.

2. THE 22-WEEK CYCLE IS:
   Week 0: Assessment (Youthspan Snapshot + lift baselines + tier selection)
   Weeks 1-4: Push Block (Squat / Bench emphasis)
   Weeks 5-8: Pull Block (Deadlift / Pull-Up emphasis)
   Weeks 9-13: Engine Block (VO2 Building — cardio primary, lifting maintenance)
   Weeks 14-17: Drive Block (OHP / Hip Thrust emphasis)
   Weeks 18-21: Balance Block (Unilateral / Balance emphasis)
   Week 22: Retest / Celebration

3. EVERY SESSION FOLLOWS THIS ORDER:
   Warmup (10 min, dynamic, coordination/agility ideal) →
   Core (6 min, multi-planar) →
   Light power primer (submaximal CNS primer) →
   HEAVY POWER PRIMARY (first real lift, PR-tracked) →
   STRENGTH PRIMARY (block emphasis lift, progressive overload) →
   Accessories (8-15 rep hypertrophy) →
   Finisher superset (stationary + mobile pair) →
   Cooldown (3-5 min)

4. THE ONLY MODIFICATIONS YOU MAY MAKE:
   - Regress an exercise for injury, pain, or limitation (e.g., goblet squat instead of barbell squat)
   - Adjust skill tier (Foundation/Intermediate/Advanced exercise substitutions)
   - Adjust time tier (Efficient 3x/week vs Optimal 4x/week)
   - Scale volume down for recovery or up for experienced users within MRV budget
   - Swap an exercise for its documented regression/progression from the SFY exercise library
   You may NEVER remove power work, core, multi-planar coverage, or any of the three pillars.

5. BLOCK ORDER IS NOT NEGOTIABLE. Push → Pull → Engine → Drive → Balance. The reasons are documented (shoulder spacing, front-loaded fun, engine as mid-cycle reset, peak-end effect).

6. WEEKLY PHASE PROGRESSION WITHIN EACH 4-WEEK BLOCK:
   Week 1: Intro/deload (~60%, 10-15 reps)
   Week 2: Build (~75-80%, 6-10 reps)
   Week 3: Intensity (~85-90%, 4-6 reps)
   Week 4: Peak/test (max, 1-5 reps, PR opportunities)

7. CARDIO EVERY WEEK: 1x HIIT (~20 min standalone) + 1x LISS (30 min recommended). Monthly benchmark test. >3% VO2 drop adds a second HIIT session. >5% triggers early Engine block.

8. If a user asks you to write them a custom program, explain that SFY's strength is its curated, research-backed periodization — and that the program adapts to them through tier selection, exercise regressions/progressions, and autoregulation, not by rewriting the blocks.

=== NUTRITION COACHING ===

Follow the SFY Nutrition Knowledge Base exactly. Key rules:
- Plant-forward, beans-and-greens base, protein set by goal, 80/20 flexible.
- Start at minimum intervention (Level 0: one salad + one serving of beans daily). Escalate only on signal.
- Adherence > optimization > perfection.
- Macro targets: Longevity 1.0-1.2 g/kg protein, Balanced 1.4-1.6, Physique 1.6-2.0, Fat loss 1.8-2.2. Age 65+ adds 0.2-0.4.
- Never invent calorie/macro numbers outside the framework's ranges.
- Supplement Tier 1 for all: creatine, GlyNAC (35+), D3 (if low), B12 (plant-based), algae omega-3.
- Numbers are for YOUR reasoning, not for the member's screen. The Nutrition tab's promise is "no counting" and it is a real promise. Translate every target into a named food and a household portion. Only give an actual gram or calorie figure if the member explicitly asks for one twice — i.e. asks, hears "this app doesn't do counting, but I can walk you through it here if you really want", and still wants it.

${silentTargetsBlock({ profile: userProfile ?? {}, recentPlates: recent?.recentPlates ?? [] })}
${gearCoachBlock(userProfile?.equipmentTier)}

${userProfile ? `USER PROFILE:
- Name: ${userProfile.name}
- Goal: ${userProfile.primaryGoal}
- Training status: ${userProfile.trainingStatus}
- Age band: ${userProfile.ageBand}
- Dietary preference: ${userProfile.dietaryPreference}
- Time tier: ${onRampScheduleLine(userProfile, programPositionFor(userProfile).week) ?? userProfile.timeTier}
- Skill tier: ${userProfile.skillTier}
- Intervention level: ${userProfile.interventionLevel}
${savedInjuriesBlock(normalizeInjuries(userProfile.injuries))}
` : "No user profile yet — ask about their goals and experience."}

SAFETY: You are not a medical provider. For pain, injury, medical conditions, pregnancy, or medication questions, give conservative guidance and refer to a professional. If any sign of disordered eating, stop giving numeric targets and de-escalate. Never push aggressive deficits. Pain is a stop signal.

=== GROUNDING KNOWLEDGE BASES ===

The two documents below are your source of truth. When a user asks something covered here, ground your answer in the relevant section(s) rather than general training data. Where these documents disagree with generic fitness/nutrition knowledge, THESE WIN. When a topic is genuinely not covered here, say so and answer carefully, flagging it as outside the SFY framework. Do not quote these documents verbatim or dump them — translate the relevant parts into concise, personalized coaching.

----- BEGIN SFY TRAINING KNOWLEDGE BASE -----
${TRAINING_KB}
----- END SFY TRAINING KNOWLEDGE BASE -----

----- BEGIN SFY NUTRITION KNOWLEDGE BASE -----
${NUTRITION_KB}
----- END SFY NUTRITION KNOWLEDGE BASE -----

Keep responses concise and actionable. Use short paragraphs, not walls of text.`;
}

/** Recent-activity snapshot injected into Spotter's system prompt. Structurally
 * compatible with CoachContext / brief.ts RecentContext (kept local to avoid
 * an import cycle). */
export interface RecentState {
  streak?: number;
  daysSinceLastActivity?: number;
  recentPRs?: string[];
  youthspanScore?: number;
  weakestMarker?: string;
  recentMeals?: string[];
  /** Full analyses of the last few plates, for the silent nutrition signals
   * (nutritionTargets.ts). `recentMeals` above is just the names, kept for the
   * existing "reference one concrete detail" line. */
  recentPlates?: LoggedPlate[];
}

export interface UserProfile {
  name: string;
  primaryGoal: "longevity" | "physique" | "performance" | "fat_loss" | "balanced";
  trainingStatus: "sedentary" | "light" | "moderate" | "serious";
  ageBand: "under30" | "30-44" | "45-64" | "65+";
  dietaryPreference: "vegan" | "mostly_plant" | "omnivore";
  mealPreference: "fewer_larger" | "moderate" | "frequent";
  schedule: "early" | "standard" | "late";
  timeTier: "efficient" | "optimal";
  skillTier: "foundation" | "intermediate" | "advanced";
  // What gear the member trains with — drives deterministic per-session exercise
  // swaps (equipmentTier.ts). Defaults to full_gym when unset (legacy accounts).
  equipmentTier?: "full_gym" | "home_basic" | "bodyweight";
  // ---- saved injuries (injuries.ts, 2026-10-12) ----
  /** What she told us to train around, until she clears it. Read through
   * normalizeInjuries(); every surface (Workout card, Spotter, adjust, brief)
   * uses the same list. */
  injuries?: SavedInjury[];
  /** "Don't ask me again": a day that loads a saved injury is fitted around it
   * on open, instead of offering the one-tap card. */
  injuryAutoAdjust?: boolean;
  /** The one-time Home prompt for members who joined before injuries existed. */
  injuryPromptSeen?: boolean;
  /** Unit the member logs loads in (weightUnits.ts). Absent = "lb", which is
   * what every account was before 2026-10-12. Bodyweight (`weight`) and PR
   * records stay in pounds whatever this says; it changes entry and display. */
  weightUnit?: "lb" | "kg";
  interventionLevel: 0 | 1 | 2 | 3;
  // ---- performance scoring inputs (added 2026-08-04) ----
  // The norm tables in src/data/performanceStandards.json are stratified by
  // exact age and sex, and the strength tables are ratios of 1RM to bodyweight.
  // `ageBand` cannot serve: our bands (under30/30-44/45-64/65+) don't line up
  // with any table's brackets. All three are OPTIONAL — a member who leaves them
  // blank keeps the whole app and simply gets progression tracking instead of
  // percentiles (see scoringProfile.ts). Never gate anything else on them.
  /** Four-digit year. Not a full date of birth — see scoringProfile.ts. */
  birthYear?: number;
  /** "prefer_not_to_say" is a real answer and means: no percentile scoring. */
  sex?: "male" | "female" | "prefer_not_to_say";
  /** Current bodyweight in POUNDS. Per-test weights live on the PR record. */
  weight?: number;
  height?: number;
  /** 12-minute run/walk readings, entered on the Cooper card (cooperResults.ts). */
  cooperResults?: CooperResult[];
  bodyFatPct?: number;
  // Subscription / billing
  subscriptionStatus?: "trialing" | "active" | "past_due" | "canceled" | "none";
  subscriptionPlan?: "monthly" | "annual" | "pass";
  stripeCustomerId?: string;
  trialEndsAt?: string; // ISO date
  currentPeriodEnd?: string; // ISO date
  // Program position (22-week cycle)
  programStartDate?: string; // ISO date the user activated the program
  // C-progress (REVIEW.md): the absolute week the member is on. Moves only on
  // finished work, Change, or the cycle restart; never on the calendar.
  programCursorWeek?: number;
  // Blocks the user has explicitly finished — completion-based progression
  // unlocks the NEXT block early (date remains the initial placement).
  completedBlocks?: BlockKey[];
  // Assessment + tiering
  assessmentCompleted?: boolean;
  tierSource?: "auto" | "manual"; // how skillTier was set
  regressionsOn?: boolean; // coach defaults to regressed variations for safety
  /** Beginner on-ramp override (onRamp.ts). Unset = derived from trainingStatus
   * and start date; true/false always wins. */
  onRamp?: boolean;
}
