// programLabels.test.ts — the position-string builder, plus the guard the UI
// wording sweep (2026-10-11) asked for: earlier wording fixes were local to one
// screen and never spread, so the rules are pinned here against every week of
// the cycle rather than against one screenshot.
//
// Guard rules (plan "Fix strategy"):
//   1. No "Block"/"Blocks" in a rendered position string.
//   2. A screen helper never shows both systems of week: "of 22" and "of 4".
//   3. No two segment cards in one session share a title.

import { describe, it, expect } from "vitest";
import { BLOCKS, blockCopy, blockForWeek, blockLifts, getProgramPosition, positionLabel, type BlockKey } from "./program";
import {
  phaseName,
  phaseLength,
  weekInPhaseLabel,
  weekShortLabel,
  programWeekLabel,
  programPositionLabel,
  sessionDisplayTitle,
  sessionDurationLabel,
  daysLeftInPhaseLabel,
  phaseInSentence,
} from "./programLabels";
import { todayGlanceCopy } from "./todayChrome";
import { fallbackBrief } from "./brief";
import type { UserProfile } from "./gemini";
import { BLOCK_SOURCES } from "./blockData";
import { sourceKeyFor, absWeekFor, sliceWeek, listDays, sliceDay, type Tier } from "./sessionPlan";
import { parseDay } from "./parseSession";
import { exercisesToSegments, type ClassicExercise } from "./classicSegments";
import { buildEngineSession, listEngineDays, type Segment } from "./engineSession";

const NOW = new Date("2026-10-11T12:00:00Z");
/** A position on absolute program week `w` (0–22). */
function posAt(w: number) {
  const start = new Date(NOW.getTime() - (w * 7 + 1) * 86400000).toISOString();
  return getProgramPosition(start, NOW);
}
const ALL_WEEKS = Array.from({ length: 23 }, (_, i) => i);

describe("programLabels", () => {
  it("phase names are the plain words", () => {
    const names = Object.fromEntries(BLOCKS.map((b) => [b.key, phaseName(b)]));
    expect(names).toMatchObject({ push: "Push", pull: "Pull", engine: "Engine", drive: "Drive", balance: "Balance" });
  });

  it("a phase's hint and emphasis lines never repeat its own name (UI rule 2, S13)", () => {
    for (const b of BLOCKS.filter((x) => x.key !== "assessment" && x.key !== "retest")) {
      for (const tier of [undefined, "home_basic", "bodyweight"]) {
        // The bare word only: "Push-Up" under Push is a lift, not the name again.
        const own = new RegExp(`(?<![\\w-])${b.name}(?![\\w-])`, "i");
        expect(blockLifts(b.key, tier), `${b.key} ${tier}`).not.toMatch(own);
        expect(blockCopy(b, tier).emphasis, `${b.key} ${tier}`).not.toMatch(own);
      }
    }
    expect(blockCopy(blockForWeek(18)).emphasis).toBe("Single-leg strength · fall-prevention");
    expect(blockLifts("balance")).toBe("Single-leg strength");
  });

  it("keeps the internal keys unchanged (URLs, Firestore ids, cache keys)", () => {
    expect(BLOCKS.map((b) => b.key)).toEqual(["assessment", "push", "pull", "engine", "drive", "balance", "retest"]);
  });

  it("week in phase reads 'Week N of 4', and nothing for a one-week phase", () => {
    expect(weekInPhaseLabel(2, 4)).toBe("Week 2 of 4");
    expect(weekInPhaseLabel(9, 4)).toBe("Week 4 of 4");
    expect(weekInPhaseLabel(1, 1)).toBe("");
    expect(phaseLength(blockForWeek(0))).toBe(1);
    expect(phaseLength(blockForWeek(22))).toBe(1);
    expect(phaseLength(blockForWeek(18))).toBe(4);
  });

  it("program week names Week 0 and Week 22 instead of counting them", () => {
    expect(programWeekLabel(0)).toBe("Assessment week");
    expect(programWeekLabel(21)).toBe("Week 21 of 22");
    expect(programWeekLabel(22)).toBe("Retest week");
    expect(programWeekLabel(99)).toBe("Retest week");
    expect(programWeekLabel(Number.NaN)).toBe("Assessment week");
    expect(weekShortLabel(21)).toBe("Week 21");
  });

  it("position label is the phase name + program week", () => {
    expect(programPositionLabel(posAt(18))).toBe("Balance · Week 18 of 22");
    expect(programPositionLabel(posAt(9))).toBe("Engine · Week 9 of 22");
    expect(positionLabel(posAt(0))).toBe("Assessment week");
    expect(positionLabel(posAt(22))).toBe("Retest week");
  });

  it("session display title strips the authored week prefix", () => {
    expect(sessionDisplayTitle("WEEK 18 — MONDAY (PR: Bulgarian Split Squat)")).toBe("Monday: Bulgarian Split Squat PR");
    expect(sessionDisplayTitle("Monday — Lower Body · 45 min")).toBe("Monday: Lower Body");
  });

  // PR 2: "Day: plain focus". Exact strings, from real authored headings.
  it.each([
    ["WEEK 21 — WEDNESDAY (Suitcase DL 4RM RETEST)", "Wednesday: Suitcase deadlift test"],
    ["WEEK 21 — MONDAY (Bulgarian 8RM RETEST + Snatch 8RM test)", "Monday: Bulgarian test + Snatch test"],
    ["WEEK 21 — FRIDAY (SA DB Bench 8RM RETEST — BLOCK FINISHER)", "Friday: SA DB Bench test, phase finisher"],
    ["WEEK 20 — FRIDAY (PR: SA DB Bench | Snatch 2nd exposure)", "Friday: SA DB Bench PR, Snatch 2nd exposure"],
    ["SESSION 1 (Monday)", "Monday"],
    ["SESSION 3 (Friday) — \"Day 3: Benchmark + Your Plan\"", "Friday: Benchmark + Your Plan"],
    ["Monday — STEP-DOWN 8RM MAX (~42 min)", "Monday: Step-down test"],
    ["Thursday — SUITCASE DL 4RM MAX + bonus (~43 min)", "Thursday: Suitcase deadlift test + bonus"],
    ["Tuesday — SNATCH 8RM TEST + bonus (~39 min)", "Tuesday: Snatch test + bonus"],
    ["Tuesday — Shoulders / Arms (OHP 3RM MAX) · 54 min", "Tuesday: Shoulders / Arms (OHP test)"],
    ["Monday — Lower (Hip Thrust TEST) · 42 min", "Monday: Lower (Hip Thrust test)"],
    ["Wednesday — Session B — Total Body + BENCHMARK ASSESSMENT · ~53 min", "Wednesday: Total Body + benchmark assessment"],
    ["Friday — Session C — Total Body + Norwegian 4×4 PEAK · ~61 min", "Friday: Total Body + Norwegian 4×4 peak"],
    ["Thursday — Upper 2 (Pin) — MAX EFFORT · 35 min", "Thursday: Upper 2 (Pin), max effort"],
    ["Saturday — Active Recovery / Balance Block Finisher (~44 min)", "Saturday: Active Recovery / Balance Finisher"],
    ["Friday — Integration (deload into next block) · triceps week · 45 min", "Friday: Integration (deload into next phase) · triceps week"],
    ["Monday — Snapshot + Squat · Press · Pull-Ups · 40 min (15 Snapshot + 25 training)", "Monday: Snapshot + Squat · Press · Pull-Ups"],
  ])("%s → %s", (raw, shown) => {
    expect(sessionDisplayTitle(raw)).toBe(shown);
  });

  it("duration reads 'About N min', and nothing when the heading has none", () => {
    expect(sessionDurationLabel("Monday — Lower Body · 45 min")).toBe("About 45 min");
    expect(sessionDurationLabel("Monday — PR: Step-Down (~58 min)")).toBe("About 58 min");
    expect(sessionDurationLabel("Monday — Session A — Total Body · ~50 min")).toBe("About 50 min");
    expect(sessionDurationLabel("WEEK 21 — WEDNESDAY (Suitcase DL 4RM RETEST)")).toBe("");
    expect(sessionDurationLabel(null)).toBe("");
    // Balance Efficient states it at the end of the day, not in the heading.
    expect(sessionDurationLabel("WEEK 21 — WEDNESDAY (Suitcase DL 4RM RETEST)", "…\n**Session ~43 min**\n")).toBe("About 43 min");
  });

  it("every training and retest day has a length for NEXT UP (Week 0 shows its own card)", () => {
    const missing: string[] = [];
    for (const block of ["push", "pull", "drive", "balance", "retest"] as BlockKey[]) {
      const b = BLOCKS.find((x) => x.key === block)!;
      for (const tier of ["efficient", "optimal"] as Tier[]) {
        const src = BLOCK_SOURCES[sourceKeyFor(block, tier)!];
        for (let w = 1; w <= phaseLength(b); w++) {
          const wk = sliceWeek(src, absWeekFor(block, w));
          for (const d of listDays(wk)) {
            if (!/^About \d+ min$/.test(sessionDurationLabel(d.label, sliceDay(wk, d.id)))) missing.push(`${block}/${tier} W${w} ${d.label}`);
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it("days-left pill: singular and plural, phase named in a sentence", () => {
    const at = (w: number) => blockForWeek(w);
    expect(daysLeftInPhaseLabel(1, at(18))).toBe("1 day left in Balance");
    expect(daysLeftInPhaseLabel(2, at(18))).toBe("2 days left in Balance");
    expect(daysLeftInPhaseLabel(0, at(18))).toBe("0 days left in Balance");
    expect(daysLeftInPhaseLabel(3, at(22))).toBe("3 days left in retest week");
    expect(phaseInSentence(at(0))).toBe("assessment week");
    expect(phaseInSentence(at(9))).toBe("Engine");
  });
});

// ---------------------------------------------------------------------------
// Guard for sessionDisplayTitle: every heading Derek authored, every block,
// tier and week, plus Engine. Raw headings shout ("SUITCASE DL 4RM MAX"),
// carry test jargon ("8RM RETEST") and say "Block"; none of that may reach a
// member, and the title must lead with the day.
// ---------------------------------------------------------------------------

const ACRONYM_OK = /^(PR|PRS|DB|SA|SL|KB|OHP|RDL|RM|RPE|HIIT|LISS|AMRAP|EMOM|TRX|BANA)$/;

describe("guard: every authored day heading reads 'Day: plain focus'", () => {
  it("all blocks, tiers and weeks", () => {
    const seen: string[] = [];
    const blocks: BlockKey[] = ["assessment", "push", "pull", "drive", "balance", "retest"];
    for (const block of blocks) {
      const b = BLOCKS.find((x) => x.key === block)!;
      for (const tier of ["efficient", "optimal"] as Tier[]) {
        const wkSrc = BLOCK_SOURCES[sourceKeyFor(block, tier)!];
        for (let w = 1; w <= phaseLength(b); w++) {
          for (const d of listDays(sliceWeek(wkSrc, absWeekFor(block, w)))) seen.push(d.label);
        }
      }
    }
    for (let w = 1; w <= 4; w++) for (const d of listEngineDays(w)) seen.push(d.label);
    expect(seen.length, "walked no headings").toBeGreaterThan(100);

    for (const raw of seen) {
      const shown = sessionDisplayTitle(raw);
      expect(shown, raw).toMatch(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)(:\s\S|$)/);
      expect(shown, raw).not.toMatch(/\bblocks?\b/i);
      expect(shown, raw).not.toMatch(/\bWEEK\s*\d|\bSESSION\s*\d|\bRETEST\b|\b\d+RM\b|\bDL\b|\bmin\b/);
      for (const w of shown.match(/\b[A-Z][A-Z'-]{2,}\b/g) ?? []) expect(w, `${raw} shouts "${w}"`).toMatch(ACRONYM_OK);
      expect(sessionDisplayTitle(shown), `${raw} is not stable`).toBe(shown);
    }
  });
});

// ---------------------------------------------------------------------------
// Guard 1 + 2: every position string a member can see, at every week.
// ---------------------------------------------------------------------------

const PROFILE = { name: "Pat", timeTier: "efficient" } as unknown as UserProfile;

/** Each screen helper's output at week `w`, as one string per screen. */
function screensAt(w: number): Record<string, string> {
  const pos = posAt(w);
  const len = phaseLength(pos.block);
  const glance = todayGlanceCopy({
    blockName: phaseName(pos.block),
    blockKey: pos.block.key,
    timeTier: "efficient",
    week: pos.week,
    daysLeft: 3,
    showIntro: true,
    isFinalWeek: pos.weekInBlock === len,
    weekInBlock: pos.weekInBlock,
    nextBlockName: phaseName(pos.block),
    nextWeekInBlock: pos.weekInBlock,
    weeksTotal: len,
  });
  const brief = fallbackBrief({ profile: PROFILE, position: pos });
  return {
    positionLabel: positionLabel(pos),
    weekInPhase: weekInPhaseLabel(pos.weekInBlock, len),
    programWeek: programWeekLabel(pos.week),
    today: Object.values(glance).filter(Boolean).join(" | "),
    daysLeftPill: daysLeftInPhaseLabel(3, pos.block),
    // Workout header: the phase name once + "Week N of 4" (nothing on Week 0/22).
    workoutHeader: [phaseName(pos.block), weekInPhaseLabel(pos.weekInBlock, len)].filter(Boolean).join(" "),
    fallbackBrief: [brief.headline, brief.note, ...brief.blocks.map((b) => b.text)].join(" | "),
  };
}

describe("guard: no 'Block' in a rendered position string", () => {
  it("phase names", () => {
    for (const b of BLOCKS) expect(phaseName(b), b.key).not.toMatch(/\bBlocks?\b/);
  });

  for (const w of ALL_WEEKS) {
    it(`week ${w}`, () => {
      for (const [screen, text] of Object.entries(screensAt(w))) {
        expect(text, `${screen} at week ${w}`).not.toMatch(/\bBlocks?\b/);
      }
    });
  }
});

describe("guard: one week system per screen helper", () => {
  for (const w of ALL_WEEKS) {
    it(`week ${w}`, () => {
      for (const [screen, text] of Object.entries(screensAt(w))) {
        const both = /\bof 22\b/.test(text) && /\bof 4\b/.test(text);
        expect(both, `${screen} at week ${w} shows "of 22" and "of 4": ${text}`).toBe(false);
      }
    });
  }

  it("never says 'Week 1 of 1' or 'Week 22 of 22'", () => {
    for (const w of ALL_WEEKS) {
      for (const [screen, text] of Object.entries(screensAt(w))) {
        expect(text, `${screen} at week ${w}`).not.toMatch(/Week 1 of 1\b|Week 22 of 22|Week 0 of 22/);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Guard 3: two sibling segment cards with the same title.
// Walks every authored day through the real pipeline (same walk as
// restTimer.test.ts). KNOWN_DUPLICATES is shrink-only and was emptied by the
// wording sweep's PR 3 (Oct 2026): a new duplicate fails here. Fix the parser or
// the segment builder; never add an entry back.
// ---------------------------------------------------------------------------

const KNOWN_DUPLICATES: string[] = [];

function toClassic(parsed: ReturnType<typeof parseDay>): ClassicExercise[] {
  return parsed.exercises.map((e) => ({
    name: e.name,
    role: e.role,
    rest: e.rest,
    coachingCue: e.cue,
    prTracked: e.prTracked,
    sets: Array.from({ length: Math.max(1, Math.min(e.sets, 10)) }, () => ({
      targetReps: e.reps,
      weight: "",
      actualReps: "",
      completed: false,
    })),
  }));
}

function duplicateTitles(segs: Segment[]): string[] {
  const seen = new Map<string, number>();
  for (const s of segs) {
    const t = s.title.trim().toLowerCase();
    seen.set(t, (seen.get(t) ?? 0) + 1);
  }
  return [...seen].filter(([, n]) => n > 1).map(([t, n]) => `${t} ×${n}`);
}

describe("guard: no two cards in a session share a title", () => {
  it("every authored day, every block and tier", () => {
    const found: string[] = [];
    let days = 0;
    const blocks: BlockKey[] = ["assessment", "push", "pull", "drive", "balance", "retest"];
    const tiers: Tier[] = ["efficient", "optimal"];
    for (const block of blocks) {
      const b = BLOCKS.find((x) => x.key === block)!;
      for (const tier of tiers) {
        const key = sourceKeyFor(block, tier)!;
        const src = BLOCK_SOURCES[key];
        expect(src, `no embedded source for ${key}`).toBeTruthy();
        for (let w = 1; w <= phaseLength(b); w++) {
          const wk = sliceWeek(src, absWeekFor(block, w));
          for (const d of listDays(wk)) {
            days++;
            const segs = exercisesToSegments(toClassic(parseDay(sliceDay(wk, d.id))));
            for (const dup of duplicateTitles(segs)) found.push(`${key} W${w} ${d.label}: ${dup}`);
          }
        }
      }
    }
    for (let w = 1; w <= 4; w++) {
      for (const d of listEngineDays(w)) {
        days++;
        const sess = buildEngineSession(w, d.id);
        for (const dup of duplicateTitles(sess?.segments ?? [])) found.push(`engine W${w} ${d.label}: ${dup}`);
      }
    }
    expect(days, "walked no days: the pipeline broke, not the titles").toBeGreaterThan(100);
    expect([...new Set(found)].sort()).toEqual([...KNOWN_DUPLICATES].sort());
  });
});
