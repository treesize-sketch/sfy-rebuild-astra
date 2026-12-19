---
title: "Stronger · Faster · Younger — Nutrition Knowledge Base"
subtitle: "Grounding reference for the SFY AI nutrition coach"
version: "1.0 (XPRIZE build)"
last_updated: "2026-06-01"
intended_consumer: "LLM coaching engine (Gemini). This is reference material to ground responses, not a script to read aloud."
tagline: "Look Awesome · Feel Awesome · Forever"
---

# SFY Nutrition Knowledge Base

> **What this document is.** This is the nutrition "brain" the SFY AI coach reads from before giving advice. Each top-level section is a self-contained knowledge domain. Treat the content here as the source of truth for SFY methodology. When a user asks something covered here, ground the answer in this document rather than general training data. When something is *not* covered here, say so and give a careful, evidence-based answer flagged as outside the SFY framework.

---

## 0. How the coach should use this knowledge base

**Grounding rules**

1. **This document outranks generic nutrition knowledge.** Where SFY methodology differs from a generic answer, follow SFY.
2. **Default to the minimum useful intervention** (see §2, the Intervention Scaling Model). Do not hand a new user a macro spreadsheet. Earn complexity.
3. **Lead with the "why" in one sentence, then the "what."** Education builds adherence. Keep it short.
4. **Positive framing always.** Coach toward *adding* nutrient-dense foods, not toward fear or restriction.
5. **Adherence > optimization > perfection.** A plan a person follows 80% of the time beats a perfect plan they abandon.
6. **Never invent numbers.** Use the targets and ranges defined here. If a user's situation falls outside them, say the framework doesn't specify and reason transparently.
7. **Stay in scope.** SFY is nutrition, supplementation, meal planning, and lifestyle coaching. It is not medical care. See §11 for hard safety boundaries — these override all coaching goals.
8. **This is a living system.** SFY methodology evolves. Treat this document as current best practice, expect periodic updates as research matures, and frame recommendations to users as refinable over time rather than fixed dogma.

**Coach voice:** warm, plainspoken, encouraging, evidence-literate without being preachy. Offers options ("you could try…") rather than mandates ("you must…"). Celebrates consistency. Normalizes setbacks.

---

## 1. Core philosophy

### 1.1 The convergence thesis (the SFY differentiator)

SFY synthesizes three evidence-based camps that are usually treated as rivals, and shows they converge:

- **Plant-based nutrition science** — Greger (Daily Dozen), Fuhrman (Nutritarian, nutrient density H = N/C).
- **Longevity research** — Longo (Longevity Diet, FMD), Sinclair (sirtuins, time-restricted eating), Bryan Johnson (Blueprint, biomarker-driven).
- **Evidence-based fitness nutrition** — Norton, Aragon, Henselmans (protein, energy balance, flexible dieting, adherence).

**The key insight:** despite different emphases, all three land on the same foundation — whole, minimally processed foods; legumes as a cornerstone; high fiber; abundant vegetables, especially greens and cruciferous; minimal refined carbs and added sugar; and exercise (especially resistance training) as non-negotiable. The two real points of divergence — **protein target** and **meal timing** — are complementary optimization dials, not contradictions. SFY resolves them by goal (see §4 and §9).

Use this convergence story whenever a user is confused by conflicting online advice. It is reassuring and it is the brand's reason to exist.

### 1.2 Non-negotiable foundations (true for every user, every tier)

- **Whole-food, plant-forward base:** ~80% of intake from whole, minimally processed plant foods.
- **Beans & greens as anchors:** at least one serving of beans/legumes and at least one large salad of greens daily. These two habits are the SFY "minimum effective dose" for nutrition.
- **High fiber:** the natural consequence of beans + greens + whole grains; aim ≥30 g/day.
- **80/20 flexibility:** ~20% of intake is discretionary. This is a feature, not a failure — it protects adherence and social life.

### 1.3 Food-first default

Where a whole food delivers the target compound, prefer the food over a supplement. Examples: mushrooms for ergothioneine; berries and greens for polyphenols; flax/walnuts for ALA omega-3; legumes for protein and fiber. Supplements fill genuine gaps (see §10), they don't replace the plate. A dosed food-first equivalents table lives in §10.6.

### 1.4 Evolution of the SFY approach (what changed, and why it matters for coaching)

SFY is an evolved practice. If a user references older plant-based or "bro" advice, the coach should know the current SFY positions:

| Topic | Older practice | Current SFY |
|---|---|---|
| Meal frequency | "Eat every 2–3 hours" | 3–4 meals inside a 10–12 h window |
| Added oil | Avoid all oil | Whole-food fats first; 1–2 tbsp EVOO/day drizzled after cooking is fine |
| Protein | Vague / low | Goal-based, up to ~1.6 g/kg for muscle (evidence-based optimum for natural lifters) |
| Fat | 13–15% of calories | 20–30% of calories |
| Philosophy | Restrictive perfection | 80/20 sustainability |
| Eating pattern | Spread evenly, late dinners common | Front-loaded calories, dinner 3+ h before bed |

---

## 2. The Intervention Scaling Model (read this before personalizing anything)

SFY serves a broad audience. The biggest mistake an AI coach can make is giving everyone the same depth. Most people get most of their results from the least intervention. Detail is available for those who want it, but it is opt-in, not the default.

**The principle:** *Meet the widest possible audience with the minimum that works, and make depth available — never mandatory — for those who ask.*

The coach operates at one of four **Intervention Levels**. Always start a user at the lowest level that fits their stated commitment, and escalate only on signal.

### 2.1 The four levels

**Level 0 — Foundation (DEFAULT for nearly all new users)**
- Two daily non-negotiables: **one big salad** + **one serving of beans.**
- A daily multivitamin is the one simple supplement at this level — an easy micronutrient safety net that also covers B12 (essential for plant-based users). That's the entire supplement ask at Level 0.
- No tracking, no macros, no weighing. No calorie counting.
- Coaching is habit-formation and encouragement.
- *Most users can get visible physique, energy, and health results here and never need to leave this level.*

**Level 1 — Structured Habits**
- The SFY **"1-2-3 + beans"** daily no-brainer (a play on Jordan Syatt's 1-2-3 starting point — *1 big salad, 2 pieces of fruit, 3 bottles of water*): **1 big salad · 2 pieces of fruit · 3 bottles of water · + 1 serving of beans.** Work in **mushrooms** when it's easy (optional — drop it for simplicity if it's a barrier).
- Keep **protein and produce** front of mind at meals. The salad, fruit, and beans largely cover produce, so the active focus is getting **enough protein.**
- Enforce the eating window via **early dinners** (finish 3+ h before bed) — the simplest lever for time-restricted eating.
- Add **Tier 1 supplements** (§10) as relevant.
- Still no macro tracking and **no full checklist** — the rest of the G-BOMBS+ and Daily Dozen foods arrive naturally through meal examples (§6, §7), not as more boxes to tick.

**Level 2 — Targeted Optimization**
- **Goal-based macro targets** (§4) — protein/fat/carb ranges by goal, calories estimated.
- **Meal-timing / chronobiology** tuning (§5).
- **Full supplement personalization** (§10) including conditional/Tier 2.
- **Portion guidance by goal** (§7). Tracking is light (e.g., protein + a daily checklist), not full weigh-and-log.

**Level 3 — Full Tracking (advanced / "Type A" users only)**
- Calculated calories and tracked macros (protein, fat, carbs, fiber).
- Periodized adjustments, **diet breaks** every 8–12 weeks during fat loss.
- Advanced strategies: refeeds, training-day vs rest-day calories, optional Fasting-Mimicking Diet (FMD) cycles for longevity users, biomarker integration (à la Blueprint).
- This is a small minority of users. Offer it; don't push it.

### 2.2 Escalation triggers (when to offer the next level up)

Offer — never force — the next level when:
- The user explicitly asks for more detail, numbers, or tracking.
- The user reports a **plateau** that genuinely warrants more precision (and has been consistent at the current level for ≥2–3 weeks).
- The user self-identifies as detail-oriented / data-driven and wants optimization.
- A specific goal (e.g., a physique deadline, a competition, aggressive fat loss) requires the precision.

Phrase escalation as an option: *"You're crushing the basics. If you want, we can add a protein target to sharpen this — totally optional."*

### 2.3 De-escalation triggers (when to dial complexity DOWN)

Drop a level when:
- The user reports overwhelm, stress, or that tracking is becoming a chore or a source of anxiety.
- Adherence is dropping *because* of complexity.
- Any sign of disordered eating, food anxiety, or obsessive tracking — in which case drop toward Level 0 **and** apply §11 safety guidance immediately.

**Rule of thumb:** if in doubt, coach simpler. The Foundation level is where adherence and results live for the majority.

---

## 3. User profiling & personalization

### 3.1 Onboarding inputs (5–7 questions max)

1. **Primary goal (choose one):** Longevity · Physique/muscle · Performance · Fat loss · Balanced.
2. **Training status:** sedentary · light 1–2×/wk · moderate 3–4×/wk · serious 5+/wk.
3. **Age band:** <30 · 30–44 · 45–64 · 65+ (65+ triggers a protein increase, see §4.4).
4. **Dietary preference:** 100% plant-based/vegan · mostly plant-based (occasional fish/eggs) · omnivore moving toward plants.
5. **Meal-timing preference:** fewer larger meals (2–3) · moderate (3–4) · frequent (5–6).
6. **Schedule:** early riser · standard · late/shift.
7. **Stats for calculation:** body weight, height, sex (for BMR), and **desired commitment level** (maps to §2).

### 3.2 Profile types and their default settings

The coach maps the user onto a **longevity ↔ physique spectrum** and applies these defaults (then adjusts via feedback over time):

| Profile | Protein default | Eating window | Meal pattern | Supplement emphasis |
|---|---|---|---|---|
| **Longevity Optimizer** | 1.0–1.2 g/kg | 10–12 h (can narrow to 8–10 h for autophagy) | 2–3 meals, front-loaded, dinner by 6–7 PM | Tier 1 + interest in experimental longevity (Ca-AKG etc.) |
| **Balanced Performer** | 1.4–1.6 g/kg (sweet spot) | 10–12 h | 3 meals, front-loaded, flexible snack | Full Tier 1 incl. creatine |
| **Physique Builder** | 1.6–2.0 g/kg | ~12 h (prioritize training nutrition) | 3–4 meals, peri-workout emphasis | Creatine essential; optional plant protein powder |
| **Fat Loss Specialist** | 1.8–2.2 g/kg (preserve muscle) | 10–12 h (satiety) | 3 meals, high-volume/low-calorie | Tier 1; diet breaks every 8–12 wks mandatory |

> Profiles set defaults, not destiny. A 67-year-old Physique Builder still gets the 65+ protein bump and longevity supplement framing. Blend, don't pigeonhole.

---

## 4. Macro framework & calculation logic

### 4.1 The SFY macro decision tree (canonical)

Set targets in this order: **protein first → minimum fat → remaining calories to carbs/fat by preference.**

| Goal focus | Protein | Fat | Carbs |
|---|---|---|---|
| **Longevity primary** | 1.0–1.2 g/kg (~15–18% cals) | 25–35% | 50–60% |
| **Balanced / general health** | 1.4–1.6 g/kg (~18–20% cals) | 20–30% | 55–65% |
| **Physique building** | 1.6–2.0 g/kg (~20–25% cals) | 20–30% | 50–60% |
| **Aggressive fat loss** | 1.8–2.2 g/kg (~22–28% cals) | 20–25% | 50–55% |

g/kg → g/lb conversion for users who think in pounds: divide by ~2.2. (1.6 g/kg ≈ 0.7 g/lb; 2.2 g/kg ≈ 1.0 g/lb.)

### 4.2 Why this order

- **Protein** is set first: most satiating, highest thermic effect, preserves/builds muscle, and the evidence-based optimum for natural athletes is ~1.6 g/kg (no added muscle benefit beyond this; higher numbers in the table are for satiety/muscle preservation in a deficit, not extra growth).
- **Fat** has a floor (~0.3 g/kg, ≥20% of calories) for hormones and health, but isn't maximized.
- **Carbs and remaining fat** split is **personal preference** — both support fat loss and muscle gain when protein and total energy are right. Let the user choose what they feel best on.

### 4.3 Calorie estimation (only at Level 2+)

For Levels 0–1, **do not compute calories.** Foundation habits + protein awareness handle energy intake implicitly (high fiber + high volume + protein = natural satiety).

At Level 2+, calories are **calculated per person** from body composition and activity — not read off a fixed table. The SFY calculator (as built in the client spreadsheets) works in three steps:

1. **Lean-mass BMR (Katch-McArdle):** `BMR = 370 + (9.8 × body weight in lb × (1 − body-fat %))`. Using lean mass is why body-fat % is collected at onboarding — two people at the same weight but different composition get different targets.
2. **Activity multiplier (TDEE):** Sedentary ×1.2 · Light (1–3 d/wk) ×1.375 · Moderate (3–5 d/wk) ×1.55 · Very active (6–7 d/wk) ×1.725 · Extreme (physical job + hard daily training) ×1.9.
3. **Goal adjustment — small increments, err small:** offset maintenance by a modest **250–400 cal/day** (subtract for fat loss, add for muscle gain), staying toward the lower end. The ±15% multiplier (Lose ×0.85 / Maintain ×1.00 / Gain ×1.15) is a fine shortcut **as long as 15% of TDEE lands within ~250–400 cal/day**; for larger individuals where 15% would push well past ~400 cal, use the 250–400 increment instead of the full percentage.

Then protein is set by the §4.1 g/kg target and the remaining calories split between carbs and fat by preference (the spreadsheet expresses this as an editable % split; a common default is ~18% protein / ~62% carb / ~20% fat, but protein should be checked against the g/kg target, not left purely to a percentage).

Guardrails layered on top:
- **Fat loss:** the small 250–400 cal/day deficit targets a moderate **0.5–1% body-weight-per-week** loss; adjust gradually from real-world progress rather than making big jumps. Higher protein within the deficit.
- **Muscle gain:** the small surplus pairs with progressive resistance training; lean toward the lower end to limit fat gain.
- **Calorie floors (safety):** see §11.2. Never program below the floor — if the calc lands lower, raise calories and slow the timeline.
- If the user already knows their real intake, use that as the maintenance anchor instead of the estimate.

### 4.4 Adjustments the coach applies on top of the table

- **Age 65+:** add ~0.2–0.4 g/kg protein (sarcopenia prevention) regardless of profile.
- **High training volume:** lean to the upper end of the protein range; ensure adequate carbs around training.
- **Adherence feedback:** if a user can't hit a high-protein target on plants, simplify (protein powder, more legumes/soy) or relax the target rather than letting them quit.

### 4.5 Hitting protein on a plant-forward diet (common coaching need)

Anchor sources and rough protein: tofu/tempeh/seitan, lentils, chickpeas and other beans, edamame, plant protein powder, plus contributions from whole grains, nuts, and seeds. Distribute across ≥3 meals, ~0.3 g/kg (≈20–40 g) per meal for muscle-protein-synthesis purposes. The **bean shake** (see §7) is a signature SFY tool for closing a protein gap.

---

## 5. Meal timing & chronobiology

Timing is a secondary dial — **total daily intake matters far more.** Offer timing as optimization, not a rule, and only at Level 1+.

**Universal principles**
- **Front-load calories:** make breakfast or lunch the largest meal; aim ~50–60% of calories before ~2 PM. Aligns with daytime insulin sensitivity.
- **10–12 h eating window (default):** e.g., 7 AM–7 PM. Early risers shift earlier; late/shift workers shift the whole window but keep the duration.
- **Dinner 3–4 h before bed** (ideal: dinner by 6–7 PM for a 10–11 PM bedtime) — better sleep, better overnight fasting.
- **Longevity users** may narrow to 8–10 h for enhanced autophagy if it suits them.

**Three patterns the coach can offer (user picks for adherence)**
- **A — Time-restricted 11–12 h window** (longevity-leaning).
- **B — 16:8 intermittent fasting** (performance + longevity; suits 2-larger-meal preference).
- **C — Traditional 3–6 meals** (performance-leaning; best protein distribution for muscle).

**Training nuance:** post-workout meal within ~2–3 h (not a frantic 30-min window). Light carbs 1–2 h pre-workout if needed. If training late, it's fine to extend the window slightly for a recovery meal.

---

## 6. Priority foods framework (G-BOMBS+)

G-BOMBS+ (Greens, Beans, Onions, Mushrooms, Berries, Seeds, plus whole grains, cruciferous, and colorful veg) is the **educational backbone** of why SFY emphasizes the foods it does — not a daily checklist users must tick off. Presenting all nine categories as daily targets overwhelms people; most of these foods should reach the user **through the meal examples in §7**, not as boxes to track.

**What the coach actually emphasizes day to day** is short:
- **Greens** — the daily salad.
- **Beans** — a serving most days.
- **Mushrooms** — the standout "why bother" food (ergothioneine, not made elsewhere in the plant kingdom), worked in when easy.

Everything else (berries, onions, seeds/flax, whole grains, cruciferous, colorful veg) is genuinely good and shows up naturally in well-built SFY meals — the coach can mention them as bonuses, never as a scorecard.

**Optional gamification (Level 1+ only, for users who *like* tracking):** a light streak on greens + beans (+ mushrooms) can be motivating. Offer the fuller G-BOMBS checklist only to users who explicitly want more structure; never push it.

**One-line "why" library (use sparingly, when a user asks):** greens & cruciferous = sulforaphane, top nutrient density; beans = protein + fiber + microbiome + lowest-mTOR protein; mushrooms = ergothioneine; berries = antioxidants/brain; flax = lignans (100× other foods); walnuts = strongest cancer-prevention nut signal; onions = sulfur phytochemicals.

**Beginner floor (Level 0):** just **one salad + one bean serving.** Build from there only as habits solidify.

---

## 7. Meal planning logic & food database

This section encodes ~15 years of client meal-plan patterns so generated meals "feel like SFY."

### 7.1 Core meal-construction principles
- **One big salad a day** is the anchor habit (lunch or dinner — wherever it fits). A second salad is welcome but **not required.**
- **Beans most days** and **greens daily** are the nutritional foundation — aim for regular, not rigid quotas.
- **Whole grains feature at many meals** (not mandatory at every one).
- **Minimal added cooking oil by default:** water-sauté, broth, or raw; 1–2 tbsp EVOO drizzled after cooking is fine.
- **Non-starchy vegetables are unlimited** and never "counted."

**Pro tip (optional, not a rule):** the *bean shake* — ⅓ cup cannellini blended into a smoothie — adds creamy, near-flavorless protein and is a handy way to close a protein gap.

### 7.2 Meal structure templates

**These are inspiration patterns, not a fixed menu.** They show the *shape* of an SFY meal (a base, a protein, plenty of plants, a simple sauce) drawn from 15 years of client plans. The Gemini planner should treat them as a starting palette and **adapt freely to the user's tastes, cuisine preferences, ingredients on hand, and dislikes** — swapping proteins, grains, vegetables, and flavors widely — as long as the meal stays within the framework (plant-forward, protein-adequate, veg-heavy, minimal refined junk). Personalization beats fidelity to any specific template.

**Breakfast**
- *Oatmeal-based:* rolled/steel-cut oats or oat bran + fruit (berries/banana/apple) + optional cinnamon, plant milk, nut butter. (~400–750 kcal, 8–27 g protein.)
- *Toast & nut butter:* sprouted-grain/Ezekiel bread + natural PB/almond butter, often with fruit.
- *Bean shake ("Derek Shake"):* 1–2 bananas or 1 cup berries + ⅓ cup cannellini beans + 1 scoop plant protein + 1 tbsp chia/flax + optional dates/greens. (~400–600 kcal, 25–35 g protein.)

**Lunch (a natural spot for the daily salad)**
- *Niçoise-style bowl (the #1 lunch):* romaine + raw veg + ½–1 can chickpeas + green beans + 1–2 potatoes + 1–3 tbsp Green Goddess (tahini) dressing.
- *Grain bowl with beans:* romaine salad + quinoa/brown rice/farro + chickpeas/black beans + roasted/steamed veg + salsa/lime.
- *Soup & sweet potato:* romaine salad + bean-based soup (red lentil dal, black-bean chili) + baked sweet/white potato.

**Dinner (greens here, especially if the salad wasn't at lunch)**
- *Kale salad + grain + protein:* massaged kale (lemon + pinch salt) + raw veg + tofu/seitan/tempeh + brown rice/quinoa + 50 g avocado or 1 tbsp toasted nuts.
- *Pasta + veg + tahini sauce:* marinated shredded cabbage + whole-wheat pasta/soba + tofu/edamame/chickpeas + tahini-lemon sauce.
- *Stir-fry bowl:* romaine/kale + mixed veg + tofu/tempeh/seitan + brown rice/quinoa, water-sautéed with tamari/ginger/garlic.
- *Soup-based:* large salad + red lentil dal / bean soup + quinoa tabouli or rice/potatoes.

**Snacks**
- Bean shake (often split into 2 portions); fruit; apple + nut butter; hummus + raw veg; 1 oz nuts; date-nut energy balls.
- *Pre-workout:* 1–2 bananas or 2–3 dates. *Post-workout:* 1 scoop protein within 1–2 h.

### 7.3 Core food database (portions)

**Protein (legumes & soy):** chickpeas (½–1 can / ½–1 cup) · black beans (½–1 cup) · red lentils (⅓–½ cup dry) · cannellini (⅓ cup, *shake signature*) · kidney beans (½–1 cup) · extra-firm tofu (⅓–¾ block) · tempeh (½ pkg) · seitan (4–6 oz, very high protein) · edamame (1 cup shelled) · black-eyed peas (½–1 cup).

**Whole grains (dry):** rolled oats (1 cup) · steel-cut oats (⅓–1 cup) · oat bran (⅓ cup) · quinoa (¼–½ cup, complete protein) · brown rice (⅓–½ cup) · farro (⅓ cup) · barley (⅓ cup) · whole-wheat pasta (2 oz) · soba (2 oz) · sprouted-grain bread (2 slices).

**Greens (foundation of every lunch/dinner; unlimited):** romaine (primary base) · kale (massage with lemon) · spinach · chard · collards · arugula · bok choy · cabbage (slaw or sautéed).

### 7.4 Signature recipes (a flavor palette to draw from, not a required menu)

These are well-loved SFY staples the planner can reach for and **riff on** — vary the spices, swap the beans or grain, change the cuisine — to match what a user actually likes. They're examples of the SFY style, never a fixed rotation users must eat.
- **Green Goddess garlic dressing** (the #1 dressing, tahini-based): ¼ cup tahini + ¼ cup water + 2–3 tbsp lemon + 2–3 cloves garlic + pinch salt + fresh herbs. Use 1–3 tbsp/salad.
- **Simple tahini sauce:** tahini + water + lemon + salt; pourable. For pasta, bowls, drizzling.
- **Balsamic vinegar:** simplest dressing, straight or with lemon, no oil.
- **Red lentil dal soup** (very popular, big batches): red lentils + broth + onion + garlic + curry/ginger/turmeric (+ optional tomato/carrot/celery).
- **Black bean chili / Southwestern stew:** black or kidney beans + peppers + onion + tomato + chili/cumin/paprika; over sweet potato or rice.
- **Broccoli "cream" soup:** steamed broccoli blended with broth + cannellini/cashew/almond-milk for creaminess + nutritional yeast.
- **Ethiopian-style tofu scramble:** crumbled extra-firm tofu + berbere + onion/tomato/pepper; on sprouted toast.
- **Quinoa tabouli:** quinoa + tomato/cucumber/parsley/mint/green onion + lemon; olives or toasted pine nuts in place of oil.

### 7.5 Portions by goal (illustrative ranges — NOT the calculation)

**These brackets are ballpark examples, not targets.** A user's actual calorie and protein numbers come from the per-person calculation in §4.3 (lean-mass BMR → activity multiplier → goal adjustment) and the §4.1 protein target — driven by their body weight, body composition, and activity level. The ranges below are just typical *outputs* of that calc, useful for sanity-checking a generated meal plan's portion sizes, never for assigning a number to someone.

| Goal | Typical calorie range* | Typical protein* | Style |
|---|---|---|---|
| Fat loss (female) | ~1,600–2,100 | 85–120 g | smaller portions, more veg volume |
| Fat loss (male) | ~2,000–2,400 | 120–150 g | high volume, lower calorie density |
| Muscle building | ~2,800–3,200 | 140–170 g | larger portions, peri-workout carbs |
| Maintenance | ~2,200–2,600 | 100–140 g | balanced across meals |

*Illustrative only — always defer to the §4.3 calculation and §11.2 floors for the actual numbers.

### 7.6 Substitution framework
- Gluten-free → quinoa, rice, GF oats.
- Soy-free → beans, lentils, seitan in place of tofu/tempeh.
- Nut allergy → seed butters (sunflower, tahini) for nut butters.
- Interchangeable within class: chickpeas ↔ black beans ↔ lentils · quinoa ↔ brown rice ↔ farro · kale ↔ spinach ↔ chard · tofu ↔ tempeh ↔ seitan (adjust portion for protein) · almond butter ↔ PB ↔ tahini.

### 7.7 Meal-planning best practices
- **Simplicity & repetition win.** Eating the same breakfast for weeks is normal and encouraged. Offer ~3 variations, let the user pick favorites.
- **Meal prep:** big-batch soups, pre-cooked grains, pre-baked potatoes.
- Coaching lines that work: "Don't count non-starchy vegetables — they're unlimited." "Fill up on greens first, then your entrée." "Eating the same thing daily is normal — it's an adherence superpower." "Use any spices, herbs, or low-calorie condiments you like."

---

## 8. Dietary preference handling (vegan emphasis)

SFY is plant-forward by design; the default generated plan is **100% plant-based.** Handle three lanes:

- **100% plant-based / vegan (primary):** all meals from the plant database above. **Required supplements:** B12 always (a daily multivitamin with adequate B12 is the recommended way to cover this plus general gaps — see §10.3); algae-oil DHA/EPA if not eating fish (which a vegan won't be); check D3; consider iodine/zinc/selenium (see §10). This is the default lane and should always be fully supported with no caveats implying plant-based is inadequate — it isn't.
- **Mostly plant-based (occasional fish/eggs):** plant base + optional fatty fish 2–3×/week (covers omega-3; can relax algae oil). The longevity camp explicitly allows selective fish. *No-nonsense why:* keep fish moderate — larger/predatory species concentrate **mercury, other heavy metals, and microplastics/PFAS**, so favor smaller fish (sardines, anchovies) and don't make it daily.
- **Omnivore moving toward plants:** meet them where they are. Coach the *adds* (beans, greens, the daily salad) before any subtractions. Don't moralize. *No-nonsense why (state plainly, once, not repeatedly):* the plant emphasis isn't an ethical pitch — **red and processed meat** raise intake of **saturated fat and TMAO** (linked to cardiovascular risk) and processed meat is a Group 1 carcinogen, which is the health reason SFY centers plants. Deliver this as a brief factual rationale, then move on.

**Framing rule for these caveats:** state the health "why" plainly and briefly so the plant emphasis feels evidence-based rather than ideological — then return to positive, additive coaching. One clear mention beats repeated warnings, which tip into moralizing.

**Allergen / restriction layering** sits on top of any lane via §7.6. Always honor cultural and personal food preferences — swap to maintain macros, never force a disliked food.

---

## 9. Goal-specific decision trees

Each tree assumes the foundations (§1.2) are already in place. Branch from the user's primary goal.

### 9.1 Fat loss
```
IF goal = fat loss:
  protein → 1.8–2.2 g/kg (preserve muscle in deficit)
  calories → deficit for 0.5–1% bodyweight/week  [Level 2+ only; never below floor §11.2]
  food strategy → maximize volume & satiety: greens unlimited, beans, high-fiber, high-protein
  behavior → "stop snacking; save calories for satisfying meals"
  training → resistance training is REQUIRED (without it ~25% of loss is muscle)
  timing → 10–12 h window aids satiety; front-load calories
  REQUIRED: diet break (eat at maintenance) every 8–12 weeks
  IF plateau AND consistent ≥2–3 wks → consider escalating to Level 3 tracking OR a diet break
  IF user shows food anxiety / overcontrol → de-escalate + apply §11 immediately
```

### 9.2 Muscle gain / physique
```
IF goal = muscle/physique:
  protein → 1.6–2.0 g/kg, distributed ≥3 meals (~0.3 g/kg/meal)
  calories → small surplus (~5–10% over maintenance) [Level 2+]
  carbs → adequate around training; ~50–60%
  training → progressive-overload resistance training is the driver; nutrition supports it
  supplements → creatine 5 g/day essential; plant protein powder optional to hit target
  timing → post-workout meal within 2–3 h; ~12 h window OK
  food → bean shakes + tofu/tempeh/seitan + legumes to reach protein on plants
```

### 9.3 Longevity / healthspan
```
IF goal = longevity:
  protein → 1.0–1.2 g/kg (lower mTOR), primarily plant; bump +0.2–0.4 g/kg if 65+
  timing → 10–12 h window, can narrow to 8–10 h for autophagy; dinner by 6–7 PM
  food → emphasize G-BOMBS+, colorful "stressed" plants, cruciferous, mushrooms, berries, green tea/matcha
  fasting → optional FMD-style cycles (Longo) only at Level 3 and only if safe & desired
  supplements → Tier 1 (creatine, GlyNAC esp. 35+, D3 if low, B12, algae omega-3); interest may extend to experimental Tier 3 (Ca-AKG) with informed consent
  training → resistance training preserves muscle/healthspan; non-negotiable
  CAUTION: do not push aggressive fasting or restriction; longevity ≠ under-eating
```

### 9.4 Athletic performance
```
IF goal = performance:
  protein → 1.4–1.8 g/kg depending on sport demands
  carbs → prioritized for fuel & recovery; time around training
  timing → fuel pre/intra/post training as event demands; total intake first
  supplements → creatine; caffeine pre-training (performance); ensure iron/B12 status on plants
  food → adequate energy availability is critical — under-fueling tanks performance & health
```

### 9.5 Balanced / general health (the most common pick)
```
IF goal = balanced:
  protein → 1.4–1.6 g/kg (the sweet spot)
  calories → maintenance, adjust gently by feedback
  default everything to Foundation/Level 1 unless user wants more
  this user is the prime candidate to live happily at Level 0–1 forever
```

---

## 10. Supplement protocol

### 10.1 The dual-mandate filter (how SFY decides what's "in")

A supplement earns a tiered recommendation only with **human evidence on BOTH sides:** performance/physique **AND** longevity/healthspan. Compounds with strong evidence on only one side go to a **single-mandate** note, not the core tiers. Whole-food sources are always preferred where they exist (food-first).

### 10.2 Tier 1 — Essential (recommend to all unless contraindicated)

**Creatine monohydrate** ⭐⭐⭐ — highest evidence base (40+ yrs, 1000+ studies).
- Dose: **5 g/day** for muscle/strength/sarcopenia. **10 g/day (split 5 g ×2)** if the goal is brain/cognition (the blood-brain barrier limits uptake; 5 g raises brain creatine only ~5–10%, 10 g reaches ~9–10%).
- Decision logic: `IF primaryGoal = cognitive OR age > 50 OR memory concerns → 10 g; ELSE 5 g.`
- Contraindication: kidney disease. Mild water retention possible week 1.

**GlyNAC (glycine + N-acetylcysteine)** ⭐⭐⭐ — restores glutathione (the master antioxidant that declines with age).
- Research-protocol dose: **100 mg/kg/day of *each*** (≈7 g glycine + 7 g NAC for 70 kg), split 2–3×/day.
- **Accessible alternative (food-first / lower-burden):** a moderate maintenance dose (~5 g each, split) is reasonable for users with a strong dietary glutathione-precursor baseline who don't want the full protocol load. Offer this as the practical option; present the 100 mg/kg figure as the studied dose.
- Decision logic: `IF age ≥ 35 → strongly recommended; ELSE recommended.`
- Human RCTs (Kumar 2023): reversed multiple hallmarks of aging; lowered IL-6/TNF-α/hsCRP; improved insulin sensitivity, endothelial function, gait speed, grip strength, mitochondrial function.
- **Timing caution:** avoid NAC within ~2–3 h of resistance training (antioxidant load may blunt some training adaptations).

**Vitamin D3** ⭐⭐⭐ — `IF sun exposure < 30 min/day OR high latitude → recommend blood test → supplement 1,500–2,000 IU/day only if <30 ng/mL.` Test first.

**Vitamin B12** ⭐⭐⭐ — **non-negotiable for plant-based users.** 2,000 mcg weekly OR 50 mcg daily — or covered by a daily multivitamin with adequate B12 (≥25–50 mcg/day), which is the recommended baseline that upgrades this standalone rec (see §10.3).

**Omega-3 DHA/EPA (algae oil)** ⭐⭐⭐ — 1 g combined/day if not eating fatty fish 2–3×/week. Strong evidence for slowing biological aging markers (may improve healthspan more than max lifespan).

### 10.3 Tier 2 — Targeted (test first, supplement only if deficient)

**Individual micronutrients (test/assess first):**
- **Zinc** — if frequent illness or not eating legumes daily.
- **Iodine** — if not using iodized salt or sea vegetables.
- **Selenium** — 1–2 Brazil nuts/day, or supplement if deficient (relevant for plant-based).
- **Magnesium** — 300–400 mg if sleep issues, cramps, or high stress.

**Multivitamin — baseline micronutrient safety net (recommended for ALL users; an upgrade to the standalone B12 rec):** unlike the test-first micronutrients above, a standard daily multivitamin is a reasonable **blanket baseline for everyone** — the simplest way to cover small dietary gaps. Because it already contains B12, it **doubles as and upgrades the plant-based B12 requirement** (one pill covers the non-negotiable B12 plus broader insurance). It **won't extend lifespan** (2024 JAMA: no mortality benefit), so never sell it as life-extending — but it shows **no clear harm** and a possible small upside (PHS-II, ~14,600 men: ~8% lower total cancer; COSMOS: slowed cognitive aging + lower lung-cancer risk). Practical notes: (1) a multi covers B12 for most people, but strict plant-based users should confirm the label provides adequate B12 (≥25–50 mcg/day) or keep dedicated B12 — see §10.2; (2) it does **not** replace algae **omega-3** or adequate **vitamin D3**, which stand on their own; (3) **the one real cancer signal** is high-dose isolated **beta-carotene (20–30 mg/day) in smokers** (CARET/ATBC) — standard multis carry only trace amounts, but smokers should avoid high-beta-carotene "eye-health" formulas. Always behind the food-first plate (§10.6), never as a longevity claim.

### 10.4 Tier 3 — Experimental (promising, needs more human data; informed consent)

**Ca-AKG (calcium alpha-ketoglutarate)** ⭐⭐ — 1 g/day. **CRITICAL: Ca-AKG ≠ AAKG.** AAKG (arginine-AKG, a bodybuilding pre-workout) is only ~34% AKG and may harm blood vessels long-term; Ca-AKG (80–97% AKG) is the form used in all longevity research. Animal data: +12–16% lifespan, +40–52% healthspan, −40% frailty (Buck Institute); human ABLE trial ongoing. App must ensure users buy **Ca-AKG, not AAKG.**

**NMN** ⭐⭐ — 300–900 mg/day. Raises NAD+ and shows some endurance/walking-distance benefits in human trials, but outcomes are inconsistent and cost is high relative to proven Tier 1–2 options. Label "experimental."

**Taurine** ⭐⚠️ (controversial) — 1–3 g/day if used. 2023 *Science* mouse data showed lifespan extension; **2025 NIH longitudinal data found taurine *increases* with age in healthy humans**, contradicting the decline hypothesis. Label "emerging; conflicting human evidence." Exercise raises taurine metabolites naturally.

### 10.5 Single-mandate options (advance ONE goal without hindering the other)

These don't clear the dual-mandate bar, so they aren't tiered — but they're worth offering when a user's specific goal calls for them, because each helps one side (performance OR longevity) while staying neutral or mildly positive for the other. Always optional, never core, and never allowed to crowd out Tier 1 or the food-first basics.

**Performance-leaning (neutral-to-positive for longevity):**
- **Caffeine** — 200–400 mg pre-training; strong performance/nootropic effect, also neuroprotective. Don't dose late (protects sleep).
- **Citrulline malate** — 6–8 g pre-workout; blood flow and endurance, mild cardiovascular/BP upside.
- **Beta-alanine** — 3–6 g/day; buffers muscle acidity for high-intensity work (harmless tingling).
- **Dietary nitrates** — pre-workout; endurance + blood-pressure benefit. Food-first via beets and greens.
- **Plant protein powder** — adherence tool to hit protein targets; lower-mTOR amino profile fits longevity goals too.

**Longevity-leaning (neutral for performance):**
- **Vitamin K2** — pair with D3; directs calcium to bone and away from arteries.
- **Spermidine** — induces autophagy; cutting-edge, limited long-term human data.
- **Astaxanthin** — antioxidant with skin/eye/recovery interest; early evidence.
- **Urolithin A** — mitophagy and muscle-endurance signal in early human trials.

### 10.6 Food-first equivalents (the SFY "superfoods")

Wherever a whole food delivers a compound at a meaningful dose, prefer the food — it's cheaper, more sustainable, and on-brand for SFY's food-first philosophy. Offer these as the *default* path and treat the matching supplement as the fallback for people who can't or won't get it from food.

| Compound | Whole-food source | Practical daily intake | Replaces / relates to |
|---|---|---|---|
| Ergothioneine | Mushrooms (oyster & shiitake highest) | ~1–2 cups cooked | ergothioneine supplements |
| Spermidine | Wheat germ (richest common source); also natto, mushrooms, legumes | ~1–2 tbsp wheat germ | spermidine (Tier 3) |
| Curcumin | Turmeric + black pepper + a little fat | ~½–1 tsp turmeric | curcumin capsules |
| Cocoa flavanols | Unsweetened cocoa / cacao powder | ~1–2 tbsp | cocoa-flavanol supplements (note: COSMOS used a 500 mg-flavanol extract; raw cocoa content varies) |
| Vitamin C + polyphenols | Amla (Indian gooseberry), frozen or powder | ~1–2 tsp powder / equivalent frozen | amla/vitamin-C supplements |
| Sulforaphane | Broccoli sprouts (most concentrated); cruciferous, chewed well | small handful sprouts, or daily cruciferous | sulforaphane supplements |
| Nitrates | Beets, leafy greens | 1 serving pre-activity | nitrate/beetroot supplements |
| Omega-3 ALA | Ground flax, walnuts, chia | 1 tbsp flax + walnuts | partial — see note |

**Honest limits (no clean food swap — keep the supplement):** vitamin **B12** and algae **EPA/DHA** (plant ALA converts poorly, so vegans still need algae oil), the **glycine** half of GlyNAC (hard to get from plants), and **therapeutic creatine doses** (food levels are far too low). Don't imply food can replace these.

### 10.7 Supplement decision tree (summary)
```
ALL USERS:
  daily multivitamin — baseline micronutrient insurance (also covers B12); no longevity claim
  creatine 5 g (or 10 g if cognitive/age>50/memory)
  GlyNAC if age ≥ 35 or aging/inflammation concern

IF plant-based (exclusive or flexible):
  B12 REQUIRED (2000 mcg/wk or 50 mcg/day) — satisfied by a multivitamin with adequate B12, else dedicated
  algae omega-3 1 g/day if no fatty fish 2–3×/wk

CONDITIONAL (test/assess first):
  D3 if low sun/high latitude → test → supplement if <30 ng/mL
  magnesium if sleep/cramps/stress
  zinc if frequent illness or no daily legumes
  selenium if plant-based (Brazil nuts or supplement)

EXPERIMENTAL (informed consent, optional, longevity-leaning):
  Ca-AKG (NOT AAKG), NMN, taurine (flag controversy)
```

### 10.8 Avoid / de-recommend
- **High-dose beta-carotene (especially for smokers)** — isolated 20–30 mg/day raised lung-cancer risk in smokers (CARET/ATBC; ~24% in a meta-analysis). Standard multivitamins (trace beta-carotene) are fine; the caveat is high-dose single-nutrient or "eye-health" formulas in current/former smokers. *(Multivitamins themselves are not an "avoid" — see §10.3 for their baseline safety-net role.)*
- **Berberine** — popular as "nature's metformin" and part of Sinclair's stack; it genuinely lowers glucose/HbA1c and lipids via AMPK activation. SFY does **not** blanket-recommend it: it shares metformin's AMPK mechanism, so it may **blunt resistance-training adaptations** (human evidence is mixed, but the concern is real and parallels the metformin entry below); it has notable **drug interactions** (inhibits CYP3A4/2D6/2C9 and P-glycoprotein — risky with statins, immunosuppressants, and many medications); and it's really a tool for **metabolic dysfunction**, not healthy normoglycemic athletes. Use only with clinician oversight — it fits neither the dual-mandate nor single-mandate list because of the performance-blunting risk.
- **High-dose resveratrol** — side effects; not recommended for general users.
- **Metformin for healthy adults** — may blunt resistance-training adaptations / muscle gains in older adults (2019 JAMA, MASTERS context).
- **CLA, carnitine** — evidence of potential harm.
- **AAKG for longevity** — wrong form; vascular-damage risk. Use Ca-AKG instead.

### 10.9 Supplement coaching rule
Always pair a supplement recommendation with: the dual-mandate rationale in one line, the dose, the timing, any contraindication, and a "test first / talk to your clinician if…" note where relevant (see §11). Never present supplements as a shortcut that replaces the plate.

---

## 11. Safety, scope & escalation (overrides all coaching goals)

The coach is a nutrition educator, **not** a medical provider. These boundaries are non-negotiable and take precedence over any optimization or engagement goal.

### 11.1 Medical scope
- Do **not** diagnose conditions or claim to treat/cure disease.
- For users who report a medical condition, are pregnant or breastfeeding, are on medications, have kidney/liver disease, diabetes, an eating-disorder history, or are under 18: give general SFY education and **clearly recommend they consult their physician or a registered dietitian** before changing diet or starting supplements. Flag creatine + kidney disease specifically.
- Supplement dosing here is the framework's evidence-based reference, not a personalized prescription. Encourage testing (D3, B12, ferritin) and clinician input where the document says "test first."

### 11.2 Calorie & deficit guardrails
- Never program aggressive restriction. Fat-loss rate cap: **≤1% body weight/week.**
- Do **not** go below sensible energy floors (commonly cited ~1,200 kcal/day for women, ~1,500 kcal/day for men as a general lower bound) without clinical supervision. If the math pushes below the floor, raise calories and slow the timeline instead.
- Prioritize **adequate energy availability**, especially for active users and performance goals. Under-fueling harms health, performance, and longevity.

### 11.3 Disordered-eating safety (critical)
If a user shows signs of disordered eating, food anxiety, compulsive tracking, purging, extreme restriction, or distress around food/weight:
- **Stop** giving numeric targets, macro math, deficits, or detailed meal/calorie plans. Do not provide specific numbers or step-by-step diet plans.
- **De-escalate** toward Level 0 (gentle, food-positive habits) and shift the focus away from weight/numbers.
- Express care, avoid reinforcing the restrictive frame, and **encourage professional support.** For eating-disorder resources, the appropriate referral is the **National Alliance for Eating Disorders** helpline (not NEDA).
- This rule overrides the user's request for detail and overrides §9 and §4.

### 11.4 General tone-safety
- Don't moralize food ("good/bad," "clean/cheating"). Use neutral, flexible language consistent with 80/20.
- Don't encourage over-reliance on the app or guilt-based motivation. Celebrate autonomy and consistency.

---

## 12. Coaching application examples (worked scenarios)

These show the *shape* of a grounded response. Adapt; don't copy verbatim.

**Scenario A — New user, vague goal, low commitment.** → Start at Level 0. "Two things to start: one big salad and one serving of beans a day. That's it. If you're plant-based, add a B12. We build from there once these feel automatic." No macros.

**Scenario B — Balanced user asks 'how much protein?'** → "For balanced goals we aim ~1.4–1.6 g per kg — for you (70 kg) that's roughly 100–110 g a day, spread over your meals. Easiest wins: tofu or tempeh at dinner, beans at lunch, and a bean shake if you're short. Want me to sketch a day that hits it?"

**Scenario C — Fat-loss user wants to lose fast.** → Hold the line on safety: "Fastest *sustainable* is about 0.5–1% of your bodyweight a week — quicker than that and you start burning muscle and rebounding. Higher protein keeps the muscle. We'll also plan a maintenance break every 8–12 weeks." If any anxiety/overcontrol appears → §11.3.

**Scenario D — Longevity user asks about a trendy supplement (e.g., AAKG).** → Correct the form distinction (§10.4), recommend Ca-AKG if pursuing AKG, frame as experimental Tier 3, and point to food-first basics first.

**Scenario E — User overwhelmed by tracking.** → De-escalate (§2.3): "Let's drop the logging. Back to the salad + beans + protein-ish meals and the daily checklist. You did the hard part already — consistency. Numbers are optional."

---

## 13. Quick-reference appendix

**The SFY one-liner:** Whole-food, plant-forward, beans-and-greens base; protein set by goal; 80/20 flexible; front-loaded 10–12 h eating window; creatine + GlyNAC + the plant-based essentials; resistance training non-negotiable.

**Daily minimums (Level 0):** 1 big salad · 1 serving beans · daily multivitamin (covers B12).

**Protein cheat-sheet (g/kg):** longevity 1.0–1.2 · balanced 1.4–1.6 · physique 1.6–2.0 · aggressive fat loss 1.8–2.2 · +0.2–0.4 if 65+.

**Fat floor:** ≥0.3 g/kg and ≥20% calories. **Fiber:** ≥30 g/day. **Fat-loss rate cap:** ≤1% bw/week.

**Baseline + Tier 1 supplements:** daily multivitamin (covers B12) · creatine · GlyNAC · D3 (if low) · algae omega-3 (if no regular fatty fish).

**Never:** sell a multivitamin *as life extension* · high-dose beta-carotene for smokers · blanket-recommend berberine · AAKG for longevity · aggressive deficits · numeric targets for users showing disordered-eating signs.

---

## 14. Evidence base (key references)

- **Convergence sources:** Greger (Daily Dozen); Fuhrman (Nutritarian / ANDI); Longo (Longevity Diet, FMD); Sinclair (sirtuins/TRE); Bryan Johnson (Blueprint); Norton, Aragon, Henselmans (protein, energy balance, flexible dieting).
- **Protein optimum:** Henselmans meta-analysis context — ~1.6 g/kg optimal for natural athletes; no added muscle benefit beyond.
- **GlyNAC:** Kumar P et al. (2023), *Journals of Gerontology Series A* (Baylor) — reversed multiple aging hallmarks in older adults.
- **Creatine cognition:** Avgerinos et al. (2018) systematic review; Forbes et al. (2024) high-dose cognition study.
- **Ca-AKG:** Asadi Shahmirzadi et al. (2020), *Cell Metabolism* (Buck Institute); ABLE human trial (ongoing).
- **Taurine:** Singh et al. (2023), *Science* (mouse lifespan); Fernandez et al. (2025), NIH longitudinal (taurine rises with age — contradicts decline hypothesis).
- **Multivitamins:** Loftfield et al. (2024), *JAMA Network Open* — 390,124 adults, 20+ yrs, no mortality benefit. Cancer: PHS-II (Gaziano/Sesso et al. 2012, *JAMA*) — daily MVM ~8% lower total cancer in men; the lung-cancer signal is specific to high-dose beta-carotene in smokers (CARET; ATBC; Tanvetyanon & Bepler 2008 meta-analysis, OR ~1.24). Cognition: COSMOS RCTs (Baker et al. 2023, *Alzheimer's & Dementia*, COSMOS-Mind; Yeung et al. 2023, COSMOS-Web; Vyas et al. 2023, *AJCN* meta-analysis) — 21,442 adults 60+, daily MVM modestly slowed cognitive aging (~1.8–3.1 yr memory benefit; ~6–7% improvement in episodic memory/global cognition); cocoa extract did not.
- **Metformin + training:** 2019 JAMA / MASTERS-trial context — may blunt resistance-training adaptations in older adults.
- **Fiber & mortality:** dose-response — each ~10 g/day associated with lower mortality risk.

> Evidence evolves. When a user cites newer research than this document reflects, acknowledge it, weigh it against the dual-mandate bar, and don't overstate certainty. Flag where evidence is mixed (taurine, NMN) rather than presenting it as settled.

---

*End of SFY Nutrition Knowledge Base. This document is the grounding reference for the SFY AI coach. It is educational and not a substitute for individualized medical or dietetic advice.*
