// Day-0 Snapshot email: score + gap + Push Block Week 1, then one trial CTA.
// Plain text is the source of truth; HTML mirrors it. Exercises come from the
// curated push block via parseDay — never invented. A missing authored line
// is omitted. Performing-age is omitted unless a real number is passed in.

import { BLOCK_SOURCES } from "./blockData";
import type { ClassicExercise } from "./classicSegments";
import { sendEmail } from "./email";
import { applyEquipmentTier, prescribeEquipment, type EquipmentTier } from "./equipmentTier";
import {
  LONGEVITY_TESTS,
  scoredLongevityTests,
  snapshotFocusTest,
} from "./longevityTests";
import { parseDay, type ParsedExercise } from "./parseSession";
import { BLOCKS } from "./program";
import { phaseLength, phaseName, weekInPhaseLabel } from "./programLabels";
import { absWeekFor, listDays, sliceDay, sliceWeek, sourceKeyFor, type Tier } from "./sessionPlan";
import { snapshotGapCopy } from "./snapshotHandoff";
import { snapshotQuestionsUrl } from "./snapshotCarry";
import { planPathEquipment } from "./snapshotPlanEmail";

import { readServiceConfig } from "../server/environment";
import { PRICING } from "./site";
const APP_URL = readServiceConfig().appUrl ?? "http://localhost:3000";
const APP_HOST = APP_URL.replace(/^https?:\/\//, "").replace(/\/$/, "");

export const WEEK1_EMAIL_PREHEADER = "The whole week is in this email. Nothing to download.";

// Heading over the sessions: "Push · Week 1 of 4". Built from programLabels so
// it reads like the app, with one week system and no "block" (wording sweep,
// 2026-10-11).
const PUSH = BLOCKS.find((b) => b.key === "push")!;
export const WEEK1_EMAIL_WEEK_HEADING = `${phaseName(PUSH)} · ${weekInPhaseLabel(1, phaseLength(PUSH))}`;

const BANNED_HYPE = /fantastic|amazing|great job|journey|unlock/i;

export type Week1EmailFocus = {
  headline: string;
  exercise: string;
  dose: string;
};

/** Outline weakness map — keyed by longevity test key, not free prose. */
export const WEEK1_EMAIL_FOCUS: Record<string, Week1EmailFocus> = {
  deadHangSeconds: {
    headline: "Hang time.",
    exercise: "Dead hang",
    dose: "3 sets, 15 to 20 s, at the end of every session. Target 45 to 60 s total.",
  },
  balanceSeconds: {
    headline: "Stand on one leg longer.",
    exercise: "Single-leg stance",
    dose: "3 x 20 s per side, eyes open, before the warmup. Add 5 s each session.",
  },
  floorSitRise: {
    headline: "Get up off the floor with fewer hands.",
    exercise: "Floor get-ups",
    dose: "5 per side, using the fewest supports you can, before the warmup.",
  },
  chairStandSeconds: {
    headline: "Faster out of the chair.",
    exercise: "Tempo chair stands",
    dose: "3 x 8, 3 s down, fast up, after the warmup.",
  },
  reactionMs: {
    headline: "Faster hands.",
    exercise: "Ball drop catches",
    dose: "3 x 10, partner or wall, after the warmup.",
  },
};

export type Week1EmailInput = {
  /** Beginner on-ramp member: Week 1 is the on-ramp's 2 sessions. */
  onRamp?: boolean;
  score: number | null;
  values: Record<string, number | undefined>;
  /**
   * Weakest test name from the Snapshot handoff (a LONGEVITY_TESTS name).
   * Used only when values has no scored test, as on the plan path.
   */
  weakArea?: string | null;
  /**
   * Email asked for on the questions screen. The five values are not on file
   * there, so the email never says they are missing, and with no handoff it
   * never mentions a score.
   */
  planPath?: boolean;
  /**
   * Equipment card tapped on the questions screen (plan path only). Picks the
   * gear wording. Unset keeps the original sentence.
   */
  equipment?: string | null;
  age?: number | null;
  firstName?: string | null;
  performingAge?: number | null;
  tier?: Tier;
  trialUrl: string;
};

export type Week1EmailContent = {
  subject: string;
  preheader: string;
  text: string;
  html: string;
};

function asciiEmail(s: string): string {
  return s
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/[—–]/g, "-")
    .replace(/×/g, "x")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/!+/g, ".")
    .replace(/\s+/g, " ")
    .trim();
}

/** Same test the results page names (snapshotFocusTest), mapped to its Week 1 focus. */
export function week1EmailFocus(values: Record<string, number | undefined>): Week1EmailFocus | null {
  const pick = snapshotFocusTest(scoredLongevityTests(values));
  if (!pick) return null;
  return WEEK1_EMAIL_FOCUS[pick.key] ?? null;
}

/** Test key for a handoff weak area. Null for the fallback ("Overall movement") or anything unknown. */
export function weakAreaTestKey(weakArea: string | null | undefined): string | null {
  const name = typeof weakArea === "string" ? weakArea.trim().toLowerCase() : "";
  if (!name) return null;
  const hit = LONGEVITY_TESTS.find((t) => t.name.toLowerCase() === name);
  return hit && WEEK1_EMAIL_FOCUS[hit.key] ? hit.key : null;
}

/** Plan path, no score on file: no score in the subject either. */
export const WEEK1_EMAIL_SUBJECT_NO_SCORE = "Your first week of training is here.";

/** Plan path opener with no handoff. No score, no missing numbers. */
export const WEEK1_EMAIL_PLAN_INTRO = "Thanks for taking the Youthspan Snapshot.";

type TaggedExercise = ClassicExercise & { parsed: ParsedExercise };

/**
 * The swap the app runs on every classic session: the workout page passes the
 * parsed day through applyEquipmentTier with the saved tier. A new member has
 * no ladder history, so each ladder starts on its default rung. A swapped lift
 * prints its OWN sets and reps from the swap (Derek, 2026-10-03: nothing
 * inherits from the authored lift), with the slot's rest. As on Full gym, lift
 * lines print no cue or note. Core and cooldown lines print the swapped text,
 * the same text the app splits into rows. Full gym and no card return the
 * authored lines.
 */
function gearedExercises(exercises: ParsedExercise[], equipment: EquipmentTier | null, adapt: typeof applyEquipmentTier): ParsedExercise[] {
  if (!equipment || equipment === "full_gym") return exercises;
  const tagged: TaggedExercise[] = exercises.map((parsed) => ({
    name: parsed.name,
    role: parsed.role,
    rest: parsed.rest,
    coachingCue: parsed.cue,
    prTracked: parsed.prTracked,
    // Same set shape /api/session serves the workout page.
    sets: Array.from({ length: Math.max(0, parsed.sets) }, () => ({
      targetReps: parsed.reps,
      repsText: parsed.repsText || "",
      weight: "",
      actualReps: "",
      completed: false,
    })),
    parsed,
  }));
  return adapt(tagged, equipment).exercises.map((ex) => {
    const { parsed } = ex as TaggedExercise;
    if (ex.name === parsed.name) {
      return ex.coachingCue === parsed.cue ? parsed : { ...parsed, cue: ex.coachingCue };
    }
    const first = ex.sets[0];
    return {
      ...parsed,
      name: ex.name,
      cue: ex.coachingCue,
      sets: ex.sets.length || parsed.sets,
      reps: first?.targetReps ?? parsed.reps,
      repsText: first?.repsText ?? parsed.repsText,
    };
  });
}

/**
 * Dead hang focus on a geared card. Neither Home basics nor Bodyweight has a
 * bar to hang from, so the focus and Finish lines name the grip hold the app
 * serves for "Dead hang as grip work" (Derek, 2026-10-03): DB Farmer Hold on
 * Home basics, Anchored Towel Row Hold on Bodyweight. Same sets and time. The
 * name comes from applyEquipmentTier, so the email and the app stay in step.
 * Other focus tests, Full gym, and no card print as written.
 */
export function week1EmailGripFocus(
  focus: Week1EmailFocus | null,
  equipment: EquipmentTier | null
): Week1EmailFocus | null {
  if (!focus || focus !== WEEK1_EMAIL_FOCUS.deadHangSeconds) return focus;
  if (!equipment || equipment === "full_gym") return focus;
  const hold: ClassicExercise = {
    name: focus.exercise,
    role: "accessory",
    rest: "-",
    coachingCue: "",
    prTracked: false,
    sets: [],
  };
  const swapped = applyEquipmentTier([hold], equipment).exercises[0];
  return swapped && swapped.name !== focus.exercise ? { ...focus, exercise: swapped.name } : focus;
}

/**
 * Bodyweight grip hold line, under the focus line (Critiquito B3a on #172).
 * Every towel move in the app leads with the anchor check (TOWEL_FACE in
 * equipmentTier: "Test that it won't slip before you lean back."), so the
 * email keeps that test before the lean, then says how the hold is done.
 */
export const WEEK1_EMAIL_TOWEL_HOLD_LINE =
  "No bar needed: loop a towel around a sturdy post, test that it won't slip, then lean back, row up, and hold the top while you squeeze the towel.";

/** Home basics bridge, under the "Hang time." headline (Critiquito soft 1 on #172). */
export const WEEK1_EMAIL_FARMER_HOLD_BRIDGE = "No bar needed: a heavy hold trains the grip your hang test measures.";

/**
 * The extra focus lines for a Dead hang focus the swap actually renamed:
 * Home basics gets the bridge under the headline, Bodyweight the towel line
 * under the focus line. Anything else (Full gym, no card, other tests) gets none.
 */
export function week1EmailGripFocusLines(
  original: Week1EmailFocus | null,
  shown: Week1EmailFocus | null,
  equipment: EquipmentTier | null
): { underHeadline: string[]; underFocus: string[] } {
  const none = { underHeadline: [], underFocus: [] };
  if (!original || !shown || original !== WEEK1_EMAIL_FOCUS.deadHangSeconds) return none;
  if (shown.exercise === original.exercise) return none;
  if (equipment === "home_basic") return { underHeadline: [WEEK1_EMAIL_FARMER_HOLD_BRIDGE], underFocus: [] };
  if (equipment === "bodyweight") return { underHeadline: [], underFocus: [WEEK1_EMAIL_TOWEL_HOLD_LINE] };
  return none;
}

function formatLift(e: ParsedExercise): string {
  const name = asciiEmail(e.name);
  const dose = e.repsText
    ? `${e.sets} x ${asciiEmail(e.repsText)}`
    : e.sets && e.reps
      ? `${e.sets} x ${e.reps}`
      : "";
  const rest = e.rest && e.rest !== "-" ? `, rest ${asciiEmail(e.rest)}` : "";
  if (!dose) return name;
  return `${name}, ${dose}${rest}`;
}

function formatSession(
  index: number,
  dayText: string,
  focus: Week1EmailFocus | null,
  equipment: EquipmentTier | null,
  adapt: typeof applyEquipmentTier
): string {
  const day = parseDay(dayText);
  const parsed = { title: day.title, exercises: gearedExercises(day.exercises, equipment, adapt) };
  const title = asciiEmail(parsed.title)
    .replace(/\s*[·|-]\s*~\s*\d+\s*min/gi, "")
    .replace(/\s*\(\s*~\s*\d+\s*min[^)]*\)/gi, "")
    .trim();
  const lines: string[] = [`Session ${index + 1}: ${title}`];

  const warmup = parsed.exercises.find((e) => e.role === "warmup");
  if (warmup?.cue) lines.push(`Warmup: ${asciiEmail(warmup.cue)}`);

  const core = parsed.exercises.find((e) => e.role === "core");
  if (core?.cue) lines.push(`Core: ${asciiEmail(core.cue)}`);

  const primer = parsed.exercises.find((e) => e.role === "power-primer");
  if (primer) lines.push(`Power primer: ${formatLift(primer)}`);

  const lifts = parsed.exercises.filter(
    (e) => !["warmup", "core", "cooldown", "power-primer"].includes(e.role)
  );
  lifts.forEach((e, i) => lines.push(`${i + 1}. ${formatLift(e)}`));

  if (focus) lines.push(`Finish: ${focus.exercise}, ${focus.dose}`);

  const cooldown = parsed.exercises.find((e) => e.role === "cooldown");
  if (cooldown?.cue) lines.push(`Cooldown: ${asciiEmail(cooldown.cue)}`);

  return lines.join("\n");
}

/**
 * Authored Push Block week 1, formatted for email, after the app's equipment
 * swap for the chosen card. Empty if the source is missing.
 */
export function pushWeek1Sessions(
  tier: Tier,
  focus: Week1EmailFocus | null,
  equipment: EquipmentTier | null = null,
  /** Beginner on-ramp (audit item 23): the email shows the on-ramp's Week 1. */
  onRamp = false,
  adapt: typeof applyEquipmentTier = prescribeEquipment
): string {
  const key = sourceKeyFor("push", tier, { onRamp, equipmentTier: equipment });
  const src = key ? BLOCK_SOURCES[key] : undefined;
  if (!src) return "";
  const weekText = sliceWeek(src, absWeekFor("push", 1));
  const days = listDays(weekText);
  if (!days.length) return "";
  return days
    .map((d, i) => formatSession(i, sliceDay(weekText, d.id), focus, equipment, adapt))
    .filter(Boolean)
    .join("\n\n");
}

export function week1EmailSubject(score: number | null): string {
  if (score == null) return "Your Youthspan score. Here's Week 1.";
  return `Your Youthspan is ${score}. Here's Week 1.`;
}

function greeting(firstName?: string | null): string {
  const name = (firstName || "").trim().split(/\s+/)[0];
  return name ? `Hi ${asciiEmail(name)},` : "Hi,";
}

function scoreParagraph(input: Week1EmailInput): string {
  const bits: string[] = [];
  if (input.score != null) {
    bits.push(`Your Youthspan score is ${input.score} out of 100.`);
  } else if (!input.planPath) {
    bits.push("Your Youthspan score is in this email.");
  }
  const performing =
    typeof input.performingAge === "number" &&
    Number.isFinite(input.performingAge) &&
    input.performingAge > 0
      ? Math.round(input.performingAge)
      : null;
  const age =
    typeof input.age === "number" && Number.isFinite(input.age) && input.age > 0
      ? Math.round(input.age)
      : null;
  // Performing-age only when a real number was supplied. Never invent from score.
  if (performing != null) bits.push(`Your body is performing like age ${performing}.`);
  if (age != null) bits.push(`You are ${age}.`);
  return bits.join(" ");
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));
}

function textToHtml(text: string, trialUrl: string, preheader: string): string {
  const escaped = escapeHtml(text);
  const link = `<a href="${escapeHtml(trialUrl)}">${escapeHtml(trialUrl)}</a>`;
  const withLink = escaped.split(escapeHtml(trialUrl)).join(link);
  const paragraphs = withLink
    .split("\n\n")
    .map((p) => `<p style="margin:0 0 14px;line-height:1.5;color:#222">${p.replace(/\n/g, "<br/>")}</p>`)
    .join("");
  return `<div style="font-family:Georgia,serif;font-size:16px;max-width:560px;margin:0 auto;padding:24px">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</span>
${paragraphs}
</div>`;
}

export function buildWeek1Email(input: Week1EmailInput): Week1EmailContent {
  return renderWeek1(input, prescribeEquipment);
}

/** October preview parity only. New emails follow lesson 25c. */
export function legacyWeek1Preview(input: Week1EmailInput): Week1EmailContent {
  return renderWeek1(input, applyEquipmentTier);
}

function renderWeek1(input: Week1EmailInput, adapt: typeof applyEquipmentTier): Week1EmailContent {
  const tier: Tier = input.tier === "efficient" ? "efficient" : "optimal";
  const valuesFocus = week1EmailFocus(input.values);
  // Plan path: no values on file, so the handoff weak area picks the focus.
  const weakKey = valuesFocus || !input.planPath ? null : weakAreaTestKey(input.weakArea);
  const weakName = weakKey ? LONGEVITY_TESTS.find((t) => t.key === weakKey)?.name ?? null : null;
  // Plan path: the equipment card. The session lifts go through the same swap
  // the app runs on the plan. The focus and Finish lines are email-only (the
  // app has no focus line). They print as written, except that a Dead hang
  // focus on a geared card names the app's grip hold (week1EmailGripFocus).
  const equipment = planPathEquipment(input.equipment);
  const baseFocus = valuesFocus ?? (weakKey ? WEEK1_EMAIL_FOCUS[weakKey] : null);
  const focus = week1EmailGripFocus(baseFocus, equipment);
  const gripLines = week1EmailGripFocusLines(baseFocus, focus, equipment);
  const sessions = pushWeek1Sessions(tier, focus, equipment, !!input.onRamp, adapt);
  const hasFinish = /^Finish: /m.test(sessions);
  const sessionCount = sessions ? sessions.split(/^Session /m).length - 1 : 0;
  // Plan path with no handoff: nothing about a score anywhere in the email.
  const noResult = !!input.planPath && input.score == null && !valuesFocus && !weakKey;
  let gapLine: string | null;
  if (input.planPath && !valuesFocus) {
    // No weak test to name (fallback weak area): say nothing rather than guess.
    gapLine = weakName
      ? `Your lowest test was ${asciiEmail(weakName)}. That is where Week 1 starts.`
      : noResult
        ? WEEK1_EMAIL_PLAN_INTRO
        : null;
  } else {
    const gap = asciiEmail(snapshotGapCopy(input.values));
    gapLine = /still need numbers/i.test(gap) ? gap : `${gap} That is where Week 1 starts.`;
  }

  const body: string[] = [greeting(input.firstName)];
  for (const para of [scoreParagraph(input), gapLine]) {
    if (para) body.push("", para);
  }

  if (focus) {
    const dose = focus.dose.replace(/\.+$/, "");
    body.push(
      "",
      `Your Week 1 focus: ${focus.headline}`,
      ...gripLines.underHeadline,
      `${focus.exercise}, ${dose}.`,
      ...gripLines.underFocus
    );
  }

  if (sessions) {
    const minutes = tier === "efficient" ? "35 to 45 minutes" : "50 to 55 minutes";
    const countWord =
      sessionCount === 4
        ? "Four sessions"
        : sessionCount === 3
          ? "Three sessions"
          : sessionCount === 1
            ? "One session"
            : `${sessionCount} sessions`;
    const each = sessionCount === 1 ? "" : " each";
    // Gear clause follows the equipment card. An unknown choice keeps the
    // original wording; Full gym and Bodyweight name no gear.
    const gear =
      equipment === "full_gym" || equipment === "bodyweight"
        ? ""
        : " with a pair of adjustable dumbbells and something to hang from";
    // Bodyweight: the swap leaves some geared lines in place, so say so.
    // Home basics has no pull-up bar (Derek, 2026-10-03), and its Week 1
    // still prints a few band and bench lines, so name those.
    const runIt =
      equipment === "bodyweight"
        ? "Most of it needs no equipment. Skip any line that needs gear you don't have."
        : equipment === "home_basic"
          ? "You'll need a pair of adjustable dumbbells. A few lines use a band or a bench; swap or skip those if you don't have them."
          : `You can run it from this email${gear}.`;
    body.push(
      "",
      `Below is the whole first week. ${runIt} ${countWord}, ${minutes}${each}. Rest a day between sessions where you can.`,
      "",
      WEEK1_EMAIL_WEEK_HEADING,
      "",
      sessions
    );
  }

  body.push(
    "",
    "How to run it",
    // The app never asks a bodyweight member for a weight.
    ...(equipment === "bodyweight"
      ? []
      : ["- Pick a weight you could do 2 more reps with. Write it down. Add a little next time."]),
    // "Keep the finish" only when the sessions above carry a Finish line.
    `- Sore, short on time, or missing gear? Cut the numbered list to the first two exercises${hasFinish ? " and keep the finish" : ""}. A short session beats a skipped one.`,
    "- Miss a day? Do it next. Nothing resets.",
    "",
    "Or let the app run it",
    "",
    noResult
      ? "Everything above is in the app already. It picks today's session, adjusts it when you slept badly or something is sore, tracks your weights, and lines up your Week 22 retest."
      : "Everything above is in the app already, built from your five scores. It picks today's session, adjusts it when you slept badly or something is sore, tracks your weights, and lines up your Week 22 retest against this baseline.",
    "",
    `Start ${PRICING.trialDays} days free: ${input.trialUrl}`,
    "",
    `${PRICING.monthly} a month after that, or ${PRICING.annual} a year. Or take the whole 22 weeks for ${PRICING.pass}, one payment, no subscription. Cancel any time from Settings. Card held by Stripe, not charged during the trial.`,
    "",
    "Either way, do Session 1 this week. Reply to this email if you get stuck on anything; I read every one.",
    "",
    "Derek",
    "",
    "Derek Tresize",
    "B.S. Biology, ACE-CPT, WNBF Pro. 20 years of plant-based coaching.",
    "",
    input.planPath
      ? `You got this email because you asked for your first week at ${APP_HOST}.`
      : `You got this email because you saved your Youthspan Snapshot at ${APP_HOST}.`
  );

  const text = body.join("\n");
  if (BANNED_HYPE.test(text)) {
    throw new Error("week1 email copy tripped a banned hype word");
  }
  if (/[—]/.test(text)) {
    throw new Error("week1 email copy contains an em-dash");
  }

  return {
    subject: input.planPath && input.score == null ? WEEK1_EMAIL_SUBJECT_NO_SCORE : week1EmailSubject(input.score),
    preheader: WEEK1_EMAIL_PREHEADER,
    text,
    html: textToHtml(text, input.trialUrl, WEEK1_EMAIL_PREHEADER),
  };
}

/** Best-effort Resend send. Returns false when unwired or rejected; never throws. */
export async function sendWeek1Email(opts: {
  to: string;
  score: number | null;
  values: Record<string, number | undefined>;
  age?: number | null;
  firstName?: string | null;
  performingAge?: number | null;
  tier?: Tier;
  /** Server handoff id. The email link opens the questions with this token. */
  handoffId?: string | null;
  /** Plan path only: weakest test name from the handoff. */
  weakArea?: string | null;
  /** Plan path only: email asked for on the questions screen. */
  planPath?: boolean;
  /** Plan path only: equipment card tapped on the questions screen. */
  equipment?: string | null;
  /** Beginner on-ramp member (activity answer). */
  onRamp?: boolean;
}): Promise<boolean> {
  try {
    const built = buildWeek1Email({
      score: opts.score,
      values: opts.values,
      weakArea: opts.weakArea,
      planPath: opts.planPath,
      equipment: opts.equipment,
      onRamp: opts.onRamp,
      age: opts.age,
      firstName: opts.firstName,
      performingAge: opts.performingAge,
      tier: opts.tier,
      trialUrl: snapshotQuestionsUrl(APP_URL, opts.handoffId),
    });
    return await sendEmail({
      to: opts.to,
      subject: built.subject,
      text: built.text,
      html: built.html,
      fromName: "Derek Tresize",
      tags: [{ name: "email", value: "snapshot-week1" }],
    });
  } catch {
    return false;
  }
}

/** Test helper: count http(s) links in the body before the signature. */
export function trialLinksIn(text: string): string[] {
  const beforeSig = text.split("\nDerek\n")[0] || text;
  return beforeSig.match(/https?:\/\/[^\s]+/g) ?? [];
}
