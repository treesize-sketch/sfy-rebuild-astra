import { NextRequest, NextResponse } from "next/server";
import { getBriefModel } from "@/lib/gemini";
import { BLOCK_SOURCES } from "@/lib/blockData";
import { sourceKeyFor, absWeekFor, sliceWeek, listDays, sliceDay, type Tier } from "@/lib/sessionPlan";
import { listEngineDays, buildEngineSession } from "@/lib/engineSession";
import { parseDay, servesParsed, type ParsedExercise } from "@/lib/parseSession";
import type { BlockKey } from "@/lib/program";
import { sessionDurationLabel } from "@/lib/programLabels";
import { onRampRegressionFor } from "@/lib/onRamp";

export const maxDuration = 60;

// Reformats ONE authored day from Derek's curated block file into the tracker's
// session shape. This is transcription, NOT creation — the source is the program.

interface GenExercise {
  name: string;
  role: string;
  sets: number;
  targetReps: number;
  rest: string;
  cue: string;
  prTracked?: boolean;
}

function buildPrompt(dayText: string, weekPhaseHint: string, regressionsOn: boolean): string {
  return `You are transcribing ONE already-written workout session into structured JSON for an app tracker. The text below is the authoritative, curated SFY session. Reformat it faithfully.

STRICT RULES:
- Use ONLY the exercises, set/rep schemes, rest, and cues found in the SOURCE. Do NOT add, remove, reorder, or substitute exercises. Do NOT invent numbers.
- Preserve the session order exactly (warmup → core → power primer → heavy power → strength primary → accessories → finisher superset → cooldown, as written).
- "role" must be one of: warmup, core, power-primer, power-primary, strength-primary, secondary, accessory, superset, cooldown — pick the closest from how the exercise is labeled in the source.
- "sets" = number of sets (integer). "targetReps" = a single representative number (if the source says a range like 10–15, use the middle; if it's a hold/time or distance, use 1 and put the detail in "cue").
- "rest" = the rest as written (e.g. "90s", "150s", "-").
- "cue" = a SHORT coaching cue distilled from the source's notes for that exercise (load %, RPE, tempo, PR notes, technique). Keep the real detail.
- "prTracked" = true if the source marks the lift as PR-tracked / a baseline/test.
${regressionsOn ? "- REGRESSIONS ON: if the source lists a Foundation/regressed option for an exercise, make THAT the primary name and note the standard version in the cue." : ""}
- ${weekPhaseHint}

SOURCE SESSION:
"""
${dayText}
"""

Respond with ONLY JSON of this shape:
{"title": string, "subtitle": string, "exercises": [{"name": string, "role": string, "sets": number, "targetReps": number, "rest": string, "cue": string, "prTracked": boolean}]}`;
}

function toSession(gen: { title?: string; subtitle?: string; exercises?: GenExercise[] }) {
  const exercises = (gen.exercises || []).map((e) => ({
    name: e.name,
    role: e.role || "accessory",
    rest: e.rest || "-",
    coachingCue: e.cue || "",
    prTracked: !!e.prTracked,
    sets: Array.from({ length: Math.max(1, Math.min(8, Number(e.sets) || 1)) }, () => ({
      targetReps: Math.max(1, Number(e.targetReps) || 1),
      weight: "",
      actualReps: "",
      completed: false,
    })),
  }));
  return { title: gen.title || "Session", subtitle: gen.subtitle || "", exercises };
}

export async function POST(req: NextRequest) {
  try {
    const { blockKey, weekInBlock, tier, dayId, regressionsOn, onRamp, equipmentTier } = (await req.json()) as {
      blockKey: BlockKey;
      weekInBlock: number;
      tier: Tier;
      dayId?: number;
      regressionsOn?: boolean;
      /** Beginner on-ramp (audit item 23): Push and Pull come from the on-ramp files. */
      onRamp?: boolean;
      equipmentTier?: string;
    };

    // Engine block: served straight from the authored TypeScript data
    // (src/data/engineBlock.ts) as typed segments — deterministic, no
    // parsing, no generation. Both tiers get the curated hybrid sessions.
    if (blockKey === "engine") {
      const days = listEngineDays(weekInBlock);
      if (dayId == null) return NextResponse.json({ days });
      const engine = buildEngineSession(weekInBlock, dayId);
      if (!engine) return NextResponse.json({ days, error: "No authored session for that day." }, { status: 404 });
      return NextResponse.json({
        session: { title: engine.title, subtitle: engine.subtitle, exercises: [], segments: engine.segments },
        days,
        source: "engine-data",
      });
    }

    const srcKey = sourceKeyFor(blockKey, tier, { onRamp: !!onRamp, equipmentTier });
    const text = srcKey ? BLOCK_SOURCES[srcKey] : undefined;
    if (!text) {
      return NextResponse.json({
        notAuthored: true,
        message: "This block isn't loaded into the tracker yet — your coach can guide it live.",
      });
    }

    const absWeek = absWeekFor(blockKey, weekInBlock);
    const weekText = sliceWeek(text, absWeek);
    const days = listDays(weekText);

    if (dayId == null) {
      return NextResponse.json({ days });
    }

    const dayText = sliceDay(weekText, dayId);
    // The subtitle is the session's length and nothing else ("About 44 min").
    // It used to read "Week 18 · Intensity / peak": the absolute week on a
    // screen whose header already says "Week 3 of 4" (wording sweep PR 2).
    const subtitle = sessionDurationLabel(days[dayId]?.label, dayText);

    // PRIMARY: deterministic parse straight from Derek's file (no AI).
    const parsed = parseDay(dayText);
    // On-ramp screening regressions (Derek, 2026-10-20): Snapshot regressions
    // on → Pogo Hop is served as Snap-Down, same sets and reps.
    if (onRamp) {
      for (const e of parsed.exercises) {
        const sub = onRampRegressionFor(e.name, regressionsOn);
        if (sub) e.name = sub;
      }
    }
    // Week 0 / Week 22 are served as written, never invented (servesParsed).
    if (servesParsed(parsed, srcKey)) {
      const session = {
        title: parsed.title || "Session",
        subtitle,
        exercises: parsed.exercises.map((e: ParsedExercise) => ({
          name: e.name,
          role: e.role,
          rest: e.rest,
          coachingCue: e.cue,
          prTracked: e.prTracked,
          // A ladder carries its own target per set (12 easy → 8 moderate → 5RM).
          sets: e.setReps?.length
            ? e.setReps.slice(0, 8).map((s) => ({
                targetReps: Math.max(1, s.reps),
                repsText: s.label,
                weight: "",
                actualReps: "",
                completed: false,
              }))
            : Array.from({ length: Math.max(1, Math.min(8, e.sets)) }, () => ({
                targetReps: Math.max(1, e.reps),
                repsText: e.repsText || "",
                weight: "",
                actualReps: "",
                completed: false,
              })),
        })),
      };
      return NextResponse.json({ session, days, source: "parsed" });
    }

    // FALLBACK: AI reformat for the rare day the parser can't handle cleanly.
    const phaseHint =
      absWeek === 0
        ? "This is assessment/baseline work."
        : `This is week ${absWeek}; respect the week's intensity as written (deload/build/peak/test).`;

    const model = getBriefModel();
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await model.generateContent(buildPrompt(dayText, phaseHint, !!regressionsOn));
        let s = result.response.text().trim();
        if (s.startsWith("```")) s = s.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
        const gen = JSON.parse(s);
        if (gen && Array.isArray(gen.exercises) && gen.exercises.length) {
          return NextResponse.json({ session: { ...toSession(gen), subtitle }, days });
        }
      } catch (e) {
        console.error(`session gen error (attempt ${attempt + 1}):`, e);
      }
    }
    return NextResponse.json({ days, error: "Couldn't format that session — try again." }, { status: 502 });
  } catch (error) {
    console.error("session route error:", error);
    return NextResponse.json({ error: "session_failed" }, { status: 500 });
  }
}
