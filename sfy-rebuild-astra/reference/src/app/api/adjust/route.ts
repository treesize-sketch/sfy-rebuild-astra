import { NextRequest, NextResponse } from "next/server";
import { getBriefModel } from "@/lib/gemini";
import {
  buildAdjustPrompt,
  safeParseAdjust,
  fallbackTimeTrim,
  parseTargetMinutes,
  estimateSessionMinutes,
  declinedFrom,
  type AdjExercise,
  type AdjustResult,
} from "@/lib/adjust";
import { flattenSegments, applyResultToSegments } from "@/lib/adjustSegments";
import {
  fallbackPainAdjust,
  fallbackEquipmentAdjust,
  declinedTokensFromNote,
  CLARIFY_MESSAGE,
} from "@/lib/adjustFallback";
import { detectRedFlags, minWarmupFor, REFER_MESSAGE } from "@/lib/adjustPlaybook";
import type { AdjustMode } from "@/lib/spotterActions";
import { normalizeInjuries } from "@/lib/injuries";
import type { UserProfile } from "@/lib/gemini";
import type { Segment } from "@/lib/engineSession";

export const maxDuration = 60;

// Instant workout modification: Spotter applies DEREK'S ADJUSTMENT PLAYBOOK
// (src/lib/adjustPlaybook.ts) to TODAY'S authored session — pain, time-crunch,
// or equipment — with visible reasoning. The model returns only a mods list;
// we apply + hard-validate it. Red-flag symptoms never get an exercise answer.
//
// Two payload shapes, ONE pipeline:
// - classic days send `exercises` (AdjExercise[]) → returns { adjusted }
// - engine days send `segments` (Segment[]) → flattened, adjusted with the same
//   rules, mapped back → returns { adjustedSegments }. Interval work is the
//   engine day's primary and is NEVER cut; its minutes reduce the time budget.
export async function POST(req: NextRequest) {
  const { exercises, segments, mode, note, blockName, userProfile, declined } = (await req
    .json()
    .catch(() => ({}))) as {
    exercises?: AdjExercise[];
    segments?: Segment[];
    mode?: AdjustMode;
    note?: string;
    blockName?: string;
    userProfile?: UserProfile | null;
    /** Movements this user already refused earlier in the same session. */
    declined?: string[];
  };

  const isSegmentDay = Array.isArray(segments) && segments.length > 0;
  if ((!isSegmentDay && (!Array.isArray(exercises) || exercises.length === 0)) || !mode || !["pain", "time", "equipment"].includes(mode)) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }

  const cleanNote = (note || "").slice(0, 200);

  // Derek's red-flag rule, enforced in code: these symptoms get a professional,
  // not a substitution — no model call, no exceptions.
  if (detectRedFlags(cleanNote)) {
    return NextResponse.json({ refer: { message: REFER_MESSAGE } });
  }

  const minWarmupMinutes = minWarmupFor(userProfile ?? null);

  // Everything this user has already refused. A time trim cuts for the clock,
  // which is not a refusal, so time mode neither reads nor writes this list.
  const priorDeclined = mode === "time" ? [] : (Array.isArray(declined) ? declined : []).slice(0, 40).map(String);

  // Build the flat list the pipeline validates against.
  let flat: AdjExercise[];
  let refs: ReturnType<typeof flattenSegments>["refs"] | null = null;
  let intervalMinutes = 0;
  if (isSegmentDay) {
    const flattened = flattenSegments(segments!);
    flat = flattened.flat;
    refs = flattened.refs;
    intervalMinutes = flattened.intervalMinutes;
    if (flat.length === 0) {
      // Pure interval day — nothing Spotter is allowed to cut or swap.
      console.error("adjust: segment day with nothing adjustable (interval-only)");
      return NextResponse.json({ error: "could_not_adjust" }, { status: 502 });
    }
  } else {
    flat = exercises!;
  }

  const requestedMinutes = mode === "time" ? parseTargetMinutes(cleanNote) : null;
  // Engine days: the interval block is untouchable, so the model only budgets
  // the remaining minutes. Floor of 5 so a "20 min" ask on a 25-min interval
  // day still trims everything trimmable instead of erroring.
  const targetMinutes =
    requestedMinutes != null && isSegmentDay ? Math.max(5, requestedMinutes - intervalMinutes) : requestedMinutes;

  // The list to send back so the NEXT adjust remembers this one. Whatever this
  // pass took away is something the user just told us they can't do, plus any
  // equipment they named outright. Capped so a long session can't grow it
  // without bound.
  const nextDeclined = (adjusted: AdjustResult): string[] =>
    mode === "time"
      ? []
      : Array.from(
          new Set([
            ...priorDeclined,
            ...declinedFrom(flat, adjusted.finalByIndex ?? flat.map((e) => e)),
            ...declinedTokensFromNote(cleanNote),
          ])
        ).slice(0, 40);

  const respond = (adjusted: AdjustResult, source: string) => {
    if (!isSegmentDay) return NextResponse.json({ adjusted, source, declined: nextDeclined(adjusted) });
    const mapped = applyResultToSegments(segments!, refs!, adjusted, intervalMinutes);
    if (!mapped) {
      console.error("adjust: segment map-back failed");
      return NextResponse.json({ error: "could_not_adjust" }, { status: 502 });
    }
    // The model/fallback only saw the trimmable budget (total minus interval),
    // so its reasoning quotes the WRONG number ("your 10 minutes" on a 30-min
    // ask). Speak in the user's actual minutes, and offer Derek's carryover
    // rule: unchecked work can be finished later today or tomorrow.
    if (mode === "time" && requestedMinutes != null) {
      const fits = mapped.estimatedMinutes <= requestedMinutes * 1.15;
      const protectedBit = intervalMinutes > 0 ? `your ${intervalMinutes}-min interval work stays whole` : "your main work stays whole";
      mapped.reasoning = fits
        ? `Trimmed today to fit your ~${requestedMinutes} minutes: ${protectedBit}. Anything you don't get to, leave unchecked and knock out later today or tomorrow.`
        : `Got it to ~${mapped.estimatedMinutes} minutes. That's the floor without cutting your interval work, which I won't do. Do what you can now and check off the rest later today or tomorrow.`;
    }
    return NextResponse.json({ adjustedSegments: mapped, source, declined: nextDeclined(adjusted) });
  };

  const prompt = buildAdjustPrompt({
    exercises: flat,
    mode,
    note: cleanNote,
    blockName,
    targetMinutes,
    minWarmupMinutes,
    declined: priorDeclined,
    savedInjuries: normalizeInjuries(userProfile?.injuries),
    equipmentTier: userProfile?.equipmentTier,
  });
  const model = getBriefModel();

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await model.generateContent(prompt);
      // Diagnose the two silent failure shapes we can't see from the client:
      // safety blocks (text() throws) and thinking-token exhaustion (empty text
      // with finishReason MAX_TOKENS). Both land in Vercel logs as `adjust:`.
      let text = "";
      try {
        text = result.response.text();
      } catch (e) {
        const c = result.response.candidates?.[0];
        console.error(
          `adjust: text() threw (attempt ${attempt + 1}) finish=${c?.finishReason} block=${result.response.promptFeedback?.blockReason}`,
          e
        );
        continue;
      }
      if (!text.trim()) {
        const c = result.response.candidates?.[0];
        console.error(`adjust: EMPTY model text (attempt ${attempt + 1}) finish=${c?.finishReason}`);
        continue;
      }
      const adjusted = safeParseAdjust(text, flat, mode, { minWarmupMinutes, declined: priorDeclined });
      if (adjusted) {
        // Time mode must actually fit (15% grace). A cut that doesn't fit falls
        // through to the deterministic trim rather than gaslighting the user.
        if (mode === "time" && targetMinutes && adjusted.estimatedMinutes > targetMinutes * 1.15) {
          console.error(
            `adjust: live cut didn't fit (${adjusted.estimatedMinutes}min vs ${targetMinutes}min target, attempt ${attempt + 1})`
          );
          continue;
        }
        return respond(adjusted, "live");
      }
      console.error(`adjust: invalid model output (attempt ${attempt + 1})`);
    } catch (error) {
      console.error(`adjust: generate error (attempt ${attempt + 1}):`, error);
    }
  }

  // Every mode has a deterministic fallback now — the model path is preferred
  // (nuance), but Derek's codified playbook is the floor, never a dead end.
  if (mode === "time") {
    const est = estimateSessionMinutes(flat);
    console.error(`adjust: using fallback trim (est ${est}min, target ${targetMinutes ?? "unset"})`);
    return respond(fallbackTimeTrim(flat, targetMinutes, minWarmupMinutes), "fallback");
  }
  const det =
    mode === "pain"
      ? fallbackPainAdjust(flat, cleanNote, priorDeclined)
      : fallbackEquipmentAdjust(flat, cleanNote, priorDeclined);
  if (det) {
    console.error(`adjust: using deterministic ${mode} playbook fallback`);
    return respond(det, "playbook");
  }
  // Can't act safely without more detail — ask ONE question instead of erroring.
  console.error(`adjust: ${mode} note unrecognized, asking to clarify: "${cleanNote}"`);
  return NextResponse.json({ clarify: CLARIFY_MESSAGE[mode] });
}
