import { BLOCK_SOURCES } from "@/lib/blockData";
import { BLOCKS, type BlockKey } from "@/lib/program";
import { absWeekFor, listDays, sliceDay, sliceWeek, sourceKeyFor, type Tier } from "@/lib/sessionPlan";
import { listEngineDays, buildEngineSession } from "@/lib/engineSession";
import { parseDay, servesParsed, type ParsedDay } from "@/lib/parseSession";
import { classicExercises } from "@/lib/classicDay";
import { sessionDurationLabel } from "@/lib/programLabels";
import { onRampRegressionFor } from "@/lib/onRamp";
import { briefProvider, generateChecked, memberVoice, type Generate } from "./gemini";
import { buildPrompt } from "./sessionPrompt";

interface Selection {
  blockKey: BlockKey;
  weekInBlock: number;
  tier: Tier;
  dayId?: number;
  regressionsOn?: boolean;
  onRamp?: boolean;
  equipmentTier?: string;
}

function validSelection(input: unknown): input is Selection {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const s = input as Selection;
  const block = BLOCKS.find(b => b.key === s.blockKey);
  if (!block) return false;
  const max = block.key === "engine" ? 5 : block.endWeek - block.startWeek + 1;
  return Number.isInteger(s.weekInBlock) && s.weekInBlock >= 1 && s.weekInBlock <= max &&
    (s.tier === "efficient" || s.tier === "optimal") &&
    (s.dayId === undefined || (Number.isInteger(s.dayId) && s.dayId >= 0)) &&
    [s.onRamp, s.regressionsOn].every(v => v === undefined || typeof v === "boolean") &&
    (s.equipmentTier === undefined || ["full_gym", "home_basic", "bodyweight"].includes(s.equipmentTier));
}

const roles = new Set(["warmup", "core", "power-primer", "power-primary", "strength-primary",
  "secondary", "accessory", "superset", "cooldown"]);

// A transcription cannot introduce a new lift, move it earlier or invent a dose.
// Keep the authored line as the cue, never free-form provider commentary.
function transcript(data: unknown, text: string, parsed: ParsedDay): ParsedDay | null {
  if (!data || typeof data !== "object" || !("exercises" in data) || !Array.isArray(data.exercises) ||
      !data.exercises.length || data.exercises.length > 40) return null;
  const source = text.replace(/\*/g, "");
  const pricedLines = new Set<number>();
  for (const match of source.matchAll(/^.*\d+\s*[×x]\s*\d+.*$/gm)) pricedLines.add(match.index!);
  const exercises: ParsedDay["exercises"] = [];
  let offset = 0;
  for (const row of data.exercises) {
    if (!row || typeof row.name !== "string" || !row.name.trim() || row.name.length > 100 ||
        !roles.has(row.role) || !Number.isInteger(row.sets) || row.sets < 1 || row.sets > 8 ||
        !Number.isInteger(row.targetReps) || row.targetReps < 1 || row.targetReps > 999 ||
        typeof row.rest !== "string" || typeof row.cue !== "string" || typeof row.prTracked !== "boolean" ||
        !memberVoice(row.name + " " + row.cue)) return null;
    const i = source.indexOf(row.name, offset);
    if (i < 0) return null;
    const start = source.lastIndexOf("\n", i) + 1;
    const prefix = source.slice(start, i).trim();
    if (!/^(?:[-*]\s*)?(?:[A-Z]\d?[.:]|\d+\.)?\s*$/i.test(prefix) ||
        !pricedLines.delete(start)) return null;
    offset = i + row.name.length;
    const line = source.slice(i).split("\n")[0];
    const dose = /(\d+)\s*[×x]\s*(\d+)(?:[–-](\d+))?/.exec(line);
    if (!dose || line.slice(row.name.length, dose.index).replace(/[\s—–:-]/g, "") ||
        [...line.matchAll(/\d+\s*[×x]\s*\d+/g)].length !== 1 || +dose[1] !== row.sets ||
        Math.round((+dose[2] + +(dose[3] ?? dose[2])) / 2) !== row.targetReps ||
        !memberVoice(line) || (row.rest !== "-" && (!/^\d+(s|min)$/.test(row.rest) || !line.includes(row.rest)))) return null;
    exercises.push({ name: row.name, role: row.role, sets: row.sets, reps: row.targetReps,
      repsText: dose[0].split(/[×x]/)[1].trim(), rest: row.rest, cue: line,
      prTracked: row.prTracked && /\bPR\b/i.test(line) && !/\bnot\b/i.test(line) });
  }
  if (pricedLines.size) return null;
  if (parsed.exercises.some(e => !exercises.some(r => r.name === e.name))) return null;
  return { title: parsed.title, exercises };
}

export async function serveSession(input: unknown, sources = BLOCK_SOURCES, provider: () => Generate | undefined = briefProvider) {
  if (!validSelection(input)) return Response.json({ error: "Invalid session selection." }, { status: 400 });
  const { blockKey, tier, weekInBlock, dayId, regressionsOn, onRamp } = input;
  if (blockKey === "engine") {
    const days = listEngineDays(weekInBlock);
    if (dayId == null) return Response.json({ days });
    const engine = buildEngineSession(weekInBlock, dayId);
    if (!engine) return Response.json({ days, error: "No authored session for that day." }, { status: 404 });
    return Response.json({ days, source: "engine-data", session: {
      title: engine.title, subtitle: engine.subtitle, exercises: [], segments: engine.segments,
    } });
  }
  const key = sourceKeyFor(blockKey, tier, input);
  const source = key && sources[key];
  if (!source) return Response.json({ notAuthored: true, message: "Your coach can guide this session live." });
  const week = absWeekFor(blockKey, weekInBlock);
  const markdown = sliceWeek(source, week);
  const days = listDays(markdown);
  if (dayId == null) return Response.json({ days });
  if (!days[dayId]) return Response.json({ days, error: "No authored session for that day." }, { status: 404 });
  const text = sliceDay(markdown, dayId);
  const parsed = parseDay(text);
  const subtitle = sessionDurationLabel(days[dayId].label, text);
  const format = (day: ParsedDay) => {
    const exercises = classicExercises(day);
    if (onRamp) for (const e of exercises) e.name = onRampRegressionFor(e.name, regressionsOn) ?? e.name;
    return { title: day.title || "Session", subtitle, exercises };
  };
  if (servesParsed(parsed, key)) return Response.json({ days, source: "parsed", session: format(parsed) });
  const hint = week === 0 ? "This is assessment/baseline work." : "Respect the intensity written for week " + week + ".";
  const day = await generateChecked(provider(), buildPrompt(text, hint, !!regressionsOn),
    data => transcript(data, text, parsed));
  if (day) return Response.json({ days, session: format(day) });
  const message = "Please try again or ask your coach to guide this session.";
  return Response.json({ days, error: message, message }, { status: 502 });
}
