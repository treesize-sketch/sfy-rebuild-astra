# High-Rep PR Spectrum — Implementation Spec
## STRONGER. FASTER. YOUNGER. Product Dev Handoff

### Overview

The PR system should track and suggest PRs across the FULL rep spectrum (3RM through 20RM+), not just heavy/moderate ranges. High-rep PR work provides unique hypertrophy stimulus, muscular endurance, and mental toughness benefits that low-rep work cannot replicate. However, high-rep PRs generate meaningful fatigue, so placement must respect the periodization's recovery architecture.

---

### The Rule: Rep Range Windows Map to Weekly Phases

| Week Phase | Intensity | Natural Rep Window | PR Ranges to Surface |
|---|---|---|---|
| Week 1 (Deload/Intro) | 60% | 10-15 prescribed | 15RM, 20RM — **LOW FATIGUE exercises only** |
| Week 2 (Build) | 75-80% | 6-10 prescribed | 8RM, 10RM, 12RM |
| Week 3 (Peak) | 85-90% | 4-6 prescribed | 4RM, 6RM |
| Week 4 (Max) | 3RM testing | 3 prescribed | 3RM (primary), bonus PRs at 6-8RM |
| Saturday Volume Sessions (any week) | Varies | 10-15 prescribed | 12RM, 15RM |

---

### Week 1 High-Rep PR Guardrails

**The Problem:** Week 1 is a deload/introduction week. Its primary purpose is recovery from the previous block's peak weeks and safe introduction to new movement patterns. High-rep PRs are metabolically taxing and can generate significant muscle damage — a 20-rep squat set is brutally hard even at moderate load. Unrestrained high-rep PR chasing in Week 1 would negate recovery benefits.

**The Solution:** Gate Week 1 high-rep PRs by fatigue coefficient.

#### Week 1 Eligible (fatigue_coefficient: 'low')
These exercises can safely host 15RM or 20RM attempts in Week 1 without compromising recovery:
- Hip Thrust (barbell or single-leg)
- Back Extension
- Leg Extension
- Leg Curl
- Calf Raise (single or bilateral)
- All isolation arm work (curls, tricep extensions, pushdowns)
- Lateral Raise
- Face Pull / Band Pull-Apart
- Cable Glute Kickback

#### Week 1 NEVER Eligible (fatigue_coefficient: 'high' or 'very_high')
These exercises should NEVER have high-rep PR attempts in Week 1:
- Any squat variation (back squat, front squat, goblet squat)
- Any deadlift variation (conventional, sumo, RDL)
- Bulgarian Split Squat
- Walking Lunge
- Barbell Row
- Any overhead press variation

#### Week 1 Borderline — Use Sparingly (fatigue_coefficient: 'moderate')
Cap at ONE high-rep PR attempt per Week 1 session from this group:
- Bench Press (only if not the block's emphasis lift)
- Dumbbell Bench Press
- Lat Pulldown
- Goblet Squat (lowest fatigue of squat family, but still a squat)

#### Week 1 Volume Cap
- **Maximum 1-2 high-rep PR attempts per Week 1 workout**
- **Maximum 3-4 high-rep PR attempts across the entire Week 1**
- Never on the FIRST exercise after power work (that slot is for learning the new emphasis pattern)
- Best placed on the LAST 1-2 exercises of the session as a "finisher challenge"

---

### Saturday Volume Session High-Rep PRs (Weeks 2-3)

Saturday sessions already program higher rep ranges (10-15) with lower overall intensity. These are natural homes for high-rep PRs without the Week 1 recovery concern:

- Banded exercises: NEVER PR tracked (band tension is inconsistent)
- Single-leg hip thrust: 12RM or 15RM — great candidate
- Bulgarian Split Squat: 10RM max (higher reps + balance = form breakdown)
- Back Extension: 15RM or 20RM — excellent candidate
- Calf Raise: 15RM or 20RM — excellent candidate
- Goblet Squat: 12RM or 15RM — moderate candidate

---

### Implementation Logic for PR Suggestion Algorithm

```
function shouldSuggestHighRepPR(exercise, currentWeek, sessionType):
  
  // Never suggest high-rep PRs for these
  if exercise.pr_tracked === false: return false
  if exercise.accommodating_resistance: return false
  if exercise.movement_pattern === 'horizontal_pull': return false  // rows: form gives out first
  
  // Week 1: only low-fatigue exercises
  if currentWeek === 1:
    if exercise.fatigue_coefficient === 'low':
      return { eligible: true, rep_targets: [15, 20] }
    if exercise.fatigue_coefficient === 'moderate':
      return { eligible: true, rep_targets: [12, 15], cap: 'one_per_session' }
    return false
  
  // Weeks 2-3 Saturday volume sessions
  if sessionType === 'lower_2' || sessionType === 'volume':
    if exercise.fatigue_coefficient !== 'very_high':
      return { eligible: true, rep_targets: [12, 15] }
  
  // Weeks 2-3 main sessions: stick to moderate rep ranges
  if currentWeek === 2:
    return { eligible: true, rep_targets: [10, 12] }
  
  if currentWeek === 3:
    return { eligible: true, rep_targets: [4, 6] }
  
  // Week 4: heavy PRs + bonus sets (existing logic)
  if currentWeek === 4:
    return { eligible: true, rep_targets: [3, 6, 8] }
```

---

### Example: Block 3 High-Rep PR Opportunities

**Week 9 (Deload) — placed judiciously:**
- Thursday: Hip Thrust 4x12 @ 60% → last set could be 15RM attempt (low fatigue)
- Saturday: Back Extension 3x15 → last set could be 20RM attempt (low fatigue)
- Saturday: Standing Calf Raise 3x15 → last set could be 20RM attempt (low fatigue)
- That's 3 high-rep PR opportunities in Week 1. Enough to stay engaged, not enough to compromise recovery.

**Week 10 Saturday (Volume Session):**
- Single-Leg Hip Thrust: could track 12RM
- Bulgarian Split Squat: could track 10RM (not higher — balance limits form)
- Single-Leg Calf Raise: could track 15RM

**NOT eligible Week 9:**
- Front Squat (moderate fatigue + new movement intro = leave it alone)
- RDL (high fatigue)
- Walking Lunge (very high fatigue, not even introduced until Week 10)
- OHP (moderate fatigue + it's the priority pattern being introduced — learn the Seedman SHORT ROM first, don't chase numbers)

---

### UX Consideration

When the app surfaces a high-rep PR suggestion, the prompt should feel different from heavy PR attempts:

**Heavy PR prompt:** "You've been building toward this. Ready to test your 3RM?"
**High-rep PR prompt:** "Endurance challenge: can you beat 15 reps at this weight?"

The framing matters — high-rep PRs should feel like a fun test of grit, not a grind. Users should always have the option to decline without feeling like they're leaving gains on the table.

---

### Summary

- Track PRs across full spectrum: 3RM, 5RM, 6RM, 8RM, 10RM, 12RM, 15RM, 20RM
- Gate Week 1 high-rep PRs by fatigue_coefficient from exercise library
- Cap Week 1 at 3-4 high-rep PR attempts total across the week
- Saturday volume sessions are natural high-rep PR homes
- Never high-rep PR rows, banded exercises, or exercises being introduced for the first time
- The algorithm suggests; the user decides
