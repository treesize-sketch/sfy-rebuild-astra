import { estimateExerciseMinutes, fallbackTimeTrim, parseTargetMinutes, safeParseAdjust,
  type AdjExercise, type AdjustResult } from "./adjust";
import { fallbackEquipmentAdjust, fallbackPainAdjust } from "./adjustFallback";
import { detectRedFlags, minWarmupFor, REFER_MESSAGE } from "./adjustPlaybook";
import { findDemoUrl } from "./exerciseVideos";
import type { UserProfile } from "./profile";
import type { AdjustMode } from "./spotterActions";

export type AdjustRequest = {
  exercises: AdjExercise[];
  mode: AdjustMode;
  note: string;
  profile?: Pick<UserProfile, "regressionsOn" | "ageBand" | "injuries" | "equipmentTier">;
  declined?: string[];
  intervalMinutes?: number;
};

export type Proposal =
  | { kind: "refer"; message: string }
  | { kind: "unavailable"; reason: "clarify" | "protected" | "budget" }
  | { kind: "proposal"; result: AdjustResult; source: "model" | "fallback"; totalMinutes: number };

const main = new Set(["power-primary", "strength-primary"]);
const entered = (set: AdjExercise["sets"][number]) =>
  set.completed || !!set.weight?.trim() || !!set.actualReps?.trim();

function permitted(input: AdjustRequest, proposal: AdjustResult, floor: number) {
  const rows = proposal.finalByIndex;
  if (!rows || rows.length !== input.exercises.length || !proposal.exercises.length) return false;
  return input.exercises.every((old, i) => {
    const next = rows[i];
    if (old.sets.some(entered)) {
      if (!next || next.name !== old.name || next.sets.length !== old.sets.length) return false;
      if (old.sets.some((s,j) => {
        const saved = next.sets[j];
        return !saved || saved.completed !== s.completed || saved.weight !== s.weight ||
          saved.actualReps !== s.actualReps || saved.targetReps !== s.targetReps;
      })) return false;
    }
    if (old.role === "warmup")
      return !!next && old.name === next.name && estimateExerciseMinutes(next) >= floor;
    if (old.role === "core" && !next?.sets.length) return false;
    if (input.mode === "time") {
      if (main.has(old.role)) return !!next && old.name === next.name &&
        old.sets.length === next.sets.length && old.rest === next.rest;
      if (next && next.name !== old.name) return false;
    }
    if (next && next.name !== old.name) {
      if (next.prTracked || !findDemoUrl(next.name)) return false;
      const tier = input.profile?.equipmentTier;
      if ((tier === "home_basic" || tier === "bodyweight") &&
          /leg press|hack squat|machine|cable|(?<!band )pulldown|barbell|\bbb\b/i.test(next.name)) return false;
      if (tier === "bodyweight" && /\b(db|kb|dumbbells?|kettlebells?|bands?|box|bench|ball)\b/i.test(next.name)) return false;
    }
    return true;
  });
}

// Only accept a model's proposal when its actions are well formed. Never let
// a free-form exercise, cue or dose supersede a deterministic substitution.
function parseCandidate(raw: string, input: AdjustRequest, floor: number, fallback: AdjustResult | null) {
  try {
    const text = raw.trim().replace(/^`{3}(?:json)?\s*/i, "").replace(/\s*`{3}$/, "");
    const body = JSON.parse(text);
    if (!body || typeof body.reasoning !== "string" || !Array.isArray(body.mods) ||
        Object.keys(body).some(k => !["reasoning", "mods"].includes(k))) return null;
    for (const mod of body.mods) {
      if (!mod || typeof mod.target !== "string" || !["swap","drop","sets","rest","warmup"].includes(mod.action)) return null;
      if (mod.action === "rest" && !/^\d{2,3}s$/.test(mod.rest)) return null;
      if (mod.action === "sets" && !(Number.isInteger(mod.sets) && mod.sets >= 1)) return null;
      if (mod.action === "warmup" && !(Number.isInteger(mod.minutes) && mod.minutes >= 1)) return null;
      if (input.mode === "time" ? mod.action === "swap" : !["swap", "drop"].includes(mod.action)) return null;
    }
    const candidate = safeParseAdjust(text, input.exercises, input.mode, {
      minWarmupMinutes: floor, declined: input.declined,
    });
    if (!candidate?.changes.length) return null;
    if (input.mode === "time") return candidate;
    // The table owns the movements and their prescription. A model may select
    // the same changes, but swapping an unrelated or unapproved row is invalid.
    if (!fallback?.finalByIndex || !candidate.finalByIndex?.every((e,i) =>
      e?.name === fallback.finalByIndex?.[i]?.name)) return null;
    return fallback;
  } catch { return null; }
}

export function proposeAdjustment(input: AdjustRequest, raw?: string): Proposal {
  if (detectRedFlags(input.note)) return { kind: "refer", message: REFER_MESSAGE };
  const { exercises, mode, note, declined, intervalMinutes = 0 } = input;
  if (!exercises.length || !Number.isFinite(intervalMinutes) || intervalMinutes < 0)
    return { kind: "unavailable", reason: "protected" };
  const floor = minWarmupFor(input.profile);
  const limit = mode === "time" ? parseTargetMinutes(note) : null;
  if (mode === "time" && /\d+\s*(?:min|m\b)/i.test(note) && limit === null)
    return { kind: "unavailable", reason: "clarify" };
  if (limit != null && intervalMinutes >= limit) return { kind: "unavailable", reason: "budget" };
  const fallback = mode === "time" ? fallbackTimeTrim(exercises, limit == null ? null : limit - intervalMinutes, floor)
    : mode === "equipment" ? fallbackEquipmentAdjust(exercises, note, declined)
    : fallbackPainAdjust(exercises, note, declined);
  const model = raw ? parseCandidate(raw, input, floor, fallback) : null;
  let reason: "budget" | "protected" | "clarify" = "clarify";
  for (const [source, result] of [["model", model], ["fallback", fallback]] as const) {
    if (!result) continue;
    if (!permitted(input, result, floor)) { reason = "protected"; continue; }
    const totalMinutes = Math.ceil(intervalMinutes + result.exercises.reduce((n,e) => n + estimateExerciseMinutes(e), 0));
    if (limit != null && totalMinutes > limit) { reason = "budget"; continue; }
    return { kind: "proposal", source, result: { ...result, estimatedMinutes: totalMinutes - intervalMinutes }, totalMinutes };
  }
  return { kind: "unavailable", reason };
}
