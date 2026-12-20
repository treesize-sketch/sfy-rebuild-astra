import { fallbackSpokenSet, inSessionUnit, spokenUnit, type SpokenSet } from "@/lib/spokenSet";
import { normalizeUnit } from "@/lib/weightUnits";
import { generateChecked, memberVoice, type Generate } from "./gemini";
import { INSTRUCTIONS } from "./spokenPrompt";

export async function parseVoice(input: { transcript:string; exercise?:string; unit?:string }, generate?: Generate) {
  const transcript = input.transcript.slice(0,400);
  const unit = normalizeUnit(input.unit);
  const exercise = String(input.exercise || "unknown").slice(0,80);
  const prompt = INSTRUCTIONS + "\nVoice note data\n" + JSON.stringify({ exercise, transcript });
  const set = await generateChecked(generate,prompt,data => {
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    const { weight, reps, unit:named, bodyweight, rpe, note } = data as SpokenSet & { unit?: string };
    if (weight === undefined && reps === undefined) return null;
    if (weight !== undefined && (!Number.isFinite(weight) || weight <= 0 || weight > 1500 || bodyweight)) return null;
    if (reps !== undefined && (!Number.isInteger(reps) || reps < 1 || reps > 100)) return null;
    if (bodyweight !== undefined && typeof bodyweight !== "boolean") return null;
    const result: SpokenSet = {};
    if (weight !== undefined) result.weight = inSessionUnit(weight,
      spokenUnit(transcript) ?? (named === "kg" || named === "lb" ? named : null), unit);
    if (reps !== undefined) result.reps = reps;
    if (bodyweight) result.bodyweight = true;
    if (typeof rpe === "number" && rpe >= 1 && rpe <= 10) result.rpe = rpe;
    if (typeof note === "string" && memberVoice(note)) result.note = note.slice(0,100);
    return result;
  });
  return set ? { set, source:"live" } : { set:fallbackSpokenSet(transcript,unit), source:"fallback" };
}
