import { buildAdjustPrompt, declinedFrom, parseTargetMinutes, type AdjExercise } from "@/lib/adjust";
import { CLARIFY_MESSAGE, declinedTokensFromNote, fallbackPainAdjust } from "@/lib/adjustFallback";
import { detectRedFlags, minWarmupFor, REFER_MESSAGE } from "@/lib/adjustPlaybook";
import { proposeAdjustment, type AdjustRequest } from "@/lib/adjustProposal";
import { flattenSegments, applyResultToSegments } from "@/lib/adjustSegments";
import { acceptAdjustment, returnToAuthored } from "@/lib/adjustDay";
import { injuryLabel, normalizeInjuries } from "@/lib/injuries";
import type { Segment, SegExercise } from "@/lib/engineSession";
import { generateChecked, memberVoice, type Generate } from "./gemini";

const bad = () => Response.json({ error: "bad_request" }, { status: 400 });
const split = () => Response.json({ split: { message: "Your main work needs more time. Leave unfinished work unchecked and come back later today or tomorrow." } });
const blocked = () => Response.json({ clarify: { message: "I couldn't make that change safely. Your workout is unchanged." } });
const validNumber = (n: number) => Number.isFinite(n) && n >= 0;
function validRow(e: SegExercise | AdjExercise) {
  return e && typeof e.name === "string" && e.name.trim() && Array.isArray(e.sets) &&
    e.sets.every(s => s && validNumber(s.targetReps) && typeof s.weight === "string" &&
      typeof s.actualReps === "string" && typeof s.completed === "boolean") &&
    ("restSec" in e ? validNumber(e.restSec) && Array.isArray(e.cues) :
      typeof e.role === "string" && typeof e.rest === "string" && typeof e.coachingCue === "string");
}
function validSegment(s: Segment) {
  if (!s || typeof s.id !== "string" || typeof s.title !== "string") return false;
  switch (s.kind) {
    case "interval": return validNumber(s.totalDurationMin) && Array.isArray(s.phases) &&
      s.phases.every(p => p && validNumber(p.durationSec));
    case "checklist": return validNumber(s.durationMin) && Array.isArray(s.items) &&
      s.items.every(i => i && typeof i.label === "string" && typeof i.done === "boolean");
    case "exercises": return Array.isArray(s.exercises) && s.exercises.every(validRow);
    case "superset": return validRow(s.a) && validRow(s.b) && validNumber(s.restAfterPairSec);
    default: return false;
  }
}

export async function serveAdjustment(data: unknown, generate?: Generate) {
  if (!data || typeof data !== "object") return bad();
  const { segments, exercises, mode, note, userProfile, blockName, declined, restore } =
    data as Record<string, unknown>;
  if ((mode !== "pain" && mode !== "time" && mode !== "equipment") || typeof note !== "string") return bad();
  if (detectRedFlags(note)) return Response.json({ refer: { message: REFER_MESSAGE } });
  const day: Segment[] | null = Array.isArray(segments) && segments.length ? segments : null;
  if (day ? !day.every(validSegment) || new Set(day.map(s => s.id)).size !== day.length :
    !Array.isArray(exercises) || !exercises.length || !exercises.every(validRow)) return bad();

  const profile = userProfile as AdjustRequest["profile"] | null;
  const injuries = normalizeInjuries(profile?.injuries);
  const prior = Array.isArray(declined) ? declined.filter((v): v is string => typeof v === "string") : [];
  if (restore != null) {
    if (!day || mode !== "equipment" || typeof restore !== "object") return bad();
    const target = restore as Parameters<typeof returnToAuthored>[1];
    if (!Number.isInteger(target.index) || typeof target.name !== "string" ||
      typeof target.segmentId !== "string") return bad();
    const result = returnToAuthored({ segments: day, declinedMovements: prior }, target, injuries);
    return result ? Response.json({ adjustedSegments: { segments: result.segments,
      changes: ["Restored the programmed exercise."], reasoning: "You chose to return to the programmed movement." },
      declined: prior, source: "authored" }) : blocked();
  }
  const mapped = day && flattenSegments(day);
  const flat = mapped?.flat ?? exercises as AdjExercise[];
  const interval = mapped?.intervalMinutes ?? 0;
  const limit = mode === "time" ? parseTargetMinutes(note) : null;
  if (mode === "time" && (!flat.length || (limit != null && interval >= limit) ||
      /\b\d\s*(?:min|m\b)/i.test(note))) return split();
  if (!flat.length) return blocked();
  const input: AdjustRequest = { exercises: flat, mode, note, profile: profile ?? undefined,
    declined: mode === "time" ? [] : prior, intervalMinutes: interval };
  const prompt = buildAdjustPrompt({ ...input, minWarmupMinutes: minWarmupFor(profile),
    savedInjuries: injuries, equipmentTier: profile?.equipmentTier,
    blockName: typeof blockName === "string" ? blockName : undefined,
    targetMinutes: limit == null ? null : limit - interval });
  const proposal = await generateChecked(generate, prompt, raw => {
    const p = proposeAdjustment(input, JSON.stringify(raw));
    return p.kind === "proposal" && p.source === "model" && memberVoice(p.result.reasoning) ? p : null;
  }) ?? proposeAdjustment(input);

  if (proposal.kind !== "proposal") {
    if (mode === "time") return split();
    if (proposal.kind === "unavailable" && proposal.reason === "clarify")
      return Response.json({ clarify: { message: CLARIFY_MESSAGE[mode] } });
    return blocked();
  }
  const { result } = proposal;
  const final = result.finalByIndex!;
  if (final.some((e,i) => e && e.name !== flat[i].name && injuries.some(injury =>
      injury.region !== "other" && fallbackPainAdjust([e], injuryLabel(injury))?.changes.length))) return blocked();
  if (mode === "time") result.reasoning = result.changes.length
    ? "Your main work stays whole. You can finish unchecked work later today or tomorrow."
    : "Your workout already fits.";
  const meta = { source: proposal.source === "model" ? "live" : "fallback",
    declined: mode === "time" ? [] : Array.from(new Set([...prior, ...declinedFrom(flat, final),
      ...declinedTokensFromNote(note)])) };
  if (!mapped || !day) return Response.json({ adjusted: result, ...meta });
  const adjusted = applyResultToSegments(day, mapped.refs, result, interval);
  if (!adjusted || !acceptAdjustment({ segments: day }, day, adjusted.segments, meta.declined))
    return mode === "time" ? split() : blocked();
  if (limit != null) {
    // Recheck after pair conversion. Checklist minutes and shared rest are absent
    // from the flat set estimator, and a surviving half may gain a longer rest.
    let seconds = 0;
    for (const s of adjusted.segments) {
      if (s.kind === "interval") seconds += Math.max(s.totalDurationMin * 60, s.phases.reduce((n,p) => n+p.durationSec,0));
      if (s.kind === "checklist") seconds += s.durationMin * 60;
      if (s.kind === "superset") seconds += s.rounds * (90 + s.restAfterPairSec);
      if (s.kind === "exercises") for (const e of s.exercises) seconds += e.sets.length * (45 + e.restSec);
    }
    adjusted.estimatedMinutes = Math.ceil(seconds / 60);
    if (adjusted.estimatedMinutes > limit) return split();
  }
  return Response.json({ adjustedSegments: adjusted, ...meta });
}
