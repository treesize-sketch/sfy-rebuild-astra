import { exercisesToSegments, type ClassicExercise } from "./classicSegments";
import { absWeekFor } from "../../tests/classicWeeks";
import { describe, it, expect } from "vitest";
import { shortCue, fullCue, setsLine } from "./cueText";
import { extraDetailCues } from "@/components/extraDetailCues";
import { BLOCK_SOURCES } from "./blockData";
import { listDays, sliceDay, sliceWeek } from "./sessionPlan";
import { parseDay } from "./parseSession";

// The verbatim strings the beta tester quoted, with word counts. Derek's brief:
// "assume our beta tester either doesn't understand, doesn't care, or will be
// overwhelmed by too much detail and jargon."
const GOBLET =
  '3×8 @ RPE 6–7 (2 RIR) · pause 1–2s at parallel — PR: 8RM baseline · rest 2–3 min · Beginner: Goblet Squat · Match effort, not the number — expect higher reps at this load; stop 1–2 reps shy of failure. Bulgarian split squat if a single DB runs light.';
const DB_BENCH =
  '3×8 @ RPE 6–7 · pause 1–2s at chest, "big chest toward the bar down" — PR: 8RM baseline · rest 2–3 min · Beginner: DB Bench · Match effort, not the number — expect higher reps at this load; stop 1–2 reps shy of failure. Floor press if you have no bench.';
const DB_ROW = "3×8–10 @ RPE 6–7 · NOT PR tracked · Chest-supported on a bench if your low back is a factor.";

const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

// Reported by a member 2026-08-04 as "incredibly wordy": the exercise card
// showed the title, the rep badge, four ×8 logging rows AND a cue line that
// opened by restating the movement and the scheme, then trailed off in a
// parser artifact ("— ;…").
const BENCH_W2 =
  "Bench (Seedman) — 4×8 @ ~78%, RPE 7–8 — 8RM PR; optional 10–12RM high-rep PR on final back-off set";

describe("shortCue — the leading echo of the card's own title", () => {
  it("drops the movement name and the set×rep scheme, keeps the intensity", () => {
    const out = shortCue(BENCH_W2, { exerciseName: "Bench" });
    expect(out).not.toMatch(/bench/i); // title says it, directly above
    expect(out).not.toMatch(/4\s*[×x]\s*8/); // badge and every row say it
    expect(out).toMatch(/78%/); // the one thing the buttons DON'T say
    expect(out).toBe("~78%, hard, stop with 2 or 3 reps left");
  });

  it("leaves no orphaned punctuation when a clause is dropped", () => {
    const out = shortCue(BENCH_W2, { exerciseName: "Bench" });
    expect(out).not.toMatch(/[—·]\s*[;,]/); // the "— ;" the member saw
    expect(out).not.toMatch(/^\s*[—·;,]/);
    expect(out).not.toMatch(/[—·;,]\s*$/);
  });

  // Derek, 2026-08-04: the optional high-rep PR is a REAL instruction (the
  // high-rep PR protocol is part of the program), so it may not be deleted the
  // way pure bookkeeping is — but it is an optional extra on the last set and
  // does not belong on the line read before the first rep.
  it("moves the optional high-rep PR off the first line but KEEPS it in the detail", () => {
    expect(shortCue(BENCH_W2, { exerciseName: "Bench" })).not.toMatch(/high-rep/i);
    const detail = fullCue(BENCH_W2);
    expect(detail).toMatch(/optional 10–12RM high-rep PR on final back-off set/);
    // …and the detail is still tidied, not left with the orphaned "— ;".
    expect(detail).not.toMatch(/[—·]\s*[;,]/);
  });

  it("matches when the cue is more specific than the title", () => {
    // Real pair from the Push session: card titled "Rotational Throw".
    const out = shortCue("Med Ball Rotational Throw — 3×6 each side · hips lead, arms follow", {
      exerciseName: "Rotational Throw",
    });
    expect(out).toBe("each side · hips lead, arms follow");
  });

  it("NEVER eats a real instruction that merely opens with the movement word", () => {
    const cue = "Core work then finish with breathing — 2 rounds";
    expect(shortCue(cue, { exerciseName: "Core" })).toBe(shortCue(cue));
    const g = "Sit between your heels, chest tall — 3×10";
    expect(shortCue(g, { exerciseName: "Goblet Squat" })).toBe(shortCue(g));
  });

  // Reported 2026-08-04: "bulgarian split squat has a bunch of nonsense text".
  // Push W2 day 2. Four separate leaks in one line.
  const BULGARIAN =
    "Bulgarian Split Squat — 3×8/leg @ RPE 7 — 8RM PR (cap) *(rotates in for Walking Lunge this week)*";

  it("strips the /leg tail with the scheme it belongs to", () => {
    const out = shortCue(BULGARIAN, { exerciseName: "Bulgarian Split Squat" });
    // The row label is built from repsText and already reads "×8/leg".
    expect(out).not.toMatch(/^\s*\//); // was: "/leg @ leave 2 reps in the tank …"
    expect(out).not.toMatch(/3\s*[×x]\s*8/);
  });

  it("never leaks an authoring note, an orphan (cap), or raw asterisks", () => {
    const out = shortCue(BULGARIAN, { exerciseName: "Bulgarian Split Squat" });
    expect(out).not.toMatch(/rotates in for/i); // Derek's note-to-self
    expect(out).not.toMatch(/[*_]/); // raw markdown must never render
    expect(out).not.toMatch(/\(cap\)/i);
    expect(out).toBe("moderate, 3 to 4 reps left");
  });

  it("handles the slash form of a PR tag", () => {
    // "PR: 10/8RM attempt" — the old \d+RM pattern could not cross the slash.
    const out = shortCue("B. Bulgarian Split Squat — 3×8–10/leg @ RPE 7–8 — PR: 10/8RM attempt", {
      exerciseName: "Bulgarian Split Squat",
    });
    expect(out).not.toMatch(/RM|PR/);
    expect(out).not.toMatch(/^B\./); // authored item letter
  });

  it("sees past ONE section label to the name echo behind it", () => {
    // The card already prints the role under the title, so "Heavy Power" plus
    // the restated name is the member being told the same thing three times.
    const out = shortCue("Heavy Power — Med Ball Rotational Throw — 3×6/side, max intent", {
      exerciseName: "Med Ball Rotational Throw",
    });
    expect(out).toBe("max intent");
  });

  it("does NOT strip a leading label when no name echo follows it", () => {
    const cue = "Heavy Power — drive through the floor and finish tall";
    expect(shortCue(cue, { exerciseName: "Box Jump" })).toBe(shortCue(cue));
  });

  it("is unchanged when no exercise name is supplied", () => {
    expect(shortCue(BENCH_W2)).toBe(shortCue(BENCH_W2, {}));
    expect(shortCue(BENCH_W2)).toMatch(/Bench/);
  });
});

describe("shortCue — what the member reads first", () => {
  it("cuts the worst offender from 45 words to something readable", () => {
    const out = shortCue(GOBLET);
    expect(words(GOBLET)).toBeGreaterThan(40); // the problem, pinned
    expect(words(out)).toBeLessThanOrEqual(18);
    expect(out).toBeTruthy();
  });

  it("never shows internal bookkeeping to a member", () => {
    for (const cue of [GOBLET, DB_BENCH, DB_ROW]) {
      const out = shortCue(cue);
      expect(out).not.toMatch(/\bRPE\b/i);
      expect(out).not.toMatch(/\bRIR\b/i);
      expect(out).not.toMatch(/\d+RM/i);
      expect(out).not.toMatch(/PR tracked/i);
      expect(out).not.toMatch(/Beginner:/i);
    }
  });

  it("drops the shouted negative rather than teaching PRs by denial", () => {
    expect(shortCue(DB_ROW)).not.toMatch(/NOT PR/i);
  });

  it("removes barbell language from a dumbbell lift", () => {
    // "big chest toward the bar down" — not a sentence, and there is no bar.
    expect(shortCue(DB_BENCH)).not.toMatch(/toward the bar down/i);
    expect(fullCue(DB_BENCH)).not.toMatch(/toward the bar down/i);
  });

  it("translates jargon instead of deleting the coaching", () => {
    expect(shortCue("3×8 @ RPE 6–7 (2 RIR)")).toBe("moderate, 3 to 4 reps left");
    expect(shortCue("Slow the eccentric")).toMatch(/lowering/i);
    expect(shortCue("Pause at parallel")).toMatch(/thighs are level/i);
  });

  it("doesn't name a lift the member isn't doing today", () => {
    expect(shortCue(GOBLET)).not.toMatch(/bulgarian/i);
    expect(shortCue(DB_BENCH)).not.toMatch(/floor press/i);
  });

  it("returns empty rather than a stray separator when nothing survives", () => {
    expect(shortCue("PR: 8RM baseline · NOT PR tracked")).toBe("");
    expect(shortCue("")).toBe("");
    expect(shortCue(" · — · ")).toBe("");
  });

  it("keeps genuinely useful coaching", () => {
    const out = shortCue("Chest tall, knees out · rest 2–3 min");
    expect(out).toMatch(/chest tall/i);
    expect(out).not.toMatch(/rest/i);
  });
});

describe("fullCue — the detail behind the tap", () => {
  it("keeps more than shortCue but still no bookkeeping", () => {
    const full = fullCue(GOBLET);
    expect(words(full)).toBeGreaterThan(words(shortCue(GOBLET)));
    expect(full).not.toMatch(/\bRPE\b|\bRIR\b|\d+RM|Beginner:/i);
  });
});

describe("setsLine — a prescription as a sentence", () => {
  it("reads as English, not a spreadsheet cell", () => {
    expect(setsLine(3, 8)).toBe("3 sets of 8");
    expect(setsLine(1, 12)).toBe("1 set of 12");
    expect(setsLine(3, "8–10", true)).toBe("3 sets of 8–10 each side");
    expect(setsLine(0, 8)).toBe("");
  });
});

describe("push W1 Thursday — Half-Kneeling DB OHP (reported 2026-08-06)", () => {
  it("drops the PR bookkeeping and the section-reference note", () => {
    // What the member actually read: "leave 2 reps in the tank — light
    // maintenance, NOT PR (shoulder space, )". Two separate defects — "NOT PR"
    // shouts a negative about a concept she's never been taught, and stripping
    // "§21" out of its bracket left "(shoulder space, )" looking like a typo.
    const out = shortCue(
      "E. Half-Kneeling DB OHP (short-ROM Seedman) — 2×10 @ RPE 6 — *light maintenance, NOT PR (shoulder space, §21)*",
      { exerciseName: "Half-Kneeling DB OHP" }
    );
    expect(out).not.toMatch(/NOT PR/i);
    expect(out).not.toMatch(/§/);
    expect(out).not.toMatch(/\(\s*[,;]?\s*\)/); // no emptied bracket left behind
  });

  it("leads with the doing part once the line is authored in that order", () => {
    const out = shortCue(
      "E. Half-Kneeling DB OHP — one knee down, tall spine, press both DBs overhead · 2×10 @ RPE 6 · *light maintenance, NOT PR-tracked (short ROM protects shoulder space, §21)*",
      { exerciseName: "Half-Kneeling DB OHP" }
    );
    expect(out).toBe("one knee down, tall spine, press both DBs overhead");
  });

  it.each(["NOT PR tracked", "not PR-tracked", "NOT PR'd", "not a PR"])(
    "strips the '%s' phrasing",
    (phrase) => {
      expect(shortCue(`Strict form — ${phrase}`)).not.toMatch(/PR/i);
    }
  );

  it("keeps the full detail available behind the tap", () => {
    // fullCue is the "More detail" text — bookkeeping goes, coaching stays.
    const full = fullCue("DB Row — 3×10–12 @ RPE 6–7 — horizontal pull, anti-rotation off bench, NOT PR tracked");
    expect(full).toMatch(/anti-rotation off bench/);
    expect(full).not.toMatch(/NOT PR/i);
  });
});

// Derek, 2026-08-09: "there is still too many words on some of the exercise
// logs... engine block week 2 day 2 the core superset is wordy, the next
// superset looks clean and great." Those two core movements led with a
// week-over-week rep delta — a note Derek writes to himself while authoring,
// standing where the member's one line of coaching should be.
describe("shortCue — week-over-week programming bookkeeping", () => {
  it("drops a rep delta whose new number is already on the Set button", () => {
    // Verbatim from engineBlock.ts, Engine W2 Wednesday core.
    expect(shortCue("Rep increase (15 → 18)", { exerciseName: "Reverse Crunch" })).toBe("");
    expect(shortCue("Rep increase (10 → 12)")).toBe("");
    expect(shortCue("Rep increase (8 → 10)")).toBe("");
  });

  it("keeps the instruction and loses only the arithmetic", () => {
    expect(shortCue("Reduced reps (5 → 4) and lighter load")).toBe("Reduced reps and lighter load");
  });

  it("drops a set count used as a label — the Set buttons already say it", () => {
    expect(shortCue("2 sets — maintenance")).toBe("maintenance");
    expect(shortCue("2 sets — save legs for 4×4 intervals")).toBe("save legs for 4×4 intervals");
    expect(shortCue("3 rounds this week — building to 4 next week")).toBe("building to 4 next week");
  });

  it("does NOT strip a count that carries a real instruction after it", () => {
    // The 3-second pause is the whole point of this slot.
    expect(shortCue("2 sets of 5 with 3-second pause — sufficient maintenance")).toMatch(/3-second pause/);
    expect(shortCue("3 sets with 3 min rest between")).toMatch(/3 sets/);
    expect(shortCue("2 clean sets, full ROM")).toMatch(/full ROM/);
  });

  it("drops a leading comparison against an earlier week, keeping what coaches", () => {
    expect(shortCue("Same weight as Week 2")).toBe("");
    expect(shortCue("Consistent from Week 2")).toBe("");
    expect(shortCue("NO increase from Week 2")).toBe("");
    expect(shortCue("Same weight as Week 2 — peak INTERVALS not peak lifting")).toBe(
      "peak INTERVALS not peak lifting"
    );
    expect(shortCue("Same weight as Week 1, full squeeze at top")).toBe("full squeeze at top");
    expect(shortCue("Back to Week 1 volume — block finisher")).toBe("block finisher");
  });

  it("leaves an instruction that merely NAMES a week alone", () => {
    // Both are real instructions; neither is a bookkeeping delta.
    expect(shortCue("Extend further if Week 1 felt comfortable")).toMatch(/extend further/i);
    expect(shortCue("Lower intensity than Week 1 tempo")).toMatch(/lower intensity/i);
    expect(shortCue("Week 1 = establish baseline effort levels")).toMatch(/baseline/i);
    expect(shortCue("Balance should feel natural by Week 3")).toMatch(/balance/i);
    // No week number at all — nothing to strip.
    expect(shortCue("Same light DB — hips stacked and lifted")).toMatch(/hips stacked/);
    expect(shortCue("Same rack as push press — no equipment change")).toMatch(/same rack/i);
    expect(shortCue("Same weight, focus on stretch and contraction")).toMatch(/stretch and contraction/);
  });

  it("keeps every one of them behind the More detail tap", () => {
    // These are Derek's real notes about how the block progresses — demoted, not
    // deleted. fullCue is what "More detail" and "Form cues" render.
    expect(fullCue("Rep increase (15 → 18)")).toBe("Rep increase (15 → 18)");
    expect(fullCue("Same weight as Week 2")).toBe("Same weight as Week 2");
    expect(fullCue("2 sets — maintenance")).toBe("2 sets — maintenance");
  });
});

// Marcella, 2026-09-05 screenshot / issue #32: Balance Efficient Week 2 Monday
// SA DB Snatch painted Derek's italic author row on the card face under Watch
// video — "leave 2 reps in the tank, — HEAVY BALLISTIC, PR: SNATCH 8RM/arm.
// Explosive, catch locked out." Contract: the face is a short plain line (or
// nothing, with the rest behind More detail). Author notes stay off the face.
const SNATCH_W2_MON =
  "SA DB Snatch — 3×6/arm @ RPE 7, rest 90s — HEAVY BALLISTIC, PR: SNATCH 8RM/arm (first PR). Explosive, catch locked out.";

describe("shortCue — author notes must not bleed onto the card face (#32)", () => {
  it("strips HEAVY BALLISTIC and PR: SNATCH 8RM from the verbatim W2 Mon cue", () => {
    const face = shortCue(SNATCH_W2_MON, { exerciseName: "SA DB Snatch" });
    // The screenshot string, pinned so it cannot return.
    expect(face).not.toMatch(/HEAVY BALLISTIC/i);
    expect(face).not.toMatch(/\bPR:/i);
    expect(face).not.toMatch(/SNATCH 8RM/i);
    expect(face).not.toMatch(/8RM/i);
    // A short doing-line may remain; the member can act on it.
    expect(face).toBe("moderate, 3 to 4 reps left — Explosive, catch locked out.");
    expect(face.split(/\s+/).length).toBeLessThanOrEqual(18);
    expect(face).not.toMatch(/,\s*[—·]/); // no "tank, — Explosive" leftover
  });

  it("keeps useful coaching in More detail without the author shorthand", () => {
    const detail = fullCue(SNATCH_W2_MON);
    expect(detail).toMatch(/explosive/i);
    expect(detail).toMatch(/locked out/i);
    expect(detail).not.toMatch(/HEAVY BALLISTIC/i);
    expect(detail).not.toMatch(/\bPR:/i);
    expect(detail).not.toMatch(/[—·]\s*[.,;]/);
  });

  it("drops the other authored PR: lift-name and HEAVY POWER shapes", () => {
    expect(shortCue("Hang Clean — HEAVY POWER, PR: HANG CLEAN", { exerciseName: "Hang Clean" })).not.toMatch(
      /HEAVY POWER|\bPR:/i
    );
    expect(shortCue("PR: JUMP LUNGE (BW reps) · hips tall")).toBe("hips tall");
    expect(shortCue("HEAVY BALLISTIC PRIMARY (locked). Explosive hip drive")).toMatch(/explosive hip drive/i);
    expect(shortCue("HEAVY BALLISTIC PRIMARY (locked). Explosive hip drive")).not.toMatch(/HEAVY|locked/i);
  });
});

describe("shortCue — no authored day paints HEAVY BALLISTIC / PR: on the face", () => {
  it("walks every classic day × tier", () => {
    const leaks: string[] = [];
    const firstWeek = { push: 1, pull: 5, drive: 14, balance: 18 };
    let days = 0;
    for (const [block, start] of Object.entries(firstWeek)) {
      for (const tier of ["efficient", "optimal"]) {
        const src = BLOCK_SOURCES[block + "_" + tier];
        for (let w = 1; w <= 4; w++) {
          const weekText = sliceWeek(src, start + w - 1);
          for (const d of listDays(weekText)) {
            days++;
            for (const e of parseDay(sliceDay(weekText, d.id)).exercises) {
              if (e.role === "warmup" || e.role === "cooldown" || e.role === "core") continue;
              const face = shortCue(e.cue, { exerciseName: e.name });
              if (/HEAVY BALLISTIC|HEAVY POWER|\bPR:/i.test(face)) {
                leaks.push(`${block}/${tier} W${w} ${d.label} · ${e.name}: ${face}`);
              }
            }
          }
        }
      }
    }
    expect(days).toBe(112);
    expect(leaks).toEqual([]);
  });
});

// UI wording sweep PR 3 (Oct 2026): Derek's pre-approved plain-word table.
// Display-time only — the markdown stays as authored. Exact strings pinned.
describe("plain effort and RM wording (Derek, approved 2026-10-11)", () => {
  it.each([
    ["RPE 6–7", "moderate, 3 to 4 reps left"],
    ["RPE 6-7", "moderate, 3 to 4 reps left"],
    ["RPE 7–8", "hard, stop with 2 or 3 reps left"],
    ["RPE 7–8 (1 RIR)", "hard, stop with 2 or 3 reps left"],
    ["RPE 8", "hard, stop with 2 or 3 reps left"],
    ["RPE 8–9", "close to your max, 1 or 2 reps left"],
    ["RPE 9–10", "close to your max, 1 or 2 reps left"],
    ["RPE 10", "close to your max, 1 or 2 reps left"],
    ["leave 2 reps in the tank", "hard, stop with 2 or 3 reps left"],
    ["stop at 1 RIR", "stop at 1 rep left"],
    ["2 RIR", "2 reps left"],
    ["RPE 3–4", "easy effort"],
  ])("%s → %s", (raw, plain) => {
    expect(shortCue(raw)).toBe(plain);
    expect(fullCue(raw)).toBe(plain);
  });

  it("NRM reads as 'heaviest N', a range is left alone", () => {
    expect(fullCue("work to 8RM/arm")).toBe("work to heaviest 8 per arm");
    expect(fullCue("4RM/side")).toBe("heaviest 4 per side");
    expect(fullCue("work to 5RM")).toBe("work to heaviest 5");
    expect(fullCue("optional 10–12RM on the back-off set")).toBe("optional 10–12RM on the back-off set");
  });

  it("a warm-up ramp is an instruction behind More detail, not the face (S11/S12)", () => {
    const cue = "warm-up 1×10 @50%, 1×6 @70%; 4RM/side @ RPE 8–9 — Explosive hips";
    expect(fullCue(cue)).toBe("warm up: 10 light reps, then 6 moderate; heaviest 4 per side, close to your max, 1 or 2 reps left — Explosive hips");
    expect(shortCue(cue, { exerciseName: "Suitcase Deadlift" })).toBe("heaviest 4 per side, close to your max, 1 or 2 reps left — Explosive hips");
  });

  it("S16: SA DB Snatch face ends at a dash, never mid-phrase", () => {
    expect(shortCue("work to 8RM/arm @ RPE 8–9 — Explosive intent; LAST REP = BEST REP.", { exerciseName: "SA DB Snatch" }))
      .toBe("work to heaviest 8 per arm, close to your max, 1 or 2 reps left");
  });

  it("S20: 'Note 9' never reaches the face", () => {
    const cue = "3×6/side @ RPE 8–9, rest 2 min — PR: 6RM/side (carve-out — Note 9). Heaviest single-arm DL of the block. Shoulders LEVEL.";
    const face = shortCue(cue, { exerciseName: "Suitcase Deadlift" });
    expect(face).not.toMatch(/\bNote\s*\d/);
    expect(face).toBe("close to your max, 1 or 2 reps left — Heaviest single-arm DL of the block. Shoulders LEVEL.");
    expect(shortCue("Note 9. Shoulders level.")).toBe("Shoulders level.");
  });

  it("no authored effort number survives as 'RPE N' or 'N RIR'", () => {
    // A bare "RPE" in a record-keeping list ("Record: score, date, RPE") is not
    // an effort prescription; every numbered one must be translated.
    const effort = /\bRPE\s*\d|\d\s*RIR\b/;
    for (const src of Object.values(BLOCK_SOURCES)) {
      for (const line of src.split("\n").filter((l) => effort.test(l))) {
        expect(shortCue(line), line).not.toMatch(effort);
        expect(fullCue(line), line).not.toMatch(effort);
      }
    }
  });
});

describe("RM wording never doubles up", () => {
  it("'a heavy 5RM' stays 'a heavy 5'", () => {
    expect(fullCue("build to a heavy 5RM @ RPE 8–9")).toBe("build to a heavy 5, close to your max, 1 or 2 reps left");
  });
});

// Balance Optimal Week 18, as parseDay stores it once the 150-character cue
// slice is gone. "More detail" used to take only "no PR" out of the last
// sentence and leave "Learn, yet." / "Learn/groove, yet."
const STEP_DOWN_W18 =
  "Step-Down (Hinge Emphasis) — knee, Seedman 2s, Balance — 3×10/leg @60%, 90s. WEAK SIDE FIRST; box 12–16\"; DB on stepping-down knee; FIRM rail; hinge torso 45°; pause 2s; drive through heel. Learn, no PR yet.";
const SNATCH_W18 =
  "SA DB Snatch — HEAVY BALLISTIC PRIMARY (locked) — 3×5/arm light, 120s. WEAK SIDE FIRST; explosive hip drive overhead in one motion; catch locked out. Tier: KB SA swing/snatch → DB snatch / landmine C&P. Learn/groove, no PR yet.";
const CLEAN_PR_STRIP =
  "DB Row — 3×10–12 @ RPE 6–7 — horizontal pull, anti-rotation off bench, NOT PR tracked";

describe("More detail — a PR disclaimer must not leave a fragment", () => {
  it("drops the whole 'Learn, no PR yet.' sentence on Week 18 Step-Down", () => {
    expect(fullCue("Learn, no PR yet.")).toBe("");
    const full = fullCue(STEP_DOWN_W18);
    expect(full).not.toMatch(/yet/);
    expect(full).not.toMatch(/Learn/);
    expect(full).toMatch(/drive through heel\.$/);
    expect(extraDetailCues([STEP_DOWN_W18], { exerciseName: "Step-Down" })).toEqual([
      "3×10/leg @60%, 90s. WEAK SIDE FIRST; box 12–16\"; DB on stepping-down knee; FIRM rail; hinge torso 45°; pause 2s; drive through heel.",
    ]);
  });

  it("drops the whole 'Learn/groove, no PR yet.' sentence on Week 18 SA DB Snatch", () => {
    expect(fullCue("Learn/groove, no PR yet.")).toBe("");
    const full = fullCue(SNATCH_W18);
    expect(full).not.toMatch(/yet/);
    expect(full).not.toMatch(/Learn\/groove/);
    expect(full).not.toMatch(/Tier:/);
    expect(full).toMatch(/catch locked out\.$/);
    // The Tier sentence was the only text beyond the face, so More detail hides.
    expect(shortCue(SNATCH_W18, { exerciseName: "SA DB Snatch" })).toBe(
      "light, 120s. WEAK SIDE FIRST; explosive hip drive overhead in one motion; catch locked out.",
    );
    expect(extraDetailCues([SNATCH_W18], { exerciseName: "SA DB Snatch" })).toEqual([]);
  });

  it("hides the Tier swap note on the real Week 18 SA DB Snatch cue", () => {
    const face = shortCue(SNATCH_W18, { exerciseName: "SA DB Snatch" });
    const detail = extraDetailCues([SNATCH_W18], { exerciseName: "SA DB Snatch" });
    expect(fullCue(SNATCH_W18)).not.toMatch(/Tier:/);
    expect(face).not.toMatch(/Tier:/);
    expect(detail.join("\n")).not.toMatch(/Tier:/);
    expect([face, ...detail].join(" ")).toMatch(/catch locked out/);
    expect([face, ...detail].join(" ")).toMatch(/explosive hip drive/);
  });

  it("drops a Tier: sentence and leaves the coaching on either side", () => {
    const cue = "Catch locked out. Tier: KB SA swing/snatch → DB snatch / landmine C&P. Shoulders stay level.";
    expect(fullCue(cue)).toBe("Catch locked out. Shoulders stay level.");
    expect(shortCue(cue)).toBe("Catch locked out. Shoulders stay level.");
    expect(fullCue("Time tier: trades the 4th day")).toBe("Time tier: trades the 4th day");
  });

  it("still strips a trailing NOT PR tracked and leaves the coaching", () => {
    expect(fullCue(CLEAN_PR_STRIP)).toBe(
      "DB Row — 3×10–12, moderate, 3 to 4 reps left — horizontal pull, anti-rotation off bench",
    );
    expect(fullCue("Heaviest yet. Not PR tracked.")).toBe("Heaviest yet.");
    expect(fullCue("Learn balance, no PR.")).toBe("Learn balance.");
  });
});

describe("Classic segment cue delivery", () => {
  it("reproduces from the live Balance Efficient W2 Monday embed", () => {
    const src = BLOCK_SOURCES.balance_efficient;
    expect(src).toBeTruthy();
    const wk = sliceWeek(src, absWeekFor("balance", 2));
    const monday = listDays(wk).find((d) => /monday/i.test(d.label));
    expect(monday, "Balance Efficient week 2 must have a Monday").toBeTruthy();
    const parsed = parseDay(sliceDay(wk, monday!.id));
    const snatch = parsed.exercises.find((e) => /snatch/i.test(e.name));
    expect(snatch, "Monday must still carry SA DB Snatch").toBeTruthy();
    // Same path the card uses: classic cue → segment → CueToggle shortCue.
    const classic: ClassicExercise[] = parsed.exercises.map((e) => ({
      name: e.name,
      role: e.role,
      rest: e.rest,
      coachingCue: e.cue,
      prTracked: e.prTracked,
      sets: [{ targetReps: e.reps, weight: "", actualReps: "", completed: false }],
    }));
    const segs = exercisesToSegments(classic);
    const card = segs.find(
      (s) => s.kind === "exercises" && s.exercises.some((e) => /snatch/i.test(e.name))
    );
    expect(card?.kind).toBe("exercises");
    const ex = card && card.kind === "exercises"
      ? card.exercises.find((e) => /snatch/i.test(e.name))
      : undefined;
    expect(ex?.cues[0]).toBeTruthy();
    const face = shortCue(ex!.cues[0], { exerciseName: ex!.name });
    expect(face).not.toMatch(/HEAVY BALLISTIC/i);
    expect(face).not.toMatch(/\bPR:/i);
    expect(face).not.toMatch(/8RM/i);
  });
});
