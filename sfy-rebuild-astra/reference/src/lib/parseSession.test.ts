import { describe, it, expect } from "vitest";
import { parseDay, liftCount, servesParsed } from "./parseSession";

// These fixtures mirror the real Balance/Push/Drive block markdown structure —
// warmup + core (multi-line) + numbered resistance list, with optional
// superset blocks. If the fixture format drifts from real block files, the
// PARSER is the thing to update, not these tests (they codify the contract).

const SAMPLE_DAY = `### Monday — PR: Step-Down (intro) (~52 min)

**Warmup (10 min):** athletic primer + dynamic mobility (squat hold + dead hang)

**Core (6 min):**
- Deadbug: 2×10/side — opposite arm/leg
- Side Plank: 2×8/side — elbow support

**Resistance:**
1. **Med Ball Rotation Throw** — *light primer, transverse* — 3×6/side, 75s. Explosive full hip rotation.
2. **Step-Down (Hinge Emphasis)** — *knee, Balance* — 3×10/leg @60%, 90s. WEAK SIDE FIRST; box 12-16".
3. **SA Landmine Press** — *push* — 3×10/arm, 75s. WEAK SIDE FIRST.
4. **SL Hip Thrust** — *hip* — 3×12/leg @60%, 75s. WEAK SIDE FIRST.
5. **SA DB Row** — *pull* — 3×12/arm, 75s. Not PR tracked.
6. **Standing Plate Abduction** — *frontal close* — 3×12/side, 45s.

**Cooldown (3-5 min):** breath work + stretch
`;

const DAY_WITH_PR = `### Tuesday — PR: SA DB Snatch (~52 min)

**Warmup (10 min):** athletic primer

**Core (6 min):**
- Hollow Hold: 2×30s

**Resistance:**
1. **SA DB Snatch** — *HEAVY POWER PRIMARY* — 3×5/arm, 120s. Explosive hip drive. PR ✓
2. **Bench Press** — *strength primary* — 3×8, 120s. 5RM PR opportunity.
3. **Bulgarian Split Squat** — *knee* — 3×10/leg, 90s.
`;

const DAY_WITH_SUPERSET = `### Thursday — PR: Suitcase Deadlift (~54 min)

**Warmup (10 min):** athletic primer

**Core (6 min):**
- Reverse Crunch: 2×15

**Resistance:**
1. **Suitcase Deadlift** — *hip* — 3×10/side @60%, 90s. Anti-flexion.
2. **SS1: Superset** — Curl 3×12 + Tricep Pushdown 3×12, 60s.
3. **SL Leg Extension** — *pump* — 3×15/leg, 45s.
`;

const DAY_WITH_NOTES = `### Monday — Notes Filter Test

**Warmup (10 min):** athletic primer

**Core (6 min):**
- Deadbug: 2×10/side

**Resistance:**
1. **Squat** — *strength primary* — 3×8, 120s. PR opportunity.
   (Week 3 intro - master the pattern before adding load)
   *(no PR yet)*
2. **Bench Press** — *push* — 3×8, 90s.
3. **Row** — *pull* — 3×10, 75s.
`;

describe("parseDay", () => {
  it("extracts the day title from the H3 heading", () => {
    const d = parseDay(SAMPLE_DAY);
    expect(d.title).toMatch(/Monday.*Step-Down/);
    // The " (~52 min)" duration marker is stripped from the title.
    expect(d.title).not.toMatch(/min/);
  });

  it("emits synthetic warmup / core / cooldown pseudo-exercises", () => {
    const d = parseDay(SAMPLE_DAY);
    const roles = d.exercises.map((e) => e.role);
    expect(roles).toContain("warmup");
    expect(roles).toContain("core");
    expect(roles).toContain("cooldown");
  });

  it("core cue folds sub-bullets into a single string", () => {
    const d = parseDay(SAMPLE_DAY);
    const core = d.exercises.find((e) => e.role === "core");
    expect(core).toBeDefined();
    expect(core!.cue).toMatch(/Deadbug/);
    expect(core!.cue).toMatch(/Side Plank/);
  });

  it("parses all six numbered lifts from a standard day", () => {
    const d = parseDay(SAMPLE_DAY);
    expect(liftCount(d)).toBe(6);
    const names = d.exercises.filter((e) => !["warmup", "core", "cooldown"].includes(e.role)).map((e) => e.name);
    expect(names).toContain("Med Ball Rotation Throw");
    expect(names).toContain("Step-Down");
    expect(names).toContain("SA Landmine Press");
    expect(names).toContain("SL Hip Thrust");
    expect(names).toContain("SA DB Row");
    expect(names).toContain("Standing Plate Abduction");
  });

  it("reads sets × reps from the ' 3×10 ' pattern", () => {
    const d = parseDay(SAMPLE_DAY);
    const stepDown = d.exercises.find((e) => e.name === "Step-Down");
    expect(stepDown!.sets).toBe(3);
    expect(stepDown!.reps).toBe(10);
  });

  it("reads rest from a trailing seconds token", () => {
    const d = parseDay(SAMPLE_DAY);
    const stepDown = d.exercises.find((e) => e.name === "Step-Down");
    expect(stepDown!.rest).toMatch(/90s/);
  });

  it("tags heavy power / primary lifts with role='power-primary'", () => {
    const d = parseDay(DAY_WITH_PR);
    const snatch = d.exercises.find((e) => e.name.includes("Snatch"));
    expect(snatch!.role).toBe("power-primary");
  });

  it("marks PR-tracked lifts when the cue mentions 'PR'", () => {
    const d = parseDay(DAY_WITH_PR);
    const snatch = d.exercises.find((e) => e.name.includes("Snatch"));
    expect(snatch!.prTracked).toBe(true);
    const bench = d.exercises.find((e) => e.name.includes("Bench"));
    expect(bench!.prTracked).toBe(true);
  });

  it("names light primers with role='power-primer'", () => {
    const d = parseDay(SAMPLE_DAY);
    const medBall = d.exercises.find((e) => e.name.includes("Med Ball"));
    expect(medBall!.role).toBe("power-primer");
  });

  it("expands a superset line into two separate exercises", () => {
    const d = parseDay(DAY_WITH_SUPERSET);
    const ssItems = d.exercises.filter((e) => e.role === "superset");
    expect(ssItems.length).toBeGreaterThanOrEqual(2);
    const names = ssItems.map((e) => e.name.toLowerCase());
    expect(names.some((n) => n.includes("curl"))).toBe(true);
    expect(names.some((n) => n.includes("tricep") || n.includes("pushdown"))).toBe(true);
  });

  it("filters out parenthetical / week-note lines so they don't become exercises", () => {
    const d = parseDay(DAY_WITH_NOTES);
    const names = d.exercises.map((e) => e.name);
    // Just three real lifts should survive — no "(week 3 intro...)" or "no PR yet" ghost entries.
    expect(names).toContain("Squat");
    expect(names).toContain("Bench Press");
    expect(names).toContain("Row");
    expect(names.some((n) => /week|note|master/i.test(n))).toBe(false);
  });

  it("names cannot exceed 42 chars — they'd be prose, not exercises", () => {
    const d = parseDay(SAMPLE_DAY);
    for (const e of d.exercises) {
      expect(e.name.length).toBeLessThanOrEqual(42);
    }
  });

  it("clamps sets to a sane range", () => {
    // parseSession's downstream toSession caps at 8 sets — the parsed value itself
    // should be at least 1 and (in practice) never absurd.
    const d = parseDay(SAMPLE_DAY);
    for (const e of d.exercises) {
      expect(e.sets).toBeGreaterThanOrEqual(1);
      expect(e.sets).toBeLessThanOrEqual(20);
    }
  });
});

describe("liftCount", () => {
  it("counts real lifts, excluding warmup/core/cooldown", () => {
    const d = parseDay(SAMPLE_DAY);
    // 6 numbered lifts, no pseudo-exercises counted.
    expect(liftCount(d)).toBe(6);
  });

  it("returns 0 for a day with only warmup/core/cooldown", () => {
    const only = `### Rest Day

**Warmup (10 min):** walk

**Core (6 min):**
- Deadbug: 1×10

**Cooldown (3-5 min):** stretch
`;
    expect(liftCount(parseDay(only))).toBe(0);
  });

  it("liftCount ≥ 3 is the /api/session parser-vs-Gemini fallback threshold", () => {
    // Documenting the contract that /api/session/route.ts:99 depends on —
    // if parseDay returns < 3 lifts we fall back to Gemini. Guard against
    // an accidental parser regression that would silently punt to the LLM.
    expect(liftCount(parseDay(SAMPLE_DAY))).toBeGreaterThanOrEqual(3);
    expect(liftCount(parseDay(DAY_WITH_PR))).toBeGreaterThanOrEqual(3);
  });

  // Compact push format (block1 W2+): the exercise name is often UNbolded while
  // the PR tag IS bolded. The parser must take the movement, not the tag.
  it("never names an exercise after a PR/RM/TEST tag (compact push format)", () => {
    const day = `## Tuesday — Lower 1

**Warmup (10 min):** primer

- C. **Back Squat (Seedman)** — 4×8 @ ~78% — **8RM PR; optional 10–12RM high-rep PR**
- E. Bulgarian Split Squat — 3×8/leg @ RPE 7 — **8RM PR (cap)**
- D. Weighted Pull-Up — 3×5–6 — **5RM PR**
- **B. Pin Bench — 3RM TEST** — work to 3RM @ RPE 10 — 🏆 3RM PR
`;
    const names = parseDay(day).exercises.map((e) => e.name);
    expect(names).toContain("Back Squat");
    expect(names).toContain("Bulgarian Split Squat");
    expect(names).toContain("Weighted Pull-Up");
    expect(names).toContain("Pin Bench");
    // No parse artifact should ever look like a bare PR/RM/TEST tag.
    expect(names.some((n) => /^\d+\s*RM|\bPR\b|TEST/i.test(n))).toBe(false);
  });

  // The DRIVE block authors supersets as a HEADER carrying the real movement
  // names plus shorthand detail bullets carrying the sets. All three bugs
  // below were reported/found on 2026-08-05.
  describe("Drive superset format", () => {
    const day = `## Monday — Shoulders / Arms

**Warmup (10 min):** primer

5. **SS1 (antagonist arms):** Single-Arm Preacher Curl *(PR: PREACHER 10RM)* + Rolling Tricep Extension
   - Preacher 3×10/arm, 75s — strict, full stretch
   - Rolling Tri 3×12
6. **SS2:** Hammer Curl + Cable Pushdown — 3×12 / 3×12, 60s
`;

    it("titles the card from the header's full name, not Derek's shorthand", () => {
      const names = parseDay(day).exercises.map((e) => e.name);
      expect(names).toContain("Single-Arm Preacher Curl"); // was "Preacher"
      expect(names).toContain("Rolling Tricep Extension"); // was "Rolling Tri"
    });

    it("never drops the half of a pair that shares the other's prescription", () => {
      // "Hammer Curl + Cable Pushdown — 3×12 / 3×12" — only the second part
      // carries a sets token, so requiring one per part silently removed an
      // exercise Derek programmed from the member's session.
      const ex = parseDay(day).exercises;
      const hammer = ex.find((e) => e.name === "Hammer Curl");
      expect(hammer, "Hammer Curl must not be dropped").toBeDefined();
      expect(hammer!.sets).toBe(3); // inherits the shared 3×12
      expect(hammer!.reps).toBe(12);
    });

    it("leaves no dangling separator on a name", () => {
      const names = parseDay(day).exercises.map((e) => e.name);
      expect(names).toContain("Cable Pushdown"); // was "Cable Pushdown —"
      expect(names.some((n) => /[—–·:]\s*$/.test(n))).toBe(false);
    });

    it("does not promote a prose fragment into an exercise", () => {
      // VERBATIM from block1_squat_bench_optimal.md wk1 d3. The parenthetical
      // "*(hip-dominant — the missing hinge)*" sits between the two lifts, and
      // relaxing the sets requirement briefly let its tail through as an
      // exercise literally named "the missing hinge)" — caught by the program
      // audit, which is exactly what that audit exists for.
      const prose = `## Saturday — Lower 2 (Squat-led)

**Warmup (10 min):** primer

- **D. Superset** *(hip + adductor, lower/lower — saves time)* — Single-Leg Hyperextension 3×12/leg @ RPE 6–7 **(PR baseline; 15–20RM option, low fatigue ✓)** *(hip-dominant — the missing hinge)* + Lateral Lunge Plate Slide 3×10/side *(adductors, frontal)*
`;
      // NOTE: programAudit.test.ts is the authoritative guard here — it runs
      // every authored day of every block through the real pipeline and is what
      // caught this. This test pins the specific shape so the reason is legible.
      const names = parseDay(prose).exercises.map((e) => e.name);
      expect(names.some((n) => /^[a-z]/.test(n))).toBe(false);
      expect(names).not.toContain("the missing hinge)");
      expect(names.some((n) => /\)/.test(n) && !/\(/.test(n))).toBe(false);
      // Balanced parens on every name — the audit's own rule.
      for (const n of names) {
        expect((n.match(/\(/g) || []).length, `unbalanced in "${n}"`).toBe((n.match(/\)/g) || []).length);
      }
    });
  });
});

// Live bug 2026-07-26: sessions rendered "Superset 1 · mobile): Cable Woodchop".
// The authored label is "**Superset 1** (coil + mobile): A 3×12 · B 3×10", and
// the exercise splitter split on the "+" INSIDE the label's parenthetical.
describe("superset labels never leak into exercise names", () => {
  const AUTHORED = `### Day 3 — Wednesday
1. **Warmup** — 10 min: bike, band pull-aparts.
2. **Superset 1** (coil + mobile): Rotational Cable Row 3×12/side (*coil lead + back*) · Step-Up 3×10/leg. 60s.
3. **Superset 2** (stationary + mobile): Seedman Bana Leg Curl 3×12 · Single-Leg DB OHP 3×8/arm. 60s.
`;

  it("parses both lifts of each superset, with no label fragment", () => {
    const names = parseDay(AUTHORED).exercises.map((e) => e.name);
    expect(names.join(" | ")).not.toMatch(/mobile\)|stationary\)|coil/i);
    expect(names.some((n) => n.includes(":"))).toBe(false);
    expect(names).toContain("Rotational Cable Row");
    expect(names).toContain("Step-Up");
    expect(names).toContain("Single-Leg DB OHP");
  });

  it("a '+' inside a cue never splits an exercise in half", () => {
    const names = parseDay(AUTHORED).exercises.map((e) => e.name);
    expect(names.some((n) => /^back\b/i.test(n))).toBe(false); // from "(*coil lead + back*)"
  });
});

// Live bug found 2026-08-05 by demoCoverage.test.ts, reported by Derek as
// "I don't understand what SS1 cards are".
//
// balance/efficient authors a pair as a LETTERED SECTION whose title is the pair
// LABEL, with both lifts inline on the same line and no "- A1:" sub-bullets:
//     **D. SS1 (6 min)** — SA DB Press 4×8/arm + SL Hip Thrust 4×10/leg — rest 60s
// Every existing branch needed either the word "superset" in the title or
// sub-bullets to carry the lifts, so this fell through to single-exercise
// handling and the bold LABEL became the movement name. Members on balance
// weeks 2-4 saw a superset of "SS1" and "SS2" — four movements per day surviving
// only as cue text, with no per-movement logging, no PR, no demo, no bracket.
describe("lettered SS pair labels split into their real movements", () => {
  const INLINE = `### WEEK 19 — MONDAY (PR: Bulgarian)
**A. Power (4 min)** — SA DB Snatch — 4×6/arm @ RPE 7, rest 90s
**C. Primary: Bulgarian Split Squat (knee) 🎯** — 4×10/leg @ RPE 7–8, rest 90s — **PR: 10RM/leg.**
**D. SS1 (6 min)** — SA DB Press 4×8/arm @ RPE 7 + SL Hip Thrust 4×10/leg @ RPE 7 — rest 60s
**E. SS2 (6 min)** — SA DB Row 4×10/arm @ RPE 7–8 + SL Calf Raise 4×10–12/leg @ RPE 7 — rest 60s
`;

  it("emits all four movements, and never the label", () => {
    const names = parseDay(INLINE).exercises.map((e) => e.name);
    expect(names).toContain("SA DB Press");
    expect(names).toContain("SL Hip Thrust");
    expect(names).toContain("SA DB Row");
    expect(names).toContain("SL Calf Raise");
    expect(names).not.toContain("SS1");
    expect(names).not.toContain("SS2");
    expect(names.some((n) => /^ss\s*\d/i.test(n)), "a pair label leaked as a name").toBe(false);
  });

  it("each half keeps its OWN prescription and the section's rest", () => {
    const by = new Map(parseDay(INLINE).exercises.map((e) => [e.name, e]));
    expect(by.get("SA DB Press")?.repsText).toBe("8/arm");
    expect(by.get("SL Hip Thrust")?.repsText).toBe("10/leg");
    expect(by.get("SL Calf Raise")?.repsText).toBe("10–12/leg");
    expect(by.get("SA DB Press")?.rest).toBe("60s");
    expect(by.get("SA DB Press")?.role).toBe("superset");
  });

  it("a deload prefix and a parenthetical descriptor never enter the name", () => {
    // Verbatim from balance/efficient WEEK 21 FRIDAY. Note where the bold ends:
    // "deload" sits INSIDE it, so it belongs to the TITLE, not the lift text.
    // An earlier draft of this fixture moved it outside the bold and the test
    // failed — the fixture was wrong, not the parser. Copy authored lines
    // exactly; a hand-typed approximation tests a program Derek didn't write.
    const day = `### WEEK 21 — FRIDAY
**D. SS1 (6 min) — deload** — Rotational Cable Row 2×10/side @ RPE 6 + Step-Up 2×8/leg @ RPE 6 — rest 60s
**E. SS2 (6 min) — deload** — **SL BANA Leg Curl** 2×8 (eccentric/leg) @ RPE 6 *(this week's leg slot — lift with both legs, lower slowly with one, alternate; leg-curl machine)* + Contralateral SL DB Curl 2×10/arm @ RPE 6 — rest 60s
`;
    const names = parseDay(day).exercises.map((e) => e.name);
    expect(names).toContain("Rotational Cable Row");
    expect(names).toContain("Step-Up");
    expect(names).toContain("SL BANA Leg Curl");
    expect(names).toContain("Contralateral SL DB Curl");
    expect(names.some((n) => /deload|this week|eccentric/i.test(n))).toBe(false);
  });

  it("does NOT disturb the sub-bullet shape, which already parsed correctly", () => {
    // Verbatim from balance/efficient WEEK 18 FRIDAY — the same block authors
    // its pairs as "Superset 1" with "- D1:/- D2:" sub-bullets, and that path
    // was never broken. The new rule sits AFTER both sub-bullet branches
    // precisely so this cannot move.
    const withSubs = `### WEEK 18 — FRIDAY (PR: SA DB Bench Press)
**D. Superset 1 (6 min)** — *upper pull (transverse) + lower knee*
- D1: Rotational Cable Row — 3×10/side @ RPE 6 — staggered stance, row + slight torso rotation *(adds transverse pull). Not PR tracked.*
- D2: Step-Up — 3×8/leg @ RPE 6 — box ~90°, drive through heel
- rest 60s
`;
    const ex = parseDay(withSubs).exercises;
    expect(ex.map((e) => e.name)).toEqual(["Rotational Cable Row", "Step-Up"]);
    expect(ex.every((e) => e.role === "superset")).toBe(true);
  });

  it("a lone lift behind a pair label is not emitted as half a pair", () => {
    const single = `### WEEK 20 — FRIDAY
**D. SS1 (6 min)** — SA DB Press 4×8/arm @ RPE 7 — rest 60s
`;
    const ex = parseDay(single).exercises;
    expect(ex.map((e) => e.name)).toContain("SA DB Press");
    expect(ex.length).toBe(1);
  });
});

describe("closing superset with a trailing rest note (push W1 Thursday)", () => {
  // Verbatim from block1_squat_bench_optimal.md. Both lifts carry their own
  // prescription and the line ends "· rest 60s" — one top-level middot, which
  // the splitter used to prefer over the " + " that actually separates the two
  // movements. Result: ONE card, titled with the first lift, the second
  // surviving only as cue text. Derek, 2026-08-06: "the other exercise is
  // randomly buried in the excessive text, with no way to record its sets."
  const LINE =
    "- **F. Closing Superset** — Single-Leg Lateral Raise ★ 3×12–15 + DB Biceps Curl 3×12–15 **(last set 15RM PR ✓)** · rest 60s";

  it("splits into BOTH movements, each loggable", () => {
    const ex = parseDay(`## Thursday — Upper 2\n${LINE}\n`).exercises;
    expect(ex.map((e) => e.name)).toEqual(["Single-Leg Lateral Raise", "DB Biceps Curl"]);
    expect(ex.every((e) => e.role === "superset")).toBe(true);
    expect(ex.every((e) => e.sets === 3 && e.repsText === "12–15")).toBe(true);
  });

  it("puts the high-rep PR on the lift that actually carries it", () => {
    const ex = parseDay(`## Thursday — Upper 2\n${LINE}\n`).exercises;
    expect(ex.find((e) => e.name === "DB Biceps Curl")?.prTracked).toBe(true);
    expect(ex.find((e) => e.name === "Single-Leg Lateral Raise")?.prTracked).toBe(false);
  });

  it("keeps Derek's ★ out of the movement's name", () => {
    const ex = parseDay(`## Thursday — Upper 2\n${LINE}\n`).exercises;
    expect(ex.map((e) => e.name).join(" ")).not.toContain("★");
  });

  it("still handles a pair that SHARES one prescription", () => {
    // The other shape a middot line can take — only one part is priced, so the
    // name-only sibling has to inherit it. This must not move.
    const shared = `## Friday\n6. **SS2:** Hammer Curl + Cable Pushdown — 3×12 / 3×12, 60s\n`;
    expect(parseDay(shared).exercises.map((e) => e.name)).toEqual(["Hammer Curl", "Cable Pushdown"]);
  });
});

describe("PR disclaimers", () => {
  // ~50 authored rows across the four blocks say some form of "NOT PR tracked".
  // The old disclaimer list required the article ("not A PR"), so every one of
  // them was tracked as a baseline anyway — which also made each a bracket
  // comparison candidate (invariant 13). Reported 2026-08-06.
  it.each([
    "- **D. DB Row** — 3×10–12 @ RPE 6–7 — *NOT PR tracked*",
    "- **C. Deadlift** — 3×5 @ RPE 7 — *maintenance/skill, NOT PR-tracked*",
    "- **E. SA DB Row** — 3×12/arm — *not PR'd this block*",
    "- **E. Half-Kneeling DB OHP** — 2×10 @ RPE 6 — *light maintenance, NOT PR*",
  ])("does not track: %s", (line) => {
    expect(parseDay(`## Day\n${line}\n`).exercises[0].prTracked).toBe(false);
  });

  it("still tracks a genuine PR claim", () => {
    const ex = parseDay("## Day\n- **C. Pin Bench Press** — 3×8 — **PR: 8RM baseline**\n").exercises;
    expect(ex[0].prTracked).toBe(true);
  });

  it("'NO press' is not a PR disclaimer", () => {
    // Derek's landmine clean cue is "explosive clean to shoulder, NO press" and
    // the old bare /no PR/i matched inside "NO PRess", silently untracking a
    // lift his own PR map lists as tracked.
    const ex = parseDay(
      "## Day\n1. **Landmine Clean** — *HEAVY POWER, PR: LANDMINE CLEAN*\n   - 4×5/side, 120s — explosive clean to shoulder, NO press\n"
    ).exercises;
    expect(ex[0].prTracked).toBe(true);
  });

  it("a disclaimed lift keeps its PRIMARY role — it is still the day's heavy work", () => {
    // Role must not ride on PR tracking: invariant 6 shields power/strength
    // -primary from a time trim, so demoting these to "accessory" would have
    // quietly made Derek's maintenance deadlift cuttable.
    const ex = parseDay("## Day\n- **C. Deadlift** — 3×5 @ RPE 7 — *maintenance, NOT PR-tracked*\n").exercises;
    expect(ex[0].role).toBe("strength-primary");
    expect(ex[0].prTracked).toBe(false);
  });
});

describe("a note may contain an em dash", () => {
  // The superset branch splits the slot LABEL off the lifts on "—". It split on
  // every em dash, including the ones inside Derek's own notes, then kept
  // whichever fragment happened to hold the "+" — throwing the first lift away.
  // push W1 Saturday shipped without Single-Leg Hyperextension; the SAME day in
  // W2, written without that note, was fine, which is exactly how it hid.
  const SAT =
    "- **D. Superset** *(hip + adductor, lower/lower — saves time)* — " +
    "Single-Leg Hyperextension 3×12/leg @ RPE 6–7 **(PR baseline)** " +
    "*(hip-dominant — the missing hinge)* + Lateral Lunge Plate Slide 3×10/side\n";

  it("keeps both lifts", () => {
    const ex = parseDay(`## Day\n${SAT}`).exercises;
    expect(ex.map((e) => e.name)).toEqual(["Single-Leg Hyperextension", "Lateral Lunge Plate Slide"]);
    expect(ex.map((e) => e.repsText)).toEqual(["12/leg", "10/side"]);
  });

  it("gives each half its own cue, not the whole line", () => {
    const ex = parseDay(`## Day\n${SAT}`).exercises;
    expect(ex[0].cue).not.toMatch(/Lateral Lunge/);
    expect(ex[1].cue).not.toMatch(/Hyperextension/);
  });
});

describe("open-ended prescriptions", () => {
  it("keeps AMRAP as the target instead of showing a bare '3 ×'", () => {
    const ex = parseDay("## Day\n- D. Weighted Pull-Up — 3×AMRAP — rep PR\n").exercises[0];
    expect(ex.sets).toBe(3);
    expect(ex.repsText).toBe("AMRAP");
    // 0 is the app's "no numeric target" sentinel — any logged set counts.
    expect(ex.reps).toBe(0);
  });

  it("a 'max reps' half of a pair keeps its own name and sets", () => {
    // Unpriced in the parser's eyes, this half used to inherit its PARTNER's
    // prescription and carry its own inside its NAME.
    const ex = parseDay(
      "## Day\n- **D. Vertical Superset:** Pull-Ups 3×max reps or 5RM test *(first — PR)* + Arnold Press, single-leg 3×6–8/leg\n"
    ).exercises;
    expect(ex.map((e) => e.name)).toEqual(["Pull-Ups", "Arnold Press, single-leg"]);
    expect(ex[0].repsText).toBe("max reps");
  });
});

describe("slot labels never reach the member", () => {
  it("a bold holding only the slot letter still finds the movement", () => {
    // "- **F.** Rolling DB French Press" bolds just "F.", which cleans to "",
    // and a nameless exercise is dropped — push W1 Monday had no triceps slot.
    const ex = parseDay("## Day\n- **F.** Rolling DB French Press — 3×10–12 @ RPE 7 *(triceps)*\n").exercises;
    expect(ex.map((e) => e.name)).toEqual(["Rolling DB French Press"]);
  });

  it("a numbered sub-slot label is not part of the name, or of the cue", () => {
    // Members were reading card titles like "A2: Side Hip Lift". The cue matters
    // as much as the name: a circuit item under a "Core"-titled section is
    // rendered by splitting its CUE back into movements.
    const ex = parseDay(
      "## Day\n**A. Power + Core Circuit (8 min)** — rest 90s between rounds\n" +
        "- A1: KB Clean — 3×5/side @ RPE 6–7 — **PR baseline**\n" +
        "- A2: Side Hip Lift — 3×8–10/side @ RPE 6 *(frontal)*\n"
    ).exercises;
    expect(ex.map((e) => e.name)).toEqual(["KB Clean", "Side Hip Lift"]);
    for (const e of ex) expect(e.cue).not.toMatch(/^A\d/);
  });

  it("'Carry' is a slot, not the movement", () => {
    const ex = parseDay(
      "## Day\n**F. Carry (3 min)** — SA Overhead Carry — 3×40 yd/arm @ moderate, rest 60s\n"
    ).exercises;
    expect(ex[0].name).toBe("SA Overhead Carry");
  });

  it("a bare passive-hold slot is the cooldown, not an accessory lift", () => {
    const ex = parseDay("## Day\n- **F.** Deep Squat Hold 60s · Dead Hang 60s\n").exercises;
    expect(ex[0].role).toBe("cooldown");
    expect(ex[0].name).toBe("Cooldown");
    expect(ex[0].cue).toBe("Deep Squat Hold 60s · Dead Hang 60s");
  });
});

// C-reps (REVIEW.md): displayed sets/reps come from the working-set
// prescription — the first N×M after the exercise name — never a warm-up
// ramp or a coaching-prose number later on the line. A bare NRM / NRM/side
// that IS the working set is an RM target (4RM/side → 4), not the 3×10
// fallback. `work to NRM` and `NRM TEST|MAX` already count; these tests
// pin the two live misses: Engine Push Press (prose 4×4 beat authored 2×6)
// and Balance Suitcase DL (bare 4RM/side rendered ×10).
describe("C-reps: working-set prescription", () => {
  it("Engine Push Press: first N×M after the name wins, not a later prose 4×4", () => {
    // Verbatim shape from engine_efficient Week 10 Monday. "Norwegian 4×4"
    // is interval coaching, not the lift. setsReps used to pick the largest
    // N on the line, so members logged 4×4 instead of the authored 2×6.
    const day = `## Monday — Session A
- **A. Push Press** — 2×6 @ 75% effort · POWER · 2 sets — Norwegian 4×4 is the priority this week · rest 60s *(SS1)*
`;
    const ex = parseDay(day).exercises.find((e) => e.name === "Push Press");
    expect(ex, "Push Press must parse").toBeDefined();
    expect(ex!.sets).toBe(2);
    expect(ex!.reps).toBe(6);
    expect(ex!.repsText).toBe("6");
  });

  it("Suitcase DL: a bare 4RM/side working set is 4 reps, not the 3×10 default", () => {
    // work-to / "4RM MAX" already resolve; the miss is the bare form Derek
    // writes as the working set itself ("4RM/side @ RPE 9–10").
    const day = `### Thursday — SUITCASE DL 4RM MAX
2. **Suitcase Deadlift** — *hip, Seedman 2s, PR: SUITCASE DL 4RM* — 4RM/side @ RPE 9–10, 150s.
`;
    const ex = parseDay(day).exercises.find((e) => /suitcase/i.test(e.name));
    expect(ex, "Suitcase Deadlift must parse").toBeDefined();
    expect(ex!.reps).toBe(4);
    expect(ex!.repsText).toMatch(/^4/);
    expect(ex!.reps).not.toBe(10);
  });

  it("Suitcase DL: a warm-up 1×10 ramp does not beat a bare 4RM/side working set", () => {
    // Balance Efficient retest shape (and the Optimal phone tell): the
    // warmup 1×10 is the first N×M on the line, so the card showed ×10.
    const day = `### WEEK 21 — WEDNESDAY
**C. Primary: Suitcase Deadlift — 4RM RETEST (8 min)** — warm-up 1×10 @50%, 1×6 @70%; 4RM/side @ RPE 9–10 — **PR: 4RM/side**
`;
    const ex = parseDay(day).exercises.find((e) => /suitcase/i.test(e.name));
    expect(ex, "Suitcase Deadlift must parse").toBeDefined();
    expect(ex!.reps).toBe(4);
    expect(ex!.repsText).toBe("4/side");
  });
});

// A bold lift whose name runs past ~40 characters used to vanish. The parser
// kept a 42-character ceiling meant to drop glossary sentences, and
// "VO2 Benchmark: Cooper 12-Minute Run or Walk" is 43, so the movement was
// gone while the same line with a shorter name parsed. The colon is part of
// the name; the em dash is the prescription separator; "1×12 min" is a
// duration, the same kind of unit as "30s".
describe("long bold lift names", () => {
  const NAME = "VO2 Benchmark: Cooper 12-Minute Run or Walk";

  function lift(line: string) {
    return parseDay(`### Friday — VO2 Benchmark\n${line}\n`).exercises.find((e) => /cooper|benchmark/i.test(e.name));
  }

  it("parses a bold name longer than 42 characters with its set and duration", () => {
    const ex = lift("**B. VO2 Benchmark: Cooper 12-Minute Run or Walk** — 1×12 min");
    expect(ex, "the Cooper line must parse").toBeDefined();
    expect(ex!.name).toBe(NAME);
    expect(ex!.name.length).toBeGreaterThan(42);
    expect(ex!.sets).toBe(1);
    expect(ex!.reps).toBe(12);
    expect(ex!.repsText).toBe("12min");
  });

  it("parses the same name when the prescription sits inside the bold", () => {
    const ex = lift("- **B. VO2 Benchmark: Cooper 12-Minute Run or Walk — 1×12 min**");
    expect(ex!.name).toBe(NAME);
    expect(ex!.sets).toBe(1);
    expect(ex!.repsText).toBe("12min");
  });

  it("parses a short name on the same pattern, including the minute dose", () => {
    const ex = lift("**B. Cooper Run** — 1×12 min");
    expect(ex!.name).toBe("Cooper Run");
    expect(ex!.sets).toBe(1);
    expect(ex!.repsText).toBe("12min");
  });

  it("still drops a glossary sentence that is only long", () => {
    const day = `### Saturday — Active Recovery
10. SL BANA LEG CURL = Bilateral-Assisted, Negative-Accentuated. Lift the weight with BOTH legs (assistance), then lower SLOWLY (3–4s) with ONE leg.
14. TIME, NOT SLOT COUNT, is the constraint: target 50–55 min, hard cap 60.
`;
    const names = parseDay(day).exercises.map((e) => e.name);
    expect(names.some((n) => /bana|slot count|constraint/i.test(n))).toBe(false);
  });
});


// Week 22 v4 (Derek, 2026-10-11): every lift is a LADDER, and the cardio days
// are tick-off tasks. Before this, the 1-lift Snapshot day and both cardio days
// fell under the 3-lift gate and /api/session had the model invent them.
describe("Week 22: ladders, tick-off slots, never invented", () => {
  const LIFT_DAY = `### Monday — Snapshot + Squat · Press · Pull-Ups · 40 min
**Warm-up (6 min)** — 3 min easy cardio, then mobility

**A. Youthspan Snapshot Retest** — Do this first, in the Youthspan tab · Same 5 tests as Week 0 · About 15 minutes.

**B. Box Jump** — light power · 2×3 · step down, never jump down · rest 60s

**C. Back Squat (Seedman)** — 3 sets: 12 easy → 8 moderate → 5RM PR attempt @ RPE 8–9 · pause held · rest 2 min — **🏆 PR: 5RM, compare to Week 4**

**E. Pull-Ups** — 1×max reps · one all-out set, strict reps only — **PR: max reps, compare to Week 8**

**F. Core** — Hollow Hold 2×30s · rest 45s
`;
  const FUN_DAY = `### Saturday — Fun Movement · 30–60 min
**A. Fun Movement** — 30 to 60 minutes of something you enjoy · Hike, dance, bike ride, swim.

**B. Everyday Movement** — Extra steps all day today · Walk your phone calls.
`;

  it("reads '3 sets: 12 easy → 8 moderate → 5RM' as one target per set", () => {
    const squat = parseDay(LIFT_DAY).exercises.find((e) => e.name === "Back Squat")!;
    expect(squat.sets).toBe(3);
    expect(squat.setReps).toEqual([
      { reps: 12, label: "12 easy" },
      { reps: 8, label: "8 moderate" },
      { reps: 5, label: "5RM" },
    ]);
    expect(squat.role).toBe("strength-primary");
    expect(squat.prTracked).toBe(true);
    expect(squat.rest).toBe("2min");
  });

  it("does not read straight sets or a mismatched count as a ladder", () => {
    const day = `### Mon
**B. Back Squat** — 3×5 @ 80% → add 5 lb next week · rest 3 min — **PR: 5RM**
**C. Bench Press** — 3 sets: 12 → 8 · rest 2 min — **PR: 5RM**
`;
    for (const e of parseDay(day).exercises) expect(e.setReps).toBeUndefined();
  });

  it("light power is a primer, never primary power", () => {
    const jump = parseDay(LIFT_DAY).exercises.find((e) => e.name === "Box Jump")!;
    expect(jump.role).toBe("power-primer");
  });

  it("Snapshot and fun-movement slots are tick-off tasks with the cue kept whole", () => {
    const snap = parseDay(LIFT_DAY).exercises.find((e) => e.role === "checklist")!;
    expect(snap.name).toBe("Youthspan Snapshot Retest");
    expect(snap.cue).toMatch(/^Do this first, in the Youthspan tab · Same 5 tests/);
    const fun = parseDay(FUN_DAY).exercises;
    expect(fun.map((e) => [e.name, e.role])).toEqual([
      ["Fun Movement", "checklist"],
      ["Everyday Movement", "checklist"],
    ]);
  });

  it("Week 0's Cooper row and a plain Cooper Run stay timed rows: the task title is exact", () => {
    const day = `### Friday
**B. VO2 Benchmark: Cooper 12-Minute Run or Walk** — 1×12 min max distance
`;
    expect(parseDay(day).exercises[0].role).not.toBe("checklist");
  });

  it("tick-off tasks are not lifts, and Week 0/22 days are served as written", () => {
    const lift = parseDay(LIFT_DAY);
    const fun = parseDay(FUN_DAY);
    expect(liftCount(lift)).toBe(3); // Box Jump, Back Squat, Pull-Ups
    expect(liftCount(fun)).toBe(0);
    expect(servesParsed(fun, "retest")).toBe(true);
    expect(servesParsed(fun, "assessment")).toBe(true);
    // The training blocks keep the 3-lift gate exactly as before.
    expect(servesParsed(fun, "push_efficient")).toBe(false);
    expect(servesParsed(lift, "push_efficient")).toBe(true);
    // An empty parse is never served, curated week or not.
    expect(servesParsed({ title: "", exercises: [] }, "retest")).toBe(false);
  });
});
