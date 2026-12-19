import { NextRequest, NextResponse } from "next/server";
import { getBriefModel } from "@/lib/gemini";
import { applyHomeCoachLines, buildTodayBriefPrompt, safeParseBrief, fallbackBrief, withFirstVisitFocus, type CoachBrief, type Readiness, type RecentContext } from "@/lib/brief";
import { programPositionFor, type ProgramPosition } from "@/lib/program";
import { cardioStatus, cardioCoachBlock, type CardioEntry } from "@/lib/cardioMaintenance";
import { silentTargetsBlock, type LoggedPlate } from "@/lib/nutritionTargets";
import type { UserProfile } from "@/lib/gemini";
import { effectiveTimeTier, isOnRamp } from "@/lib/onRamp";
import { dropOffSessionLiftSentences, offSessionLifts, resolveBriefSession, weekdayFor } from "@/lib/briefSession";

// Two retries × Gemini latency can exceed Vercel's 10s default. Give it room.
export const maxDuration = 60;

// Signed-in daily brief for the AI-native home screen.
// Trusts the client-passed profile (same pattern as /api/chat) for now.
// HARDENED: retries once, and ALWAYS returns a usable brief (deterministic
// fallback) so the hero screen never shows "couldn't reach coach".
export async function POST(req: NextRequest) {
  const { userProfile, readiness, recent, cardioEntries, recentPlates, session: sessionInput, timeZone } = (await req
    .json()
    .catch(() => ({}))) as {
    userProfile?: UserProfile | null;
    readiness?: Readiness;
    recent?: RecentContext;
    /** Client-held maintenance-cardio log (localStorage — see cardioLog.ts). */
    cardioEntries?: CardioEntry[];
    /** Client-held recent meal analyses, for the silent plate signals. */
    recentPlates?: LoggedPlate[];
    /** The dashboard's NEXT UP pointer ({ blockKey, weekInBlock, dayId, title }).
     * Only the pointer is used: the session and its lift names are rebuilt
     * here from the program data, never taken from the client. */
    session?: unknown;
    /** The member's IANA time zone, so "today" is their day, not the server's. */
    timeZone?: unknown;
  };

  if (!userProfile) {
    return NextResponse.json({ error: "no_profile" }, { status: 400 });
  }

  const now = new Date();
  const position = programPositionFor(userProfile, now);
  const dayName = weekdayFor(timeZone, now);
  // Missing or invalid pointer: null, and the prompt stays block-only.
  const onRamp = isOnRamp(userProfile);
  const resolved = resolveBriefSession(sessionInput, {
    // On-ramp members (audit item 23) stay Efficient through Engine.
    timeTier: effectiveTimeTier(userProfile, position.week),
    equipmentTier: userProfile.equipmentTier,
    onRamp,
  });
  const session = resolved
    ? { title: resolved.title, weekday: resolved.weekday, lifts: resolved.lifts, isToday: resolved.weekday === dayName }
    : undefined;

  // Two authoritative context blocks the brief has never had before:
  //  • the week's maintenance cardio, which the method has always required and
  //    the app never delivered (cardioMaintenance.ts header explains why);
  //  • the nutrition targets Spotter reasons with but must never speak.
  const cardio = cardioStatus({
    block: position.block.key,
    weekInBlock: position.weekInBlock,
    entries: Array.isArray(cardioEntries) ? cardioEntries : [],
    now,
    onRamp,
  });
  const coachBlocks = [
    cardioCoachBlock({ status: cardio, block: position.block.key }),
    silentTargetsBlock({ profile: userProfile, recentPlates: Array.isArray(recentPlates) ? recentPlates : [] }),
  ];

  const prompt = buildTodayBriefPrompt({ profile: userProfile, position, readiness, dayName, recent, coachBlocks, session });

  const model = getBriefModel();

  // Try the live model up to twice, then fall back deterministically.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await model.generateContent(prompt);
      let brief = safeParseBrief(result.response.text());
      // A note that names a lift outside the session gets one more try; if
      // the retry still does, the sentence naming it is dropped.
      if (brief && session && offSessionLifts(brief.note, session.lifts).length) {
        if (attempt === 0) {
          console.warn("today: note named a lift outside the session, retrying");
          continue;
        }
        brief = { ...brief, note: dropOffSessionLiftSentences(brief.note, session.lifts) };
      }
      if (brief) {
        return NextResponse.json({
          brief: briefForHome(withFirstVisitFocus(brief, { recent, week: position.week }), userProfile, position),
          position,
          source: "live",
        });
      }
      console.error(`today: empty/unparseable brief (attempt ${attempt + 1})`);
    } catch (error) {
      console.error(`today: generate error (attempt ${attempt + 1}):`, error);
    }
  }

  // Never hard-fail the hero screen.
  const brief = briefForHome(
    withFirstVisitFocus(
      fallbackBrief({ profile: userProfile, position, readiness, recent }),
      { recent, week: position.week }
    ),
    userProfile,
    position,
  );
  return NextResponse.json({ brief, position, source: "fallback" });
}

function briefForHome(brief: CoachBrief, profile: UserProfile, position: ProgramPosition): CoachBrief {
  return applyHomeCoachLines(brief, { onRamp: isOnRamp(profile), position });
}
