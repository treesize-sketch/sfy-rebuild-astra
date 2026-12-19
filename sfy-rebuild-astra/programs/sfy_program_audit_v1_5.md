# SFY Program Audit
## Master Document — Source of Truth for Workout Design

**Product:** Stronger. Faster. Younger. (SFY)
**Version:** 1.5
**Scope:** Every session, every block, every tier, every cycle.
**Purpose:** Every workout must pass this audit before it ships. Items 1–22 are structural requirements and design rules. The final Faster / Stronger / Younger pass is the sanity check — the "does this workout serve the product's soul" question.

---

## Mission Statement

SFY trains the three physical qualities that decline most predictably with age — **strength, power, and aerobic capacity** — through methods that minimize joint stress, support recovery, and remain sustainable across decades. Every design decision in this document serves that thesis:

> Train the qualities that decline fastest, with the methods that hurt joints least, sustainably enough to keep doing it forever.

### Three Pillars as Overlapping Lenses

The pillars are not independent buckets — they're overlapping lenses on the same age-related-decline problem.

- **Stronger** = strength + hypertrophy. Slowest-declining, easiest to maintain, most familiar to users. Anchors the program's bodybuilding pillar and the "look awesome" promise.
- **Faster** = power + VO2 max. Fastest-declining, hardest to maintain, biggest performance returns. Power preservation correlates more strongly with healthy aging outcomes than strength or VO2 max independently.
- **Younger** = the meta-pillar. Joint resilience, coordination, balance, mobility, athletic movement quality. Every other pillar serves this one because age-related decline is what we're fundamentally fighting.

Power gets co-equal billing with strength (see item 5) not because it fits one pillar perfectly, but because it serves all three.

---

## How to Use This Audit

**During programming:** Draft the session, walk down audit items in order, flag failures, adjust, re-audit.

**During block audits:** Apply to every session in the block. Count pattern distribution, isolation coverage, novelty, plane coverage, and MRV across the full week and block — some items are session-level, others weekly or block-level (noted on each item).

**During product updates:** This document changes first. Downstream docs (block files, exercise library, HIGH_REP_PR_SPEC, VO2 docs) reconcile to this.

---

## 1. Core 6-Box Audit

Every session must deliver on all six:

1. **Power + Strength + Hypertrophy balance** — heavy power lift, progressive overload on strength primary, 8–15 rep range work on accessories
2. **Target pattern prioritization** — block emphasis pattern gets first placement, most sets, freshest energy, and the week's PR opportunities
3. **Multi-planar coverage** — sagittal, frontal, and transverse all present in resistance work (see item 3 for plane rules)
4. **Core + Balance + Agility** — core programmed (3–6 min, see item 22), balance challenged (unilateral work, single-leg stance, loaded carries), agility developed (explosive or coordination-driven movement)
5. **Sustainability** — total stress load recoverable; mental engagement maintained; pattern stacking avoided across consecutive sessions; MRV budget respected (see item 6)
6. **Faster / Stronger / Younger** — explicitly tested in the final sanity pass

---

## 2. Hypertrophy Guardrails

Replaces the old "40–50% hypertrophy volume" target with three concrete checks plus one rotation:

### 2a. Isolation Staples — Rotated Weekly

Every block must include the seven bodybuilding isolation staples across its weekly structure. Rotation pool below; pick one variation per staple per week, rotating across the 4-week block so each gets weekly stimulus with novelty.

| Target | Rotation pool (favorites first; multi-box picks marked ★) |
|---|---|
| **Biceps** | Bayesian cable curl ★ (lengthened bias), 1-arm preacher curl, single-leg DB curl variations ★ (hammer / supinated / alternating), Seedman bana barbell curl (two-up, one-down slow eccentric), seated DB curl |
| **Triceps** | Rolling French press ★ (long-head), skullcrusher (long-head), close-grip bench (BB or DB), cable pushdown. *Overhead extension permitted as a low-frequency / higher-rep exception only — see note below.* |
| **Deltoids (lateral / rear)** | Single-leg lateral raise ★, single-leg triple raise ★ (front + lateral + rear, one set), TRX reverse fly, side-lying lateral or reverse fly. *No dedicated front-delt isolation — covered by OHP and bench compounds.* |
| **Pecs** | KB fly (flat or incline) ★, machine fly, pec deck. *All flies, no pressing isolation — presses covered thoroughly by compounds. Programmed every week regardless of block emphasis (flies don't fatigue OHP).* |
| **Quads** | Leg extension, reverse Nordic ★ (kneeling lean-back, lengthened bias), Spanish squat, hack squat, stationary front lunge |
| **Hamstrings** | Leg curl variations (lying / seated / Seedman bana / ball), single-leg hyperextension ★ (preferred over Nordic for recovery cost), Nordic curl (intensity-technique slot only — see 2c) |
| **Calves** | Standing calf raise, seated calf raise, deep Zercher squat calf raise ★ (calves + isometric core/upper back/balance), single-leg calf raise, leg press calf raise |

**★ Multi-box picks** satisfy 2+ audit criteria simultaneously and are weighted higher in rotation per item 11.

**Triceps overhead extension exception:** elbow injury risk under heavy load is real; long-head stimulus is high. Permitted at higher rep ranges (12+) and lower frequency (one block per cycle, not weekly). Rotation default leans on rolling French press and skullcrusher for long-head loading.

### 2b. End-of-Session Targeted Superset

Every session closes with a stationary + mobile superset in the 8–15 rep range, pairing non-competing muscles (item 8). This is where block-specific hypertrophy gets packed in without extending session length. Pulls from the low-MRV pool by design (item 6).

### 2c. Accessory Rep Range Check

Heavy power and strength primaries occupy the 3–8 range for PR purposes. Accessories, supersets, and isolation operate in the 8–15 range (some isolation work pushes 15–20+) to keep hypertrophy stimulus active in every session.

### 2d. Intensity Technique Rotation

Each block, one isolation exercise per muscle group gets the intensity-technique treatment to push hypertrophy stimulus past comfort once per block per muscle. Rotate techniques so each gets used:

- **Drop set** — heavy set to near-failure, drop ~30%, immediate continuation
- **Mechanical drop set** — fail at one variation, switch to easier mechanics (e.g., Bayesian curl → standing DB curl), continue
- **Lengthened partials** — full reps to failure, then partials in the lengthened range until failure
- **Rest-pause** — 1 hard set, 15-second rest, more reps; repeat 1–2 times

Cap: ~1–2 intensity-technique slots per week across the block, distributed so no single session is overloaded. Slot fits naturally on Week 2 or Week 3, not deload weeks.

---

## 3. Resistance-Plane Coverage

**Rule: Plane coverage must live in resistance work, not just core.**

Historical drift: earlier program versions used side plank, bird dog, and rotation throws in the core block to check off frontal and transverse while resistance work remained bilateral/sagittal-only. This fails the audit.

Every session must include:
- **Sagittal:** present by default in squats, presses, hinges, pulls
- **Frontal:** in loaded resistance work (lateral lunge, plate abduction, single-leg stance pressing, loaded Copenhagen, band walks, suitcase carry)
- **Transverse:** in loaded resistance work (see item 4 for which flavor)

Core block frontal/transverse coverage is additive, not substitute.

---

## 4. Transverse Plane Split — Coil vs Anti-Rotation

Transverse comes in two distinct flavors; the audit treats them separately.

**Coil / rotational power** — athletic load-rotate-explode pattern (landmine clean & press, rotational cable row, landmine rotation, med ball rotational throw, low-to-high or high-to-low cable chop, push-pull combos).

**Anti-rotation** — resistance to rotation (Pallof press, single-arm carries, single-arm pressing/pulling, offset loading).

Block assignments:
- **Push, Pull, Drive, and Engine blocks:** coil/rotational work leads, anti-rotation supplements
- **Balance Block:** anti-rotation leads (pairs with unilateral/balance emphasis)

**Note:** The coil exercise rotation pool is currently being expanded through dedicated literature review on rotational sports and proven coil training. Until that completes, the listed examples are the working pool.

---

## 5. Power as Co-Equal Primary Lift

**Power is no longer one slot among six — it's the session's first primary lift.**

This is the structural backbone of SFY's "Faster" and "Younger" pillars. Muscle power declines 3–5× faster than strength with age and is the single best modifiable predictor of healthy aging outcomes (independence, fall prevention, all-cause mortality). Treating it as a tertiary slot understates its programmatic importance.

### 5a. Session Order

```
Warmup (10 min) → Light Power Primer → Heavy Power Primary → Strength Primary → Accessories → Finisher Superset → Cooldown
```

**Why heavy power before strength primary:** power adaptations require maximum CNS freshness. Pre-fatiguing with the strength primary first guts the power stimulus. The reverse is not true — heavy power lifts (cleans, swings, jumps, snatches) are CNS-expensive but joint-cheap, and the strength primary still has plenty of capacity afterward.

**Exception:** when the strength primary's pattern conflict with power is severe (e.g., heavy push press as primary on OHP day — see 5c), reorder so power follows strength, OR substitute a non-conflicting power pattern.

### 5b. Power Splits Into Two Distinct Categories

| Category | Role | Programming treatment |
|---|---|---|
| **Heavy / primary power lift** | CNS-expensive, progressively loaded, PR-tracked | Locked to specific variation for the full block. Rotates between blocks. |
| **Light power / plyometric primer** | CNS primer, agility, variety | Rotates weekly. High variety. Submaximal loads / heights. |

### 5c. Power Pattern Non-Compete — Strength vs Power

Heavy power primary's pattern must complement, not compete with, the day's strength primary. Pattern conflicts and clean alternatives:

| Strength primary | Power options (complement) | Avoid (competes) |
|---|---|---|
| Bench / horizontal press | Med ball rotational throw, rotational cable row, wood chop, box jump | Landmine C&P, push press, DB snatch |
| Squat | Box jump, broad jump (light), KB swing (light), med ball scoop throw | Heavy jump squat, heavy jump lunge (quad overlap) |
| Pull-up / row | Landmine C&P, push press, DB snatch | Heavy rotational rows (back overlap) |
| Deadlift | Depth jump, box jump, jump lunge (light), med ball rotational throw | DB snatch, KB swing (hip hinge overlap) |
| OHP | Med ball rotational throw, box jump, light jump squat | Push press, landmine C&P, DB snatch |
| Hip thrust | Jump lunge, jump squat (light), light KB swing | Heavy hinge-driven power |

### 5d. Power Pattern Non-Compete — Light vs Heavy Power

Light power primer and heavy power primary within the same session must train different dominant patterns:

| Heavy power primary | Compatible light primer | Avoid |
|---|---|---|
| Heavy landmine C&P | Box jump, depth jump, broad jump | Med ball rotational throw, KB clean, push press primer |
| Heavy push jerk | Med ball rotational throw, box jump | Push press primer (same upper pattern) |
| Heavy clean (any variation) | Med ball chest pass, box jump | KB swing, jump shrug (same hinge-extension) |
| Heavy KB swing | Med ball chest pass, lateral bound, clap push-up | Broad jump, jump squat (same hip extension) |
| DB snatch | Box jump, lateral bound, clap push-up | KB swing, KB high pull |
| Jump lunge | Med ball rotational throw, clap push-up | Jump squat, broad jump |

**Easier-stated rule:** light power must train a different primary pattern than heavy power within the same session.

### 5e. Power Pattern Emphasis Per Block

Each block locks in a heavy power pattern that complements its strength primaries.

| Block | Heavy power pattern | Lower-day option | Upper-day option |
|---|---|---|---|
| **Push** (Squat / Bench) | Hip-driven jump + clean | Box jump + KB goblet clean → KB clean → Power clean / hang clean | Med ball rotational throw → rotational cable row → heavy rotational throw |
| **Pull** (Deadlift / Pull-Up) | Hinge ballistic + reactive jump | Depth jump (low → progressive) | KB two-hand swing → KB one-hand swing → Power clean from floor |
| **Drive** (OHP / Hip Thrust) | Knee-dominant jump + rotational throw | BW jump lunge alt → DB jump lunge → BB jump lunge | Med ball scoop → med ball rotational → heavy med ball rotational throw |
| **Balance** (Unilateral / Balance) | Single-side ballistic (full unilateral) | KB single-arm swing → KB single-arm snatch → DB snatch / heavy landmine C&P | (same pool — single-side throughout) |

Drive's upper power emphasis is rotational throws specifically because pressing-pattern power (push press, jerk) competes too directly with OHP. Rotational throws also pull double duty as transverse-plane coverage (item 4) — multi-box per item 11.

### 5f. Three Skill Tiers for Power Selection

Power exercises require technical skill that strength exercises don't. Each block's heavy power lift offers three skill-tier options. This is the power-specific application of the broader skill-tier framework (see item 7).

| Tier | Selection logic |
|---|---|
| **Foundation** | Kettlebell-led. Hinge-dominant, submaximal, self-limiting. Bell trails the hands → mistimed reps land safely. |
| **Intermediate** | KB single-arm and unilateral progressions, depth jumps from low boxes, KB clean variations, landmine work. |
| **Advanced** | Olympic-derivative lifts (cleans, snatches), heavy ballistics, plyometric depth work, full barbell expressions. |

Time tier (Efficient / Optimal) and skill tier (Foundation / Intermediate / Advanced) are orthogonal. A user picks time based on availability; they pick skill tier per exercise based on training experience.

### 5g. Light Power / Plyometric Pool

Rotates weekly. High variety. Submaximal loads. Examples (not exhaustive):

- Box jumps (low height, focus on landing mechanics)
- Broad jumps at submaximal distance (rhythm and reactive landing only — not max distance)
- Submaximal jump squats (NOT impact-heavy max-effort versions)
- Med ball chest pass / scoop throw / rotational throw
- Lateral bounds
- Clap push-ups
- KB high pull (light)
- Skater jumps
- Low-height depth jumps

**Excluded from light power pool:** anything that creates high landing-impact stress at every rep (full broad jumps for distance, max-height jump squats). Recovery budget for those is better spent on the heavy primary.

### 5h. Deload Week Power

Power exercises stay in the program during deload weeks but use light or bodyweight loads regardless of tier — the pattern stays, the CNS cost drops.

---

## 6. MRV Budgeting

**Maximum Recoverable Volume is per-exercise, not just weekly total.**

Three drivers of per-exercise recovery cost:
1. **Range of motion** — longer ROM → higher cost
2. **Stretched-position tension** — load held at lengthened muscle position → much higher cost
3. **Absolute load** — heavy compounds → higher cost

These produce three tiers:

### 6a. High-MRV Exercise List

Spaced appropriately, never stacked, used as primaries where adaptation specificity demands. Key examples:

- All deadlift variations (especially deficit, snatch-grip)
- Deep squat variations, pause squats
- Walking lunges (heavy)
- Bulgarian split squats (heavy)
- Romanian deadlift
- Heavy jump lunges
- Nordic leg curls
- Decline pullover, DB pullover
- Wide-grip pull-ups from full dead hang
- Heavy DB single-arm OHP
- Overhead tricep extension (heavy)

### 6b. Low-MRV Exercise Examples

Pull from this pool for end-of-session supersets (item 2b), accessory volume on high-MRV-primary days, and Balance Block accessories (item 14):

- Hip thrust (any variation)
- Back extension, single-leg hyperextension
- Leg curls (machine, all variations)
- Leg extension
- Calf raises (all variations)
- Cable / machine isolation work
- Lateral raises (all variations)
- Bayesian cable curls and other cable curl variants
- Pec deck, machine fly
- Pushdowns

### 6c. Budgeting Rules

- **Primary lift selection follows adaptation specificity, not MRV.** Drive Block hip thrust (low MRV, ideal glute stimulus) is the right primary. Balance Block Bulgarian split squat (high MRV, ideal unilateral stimulus) is also the right primary. Recovery budget then flows from those choices.
- **Session recovery budget flows from the primary lift's MRV cost.** Low-MRV primary → more accessory volume / additional moderate-MRV picks tolerable. High-MRV primary → accessories must skew low-MRV.
- **Block-level pattern:** Drive = high recovery budget (low-MRV primaries). Balance = tight recovery budget (Bulgarian + walking lunge or single-leg deadlift as primaries). Pull = also tight (deadlift volume taxes lower back; see item 14 isolation conflict note).
- **Seedman shortened-position pauses on heavy compound work** (hip thrust at lockout, OHP from nose-level) deliberately suppress stretched-position tension on high-load lifts. They're an MRV-management tool, not just joint protection.

### 6d. Block-Level MRV Audit Question

When auditing a block, ask: given this block's primary lifts and their MRV cost, does the accessory selection respect the recovery budget remaining? Are heavy compound stretched-position movements on the same day, or distributed?

---

## 7. Session Architecture Caps

SFY uses **two orthogonal tier axes**:

- **Time tier** = how many sessions/week (Efficient / Optimal). Driven by user availability.
- **Skill tier** = how technically demanding the exercise selections are (Foundation / Intermediate / Advanced). Driven by user training experience.

A user picks both independently. A 50-year-old returning to lifting with 4 hours/week is Foundation skill, Optimal time. A seasoned lifter with 3 hours/week is Advanced skill, Efficient time. Either combination is valid.

**Time tier caps:**

| | Efficient | Optimal |
|---|---|---|
| Sessions/week | 3 | 4 |
| **Total session duration cap** | **≤45 min** | **≤60 min** (target 50–55) |
| Resistance exercises/session *(guidance)* | ~5 | ~6 |
| Warmup | 5–10 min | 5–10 min |
| Core | 3–6 min | 3–6 min |

**The duration cap is the binding constraint.** Exercise count is guidance beneath it, not a gate: more exercises are fine when the clock allows, and volume gets cut when it doesn't. The cap covers the **whole session**, warmup through cooldown. Every session is verified against it per item 22.

**Frequency, not session length, differentiates the time tiers.**

**Unilateral cost.** A set prescribed per side is two sets of work plus a side switch. Unilateral supersets cost roughly **1.8×** their bilateral equivalent. Budget accordingly — a 100%-unilateral session fits materially fewer slots than the guidance number.

**Skill tier modifications:**

| Skill tier | Volume adjustment | Session length adjustment | Exercise selection |
|---|---|---|---|
| **Foundation** | ~10% lower (one fewer working set on accessories, OR one fewer exercise on shorter sessions) | ~5 min shorter cap (~40 min Efficient / ~55 min Optimal) | Calisthenics-led, machines and DBs preferred, barbells only where pattern is forgiving (back squat, bench, hip thrust), bilateral defaults where pattern allows, Foundation-tier power (KB + low box jumps only). Foundation starters enter via item 23. |
| **Intermediate** | Standard volume | Standard cap | Mixed BB / DB, full unilateral programming, intermediate power (KB single-arm, depth jumps, KB cleans) |
| **Advanced** | Standard volume | Standard cap | Full BB programming, Olympic-derivative power lifts available, advanced ballistics |

**Foundation is "the same program with the harder edges sanded down" — not a different program.** All audit items apply equally; the exercise selections within each item shift toward more accessible options. Foundation users still meet plane coverage, still get power as co-equal primary, still rotate isolation staples — just with regressions appropriate to skill.

---

## 8. Superset Pairing Rules

Every superset must satisfy all of the following:

- **Non-competing muscle groups.** No pairing two exercises that fight for the same tissue recovery within the set.
- **Stationary + mobile.** One exercise that stays at a station (leg curl, cable row, bench press) paired with one that moves (walking lunge, step-down, farmer's carry). Gym-efficiency rule — no equipment hoarding.
- **Bicep conflict rule.** No two exercises in the same superset that compete for biceps (e.g., no chin-up + barbell curl pairing).
- **Lower body days = lower / lower only** (no upper mixed in).

**Known pattern conflicts to avoid as pairings:**
- Leg press + walking lunge (quad overlap)
- Step-down hinge + single-leg hip thrust (glute overlap + balance fatigue)
- DB bench paired with anything else requiring the bench (DB bench is not a mobile exercise)

**Seedman heavy work pairs with hypertrophy-range accessories** — not with other peak-intensity movements.

**Decline pullover pairs with Seedman deadlift specifically** (zero grip/back conflict; shoulder extension vector).

---

## 9. PR Tracking Integration

**Source of truth:** `HIGH_REP_PR_SPEC.md`. The audit defers to that document for fatigue gating, rep-range-to-week-phase mapping, and the suggestion algorithm.

### 9a. PR Architecture Across Both Primaries

Both heavy power and strength primaries are PR-tracked. Strength PR architecture is already established (3RM through 20RM+ per HIGH_REP_PR_SPEC). Power PRs use the same structure with appropriate metrics per movement:

- **Loaded power lifts** (cleans, snatches, push press, jump lunges with load): load × reps PRs across 1RM, 3RM, 5RM, 8RM
- **Bodyweight / unloaded power** (depth jumps, broad jumps): height / distance PRs. Box jumps are not PR-tracked below Advanced.
- **KB power lifts**: load × reps PRs at standardized rep targets (e.g., snatch test 5×5)

### 9b. Audit Requirements

- PR opportunities exist across the full rep / load / distance spectrum, not only heavy
- Week 1 high-rep PR attempts capped at 3–4 across the week, only on `fatigue_coefficient: low` exercises
- Saturday volume sessions (when present) host high-rep PRs on natural rep ranges (12–15)
- Rows, banded exercises, and first-time-introduced exercises are never PR-tracked
- Box jumps are not PR-tracked below Advanced
- Single-limb exercises capped at 8RM testing (no 3RM testing on Bulgarians or single-arm work)
- Power lift PRs follow the same Week 1 fatigue gating logic as strength

When in doubt, apply the algorithm in HIGH_REP_PR_SPEC.md, not this audit.

**Followup:** HIGH_REP_PR_SPEC.md needs updating to include power-lift PR rules. Flagged for next iteration.

---

## 10. Consistency–Variety Framework by Exercise Tier

Design principle: technique mastery and progress measurement require consistency; engagement and adaptation breadth require variety. Apply differently by exercise role:

| Exercise tier | Consistency | Variety |
|---|---|---|
| **Strength block primaries** | Locked to specific variation for the full block (back squat stays back squat for all 4 weeks) | Changes only between blocks |
| **Heavy power primaries** | Locked to specific variation for the full block (PR-tracked, requires consistency) | Rotates between blocks |
| **Maintenance lifts** | Pattern variations permitted within a block (chain squat, pin squat, safety-bar squat) | Pick 2 at most per block — don't swap wildly |
| **Accessories** | Stable within a block | Rotate between blocks |
| **Light power / plyometric primer** | Rotates weekly | High variety — every week a different option |
| **Core exercises** | Rotate weekly across the approved list | High variety |
| **Isolation (the 7 staples)** | Rotate weekly within the block's selected pool | High variety within each staple category |
| **Warmup movements** | Rotate weekly | High variety — athleticism goal benefits from novelty |

---

## 11. Multi-Box Exercise Weighting

Exercises satisfying 2+ audit criteria simultaneously are preferentially selected. Examples:

- **Jump lunges** — heavy power + single-leg + knee-dominant balance to hip-dominant primaries (Drive Block especially)
- **Landmine clean & press** — power + transverse coil + vertical press
- **Single-leg DB curl** — biceps + balance + anti-rotation
- **Single-leg lateral raise** — delts + balance + frontal plane
- **KB fly** — pec stretch loading + unique stimulus vs DB
- **Reverse Nordic** — quads (lengthened bias) + ankle stability
- **Deep Zercher squat calf raise** — calves + isometric core + upper back stability + balance
- **Med ball rotational throw** — power + transverse + core
- **Turkish get-up** — multi-plane + unilateral + core + shoulder stability
- **Single-leg hyperextension** — hamstrings + low back + balance + much lower MRV cost than Nordic

**Rotation cap:** Multi-box exercises occupy 50–60% of slots in rotation pools — not higher. Single-purpose exercises still have value for focus and avoiding overuse patterns. Above 60%, boredom and repeated-loading injury risk climb.

---

## 12. Evidence-Based Exercise Weighting

Exercises with strong literature support for specific adaptations are weighted higher as defaults within their category, with alternatives available for variety.

Evidence-weighted defaults:

- **Depth jumps** — strongest evidence for running economy and reactive strength → default heavy power for Pull Block (also primes the Engine Block)
- **Seedman eccentric-isometric compounds** — strongest evidence for joint health and tendon resilience on heavy compound work → default pattern for squat, deadlift, bench, OHP, hip thrust
- **Bulgarian split squat** — highest unilateral hypertrophy stimulus per literature → default for Balance Block lower
- **Barbell hip thrust** — highest glute EMG and hip extension moment → default for Drive Block emphasis
- **Bayesian cable curl** — strongest lengthened-bias biceps loading → default biceps isolation
- **Reverse Nordic** — strongest lengthened-bias quad loading at full hip extension → high-priority quad isolation
- **Rest-pause / cluster sets** — strong evidence for hypertrophy with time efficiency → default hypertrophy accessory protocol when time-compressed

**Audit check:** is the evidence-weighted default being used at least 60% of the time in its rotation pool?

---

## 13. Novelty Cap

**Maximum 2 novel exercises per session.**

"Novel" = not trained in the prior 4 weeks. Capping novelty protects motor learning, form quality, and injury resilience. Week 1 of a new block typically hits the cap (new movements being introduced); Weeks 2–4 stay under it.

---

## 14. Block-Specific Audit Lenses

**Push Block (Squat / Bench):** standard 6-box audit. Both upper days lead with bench primary; both lower days lead with squat primary. Power emphasis: hip-driven jump + clean (lower days), rotational throw (upper days).

**Pull Block (Deadlift / Pull-Up):** standard 6-box audit. Both upper days lead with pull-up / chin-up variation; both lower days lead with a deadlift variation. Power emphasis: hinge ballistic + depth jump.
- **RDL permitted here as deadlift-pattern accessory volume** (per item 15 exception).
- **Hamstring isolation shifts to leg curls only** during this block — back extensions and hyperextensions overlap too heavily with deadlift volume's lower-back load. Hip extension is already covered by the deadlift itself.

**Engine Block (VO2 Building Block):** source of truth is `vo2MaxBlock_v3.ts`. Audit confirms hybrid lift-first architecture, upper/lower superset pairings, power moves integrated into supersets, sprint-based HIIT modality (item 19) where environment permits. Sits at position 3 of 5 in the cycle (mid-cycle placement — see item 21).

**Drive Block (OHP / Hip Thrust):** standard 6-box audit. Both upper days lead with OHP variation; both lower days lead with hip thrust variation. Power emphasis: knee-dominant jump (jump lunge) + rotational throw — fills the knee-dominant gap and bridges into Balance unilateral work.
- Optimal tier uses the wraparound Arnold split (Chest-Back / Shoulders-Arms / Legs rotating across 4 sessions/week) to prevent back-to-back leg days.
- High recovery budget block (low-MRV primaries) — accessory volume can be higher.
- **Shoulder-health window:** Drive comes after the Engine Block in cycle order (see item 21), giving shoulders a ~5-week pressing-free recovery window before OHP emphasis begins.

**Balance Block (Unilateral / Balance):** adds these lenses on top of the standard audit —
- **100% unilateral work**, with one explicit exception: hanging band bench press (high stability demand qualifies as "unilateral-equivalent"). No other barbell work.
- **Weak-side-first rule** on all unilateral exercises.
- **Anti-rotation leads the transverse slot** (item 4).
- **Power emphasis: single-side ballistic** (KB single-arm swing → KB snatch → DB snatch / heavy landmine C&P).
- **Asymmetry / energy-leak / stability / coordination / injury-resilience lens:** does this exercise correct imbalances and improve coordinated control?
- **Max unilateral load caps:** Bulgarian split squat 8RM, all single-limb exercises 8RM (no 3RM testing).
- **Plane coverage is a WEEKLY requirement in this block at the Efficient tier**, not per-session (item 3 carve-out). 100% unilateral primaries plus per-session three-plane coverage plus the isolation staples do not fit a 45-minute cap — see item 7's unilateral cost note. Optimal tier keeps the per-session requirement.
- **Tight recovery budget block** — accessories skew low-MRV due to high-MRV unilateral primaries. Cossack squats with assistance, lateral step-downs to a moderate box, single-leg hip thrusts, single-leg leg curls preferred over additional Nordic / heavy unilateral hinge work.
- **Bilateral isolation moves are off-limits.** Sub single-limb equivalents: single-arm preacher curl, KB single-arm fly, single-leg hyperextension, single-leg leg extension.

---

## 15. Globally Eliminated Exercises

Exercises removed from the SFY rotation pool entirely:

| Exercise | Reason |
|---|---|
| Face pulls | Redundant with rear delt fly, band pull-apart, reverse-grip row; added impingement risk under fatigue |
| Good mornings | Hip hinge load too high on lumbar spine at fatigue; hip thrust and back extension cover posterior chain more safely. **Exception (Derek, 2026-10-01): the bodyweight good morning is allowed as a Foundation-tier hinge rung only.** It carries no load, so the lumbar-load reason does not apply. Loaded good mornings (barbell, DB, band) stay eliminated at every tier. |
| Bird dogs | Low stimulus per time cost; better core options available. **Exception (Derek, 2026-10-01): allowed as a Foundation-tier core rung only**, where low skill and low coordination demand matter more than stimulus per minute. Still eliminated at Intermediate and Advanced. |
| Plank shoulder taps | Low stimulus; tendency toward hip sway breaks plank quality |
| Rows (PR-tracked) | Form gives out before strength does — never PR-tracked |
| **Romanian deadlift** | **Excluded from all blocks EXCEPT the Pull Block (Deadlift / Pull-Up), where it functions as deadlift-pattern accessory volume only** |

**Preferred core exercises:** side plank variants, windshield wipers, Kazakhstan crunches, bicycle crunches, hanging leg raises, ab wheel rollouts, reverse crunches.

---

## 16. Warmup Design

**Duration:** 5–10 min. Ten is the default; five is the floor. Warmup is the first thing trimmed when a session runs over its cap (item 22's trim ladder), and the athletic/coordination component compresses before the mobility and pattern-priming do.

**Structure:** Dynamic movement only. No static stretching (moved to cooldown if included).

**Preferred athleticism component:** the *ideal* warmup includes at least one exercise that trains coordination, agility, or focus — not just heart rate elevation. This is the default to design toward and the option to coach users into, because the coordination practice serves the "Younger" pillar in a way steady-state cardio can't. It is a strong preference, not a hard gate (see acceptable fallback below).

Eligible athleticism-warmup categories:
- **Jump rope** (single bounce, double unders, side-to-side, crossover)
- **Mini trampoline** (basic bounce, high knees, lateral bounce, twist bounce)
- **Skip drills** (A-skip, B-skip, lateral skip, backward skip)
- **Agility ladder** (various footwork patterns)
- **Animal flow** (beast crawl, crab reach, scorpion, ape)
- **Dance / rhythm drills** (grapevine, salsa step, boxing footwork)
- **Reactive drills** (partner mirror, ball drops, light sparring footwork)

**Acceptable fallback:** 5–10 minutes on regular cardio equipment (treadmill, bike, rower, elliptical) is a perfectly acceptable warmup. It elevates heart rate and prepares the body to train, even though it doesn't develop coordination the way the athletic options do. Reach for it freely on low-energy days, when easing back into training, or for users still building toward the athletic categories above. The goal is that the user warms up and shows up — accessibility and sustainability outrank purism here. The coach treats the athletic options as an upgrade to grow into and enjoy, never as a requirement that makes the first 10 minutes feel like a test.

**Block-specific priming:** the final 2–3 min of warmup primes the day's primary lift pattern — and on any day with a heavy barbell primary, **that priming IS the primary's ramp sets** (empty bar, ~50%, ~70%). One block of time does two jobs, and the ramp stops being an uncounted four minutes bolted onto the front of the session. On days without a barbell primary, the old examples still apply: bodyweight squat-to-stand, band dislocations before OHP day, glute bridge activation before hip thrust day.

Exercise menus live in a companion document: `warmup_menu.md` (to be built).

---

## 17. Cooldown Protocol

**Duration:** 3–5 min.

**Structure:** Box breathing or 90:90 breathing (referenced in existing VO2 block docs). Static stretching permitted here if desired. Optional mobility work on restricted ranges identified during the session.

The cooldown's primary job is autonomic reset — signaling "done, recover now" to the nervous system. This is a sustainability pillar function, not a performance one.

---

## 18. Cardio Integration Check

**Rule:** every week across every block must satisfy the active cardio maintenance requirement.

**Default during lifting blocks:**
- 1× HIIT session (standalone, ~20 min)
- 1× LISS session (30 min, optional but recommended)

**Source of truth:** `vo2_maintenance_integration.md`. Audit defers to that document for protocol specifics, escalation triggers, and benchmark-data-based adjustments.

**During the VO2 Building Block:** HIIT and LISS are no longer standalone — they're integrated into hybrid sessions per `vo2MaxBlock_v3.ts`. Audit confirms the block honors the hybrid structure.

---

## 19. HIIT Modality — Athletic-First, Not Athletic-Only

**The non-negotiable is intensity.** Any modality that lets the user hit genuine high-intensity intervals delivers the core VO2 stimulus. The ranking below is by *added* athletic value (ground-reaction-force tolerance, stride mechanics, reactive strength) — not by whether a modality "counts." They all count.

**Default HIIT modalities, ranked by added athletic value:**

1. **Sprint variants** — flat, lateral, uphill, stair (also train speed, reactive strength, athleticism; strongest "Faster" and "Younger" pillar outcomes)
2. **Bounding and plyometric intervals** — broad jumps, depth jump intervals, lateral bounds
3. **Loaded carries and sled work** — heavy carries, sled push/pull, farmer walk intervals
4. **Rowing / ski erg** — full-body, low joint cost
5. **Bike / assault bike** — lowest impact, highly accessible

**Machine sprints (rower, bike, ski erg) are genuinely good options, not consolation prizes.** They're low-impact and accessible, which makes them often the *right* first choice — for beginners, heavier individuals, anyone with joint or tendon concerns, and anyone returning to conditioning. A bike or rower sprint is still a sprint; the user is still working at true interval intensity. These belong wherever they keep someone training hard and consistently.

**The hierarchy logic:** running sprints add what a machine can't — ground-reaction-force tolerance, stride mechanics, reactive strength — qualities that decline sharply with age. That's why they sit at the top as the thing to grow toward. But the VO2 stimulus itself is fully available on a machine, so the higher-impact variants are an *upgrade, not a gate*. Coach users toward sprint variants as their capacity and joints allow, without ever implying a machine sprint doesn't count.

**Audit check:** is the user getting genuine high-intensity intervals every week, and being encouraged toward higher-impact sprint variants as capacity allows — rather than defaulting to a machine purely out of habit?

---

## 20. The Athletic Movement Stack — Cross-Session Check

Meta-principle the above items collectively enforce. Every session includes a heavy power lift, and every week includes a sprint-based HIIT session and coordination/agility exposure — ideally in the warmups, though it can also come from the power and HIIT work. Together these represent the program's athletic movement stack.

**Audit question at the weekly level:** across this week, is the stack loaded? The stack is carried mainly by the heavy power lifts and the sprint-based HIIT, not by any single warmup — an occasional cardio-equipment warmup does not break it. What does break it is a whole week with machine-only power and no athletic or coordination exposure anywhere (warmups, power, or HIIT). Judge the week as a whole, not each warmup in isolation.

This is the item most likely to drift over time — subtle, cross-session, easy to compromise on when time is short. Flag it deliberately.

---

## 21. Cycle Architecture (22-Week Cycle Reference)

The audit applies session-level rules within the following cycle structure:

```
Week 0    — Assessment Week (Longevity Snapshot + lift baselines)
Weeks 1–4   — Push     (Squat / Bench)
Weeks 5–8   — Pull     (Deadlift / Pull-Up)
Weeks 9–13  — Engine   (VO2 Building Block; 4–5 weeks per source-of-truth doc)
Weeks 14–17 — Drive    (OHP / Hip Thrust)
Weeks 18–21 — Balance  (Unilateral / Balance)
Week 22   — Retest / Celebration
```

**Why this order — the constraints it satisfies:**

- **Push and Drive non-adjacent** (shoulder-overuse prevention): 8 straight weeks of heavy pressing emphasis is a known overuse pattern. Engine's 5-week pressing-free window separates them. Drive returns to pressing with fresh shoulders.
- **Drive and Engine non-adjacent** (the two less-favored blocks): they're separated by 4+ weeks.
- **Engine and Balance non-adjacent** (less-favored block stacking): they're separated by Drive.
- **Front-loaded fun:** Push and Pull (the two most-favored blocks per user-experience modeling) sit at the start while motivation is highest. Critical for first-cycle retention.
- **Engine as legitimate mid-cycle reset:** sits between heavy lifting on both sides, where a "change of pace" earns its keep.
- **Cycle ends on Balance:** athletic, novel, peak-end advantage. Users finish feeling capable and coordinated rather than depleted.
- **Wraparound (Balance → Push):** unilateral asymmetry-correction work primes heavy bilateral barbell work for cycle two. Good periodization sequencing.
- **Engine peak → retest gap = 9 weeks:** well inside the 12–16 week maintenance window. Retest gets a near-peak Engine number with active maintenance.

**Block naming convention:** Push / Pull / Drive / Balance / Engine. Names = primary identity, position is structural-philosophical, not ordinal. The Engine block is named for the aerobic engine it builds, not for being a "cardio block."

**Second-cycle exercise rotation strategy:** TBD. Locked once first cycle ships and real-world feedback returns.

---

## 22. Time Budget Verification

**No session ships with an asserted duration.** Every session is costed with `tools/sfy_cost.py` against the authored file, and the computed figure is written into the block file with the date it was computed. A hand-typed "~43 min" is not a time budget; it is a wish.

Why this item exists: as of August 2026 every duration in every block file was an assertion, never a calculation. Measured against this audit's own caps, **82 of 124 authored sessions ran over** — the worst by 37 minutes on a 45-minute cap. The app's own estimator had been scoring the same sessions at 64–73 minutes the whole time without surfacing it to anyone.

### 22a. What the model counts

Per slot: station setup and teardown, ramp sets on heavy primaries, sets × reps × tempo (1s concentric, 2–3s eccentric, plus the Seedman pause where prescribed), unilateral side switches, within-superset transitions, and prescribed rest.

Setup constants are commercial-gym figures — barbell station 150s, machine or cable 45s, dumbbells 30s, transition 15s, side switch 10s. A home gym runs roughly 60% of these; the margin is deliberate.

### 22b. Structural rules that follow from the budget

- **Efficient caps at 3 working sets.** Four sets cannot fit 45 minutes even with perfect supersetting. Progression comes from load, tempo and density.
- **Every slot is paired.** Straight sets are permitted only for a max attempt. A heavy primary run unpaired spends 7.5 minutes standing still.
- **One contested station per pair.** The partner is floor, bodyweight, or a loose implement, so the pairing survives a busy gym.
- **Core lives inside the power and primary pairings**, not as a standalone block.
- **Warmup's pattern-priming segment is the primary's ramp sets** (item 16).

### 22c. The trim ladder

Applied in order until the session fits. Power and strength primaries are never the trim target.

| Step | Lever | Floor |
|---|---|---|
| 1 | Core sets | 3 min, one pair at 2 sets |
| 2 | Warmup and mobility | 5 min; priming and ramp sets protected |
| 3 | Working sets on accessories | 2 sets |
| 4 | Working sets on the primary | 3 sets |
| 5 | Heavier pairing | — |
| 6 | Drop an accessory slot | audit coverage requirements |

### 22d. Escalation

**A block whose audit requirements cannot fit its tier cap is a conflict to escalate, not to absorb by running long.** Running long is the failure this item exists to prevent. A member who signed up for 45 minutes and spends 80 has been misled, and no amount of programming quality repairs that.

### 22e. The authoring contract

Block files are parsed by the live app (`blockData.ts` → `sliceWeek` → `parseDay`). Lines the parser does not recognise are **silently discarded** — the member never sees that exercise, and nothing warns anyone. Every file passes `tools/sfy_md_lint.py` before it ships. Key rules:

- Week headers carry the **absolute** program week (1–22), not the week-in-block.
- Day headers are positional; their index is part of saved log document ids. Do not reorder or renumber days.
- Rest must be written with the literal word: `· rest 90s`. Otherwise the app applies a 90s default, or mistakes an isometric hold's seconds for the rest interval.
- Core lines take `/side` only, never `/leg` or `/arm`.
- Movement names cannot contain a spaced em dash or an opening parenthesis; both truncate the name.
- Movement names must already exist in the filmed vocabulary, so equipment substitution and demo clips resolve.
- `Heavy Power`, `Primer`, `SS1` / `Superset` / `Closing` / `Finisher`, and uppercase `PR` are load-bearing vocabulary. They set role, PR tracking, and protection from the app's own time-trim.

---

## 23. Beginner On-Ramp

**23. Beginner On-Ramp.** Foundation starters run an 8-week on-ramp before the standard program, so an untrained or detrained member can start without a coach and without being driven off by long, complicated sessions. Approved by Derek 2026-10-14 and 2026-10-20.

- **Shape.** Push weeks 1–4 at 2 sessions × 30 min. Pull weeks 5–8 at 3 sessions × 30 min. Full body every session, with both block primaries in every session; which primary goes first alternates across the week.
- **Session order.** 3 min easy cardio → the standard mobility routine → 1 core move (sagittal one session, frontal the next) → 1 power move → the lifts that fit the budget (about two pairs × 2 sets) → holds.
- **Power.** Push: light primer only, locked for the whole block. Pull: heavy power only (gym: Med Ball Rotational Throw; home: Snap-Down). Engine brings both back. A home member whose Snapshot flags balance or getting off the floor is served Snap-Down in place of Pogo Hop.
- **Primaries.** Push: Goblet Squat + DB Bench Press. Pull, gym: Hex Bar Deadlift + Lat Pulldown. Pull, home: DB RDL + DB Pullover.
- **Effort wave** (from Derek's PT Year Periodization, capped): week 1 learn the movements, stop ~4 reps short; week 2 75% effort, higher reps; week 3 90% effort, moderate reps; week 4 best set at moderate reps. No max-effort low-rep week.
- **Exemptions.** Item 7 session counts and caps (on-ramp caps apply). Item 2a isolation staples (waived in Push, minimal in Pull). Item 13 novelty cap (Week 1 is new by definition; instead ≤5 lifting movements per session, with the power move and both primaries fixed all block and one alternate accessory per pair on the middle day: Push Thursday, Pull Wednesday. Derek, 2026-10-21). Item 5a two-power-slot structure. Item 10 weekly primer rotation.
- **Cardio (item 18).** Push: an easy walk. Pull: add one bike or rower interval session. Never inside a lift day.
- **Week 0.** On-ramp members skip Week 0's lift baselines, box jump and 12-minute test. The Longevity Snapshot is their baseline.
- **After the on-ramp.** Foundation swaps persist into Engine and every later block, with bike or rower sprints as Engine's Foundation HIIT. A step-up is offered at the end of every block, never applied automatically. Time tier defaults to Efficient; Optimal is offered after Engine.
- **PRs.** Goblet squat and the other primaries are PR-tracked. Rows are never PR-tracked (item 9). Snap-Down is not PR-tracked. The first log of any movement sets a baseline and is never a PR.
- Item 22 time budget applies in full. Every other item applies as written.

---

## Final Sanity Pass — Faster. Stronger. Younger.

After all 20 items pass, run the session through the three pillars:

**Faster.** Does this session train speed, power, reactive strength, or aerobic capacity in a way the user will measurably feel? Heavy power primary present, agility warmup component present, weekly sprint HIIT — all present and athletic, not machine-substituted?

**Stronger.** Does this session build progressive overload on the block's primary lifts (both strength and power)? Are PRs set up across the rep / load spectrum per HIGH_REP_PR_SPEC? Is hypertrophy stimulus present in the 8–15 range? Does at least one isolation exercise this week get the intensity-technique treatment (rotated by block)?

**Younger.** Does this session make the trainee more mobile, more coordinated, more balanced, and more joint-resilient than last week? Seedman patterns on heavy lifts, multi-planar coverage in resistance, unilateral work challenging stability, athletic warmup training coordination — present? MRV budget respected so the user wakes up tomorrow ready to train again?

If any pillar answers "no," the session fails. Redesign and re-audit.

---

## Reference Documents — Source of Truth Hierarchy

| Domain | Source of truth |
|---|---|
| PR tracking & fatigue gating (strength + power) | `HIGH_REP_PR_SPEC.md` *(needs update for power PRs)* |
| VO2 building block protocols | `vo2MaxBlock_v3.ts` |
| VO2 maintenance during lifting blocks | `vo2_maintenance_integration.md` |
| Exercise metadata, patterns, Seedman applicability, MRV tier | `exerciseLibrary.ts` *(needs update for MRV tier and power-tier metadata)* |
| Coil rotation pool | TBD — pending dedicated literature review on rotational sports training |
| Warmup exercise menu | `warmup_menu.md` (to be built) |
| Block structures, splits, progressions | Individual block .md files *(need re-audit against this v1.1)* |
| Framework (22-week cycle, annual structure) | `training_framework.md` (to be updated after this audit lands) |

When rules conflict, resolve in this order: (1) this audit, (2) the domain source of truth listed above, (3) individual block files.

---

## Followup Work Generated By This Audit

1. **Coil exercise deep-dive** (separate chat) — fill out the rotation pool from rotational sports literature
2. **`warmup_menu.md`** — build the curated athletic-warmup catalog
3. **`HIGH_REP_PR_SPEC.md` v2** — extend to cover power-lift PR rules
4. **`exerciseLibrary.ts` update** — add MRV tier metadata and power experience-tier metadata to existing entries
5. **`training_framework.md`** — reconcile with v1.1 cycle architecture (item 21)
6. **Re-audit of existing block .md files** — every existing block file gets walked against v1.1, especially the power-as-co-equal restructuring (item 5)
7. **Second-cycle exercise rotation strategy** — locked after first cycle ships

---

**Document status:** v1.5 — ready for review and use. Item 23 and the item 9 / item 7 amendments approved by Derek 2026-10-20.
**Last updated:** 2026-10-20 (item 23).
**v1.5 addition (approved 2026-10-20):** New **item 23 (Beginner On-Ramp)** — Foundation starters run an 8-week on-ramp before the standard program, with the exemptions written in that item. Item 9: box jumps are not PR-tracked below Advanced. Item 7 Foundation row: Foundation starters enter via item 23.
**v1.5 change:** Time became the binding constraint. New **item 22 (Time Budget Verification)** — no asserted durations, a defined cost model, the trim ladder, an escalation rule, and the app's markdown authoring contract. Item 7's duration cap promoted above the exercise-count guidance, warmup and core given ranges (5–10 / 3–6 min), and the ~1.8× unilateral cost documented. Item 16 warmup 10 min → 5–10 min, with pattern priming redefined as the primary's ramp sets. Item 14 gives Balance Efficient a weekly rather than per-session plane-coverage requirement, without which that block and tier cannot satisfy the audit inside 45 minutes. Triggered by 82 of 124 authored sessions measuring over their caps.
**v1.4 change:** Item 19 (HIIT modality) softened — machine sprints (rower, bike, ski erg) are now framed as legitimate low-impact, accessible options, not substitutes-of-last-resort. The non-negotiable is interval intensity; running/higher-impact sprint variants remain the athletic ideal to grow toward, but a machine sprint fully counts. Especially appropriate for beginners and anyone with joint concerns.
**v1.3 change:** Item 16 and item 20 softened — the athletic/coordination warmup is now a strong preference and an upgrade to grow into, not a hard requirement; 5–10 min of regular cardio equipment is an acceptable warmup. Accessibility and sustainability outrank purism on the warmup.
**Next action:** Review, finalize. Then begin re-auditing existing block docs against this version, and tackle the followup work above.
