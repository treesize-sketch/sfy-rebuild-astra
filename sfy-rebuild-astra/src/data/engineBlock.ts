/**
 * STRONGER. FASTER. YOUNGER. - Training Program Data
 * ENGINE BLOCK — VO2 MAX BUILDING (4 WEEKS) — EFFICIENT TIER
 * Hybrid Total Body Sessions - 3 Sessions per Week (Mon/Wed/Fri)
 *
 * BLOCK PURPOSE: Maximize VO2 max gains while maintaining strength/power/hypertrophy.
 * CYCLE POSITION: Weeks 9-13 in the 22-week cycle (Push → Pull → ENGINE → Drive → Balance).
 * Mid-cycle placement rationale: change-of-pace intermission between heavy lifting
 * blocks; 5-week pressing break gives Drive fresh shoulders; VO2 peak at Week 13
 * sits ~9 weeks before Week 22 retest — inside the 12-16 week maintenance window.
 * BLOCK LENGTH: 4 programmed weeks (LOCKED). The Weeks 9-13 cycle slot carries
 * one unprogrammed flex week of buffer — absorbed by real-world scheduling
 * (missed sessions, travel, extra recovery) rather than additional programming.
 *
 * TOP OBJECTIVE: Improve VO2 max.
 * SECONDARY: Maintain strength and power.
 * All audit criteria viewed through this lens — movement quality elements
 * (balance, frontal, rotation, single-leg) need to be PRESENT, not maximized.
 *
 * SESSION ARCHITECTURE (Lift First → Intervals):
 *   Research: training order does NOT affect VO2 gains, but lifting first
 *   DOES protect strength (2023 Frontiers meta-analysis, 19 studies).
 *   Maintenance-level lifting primes HR to 75-85% so users reach 90%+ VO2 zone
 *   faster during intervals (more time above 90% = more adaptation).
 *
 *   Phase 1: Warmup (10 min) — same mobility protocol as lifting blocks
 *   Phase 2: Core (6 min) — 2 exercises, multi-planar each session
 *   Phase 3: Resistance — 2 upper/lower supersets w/ power move (16-18 min)
 *   Phase 4: Interval Protocol (12-28 min) — rotating menu, modality-agnostic
 *   Phase 5: Cool-Down (5 min) — breathwork + light movement
 *   Total: ~50-65 min
 *
 * SESSION TEMPLATE (every session):
 *   Push + Pull + Hinge + (Squat or Single-Leg) + Core
 *   Power fits into one of those slots (triple duty: power + pattern + HR)
 *   Upper/lower superset pairings manage fatigue so each set can push 75-80%
 *
 * EXERCISE MAP (FINAL):
 *   Session A: Push Press (power/v.press) + BB Squat / Pull-Up + Hip Thrust or Machine Iso
 *   Session B: DB Bench (h.press) + DB Snatch (power/hinge) / DB Row (h.pull) + Leg Press (squat)
 *   Session C: DB Jump Lunge (power/SL) + DB OHP on 1 Leg (v.press/balance) / Decline Pullover (pull) + Seedman DL (hinge)
 *
 * CORE MAP:
 *   Session A: Side Plank + Leg Abduction (frontal) + Ab Wheel Rollout (anti-extension)
 *   Session B: Reverse Crunch (sagittal) + Side Plank + DB Lateral Raise (frontal)
 *   Session C: Hanging Leg Raise (sagittal) + Windshield Wipers (transverse)
 *
 * RESEARCH BASIS:
 *   - 2023 Frontiers meta-analysis (19 studies): training order does not affect VO2;
 *     strength-first protects strength gains
 *   - 2025 network meta-analysis (51 studies, 1,261 athletes): 3-6 weeks HIIT optimal
 *   - 2024 Sports Medicine meta-analysis (34 studies): Norwegian 4×4 = ~7% VO2 improvement
 *   - Tabata 1996: 15% VO2 improvement in 6 weeks
 *   - 30-20-10 (Bangsbo): ~4% VO2 improvement in trained runners, 7 weeks
 *   - 3 HIIT sessions/week = research-supported dose (diminishing returns beyond 3)
 *   - 60-90% volume reduction maintains strength 12-16 weeks if intensity preserved
 *
 * @version 3.1.1
 * @author Derek - Fitness Professional
 *
 * CHANGELOG v3.1.1:
 *   - Author corrected to Derek
 *   - Block length LOCKED at 4 programmed weeks (open item from v3.1.0 resolved);
 *     the fifth week of the Weeks 9-13 slot is unprogrammed scheduling buffer
 *
 * CHANGELOG v3.1.0 (metadata-only pass — no workout content changed):
 *   - Renamed block to "Engine Block" per locked 22-week cycle naming convention
 *   - Replaced 52-week annual rotation framing (Weeks 1-4/17-20/33-36, 3×/year)
 *     with 22-week cycle position (Weeks 9-13, position 3 of 5)
 *   - Maintenance protocol description updated: gap is Drive + Balance
 *     (Weeks 14-21), ~9 weeks peak-to-retest, not "12-week lifting block gaps"
 *   - Week 4 closing notes updated to reference Drive block next
 *   - OPEN ITEM (resolved in v3.1.1): 5-week slot vs. 4 programmed weeks
 */

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

export type Tempo = string;
export type WorkoutDay = 'monday' | 'wednesday' | 'friday';
export type SessionType = 'hybrid_a' | 'hybrid_b' | 'hybrid_c';

export interface Exercise {
  exercise_id: string;
  name: string;
  sets: number;
  reps: string | number;
  rest_sec: number;
  intensity?: string;
  tempo?: Tempo;
  seedman_style?: boolean;
  seedman_pause_location?: 'stretched' | 'shortened';
  seedman_pause_duration?: number;
  seedman_rom?: 'short' | 'full';
  pr_tracked: false;
  coaching_cues: string[];
  notes?: string[];
  balance_component?: boolean;
  power_component?: boolean;
}

export interface SupersetPair {
  upper_exercise: Exercise;
  lower_exercise: Exercise;
  rest_between_pair_sec: number;
  rest_after_superset_sec: number;
  notes?: string[];
}

export interface CoreBlock {
  duration_min: number;
  exercises: Exercise[];
}

export interface WarmupBlock {
  duration_min: number;
  cardio: {
    exercise: string;
    duration_min: number;
    rpe: string;
    options: string[];
  };
  mobility: {
    duration_min: number;
    exercises: string[];
  };
}

export interface IntervalProtocol {
  protocol_name: string;
  protocol_type: 'tempo' | 'norwegian_4x4' | 'fartlek' | '30_20_10' | 'tabata_variant' | 'benchmark';
  total_duration_min: number;
  work_intervals: {
    duration_sec?: number;
    intensity: string;
    hr_target?: string;
    rpe_target?: string;
  };
  rest_intervals: {
    duration_sec?: number;
    intensity: string;
    hr_target?: string;
  };
  rounds: number | string;
  sets?: number;
  rest_between_sets_sec?: number;
  modality_options: string[];
  coaching_cues: string[];
  notes?: string[];
}

export interface CoolDownBlock {
  duration_min: number;
  components: {
    name: string;
    duration_min: number;
    instructions: string[];
  }[];
}

export interface HybridWorkout {
  week: number;
  day: WorkoutDay;
  session_type: SessionType;
  session_name: string;
  total_duration_min: number;
  warmup: WarmupBlock;
  core: CoreBlock;
  resistance: {
    duration_min: number;
    superset_1: SupersetPair;
    superset_2: SupersetPair;
  };
  interval: IntervalProtocol;
  cool_down: CoolDownBlock;
}

export interface VO2Block {
  block_name: string;
  block_type: 'vo2_max';
  tier: string;
  annual_positions: string[];
  split_type: string;
  weekly_frequency: number;
  total_weeks: number;
  workouts: HybridWorkout[];
  interval_protocol_library: IntervalProtocol[];
  maintenance_protocol: object;
  liss_prescription: object;
  benchmark_testing: object;
  key_progressions: string[];
}

// ============================================================================
// CONSTANTS
// ============================================================================

const STANDARD_MOBILITY: string[] = [
  '90/90 hip stretch - 60s each side',
  "World's greatest stretch - 5 reps/side",
  'Cat/cow - 10 reps',
  'Thoracic rotations - 8/side',
  'Passive deep squat hold - 60s',
  'Passive dead hang - 60s'
];

const STANDARD_COOL_DOWN: CoolDownBlock = {
  duration_min: 5,
  components: [
    {
      name: 'Walk / Light Pedal',
      duration_min: 2,
      instructions: [
        'Continue on interval modality at very easy pace',
        'Let heart rate drift down naturally',
        'RPE 2-3 — conversational, relaxed'
      ]
    },
    {
      name: 'Box Breathing',
      duration_min: 3,
      instructions: [
        'Sit or stand comfortably',
        'Inhale through nose: 4 seconds',
        'Hold: 4 seconds',
        'Exhale through mouth: 4 seconds',
        'Hold: 4 seconds',
        'Repeat 8-10 cycles',
        'Activates parasympathetic system, initiates recovery',
        'Breathwork is part of the program, not optional'
      ]
    }
  ]
};

// ============================================================================
// INTERVAL PROTOCOL LIBRARY
// ============================================================================

const TEMPO_INTERVALS_FOUNDATION: IntervalProtocol = {
  protocol_name: 'Tempo Intervals (Foundation)',
  protocol_type: 'tempo',
  total_duration_min: 20,
  work_intervals: {
    duration_sec: 180,
    intensity: 'Comfortably hard — short phrases only',
    hr_target: '80-85% max HR',
    rpe_target: '7/10'
  },
  rest_intervals: {
    duration_sec: 120,
    intensity: 'Easy movement — full sentences',
    hr_target: '60-70% max HR'
  },
  rounds: 4,
  modality_options: ['bike', 'rower', 'treadmill', 'elliptical', 'ski_erg', 'outdoor_run', 'swimming'],
  coaching_cues: [
    'NOT all-out — "comfortably hard"',
    'Find your rhythm, don\'t push limits',
    'Week 1 = establish baseline effort levels',
    'HR should hit target by 2nd minute of each interval'
  ],
  notes: ['Foundation protocol — Week 1 only']
};

const TEMPO_INTERVALS_BUILD: IntervalProtocol = {
  protocol_name: 'Tempo Intervals (Build)',
  protocol_type: 'tempo',
  total_duration_min: 20,
  work_intervals: {
    duration_sec: 180,
    intensity: 'Hard — few words only',
    hr_target: '85-88% max HR',
    rpe_target: '7-8/10'
  },
  rest_intervals: {
    duration_sec: 120,
    intensity: 'Easy movement',
    hr_target: '60-70% max HR'
  },
  rounds: 4,
  modality_options: ['bike', 'rower', 'treadmill', 'elliptical', 'ski_erg', 'outdoor_run', 'swimming'],
  coaching_cues: [
    'Nudge intensity up from Week 1 tempo',
    'Each round: you COULD do one more, but it wouldn\'t be fun',
    'Consistent pacing across all 4 rounds'
  ]
};

const EASY_FARTLEK: IntervalProtocol = {
  protocol_name: 'Easy Fartlek (Foundation)',
  protocol_type: 'fartlek',
  total_duration_min: 20,
  work_intervals: {
    intensity: 'Pickup surges when you feel like it — 20-40 seconds faster',
    hr_target: '80-90% max HR during surges',
    rpe_target: '7-8/10 during surges'
  },
  rest_intervals: {
    intensity: 'Easy base pace between surges',
    hr_target: '65-75% max HR'
  },
  rounds: 'continuous',
  modality_options: ['outdoor_run', 'bike', 'treadmill', 'elliptical', 'rower'],
  coaching_cues: [
    '"Speed play" — no wrong way to do this',
    'Alternate faster surges with easy recovery at YOUR discretion',
    'No clock-watching — go by feel',
    'Aim for 6-10 surges across 20 minutes',
    '"Fun fast" not "gasping for air"',
    'Outdoor: use landmarks as surge targets'
  ],
  notes: ['Fartlek = Swedish for "speed play". Psychologically accessible — no rigid structure.']
};

const NORWEGIAN_4x4_BUILD: IntervalProtocol = {
  protocol_name: 'Norwegian 4×4 (Build — 3 Rounds)',
  protocol_type: 'norwegian_4x4',
  total_duration_min: 21,
  work_intervals: {
    duration_sec: 240,
    intensity: 'Hard — no talking, legs burning, breathing heavy',
    hr_target: '90-95% max HR',
    rpe_target: '8-9/10'
  },
  rest_intervals: {
    duration_sec: 180,
    intensity: 'Active recovery — easy movement, catch breath',
    hr_target: '65-75% max HR'
  },
  rounds: 3,
  modality_options: ['bike', 'rower', 'treadmill', 'elliptical', 'ski_erg', 'outdoor_run', 'swimming'],
  coaching_cues: [
    'THE gold standard VO2 max protocol',
    '3 rounds this week — building to 4 next week',
    'HR should reach 90%+ by minute 2-3 of each interval',
    'Lifting primed your HR — you\'ll reach zone faster',
    'If you can talk in full sentences, push harder',
    'Active recovery = keep moving, don\'t stop'
  ],
  notes: ['2024 meta-analysis (34 studies): ~7% VO2 improvement in 8 weeks at 2×/week']
};

const NORWEGIAN_4x4_PEAK: IntervalProtocol = {
  protocol_name: 'Norwegian 4×4 (Peak — Full 4 Rounds)',
  protocol_type: 'norwegian_4x4',
  total_duration_min: 28,
  work_intervals: {
    duration_sec: 240,
    intensity: 'Very hard — maximum sustainable effort for 4 minutes',
    hr_target: '90-95% max HR',
    rpe_target: '9/10'
  },
  rest_intervals: {
    duration_sec: 180,
    intensity: 'Active recovery',
    hr_target: '65-75% max HR'
  },
  rounds: 4,
  modality_options: ['bike', 'rower', 'treadmill', 'elliptical', 'ski_erg', 'outdoor_run', 'swimming'],
  coaching_cues: [
    'Full protocol — peak week stimulus',
    'You\'ve done 3 rounds. One more. You can do this.',
    'Don\'t blow up on round 1 — save gas for round 4',
    'CONSISTENT effort across all 4 rounds',
    'Most important single session of the block'
  ],
  notes: ['Peak stimulus — maximum time above 90% VO2max in one session']
};

const BANGSBO_30_20_10: IntervalProtocol = {
  protocol_name: '30-20-10 (Bangsbo Protocol)',
  protocol_type: '30_20_10',
  total_duration_min: 16,
  work_intervals: {
    intensity: '30s EASY (RPE 4) → 20s MODERATE (RPE 7) → 10s ALL-OUT SPRINT (RPE 10)',
    rpe_target: '4 → 7 → 10'
  },
  rest_intervals: {
    duration_sec: 120,
    intensity: 'Complete rest or very easy movement'
  },
  rounds: 5,
  sets: 3,
  rest_between_sets_sec: 120,
  modality_options: ['bike', 'rower', 'treadmill', 'outdoor_run', 'ski_erg'],
  coaching_cues: [
    'Only 10 seconds of sprinting per minute — you can do ANYTHING for 10 seconds',
    'Each block = 5 rounds of 30-20-10 (5 min work)',
    '3 blocks with 2 min rest between',
    '30s easy = genuinely EASY, use it to recover',
    '20s moderate = steady push, tempo effort',
    '10s sprint = MAXIMUM, empty the tank'
  ],
  notes: [
    'Bangsbo et al.: ~4% VO2 improvement in trained runners in 7 weeks',
    'SIT-type: drives peripheral/muscular adaptations complementary to 4×4'
  ]
};

const TABATA_VARIANT: IntervalProtocol = {
  protocol_name: 'Tabata Variant',
  protocol_type: 'tabata_variant',
  total_duration_min: 16,
  work_intervals: {
    duration_sec: 20,
    intensity: 'MAXIMUM effort — absolutely everything',
    hr_target: '95-100% max HR',
    rpe_target: '10/10'
  },
  rest_intervals: {
    duration_sec: 10,
    intensity: 'Complete rest (stay on equipment)'
  },
  rounds: 8,
  sets: 3,
  rest_between_sets_sec: 180,
  modality_options: ['bike', 'rower', 'ski_erg'],
  coaching_cues: [
    'BIKE OR ROWER ONLY — form degrades on treadmill at max effort',
    'Each set = 8 rounds of 20s on / 10s off (4 min)',
    '3 sets with 3 min rest between',
    'Set 1 feels manageable. Set 3 will be brutal. That\'s the point.',
    'If you\'re not seeing stars by round 6, push harder'
  ],
  notes: [
    'Original Tabata study (1996): 15% VO2 improvement in 6 weeks',
    'Drives anaerobic capacity + VO2 max simultaneously',
    'ONLY prescribed in Week 3 (peak week)'
  ]
};

const MODERATE_FARTLEK: IntervalProtocol = {
  protocol_name: 'Moderate Fartlek (Recovery)',
  protocol_type: 'fartlek',
  total_duration_min: 15,
  work_intervals: {
    intensity: 'Gentle pickups — 15-30 seconds at moderate effort',
    hr_target: '80-85% max HR during surges',
    rpe_target: '6-7/10 during surges'
  },
  rest_intervals: {
    intensity: 'Easy base pace',
    hr_target: '65-75% max HR'
  },
  rounds: 'continuous',
  modality_options: ['outdoor_run', 'bike', 'treadmill', 'elliptical', 'rower', 'swimming'],
  coaching_cues: [
    'Test week — RECOVERY session, not a push',
    '4-6 gentle pickups across 15 minutes',
    'Save energy for benchmark test'
  ]
};

const BENCHMARK_TEST: IntervalProtocol = {
  protocol_name: 'Benchmark Assessment',
  protocol_type: 'benchmark',
  total_duration_min: 18,
  work_intervals: {
    duration_sec: 720,
    intensity: 'Best sustainable effort for 12 min (Cooper) OR 20-min time trial',
    hr_target: '85-95% max HR (climbs throughout)',
    rpe_target: '8-9/10 avg, building to 9-10/10 final 2 min'
  },
  rest_intervals: {
    duration_sec: 0,
    intensity: 'N/A — continuous effort'
  },
  rounds: 1,
  modality_options: ['bike', 'rower', 'treadmill', 'outdoor_run', 'ski_erg'],
  coaching_cues: [
    'CHOOSE YOUR TEST (same modality every time):',
    '  Option A: Cooper 12-Min Test — max distance in 12 min',
    '  Option B: 20-Min Time Trial — max avg pace/watts for 20 min',
    'Pacing: start 85%, build to 90% by min 4, finish at max',
    'RECORD YOUR RESULT — this tracks VO2 progress all year'
  ],
  notes: [
    'Per Galpin: Cooper test is accessible, research-validated, equipment-agnostic',
    'Score tracked monthly during maintenance — decline >5% triggers early VO2 block'
  ]
};

const LIGHT_TEMPO_RECOVERY: IntervalProtocol = {
  protocol_name: 'Light Tempo (Block Finisher)',
  protocol_type: 'tempo',
  total_duration_min: 15,
  work_intervals: {
    duration_sec: 120,
    intensity: 'Moderate — conversational but purposeful',
    hr_target: '75-80% max HR',
    rpe_target: '6/10'
  },
  rest_intervals: {
    duration_sec: 120,
    intensity: 'Easy movement',
    hr_target: '60-70% max HR'
  },
  rounds: 4,
  modality_options: ['bike', 'rower', 'treadmill', 'elliptical', 'ski_erg', 'outdoor_run', 'swimming'],
  coaching_cues: [
    'Block finisher — COOLDOWN session for the entire block',
    'Lower intensity than Week 1 tempo',
    'Celebrate finishing the block — you earned it'
  ]
};

// ============================================================================
// SESSION A — LOWER BODY SLOT 2 ROTATION
// Hip Thrust (W1, W3) alternating with Machine Isolation (W2, W4)
// ============================================================================

const HIP_THRUST_FOUNDATION: Exercise = {
  exercise_id: 'barbell_hip_thrust',
  name: 'Barbell Hip Thrust',
  sets: 3,
  reps: 10,
  rest_sec: 0,
  intensity: '70-75% effort',
  pr_tracked: false,
  coaching_cues: [
    'Back against bench, feet flat, drive through heels',
    'Full hip extension — squeeze glutes HARD for 1 second at top',
    'Controlled lower — don\'t just drop',
    'Shortened-position glute contraction that no other exercise in the block provides'
  ],
  notes: ['Week 1 + Week 3: hip thrust for glute maintenance in shortened position']
};

const HIP_THRUST_PEAK: Exercise = {
  exercise_id: 'barbell_hip_thrust',
  name: 'Barbell Hip Thrust',
  sets: 2,
  reps: 10,
  rest_sec: 0,
  intensity: '75% effort',
  pr_tracked: false,
  coaching_cues: [
    '2 sets — peak interval week, conserve for 4×4',
    'Same weight as Week 1, full squeeze at top'
  ],
  notes: ['Week 3: reduced sets for peak interval week']
};

const MACHINE_ISO_LEG_CURL: Exercise = {
  exercise_id: 'leg_curl',
  name: 'Leg Curl',
  sets: 2,
  reps: 12,
  rest_sec: 0,
  intensity: '70% effort',
  pr_tracked: false,
  coaching_cues: [
    'Full contraction at top, controlled extension',
    'Hamstring maintenance — complements snatch and DL from other sessions',
    'Slow eccentric — 3 seconds down'
  ],
  notes: ['Week 2 machine isolation rotation']
};

const MACHINE_ISO_DELOAD: Exercise = {
  exercise_id: 'leg_extension',
  name: 'Leg Extension (Light)',
  sets: 2,
  reps: 10,
  rest_sec: 0,
  intensity: '60% effort — test week deload',
  pr_tracked: false,
  coaching_cues: [
    'Light — save everything for benchmark test Wednesday',
    'Controlled, full ROM, easy effort'
  ],
  notes: ['Week 4 — test week deload, light quad maintenance']
};

// ============================================================================
// WEEK 1: FOUNDATION / TRANSITION
// "A lifting week with intervals added" — psychologically accessible
// 3 sets per exercise, moderate intervals
// ============================================================================

const WEEK_1_WORKOUTS: HybridWorkout[] = [

  // ──────────────────────────────────────────────────────────────────────────
  // MONDAY — Session A: Total Body + Tempo Intervals
  // Push Press + BB Squat / Pull-Up + Hip Thrust
  // ──────────────────────────────────────────────────────────────────────────
  {
    week: 1,
    day: 'monday',
    session_type: 'hybrid_a',
    session_name: 'Session A — Total Body + Tempo Intervals (Foundation)',
    total_duration_min: 56,
    warmup: {
      duration_min: 10,
      cardio: {
        exercise: 'Light bike or brisk walk',
        duration_min: 4,
        rpe: '3-4',
        options: ['stationary_bike', 'treadmill_walk', 'elliptical', 'jump_rope']
      },
      mobility: {
        duration_min: 6,
        exercises: STANDARD_MOBILITY
      }
    },
    core: {
      duration_min: 6,
      exercises: [
        {
          exercise_id: 'side_plank_leg_abduction',
          name: 'Side Plank with Leg Abduction',
          sets: 2,
          reps: '30s hold + 8 abductions per side',
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Side plank position, lift top leg and hold',
            'Squeeze glute med at top of each abduction',
            'Hips stay stacked — no rolling forward'
          ],
          notes: ['FRONTAL PLANE — obliques + glute med + hip stability']
        },
        {
          exercise_id: 'ab_wheel_rollout',
          name: 'Ab Wheel Rollout',
          sets: 2,
          reps: 8,
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Kneeling, roll forward maintaining neutral spine',
            'Go as far as you can control — don\'t collapse',
            'Squeeze abs to pull back to start',
            'Breathe out on return, brace on extension'
          ],
          notes: ['SAGITTAL PLANE — anti-extension']
        }
      ]
    },
    resistance: {
      duration_min: 18,
      superset_1: {
        upper_exercise: {
          exercise_id: 'push_press',
          name: 'Push Press',
          sets: 3,
          reps: 6,
          rest_sec: 0,
          intensity: '70-75% effort — moderate, explosive',
          pr_tracked: false,
          power_component: true,
          coaching_cues: [
            'POWER MOVE — dip and drive with legs, press overhead',
            'Quick dip (quarter squat depth), explosive extension',
            'Lock out overhead, controlled lower to shoulders',
            'HR driver — should feel athletic, not grindy',
            'Stay at the rack with your squat'
          ],
          notes: ['Fulfills: POWER + VERTICAL PRESS. HR primer for intervals.']
        },
        lower_exercise: {
          exercise_id: 'barbell_back_squat',
          name: 'Barbell Back Squat',
          sets: 3,
          reps: 6,
          rest_sec: 0,
          intensity: '70-75% of recent max — maintenance',
          pr_tracked: false,
          coaching_cues: [
            'MAINTENANCE — familiar weight, quality reps',
            'Full depth — hip crease below knee',
            'Same rack as push press — no equipment change',
            'Controlled tempo, no grinding'
          ],
          notes: ['Fulfills: SQUAT pattern. Same rack as push press.']
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 75,
        notes: [
          'SAME RACK: push press → squat, no equipment change',
          'Upper (press) rests while lower (squat) works',
          'Grip: push press = overhead press grip, squat = bar on back. No grip conflict with pull-ups in SS2.'
        ]
      },
      superset_2: {
        upper_exercise: {
          exercise_id: 'pull_up',
          name: 'Pull-Up (or Chin-Up)',
          sets: 3,
          reps: '6-8',
          rest_sec: 0,
          intensity: '70-75% effort',
          pr_tracked: false,
          coaching_cues: [
            'GRIP IS FRESH — push press and squat don\'t tax grip',
            'Dead hang at bottom, chin over bar at top',
            'Full ROM — no kipping, no half reps',
            'Band-assisted or lat pulldown sub if needed'
          ],
          notes: ['Fulfills: VERTICAL PULL. Grip fresh — no prior grip demand.']
        },
        lower_exercise: HIP_THRUST_FOUNDATION,
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 75,
        notes: [
          'Pull-up bar + hip thrust bench setup nearby',
          'ZERO fatigue overlap: pull-up = lats/biceps, hip thrust = glutes',
          'Grip: pull-ups use hanging grip, hip thrust = barbell on hips. Zero conflict.',
          'W1 + W3: Hip Thrust / W2 + W4: Machine Iso'
        ]
      }
    },
    interval: TEMPO_INTERVALS_FOUNDATION,
    cool_down: STANDARD_COOL_DOWN
  },

  // ──────────────────────────────────────────────────────────────────────────
  // WEDNESDAY — Session B: Total Body + Easy Fartlek
  // DB Bench + DB Snatch / DB Row + Leg Press
  // ──────────────────────────────────────────────────────────────────────────
  {
    week: 1,
    day: 'wednesday',
    session_type: 'hybrid_b',
    session_name: 'Session B — Total Body + Easy Fartlek (Foundation)',
    total_duration_min: 56,
    warmup: {
      duration_min: 10,
      cardio: {
        exercise: 'Light bike or brisk walk',
        duration_min: 4,
        rpe: '3-4',
        options: ['stationary_bike', 'treadmill_walk', 'elliptical', 'jump_rope']
      },
      mobility: {
        duration_min: 6,
        exercises: STANDARD_MOBILITY
      }
    },
    core: {
      duration_min: 6,
      exercises: [
        {
          exercise_id: 'reverse_crunch',
          name: 'Reverse Crunch',
          sets: 2,
          reps: 15,
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Supine, curl hips off floor bringing knees toward chest',
            'LOWER ABS — hips do the work, not momentum',
            'Slow eccentric — control legs back down'
          ],
          notes: ['SAGITTAL PLANE — lower abdominal emphasis']
        },
        {
          exercise_id: 'side_plank_db_lateral_raise',
          name: 'Side Plank with DB Lateral Raise',
          sets: 2,
          reps: '10/side',
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Side plank position, light DB in top hand',
            'Raise DB from hip to overhead in lateral raise arc',
            'Hips stay stacked and lifted — don\'t sag',
            'Dual benefit: obliques + deltoids + balance'
          ],
          notes: ['FRONTAL PLANE — core + shoulder in one move']
        }
      ]
    },
    resistance: {
      duration_min: 18,
      superset_1: {
        upper_exercise: {
          exercise_id: 'db_bench_press',
          name: 'Dumbbell Bench Press',
          sets: 3,
          reps: 8,
          rest_sec: 0,
          intensity: '70-75% effort',
          pr_tracked: false,
          coaching_cues: [
            'MAINTENANCE — moderate weight, quality reps',
            'BIG CHEST DRIVES TOWARDS THE WEIGHT',
            'Full ROM — DBs to chest, full lockout',
            'Chest rests completely during snatches'
          ],
          notes: ['Fulfills: HORIZONTAL PRESS']
        },
        lower_exercise: {
          exercise_id: 'db_one_arm_snatch',
          name: 'Dumbbell One-Arm Snatch',
          sets: 3,
          reps: '5/arm',
          rest_sec: 0,
          intensity: '70% effort — explosive but controlled',
          pr_tracked: false,
          power_component: true,
          coaching_cues: [
            'POWER MOVE — explosive hip extension drives DB overhead',
            'Start from floor or hang position',
            'Hip snap, arm guides — don\'t muscle it up',
            'Catch with arm locked out, absorb with soft knees',
            'MASSIVE HR driver — full body explosive movement'
          ],
          notes: ['Fulfills: POWER + HINGE. Pairs perfectly with bench.']
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 75,
        notes: [
          'Bench is stationary; snatch uses open floor next to bench',
          'ZERO fatigue overlap: bench = horizontal push, snatch = hip extension + power'
        ]
      },
      superset_2: {
        upper_exercise: {
          exercise_id: 'db_row',
          name: 'Single-Arm Dumbbell Row',
          sets: 3,
          reps: '8/arm',
          rest_sec: 0,
          intensity: '70-75% effort',
          pr_tracked: false,
          coaching_cues: [
            'MAINTENANCE — clean reps, full ROM',
            'Hand and knee on bench, pull DB to hip',
            'Squeeze shoulder blade at top, full stretch at bottom',
            '"Last rep = best rep" — no body english'
          ],
          notes: ['Fulfills: HORIZONTAL PULL']
        },
        lower_exercise: {
          exercise_id: 'leg_press',
          name: 'Leg Press',
          sets: 3,
          reps: 10,
          rest_sec: 0,
          intensity: '70-75% effort — can load heavy safely',
          pr_tracked: false,
          coaching_cues: [
            'ZERO spinal load — perfect for this block',
            'Full depth — knees track over toes',
            'Can load heavy for real maintenance stimulus'
          ],
          notes: ['Fulfills: SQUAT with heavy loading, zero spinal load']
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 75,
        notes: [
          'Row at any bench; leg press is the machine station',
          'ZERO overlap: row = upper back/lats, leg press = quads/glutes'
        ]
      }
    },
    interval: EASY_FARTLEK,
    cool_down: STANDARD_COOL_DOWN
  },

  // ──────────────────────────────────────────────────────────────────────────
  // FRIDAY — Session C: Total Body + Tempo Intervals
  // DB Jump Lunge + DB OHP on 1 Leg / Decline Pullover + Seedman DL
  // ──────────────────────────────────────────────────────────────────────────
  {
    week: 1,
    day: 'friday',
    session_type: 'hybrid_c',
    session_name: 'Session C — Total Body + Tempo Intervals (Foundation)',
    total_duration_min: 56,
    warmup: {
      duration_min: 10,
      cardio: {
        exercise: 'Light bike or brisk walk',
        duration_min: 4,
        rpe: '3-4',
        options: ['stationary_bike', 'treadmill_walk', 'elliptical', 'jump_rope']
      },
      mobility: {
        duration_min: 6,
        exercises: STANDARD_MOBILITY
      }
    },
    core: {
      duration_min: 6,
      exercises: [
        {
          exercise_id: 'hanging_leg_raise',
          name: 'Hanging Leg Raise',
          sets: 2,
          reps: 10,
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Dead hang from pull-up bar',
            'Raise legs to parallel (or higher if able)',
            'CONTROL the descent — no swinging',
            'Bend knees to regress, straight legs to progress'
          ],
          notes: ['SAGITTAL PLANE — high-intensity anti-extension']
        },
        {
          exercise_id: 'windshield_wipers',
          name: 'Windshield Wipers (Bent Knee)',
          sets: 2,
          reps: '8/side',
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Supine, arms out to sides, knees bent at 90°',
            'Rotate knees side to side with CONTROL',
            'Shoulders stay flat on floor throughout',
            'Straight leg progression available for advanced'
          ],
          notes: ['TRANSVERSE PLANE — rotational core control']
        }
      ]
    },
    resistance: {
      duration_min: 18,
      superset_1: {
        lower_exercise: {
          exercise_id: 'db_jump_lunge',
          name: 'Dumbbell Jump Lunge',
          sets: 3,
          reps: '6/leg',
          rest_sec: 0,
          intensity: 'Week 1: BODYWEIGHT ONLY — learn the pattern',
          pr_tracked: false,
          power_component: true,
          balance_component: true,
          coaching_cues: [
            'WEEK 1: NO DUMBBELLS — bodyweight only, learn landing mechanics',
            'Lunge position, jump and switch legs in the air',
            'Land SOFTLY — absorb through the whole foot',
            'If jump feels unstable, do alternating reverse lunges instead',
            'Add DBs starting Week 2'
          ],
          notes: ['Fulfills: POWER + SINGLE-LEG. Bodyweight W1, loaded W2+.']
        },
        upper_exercise: {
          exercise_id: 'db_ohp_single_leg',
          name: 'Dumbbell Overhead Press on One Leg (Both Arms)',
          sets: 3,
          reps: '8 (4 per leg stance)',
          rest_sec: 0,
          intensity: '65-70% effort — balance is the challenge',
          pr_tracked: false,
          balance_component: true,
          coaching_cues: [
            'Stand on one leg, press BOTH dumbbells overhead simultaneously',
            'Both arms = faster than single-arm, still challenges balance',
            'Switch standing leg halfway (4 reps each)',
            'Core braced, don\'t lean — balance IS the stimulus',
            'Use lighter weight than bilateral — balance limits load'
          ],
          notes: ['Fulfills: VERTICAL PRESS + BALANCE']
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 75,
        notes: [
          'Both use open floor — no equipment conflict',
          'Jump lunges = explosive legs → OHP on 1 leg = stability legs. Different demand.'
        ]
      },
      superset_2: {
        upper_exercise: {
          exercise_id: 'decline_pullover',
          name: 'Decline Dumbbell Pullover',
          sets: 3,
          reps: 10,
          rest_sec: 0,
          intensity: '70-75% effort — can go moderately heavy safely',
          pr_tracked: false,
          coaching_cues: [
            'Decline bench, DB held with both hands over chest',
            'Lower behind head with slight elbow bend — feel the stretch',
            'Pull back using lats and chest, not arms',
            'ZERO grip or back fatigue — perfect pairing with Seedman DL',
            'Breathe: exhale on pull, inhale on stretch'
          ],
          notes: [
            'Fulfills: PULL (shoulder extension vector — lats, chest, triceps)',
            'Counts as pull — lats loaded through different vector than rows/pull-ups'
          ]
        },
        lower_exercise: {
          exercise_id: 'seedman_deadlift',
          name: 'Seedman Deadlift',
          sets: 3,
          reps: 5,
          rest_sec: 0,
          intensity: '75-80% of recent max — heaviest exercise in the block',
          seedman_style: true,
          seedman_pause_location: 'stretched',
          seedman_pause_duration: 3,
          seedman_rom: 'short',
          pr_tracked: false,
          coaching_cues: [
            'HEAVIEST MAINTENANCE LIFT IN THE BLOCK',
            'Eccentric isometric: 3-second pause in stretched position',
            'Short ROM — lower to mid-shin, not full floor',
            'The pause REDUCES total reps needed for maintenance stimulus',
            'Grip the bar hard, brace core, control the eccentric',
            'Only Seedman exercise in the entire VO2 block'
          ],
          notes: [
            'Fulfills: HINGE with heavy loading',
            'Seedman pause = heavier loading, fewer reps = efficient strength maintenance'
          ]
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 75,
        notes: [
          'Decline bench nearby; DL barbell on floor',
          'ZERO fatigue overlap: pullover = shoulder extension, DL = hip extension',
          'Grip: pullover = single DB cupped in hands, DL = barbell. Different demand.',
          'This is THE zero-conflict pairing — built the session around it'
        ]
      }
    },
    interval: TEMPO_INTERVALS_FOUNDATION,
    cool_down: STANDARD_COOL_DOWN
  }
];

// ============================================================================
// WEEK 2: BUILD — High-Intensity Protocols Enter
// Norwegian 4×4 (3 rounds) + 30-20-10
// Lifting drops to 2 sets
// ============================================================================

const WEEK_2_WORKOUTS: HybridWorkout[] = [

  // MONDAY — Session A + Norwegian 4×4 (3 rounds)
  {
    week: 2,
    day: 'monday',
    session_type: 'hybrid_a',
    session_name: 'Session A — Total Body + Norwegian 4×4 (Build)',
    total_duration_min: 57,
    warmup: {
      duration_min: 10,
      cardio: {
        exercise: 'Light bike or brisk walk',
        duration_min: 4,
        rpe: '3-4',
        options: ['stationary_bike', 'treadmill_walk', 'elliptical', 'jump_rope']
      },
      mobility: {
        duration_min: 6,
        exercises: STANDARD_MOBILITY
      }
    },
    core: {
      duration_min: 6,
      exercises: [
        {
          exercise_id: 'side_plank_leg_abduction',
          name: 'Side Plank with Leg Abduction',
          sets: 2,
          reps: '35s hold + 10 abductions per side',
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Progression: longer hold + 2 more abductions than Week 1'
          ]
        },
        {
          exercise_id: 'ab_wheel_rollout',
          name: 'Ab Wheel Rollout',
          sets: 2,
          reps: 10,
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Rep increase (8 → 10)',
            'Extend further if Week 1 felt comfortable'
          ]
        }
      ]
    },
    resistance: {
      duration_min: 15,
      superset_1: {
        upper_exercise: {
          exercise_id: 'push_press',
          name: 'Push Press',
          sets: 2,
          reps: 6,
          rest_sec: 0,
          intensity: '75% effort',
          pr_tracked: false,
          power_component: true,
          coaching_cues: [
            '2 sets — Norwegian 4×4 is the priority this week',
            'Same or slightly heavier than Week 1',
            'Explosive dip-and-drive'
          ]
        },
        lower_exercise: {
          exercise_id: 'barbell_back_squat',
          name: 'Barbell Back Squat',
          sets: 2,
          reps: 6,
          rest_sec: 0,
          intensity: '75% of recent max',
          pr_tracked: false,
          coaching_cues: [
            '2 sets — save legs for 4×4 intervals',
            'Quality depth, controlled tempo'
          ]
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 60
      },
      superset_2: {
        upper_exercise: {
          exercise_id: 'pull_up',
          name: 'Pull-Up (or Chin-Up)',
          sets: 2,
          reps: '6-8',
          rest_sec: 0,
          intensity: '75% effort',
          pr_tracked: false,
          coaching_cues: [
            'Grip fresh from pressing and squatting',
            '2 clean sets, full ROM'
          ]
        },
        lower_exercise: MACHINE_ISO_LEG_CURL,
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 60,
        notes: ['W2: Leg curl — hamstring maintenance. Hip thrust returns Week 3.']
      }
    },
    interval: NORWEGIAN_4x4_BUILD,
    cool_down: STANDARD_COOL_DOWN
  },

  // WEDNESDAY — Session B + 30-20-10
  {
    week: 2,
    day: 'wednesday',
    session_type: 'hybrid_b',
    session_name: 'Session B — Total Body + 30-20-10 (Build)',
    total_duration_min: 53,
    warmup: {
      duration_min: 10,
      cardio: {
        exercise: 'Light bike or brisk walk',
        duration_min: 4,
        rpe: '3-4',
        options: ['stationary_bike', 'treadmill_walk', 'elliptical', 'jump_rope']
      },
      mobility: {
        duration_min: 6,
        exercises: STANDARD_MOBILITY
      }
    },
    core: {
      duration_min: 6,
      exercises: [
        {
          exercise_id: 'reverse_crunch',
          name: 'Reverse Crunch',
          sets: 2,
          reps: 18,
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Rep increase (15 → 18)',
            'Slow eccentric'
          ]
        },
        {
          exercise_id: 'side_plank_db_lateral_raise',
          name: 'Side Plank with DB Lateral Raise',
          sets: 2,
          reps: '12/side',
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Rep increase (10 → 12)',
            'Same light DB — hips stacked and lifted'
          ]
        }
      ]
    },
    resistance: {
      duration_min: 15,
      superset_1: {
        upper_exercise: {
          exercise_id: 'db_bench_press',
          name: 'Dumbbell Bench Press',
          sets: 2,
          reps: 8,
          rest_sec: 0,
          intensity: '75% effort',
          pr_tracked: false,
          coaching_cues: [
            'BIG CHEST DRIVES TOWARDS THE WEIGHT',
            '2 sets — interval intensity increasing'
          ]
        },
        lower_exercise: {
          exercise_id: 'db_one_arm_snatch',
          name: 'Dumbbell One-Arm Snatch',
          sets: 2,
          reps: '5/arm',
          rest_sec: 0,
          intensity: '75% effort — explosive',
          pr_tracked: false,
          power_component: true,
          coaching_cues: [
            'Same weight as Week 1, reduced sets',
            'Explosive hip snap — MASSIVE HR driver before 30-20-10'
          ]
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 60
      },
      superset_2: {
        upper_exercise: {
          exercise_id: 'db_row',
          name: 'Single-Arm Dumbbell Row',
          sets: 2,
          reps: '8/arm',
          rest_sec: 0,
          intensity: '75% effort',
          pr_tracked: false,
          coaching_cues: [
            '"Last rep = best rep"',
            '2 sets — maintenance'
          ]
        },
        lower_exercise: {
          exercise_id: 'leg_press',
          name: 'Leg Press',
          sets: 2,
          reps: 10,
          rest_sec: 0,
          intensity: '75% effort',
          pr_tracked: false,
          coaching_cues: [
            'Zero spinal load, full depth',
            '2 sets — enough for maintenance'
          ]
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 60
      }
    },
    interval: BANGSBO_30_20_10,
    cool_down: STANDARD_COOL_DOWN
  },

  // FRIDAY — Session C + Norwegian 4×4 (3 rounds)
  {
    week: 2,
    day: 'friday',
    session_type: 'hybrid_c',
    session_name: 'Session C — Total Body + Norwegian 4×4 (Build)',
    total_duration_min: 57,
    warmup: {
      duration_min: 10,
      cardio: {
        exercise: 'Light bike or brisk walk',
        duration_min: 4,
        rpe: '3-4',
        options: ['stationary_bike', 'treadmill_walk', 'elliptical', 'jump_rope']
      },
      mobility: {
        duration_min: 6,
        exercises: STANDARD_MOBILITY
      }
    },
    core: {
      duration_min: 6,
      exercises: [
        {
          exercise_id: 'hanging_leg_raise',
          name: 'Hanging Leg Raise',
          sets: 2,
          reps: 12,
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Rep increase (10 → 12)',
            'Control the descent'
          ]
        },
        {
          exercise_id: 'windshield_wipers',
          name: 'Windshield Wipers (Bent Knee)',
          sets: 2,
          reps: '10/side',
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Rep increase (8 → 10)',
            'Controlled rotation, shoulders flat'
          ]
        }
      ]
    },
    resistance: {
      duration_min: 15,
      superset_1: {
        lower_exercise: {
          exercise_id: 'db_jump_lunge',
          name: 'Dumbbell Jump Lunge',
          sets: 2,
          reps: '6/leg',
          rest_sec: 0,
          intensity: 'Week 2: ADD LIGHT DUMBBELLS',
          pr_tracked: false,
          power_component: true,
          balance_component: true,
          coaching_cues: [
            'Light DBs (10-15 lbs to start)',
            'Same landing mechanics as Week 1',
            'Stay bodyweight if balance is shaky with DBs'
          ]
        },
        upper_exercise: {
          exercise_id: 'db_ohp_single_leg',
          name: 'Dumbbell Overhead Press on One Leg (Both Arms)',
          sets: 2,
          reps: '8 (4 per leg stance)',
          rest_sec: 0,
          intensity: '70% effort',
          pr_tracked: false,
          balance_component: true,
          coaching_cues: [
            'Same or slight increase from Week 1',
            'Balance should feel more natural'
          ]
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 60
      },
      superset_2: {
        upper_exercise: {
          exercise_id: 'decline_pullover',
          name: 'Decline Dumbbell Pullover',
          sets: 2,
          reps: 10,
          rest_sec: 0,
          intensity: '75% effort',
          pr_tracked: false,
          coaching_cues: [
            '2 sets — preserve energy for 4×4',
            'Same weight, focus on stretch and contraction'
          ]
        },
        lower_exercise: {
          exercise_id: 'seedman_deadlift',
          name: 'Seedman Deadlift',
          sets: 2,
          reps: 5,
          rest_sec: 0,
          intensity: '75-80% of recent max',
          seedman_style: true,
          seedman_pause_location: 'stretched',
          seedman_pause_duration: 3,
          seedman_rom: 'short',
          pr_tracked: false,
          coaching_cues: [
            '2 sets of 5 with 3-second pause — sufficient maintenance',
            'Same weight as Week 1 — peak INTERVALS not peak lifting'
          ]
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 60
      }
    },
    interval: NORWEGIAN_4x4_BUILD,
    cool_down: STANDARD_COOL_DOWN
  }
];

// ============================================================================
// WEEK 3: PEAK — Highest Intensity
// Norwegian 4×4 full 4 rounds + Tabata variant
// Lifting stays at 2 sets, same weights as Week 2
// ============================================================================

const WEEK_3_WORKOUTS: HybridWorkout[] = [

  // MONDAY — Session A + Norwegian 4×4 PEAK
  {
    week: 3,
    day: 'monday',
    session_type: 'hybrid_a',
    session_name: 'Session A — Total Body + Norwegian 4×4 PEAK',
    total_duration_min: 61,
    warmup: {
      duration_min: 10,
      cardio: {
        exercise: 'Light bike or brisk walk',
        duration_min: 4,
        rpe: '3-4',
        options: ['stationary_bike', 'treadmill_walk', 'elliptical', 'jump_rope']
      },
      mobility: {
        duration_min: 6,
        exercises: STANDARD_MOBILITY
      }
    },
    core: {
      duration_min: 6,
      exercises: [
        {
          exercise_id: 'side_plank_leg_abduction',
          name: 'Side Plank with Leg Abduction',
          sets: 2,
          reps: '40s hold + 10 abductions per side',
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Peak core: 40s hold'
          ]
        },
        {
          exercise_id: 'ab_wheel_rollout',
          name: 'Ab Wheel Rollout',
          sets: 2,
          reps: 10,
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Consistent from Week 2',
            'Extend further if comfortable — peak week'
          ]
        }
      ]
    },
    resistance: {
      duration_min: 15,
      superset_1: {
        upper_exercise: {
          exercise_id: 'push_press',
          name: 'Push Press',
          sets: 2,
          reps: 6,
          rest_sec: 0,
          intensity: '75% effort — same as Week 2',
          pr_tracked: false,
          power_component: true,
          coaching_cues: [
            'Same weight as Week 2 — peak INTERVALS not peak lifting',
            'Save legs for full 4-round 4×4'
          ]
        },
        lower_exercise: {
          exercise_id: 'barbell_back_squat',
          name: 'Barbell Back Squat',
          sets: 2,
          reps: 6,
          rest_sec: 0,
          intensity: '75% — same as Week 2',
          pr_tracked: false,
          coaching_cues: [
            'NO increase from Week 2',
            'Quality reps, controlled depth'
          ]
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 60
      },
      superset_2: {
        upper_exercise: {
          exercise_id: 'pull_up',
          name: 'Pull-Up (or Chin-Up)',
          sets: 2,
          reps: '6-8',
          rest_sec: 0,
          intensity: '75% effort',
          pr_tracked: false,
          coaching_cues: [
            'Full ROM, controlled',
            'Save everything for 4 full rounds of 4×4'
          ]
        },
        lower_exercise: HIP_THRUST_PEAK,
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 60,
        notes: ['W3: Hip thrust returns. Same weight as W1, 2 sets.']
      }
    },
    interval: NORWEGIAN_4x4_PEAK,
    cool_down: STANDARD_COOL_DOWN
  },

  // WEDNESDAY — Session B + Tabata Variant
  {
    week: 3,
    day: 'wednesday',
    session_type: 'hybrid_b',
    session_name: 'Session B — Total Body + Tabata Variant (PEAK)',
    total_duration_min: 53,
    warmup: {
      duration_min: 10,
      cardio: {
        exercise: 'Light bike or brisk walk',
        duration_min: 4,
        rpe: '3-4',
        options: ['stationary_bike', 'treadmill_walk', 'elliptical', 'jump_rope']
      },
      mobility: {
        duration_min: 6,
        exercises: STANDARD_MOBILITY
      }
    },
    core: {
      duration_min: 6,
      exercises: [
        {
          exercise_id: 'reverse_crunch',
          name: 'Reverse Crunch',
          sets: 2,
          reps: 18,
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: ['Consistent from Week 2']
        },
        {
          exercise_id: 'side_plank_db_lateral_raise',
          name: 'Side Plank with DB Lateral Raise',
          sets: 2,
          reps: '12/side',
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Consistent from Week 2',
            'Enjoy this — Tabata is coming'
          ]
        }
      ]
    },
    resistance: {
      duration_min: 15,
      superset_1: {
        upper_exercise: {
          exercise_id: 'db_bench_press',
          name: 'Dumbbell Bench Press',
          sets: 2,
          reps: 8,
          rest_sec: 0,
          intensity: '75% effort',
          pr_tracked: false,
          coaching_cues: [
            'BIG CHEST DRIVES TOWARDS THE WEIGHT',
            'Same weight as Week 2 — peak intervals not peak pressing'
          ]
        },
        lower_exercise: {
          exercise_id: 'db_one_arm_snatch',
          name: 'Dumbbell One-Arm Snatch',
          sets: 2,
          reps: '5/arm',
          rest_sec: 0,
          intensity: '75% effort — explosive',
          pr_tracked: false,
          power_component: true,
          coaching_cues: [
            'Same weight as Week 2',
            'Prime the system for Tabata'
          ]
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 60
      },
      superset_2: {
        upper_exercise: {
          exercise_id: 'db_row',
          name: 'Single-Arm Dumbbell Row',
          sets: 2,
          reps: '8/arm',
          rest_sec: 0,
          intensity: '75% effort',
          pr_tracked: false,
          coaching_cues: ['Clean reps — enjoy the calm before Tabata']
        },
        lower_exercise: {
          exercise_id: 'leg_press',
          name: 'Leg Press',
          sets: 2,
          reps: 10,
          rest_sec: 0,
          intensity: '75% effort',
          pr_tracked: false,
          coaching_cues: ['Same weight as Week 2, full depth']
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 60
      }
    },
    interval: TABATA_VARIANT,
    cool_down: STANDARD_COOL_DOWN
  },

  // FRIDAY — Session C + Norwegian 4×4 PEAK
  {
    week: 3,
    day: 'friday',
    session_type: 'hybrid_c',
    session_name: 'Session C — Total Body + Norwegian 4×4 PEAK',
    total_duration_min: 61,
    warmup: {
      duration_min: 10,
      cardio: {
        exercise: 'Light bike or brisk walk',
        duration_min: 4,
        rpe: '3-4',
        options: ['stationary_bike', 'treadmill_walk', 'elliptical', 'jump_rope']
      },
      mobility: {
        duration_min: 6,
        exercises: STANDARD_MOBILITY
      }
    },
    core: {
      duration_min: 6,
      exercises: [
        {
          exercise_id: 'hanging_leg_raise',
          name: 'Hanging Leg Raise',
          sets: 2,
          reps: 12,
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: ['Consistent from Week 2 — show your progress']
        },
        {
          exercise_id: 'windshield_wipers',
          name: 'Windshield Wipers (Bent or Straight Knee)',
          sets: 2,
          reps: '10/side',
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: [
            'Option to progress to straight legs',
            'Consistent from Week 2'
          ]
        }
      ]
    },
    resistance: {
      duration_min: 15,
      superset_1: {
        lower_exercise: {
          exercise_id: 'db_jump_lunge',
          name: 'Dumbbell Jump Lunge',
          sets: 2,
          reps: '6/leg',
          rest_sec: 0,
          intensity: 'Same DB weight as Week 2',
          pr_tracked: false,
          power_component: true,
          balance_component: true,
          coaching_cues: [
            'Same weight as Week 2 — peak INTERVALS not peak lunges',
            'Explosive, soft landings'
          ]
        },
        upper_exercise: {
          exercise_id: 'db_ohp_single_leg',
          name: 'Dumbbell Overhead Press on One Leg (Both Arms)',
          sets: 2,
          reps: '8 (4 per leg stance)',
          rest_sec: 0,
          intensity: '70% effort',
          pr_tracked: false,
          balance_component: true,
          coaching_cues: [
            'Balance should feel natural by Week 3',
            'Consistency during peak week'
          ]
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 60
      },
      superset_2: {
        upper_exercise: {
          exercise_id: 'decline_pullover',
          name: 'Decline Dumbbell Pullover',
          sets: 2,
          reps: 10,
          rest_sec: 0,
          intensity: '75% effort',
          pr_tracked: false,
          coaching_cues: ['Consistent — big stretch, controlled pull']
        },
        lower_exercise: {
          exercise_id: 'seedman_deadlift',
          name: 'Seedman Deadlift',
          sets: 2,
          reps: 5,
          rest_sec: 0,
          intensity: '75-80% of recent max',
          seedman_style: true,
          seedman_pause_location: 'stretched',
          seedman_pause_duration: 3,
          seedman_rom: 'short',
          pr_tracked: false,
          coaching_cues: [
            'Same weight as Week 2 — don\'t push DL during peak interval week',
            '3-second pause, controlled'
          ]
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 60
      }
    },
    interval: NORWEGIAN_4x4_PEAK,
    cool_down: STANDARD_COOL_DOWN
  }
];

// ============================================================================
// WEEK 4: CONSOLIDATION / TEST
// Benchmark + recovery. Easier than Weeks 2-3.
// "You survived. Now let's see what you built."
// ============================================================================

const WEEK_4_WORKOUTS: HybridWorkout[] = [

  // MONDAY — Session A + Moderate Fartlek (Recovery)
  {
    week: 4,
    day: 'monday',
    session_type: 'hybrid_a',
    session_name: 'Session A — Total Body + Moderate Fartlek (Test Week)',
    total_duration_min: 50,
    warmup: {
      duration_min: 10,
      cardio: {
        exercise: 'Light bike or brisk walk',
        duration_min: 4,
        rpe: '3-4',
        options: ['stationary_bike', 'treadmill_walk', 'elliptical', 'jump_rope']
      },
      mobility: {
        duration_min: 6,
        exercises: STANDARD_MOBILITY
      }
    },
    core: {
      duration_min: 6,
      exercises: [
        {
          exercise_id: 'side_plank_leg_abduction',
          name: 'Side Plank with Leg Abduction',
          sets: 2,
          reps: '30s hold + 8 abductions per side',
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: ['Back to Week 1 volume — test week = recovery']
        },
        {
          exercise_id: 'ab_wheel_rollout',
          name: 'Ab Wheel Rollout',
          sets: 2,
          reps: 8,
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: ['Back to Week 1 volume — stay fresh for Wednesday']
        }
      ]
    },
    resistance: {
      duration_min: 14,
      superset_1: {
        upper_exercise: {
          exercise_id: 'push_press',
          name: 'Push Press',
          sets: 2,
          reps: 5,
          rest_sec: 0,
          intensity: '70% effort — lighter',
          pr_tracked: false,
          power_component: true,
          coaching_cues: [
            'TEST WEEK DELOAD — lighter, fewer reps',
            'Wake up the system, don\'t fatigue it'
          ]
        },
        lower_exercise: {
          exercise_id: 'barbell_back_squat',
          name: 'Barbell Back Squat',
          sets: 2,
          reps: 5,
          rest_sec: 0,
          intensity: '70% of recent max — lighter',
          pr_tracked: false,
          coaching_cues: ['TEST WEEK — go lighter, move well']
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 75
      },
      superset_2: {
        upper_exercise: {
          exercise_id: 'pull_up',
          name: 'Pull-Up (or Chin-Up)',
          sets: 2,
          reps: '5-6',
          rest_sec: 0,
          intensity: '65-70% effort',
          pr_tracked: false,
          coaching_cues: ['Light — save energy for Wednesday benchmark']
        },
        lower_exercise: MACHINE_ISO_DELOAD,
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 75,
        notes: ['W4: Light leg extension — test week deload. Hip thrust not needed before benchmark.']
      }
    },
    interval: MODERATE_FARTLEK,
    cool_down: STANDARD_COOL_DOWN
  },

  // WEDNESDAY — Session B + BENCHMARK TEST
  {
    week: 4,
    day: 'wednesday',
    session_type: 'hybrid_b',
    session_name: 'Session B — Total Body + BENCHMARK ASSESSMENT',
    total_duration_min: 53,
    warmup: {
      duration_min: 10,
      cardio: {
        exercise: 'Light bike or brisk walk — slightly longer for test',
        duration_min: 5,
        rpe: '3-4, building to 5 in final minute',
        options: ['stationary_bike', 'treadmill_walk', 'elliptical']
      },
      mobility: {
        duration_min: 5,
        exercises: [
          '90/90 hip stretch - 45s each side',
          "World's greatest stretch - 5 reps/side",
          'Cat/cow - 8 reps',
          'Thoracic rotations - 6/side',
          'Passive deep squat hold - 30s (shortened for test day)'
        ]
      }
    },
    core: {
      duration_min: 4,
      exercises: [
        {
          exercise_id: 'reverse_crunch',
          name: 'Reverse Crunch',
          sets: 1,
          reps: 12,
          rest_sec: 30,
          pr_tracked: false,
          coaching_cues: ['Single set — activation only. Every ounce goes to benchmark.']
        },
        {
          exercise_id: 'side_plank_db_lateral_raise',
          name: 'Side Plank with DB Lateral Raise',
          sets: 1,
          reps: '8/side',
          rest_sec: 30,
          pr_tracked: false,
          coaching_cues: ['Single set — light, quick']
        }
      ]
    },
    resistance: {
      duration_min: 12,
      superset_1: {
        upper_exercise: {
          exercise_id: 'db_bench_press',
          name: 'Dumbbell Bench Press',
          sets: 2,
          reps: 6,
          rest_sec: 0,
          intensity: '65% effort — LIGHT',
          pr_tracked: false,
          coaching_cues: ['TEST DAY — lighter than any other week']
        },
        lower_exercise: {
          exercise_id: 'db_one_arm_snatch',
          name: 'Dumbbell One-Arm Snatch',
          sets: 2,
          reps: '4/arm',
          rest_sec: 0,
          intensity: '65% effort — activation only',
          pr_tracked: false,
          power_component: true,
          coaching_cues: [
            'Reduced reps, lighter weight',
            'Just enough to activate CNS and prime HR'
          ]
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 60
      },
      superset_2: {
        upper_exercise: {
          exercise_id: 'db_row',
          name: 'Single-Arm Dumbbell Row',
          sets: 2,
          reps: '6/arm',
          rest_sec: 0,
          intensity: '65% effort',
          pr_tracked: false,
          coaching_cues: ['Light, smooth pulls']
        },
        lower_exercise: {
          exercise_id: 'leg_press',
          name: 'Leg Press',
          sets: 2,
          reps: 8,
          rest_sec: 0,
          intensity: '65% effort',
          pr_tracked: false,
          coaching_cues: ['LIGHT — then head to your test modality']
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 90,
        notes: ['Extra rest before benchmark — let HR settle to 70-75%']
      }
    },
    interval: BENCHMARK_TEST,
    cool_down: {
      duration_min: 6,
      components: [
        {
          name: 'Extended Walk-Down',
          duration_min: 3,
          instructions: [
            'Continue moving at very easy pace on test modality',
            'Let HR drift down — don\'t stop abruptly',
            'Hydrate'
          ]
        },
        {
          name: 'Box Breathing',
          duration_min: 3,
          instructions: [
            'Inhale 4s → Hold 4s → Exhale 4s → Hold 4s',
            '8-10 cycles',
            'RECORD YOUR BENCHMARK SCORE before you forget',
            'This number tracks VO2 progress for the next 12 weeks'
          ]
        }
      ]
    }
  },

  // FRIDAY — Session C + Light Tempo (Block Finisher)
  {
    week: 4,
    day: 'friday',
    session_type: 'hybrid_c',
    session_name: 'Session C — Total Body + Light Tempo (Block Finisher)',
    total_duration_min: 50,
    warmup: {
      duration_min: 10,
      cardio: {
        exercise: 'Light bike or brisk walk',
        duration_min: 4,
        rpe: '3-4',
        options: ['stationary_bike', 'treadmill_walk', 'elliptical', 'jump_rope']
      },
      mobility: {
        duration_min: 6,
        exercises: STANDARD_MOBILITY
      }
    },
    core: {
      duration_min: 6,
      exercises: [
        {
          exercise_id: 'hanging_leg_raise',
          name: 'Hanging Leg Raise',
          sets: 2,
          reps: 10,
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: ['Back to Week 1 volume — easy finish']
        },
        {
          exercise_id: 'windshield_wipers',
          name: 'Windshield Wipers (Bent Knee)',
          sets: 2,
          reps: '8/side',
          rest_sec: 45,
          pr_tracked: false,
          coaching_cues: ['Back to Week 1 volume — block finisher']
        }
      ]
    },
    resistance: {
      duration_min: 14,
      superset_1: {
        lower_exercise: {
          exercise_id: 'db_jump_lunge',
          name: 'Dumbbell Jump Lunge',
          sets: 2,
          reps: '5/leg',
          rest_sec: 0,
          intensity: 'Light DBs — reduced volume',
          pr_tracked: false,
          power_component: true,
          balance_component: true,
          coaching_cues: [
            'Reduced reps (6 → 5) — block finisher',
            'Light, explosive, fun'
          ]
        },
        upper_exercise: {
          exercise_id: 'db_ohp_single_leg',
          name: 'Dumbbell Overhead Press on One Leg (Both Arms)',
          sets: 2,
          reps: '8 (4 per leg stance)',
          rest_sec: 0,
          intensity: '65% effort',
          pr_tracked: false,
          balance_component: true,
          coaching_cues: [
            'Light — block finisher',
            'Notice how much your balance improved over 4 weeks'
          ]
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 75
      },
      superset_2: {
        upper_exercise: {
          exercise_id: 'decline_pullover',
          name: 'Decline Dumbbell Pullover',
          sets: 2,
          reps: 8,
          rest_sec: 0,
          intensity: '65-70% effort',
          pr_tracked: false,
          coaching_cues: ['Light — enjoy the stretch, block almost done']
        },
        lower_exercise: {
          exercise_id: 'seedman_deadlift',
          name: 'Seedman Deadlift',
          sets: 2,
          reps: 4,
          rest_sec: 0,
          intensity: '70-75% of recent max',
          seedman_style: true,
          seedman_pause_location: 'stretched',
          seedman_pause_duration: 3,
          seedman_rom: 'short',
          pr_tracked: false,
          coaching_cues: [
            'Reduced reps (5 → 4) and lighter load',
            'Last Seedman DL of the block — maintain the pattern'
          ]
        },
        rest_between_pair_sec: 0,
        rest_after_superset_sec: 75
      }
    },
    interval: LIGHT_TEMPO_RECOVERY,
    cool_down: {
      duration_min: 5,
      components: [
        {
          name: 'Walk / Light Pedal',
          duration_min: 2,
          instructions: [
            'Easy movement — VO2 block COMPLETE'
          ]
        },
        {
          name: 'Box Breathing (Block Closer)',
          duration_min: 3,
          instructions: [
            'Inhale 4s → Hold 4s → Exhale 4s → Hold 4s',
            '10 cycles — take your time',
            'Reflect: favorite interval protocol? Best modality?',
            'Note your test modality and score — the monthly maintenance benchmark must match it',
            'NEXT WEEK: Drive block. Fresh shoulders, OHP and hip thrust emphasis. Get excited.'
          ]
        }
      ]
    }
  }
];

// ============================================================================
// EXPORT: Complete Block Data
// ============================================================================

export const VO2_MAX_BUILDING_BLOCK: VO2Block = {
  block_name: 'Engine Block (VO2 Max Building)',
  block_type: 'vo2_max',
  tier: 'efficient',
  annual_positions: [
    // Field name preserved for schema compatibility; values reflect the 22-week cycle
    'Weeks 9-13 of the 22-week cycle (position 3 of 5: Push → Pull → ENGINE → Drive → Balance)',
    'Cycle runs ~2×/year — next Engine block arrives Weeks 9-13 of the following cycle',
    'VO2 peak at Week 13 → Week 22 retest gap = ~9 weeks, inside maintenance window'
  ],
  split_type: 'hybrid_total_body',
  weekly_frequency: 3,
  total_weeks: 4,
  workouts: [
    ...WEEK_1_WORKOUTS,
    ...WEEK_2_WORKOUTS,
    ...WEEK_3_WORKOUTS,
    ...WEEK_4_WORKOUTS
  ],
  interval_protocol_library: [
    TEMPO_INTERVALS_FOUNDATION,
    TEMPO_INTERVALS_BUILD,
    EASY_FARTLEK,
    MODERATE_FARTLEK,
    NORWEGIAN_4x4_BUILD,
    NORWEGIAN_4x4_PEAK,
    BANGSBO_30_20_10,
    TABATA_VARIANT,
    BENCHMARK_TEST,
    LIGHT_TEMPO_RECOVERY
  ],
  maintenance_protocol: {
    description: 'VO2 maintenance during the Drive + Balance blocks (Weeks 14-21; ~9 weeks from Engine peak to Week 22 retest)',
    frequency: '1× HIIT per week (minimum) + 1-2× LISS (recommended)',
    hiit_structure: {
      default: '12-15 min interval finisher after one lifting session per week',
      protocol_rotation: 'Rotate: 4×4 (3 rounds), 30-20-10 (2 blocks), tempo intervals',
      escalation_trigger: 'Monthly benchmark drops >3% → add second HIIT session',
      emergency_trigger: 'Benchmark drops >5% → consider triggering next VO2 block early'
    },
    monthly_benchmark: {
      test: 'Same test as Week 4 benchmark (Cooper 12-min or 20-min TT)',
      modality: 'MUST match VO2 block test modality for valid comparison',
      when: 'Every 4 weeks during lifting blocks, on lighter session day',
      tracking: 'Record score, compare to post-block peak, plot trend'
    }
  },
  liss_prescription: {
    frequency: '1-2 times per week',
    duration: '30-45 minutes',
    intensity: 'Conversational pace — RPE 3-4, HR 60-70% max',
    framing: 'This is your fun movement time, not a workout.',
    suggested_activities: [
      'Walking', 'Rucking', 'Swimming', 'Cycling', 'Dancing',
      'Hiking', 'Recreational sports', 'Yoga flow'
    ],
    notes: [
      'Rucking and swimming particularly recommended for lifters',
      'LISS supports aerobic base that makes HIIT more effective',
      'This is PERMISSION to move, not a prescription'
    ]
  },
  benchmark_testing: {
    options: [
      {
        name: 'Cooper 12-Minute Test',
        description: 'Cover maximum distance in 12 minutes',
        metric: 'Total distance (meters or miles)',
        modalities: ['treadmill', 'outdoor_run', 'track']
      },
      {
        name: '20-Minute Time Trial',
        description: 'Maximum average output for 20 minutes',
        metric: 'Average watts (bike/rower) or average pace (run)',
        modalities: ['bike', 'rower', 'treadmill', 'outdoor_run']
      }
    ],
    rules: [
      'Choose ONE test and ONE modality — use it every time',
      'Test at end of each VO2 block (Week 4) and monthly during maintenance',
      'Record: score, date, RPE, HR data, how you felt',
      'Decline >3% = add maintenance HIIT, >5% = consider early VO2 block'
    ]
  },
  key_progressions: [
    // Block structure
    'BLOCK TYPE: 3×/week hybrid total body sessions (Efficient tier)',
    'SESSION TEMPLATE: Push + Pull + Hinge + (Squat or Single-Leg) + Core',
    'SESSION ORDER: Lift FIRST → Intervals SECOND (protects strength, primes HR)',
    'UPPER/LOWER SUPERSET PAIRINGS: manage fatigue, each set pushes 75-80%',
    // Exercise map
    'SESSION A: Push Press (power/v.press) + BB Squat / Pull-Up (v.pull) + Hip Thrust or Machine Iso',
    'SESSION B: DB Bench (h.press) + DB Snatch (power/hinge) / DB Row (h.pull) + Leg Press (squat)',
    'SESSION C: DB Jump Lunge (power/SL) + DB OHP on 1 Leg (v.press/balance) / Decline Pullover (pull) + Seedman DL (hinge)',
    // Power
    'POWER MOVES DO TRIPLE DUTY: power stimulus + movement pattern + HR driver',
    'STRENGTH-BASED POWER: push press, snatch, jump lunges > box jumps/plyo',
    // Unique exercises
    'SEEDMAN DL: only Seedman exercise in block — heavy loading, fewer reps, efficient maintenance',
    'DECLINE PULLOVER: lats/chest/triceps via shoulder extension — zero grip/back conflict with DL',
    'LEG PRESS: heavy squat maintenance with zero spinal load',
    'OHP ON 1 LEG: both arms simultaneously — faster, still challenges balance',
    // Rotations
    'SESSION A LOWER SS2 ROTATION: Hip Thrust (W1+W3) / Machine Iso (W2: leg curl, W4: leg ext light)',
    'MACHINE ISO provides targeted maintenance without spinal load or grip demand',
    // Volume
    'VOLUME INVERSE: 3 sets (W1) → 2 sets (W2-3) → 2 sets deloaded (W4)',
    'INTERVAL PROGRESSION: Tempo/Fartlek (W1) → 4×4+30-20-10 (W2) → 4×4+Tabata (W3) → Benchmark (W4)',
    // Core
    'CORE A: Side Plank + Leg Abduction (frontal) + Ab Wheel (anti-extension)',
    'CORE B: Reverse Crunch (sagittal) + Side Plank + DB Lat Raise (frontal)',
    'CORE C: Hanging Leg Raise (sagittal) + Windshield Wipers (transverse)',
    'Every session = multi-planar core coverage',
    // Weekly coverage (CORRECTED from v2 audit)
    'WEEKLY: squat ×2, hinge ×2, h.press ×1, h.pull ×1, v.press ×2, v.pull ×1, pull (pullover) ×1',
    'WEEKLY: single-leg ×1, balance ×1, frontal ×2-3, rotation ×1, power ×3',
    'WEEKLY: hip thrust ×1 (W1+W3) or machine iso ×1 (W2+W4)',
    // Fatigue management
    'ZERO grip/back conflict: pullover pairs with Seedman DL, pull-ups after press/squat',
    'Jump lunge grip recovered before pull-ups (different supersets in Session C)',
    // Tier scaling
    '3 HIIT sessions/week = research-supported dose, same across ALL tiers',
    'Tiers scale LIFTING around fixed 3× conditioning core',
    'OPTIMAL TIER ADD-ON: 4th lifting-only session for movement quality work'
  ]
};

export default VO2_MAX_BUILDING_BLOCK;

/**
 * IMPLEMENTATION NOTES FOR CODING CLAUDE:
 *
 * 1. TOTAL BODY TEMPLATE (every session):
 *    Push + Pull + Hinge + (Squat or Single-Leg) + Core
 *    Power move occupies one slot (triple duty)
 *    NOT specialized days — every session is well-rounded
 *
 * 2. UPPER/LOWER SUPERSET PAIRINGS (FINAL):
 *    Session A: Push Press (upper) + BB Squat (lower) / Pull-Up (upper) + Hip Thrust or Iso (lower)
 *    Session B: DB Bench (upper) + DB Snatch (lower) / DB Row (upper) + Leg Press (lower)
 *    Session C: DB Jump Lunge (lower) + DB OHP 1-Leg (upper) / Decline Pullover (upper) + Seedman DL (lower)
 *
 * 3. FATIGUE MANAGEMENT DECISIONS:
 *    - Push press + squat: same rack, bar on shoulders/overhead = zero grip conflict with pull-ups in SS2
 *    - Pull-up in Session A SS2: grip 100% fresh from pressing/squatting
 *    - DB bench + DB snatch: chest rests during explosive hips, zero overlap
 *    - DB row + leg press: zero overlap
 *    - Decline pullover + Seedman DL: THE zero-conflict pairing (shoulder extension vs hip extension,
 *      cupped DB grip vs barbell grip, zero back/grip competition)
 *    - Jump lunge → OHP on 1 leg (SS1) → pullover → Seedman DL (SS2):
 *      jump lunge grip doesn't affect pullover (cupped DB) or DL (barbell, different demand)
 *
 * 4. SESSION A LOWER SS2 ROTATION:
 *    Week 1: Barbell Hip Thrust (3 sets) — glute maintenance, shortened position
 *    Week 2: Leg Curl (2 sets) — hamstring maintenance, machine
 *    Week 3: Barbell Hip Thrust (2 sets) — glute maintenance, peak week
 *    Week 4: Leg Extension light (2 sets) — quad maintenance, test week deload
 *    Alternating pattern: hip thrust on foundation + peak weeks, machine iso on build + test weeks
 *
 * 5. SEEDMAN DEADLIFT — ONLY SEEDMAN IN THE BLOCK:
 *    Eccentric isometric with 3-second pause in stretched position
 *    Short ROM (mid-shin, not floor)
 *    Heavier loading with fewer reps = efficient strength maintenance
 *    Now in Session C paired with decline pullover (moved from Session A in v3)
 *
 * 6. DECLINE PULLOVER AS "PULL":
 *    Loads lats through shoulder extension (not scapular retraction)
 *    Also hits chest and triceps
 *    Zero grip fatigue, zero upper back fatigue
 *    Counts as the pull in Session C's template
 *    Weekly pulling: Session A pull-up (v.pull) + Session B row (h.pull) + Session C pullover (lat pull)
 *
 * 7. CORE PLANE DISTRIBUTION (fixed from v2 audit):
 *    Session A: Frontal (side plank + abduction) + Sagittal (ab wheel) — multi-planar ✓
 *    Session B: Sagittal (reverse crunch) + Frontal (side plank + lat raise) — multi-planar ✓
 *    Session C: Sagittal (hanging leg raise) + Transverse (windshield wipers) — multi-planar ✓
 *    No double-sagittal sessions. Every session covers 2 planes.
 *
 * 8. SINGLE-LEG OHP EXECUTION:
 *    Stand on one leg, press BOTH dumbbells overhead simultaneously
 *    Both arms = faster than single-arm, still challenges balance
 *    Switch standing leg halfway (4 reps per stance)
 *    Lighter weight than bilateral — balance limits load
 *
 * 9. VOLUME PROGRESSION:
 *    Week 1: 3 sets per exercise, moderate intervals (foundation)
 *    Week 2: 2 sets per exercise, Norwegian 4×4 3-round + 30-20-10 enter
 *    Week 3: 2 sets per exercise, Norwegian 4×4 4-round + Tabata (peak)
 *    Week 4: 2 sets deloaded, benchmark test + recovery intervals
 *
 * 10. WEEKLY PATTERN AUDIT (CORRECTED v3):
 *     Squat: A (BB squat) + B (leg press) = 2×
 *     Hinge: B (DB snatch) + C (Seedman DL) = 2×
 *     H.Press: B (DB bench) = 1×
 *     H.Pull: B (DB row) = 1×
 *     V.Press: A (push press) + C (OHP on 1 leg) = 2×
 *     V.Pull: A (pull-up) = 1×
 *     Pull (pullover): C (decline pullover) = 1×
 *     Single-leg: C (jump lunge) = 1×
 *     Balance: C (OHP on 1 leg) = 1×
 *     Frontal: A core + B core (side planks ×2) = 2×
 *     Rotation: C core (windshield wipers) = 1×
 *     Power: A (push press) + B (snatch) + C (jump lunge) = 3×
 *     Glute (shortened): A (hip thrust, W1+W3) = every other week
 *
 * 11. INTERVAL FREQUENCY = FIXED ACROSS ALL TIERS:
 *     3×/week HIIT = research dose. Tiers scale LIFTING around it.
 *     Efficient: 3 hybrid sessions
 *     Optimal: 3 hybrid + 1 lifting-only
 *     Aggressive: 3 hybrid + 1 lifting + 1 LISS or lighter lifting
 *
 * 12. OPTIMAL TIER CANDIDATES (4th session):
 *     Lateral lunge (frontal plane in resistance work)
 *     Landmine rotation work (rotation in resistance)
 *     Additional balance challenges
 *     Loaded carries
 *     Extra hip thrust / glute isolation
 *     Extra core volume
 *     30-40 min, no intervals
 */
