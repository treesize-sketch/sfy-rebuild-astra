// gearRecommendations.ts — what one cheap piece of kit would unlock next.
//
// WHY THIS EXISTS (Derek, 2026-08-03): "when someone like Veronica says they
// have no equipment, could Spotter recommend some inexpensive basic options like
// a band set or weighted vest?"
//
// Yes — and the constraint that makes it honest is that every item below is
// already load-bearing somewhere in the deterministic playbook. Nothing here is
// a shopping opinion. Each entry names gear that `equipmentTier.ts` ALREADY
// substitutes toward (Band Lat Pulldown, Band Woodchop, DB everything) or that
// the KB already prescribes by name (rucking with "a weighted vest or a
// backpack", §12.2 LISS). If a future edit adds gear here that the playbook
// can't actually use, the recommendation becomes a sales pitch. Don't.
//
// ---------------------------------------------------------------------------
// NO PURCHASE LINKS. NO AFFILIATE TAGS. NOT AN OVERSIGHT — see
// BRAIN_DUMP_2026-08-03.md. Derek asked about Amazon affiliate links; that needs
// his associate tag, an FTC-compliant disclosure on any surface carrying one,
// and a decision about whether a $22/mo coaching product also sells its members
// gear. All three are his calls, none are code, and the audience (plant-based,
// 40+, actively AI- and sales-averse) is the wrong one to guess with. The
// recommendation stands on its own without a link.
// ---------------------------------------------------------------------------
//
// Dependency-free so pure tests can import it.

export type EquipmentTier = "full_gym" | "home_basic" | "bodyweight";

export interface GearItem {
  /** Generic category, never a brand. */
  name: string;
  /** Honest ballpark, in words — the point is "this is cheap", not a price quote. */
  cost: string;
  /** What it changes about THEIR sessions. Must be traceable to the playbook. */
  unlocks: string;
  /** Why this one first. */
  why: string;
}

/** For a member with nothing. Ordered — the first item is the recommendation;
 * the rest exist so Spotter can answer "what after that?" without improvising. */
const BODYWEIGHT_LADDER: GearItem[] = [
  {
    name: "A set of resistance bands with handles and a door anchor",
    cost: "usually under $30",
    unlocks:
      "pulling work with real progression — banded pulldowns and rows instead of only inverted rows off a table, plus banded chops for the rotational work",
    why: "Pulling is the pattern bodyweight training is worst at, and it's the one the Pull block is built on. One band set fixes the biggest hole in a no-equipment program.",
  },
  {
    name: "One adjustable dumbbell, or a couple of fixed ones",
    cost: "the most expensive item here, but one is enough to start",
    unlocks:
      "goblet squats, single-arm rows, dumbbell RDLs and presses — the whole home-gym version of the program rather than the bodyweight version",
    why: "A single dumbbell moves you from progressing by leverage to progressing by load, which is simpler to keep adding to over months.",
  },
  {
    name: "A weighted vest",
    cost: "moderate",
    unlocks: "loaded push-ups, squats and step-ups, and rucking for your easy cardio session",
    why: "It adds load to movements you already do well, and it makes a walk count for more without making it feel like a workout. A loaded backpack does the same job for free if you'd rather test the idea first.",
  },
  {
    name: "A doorway pull-up bar",
    cost: "usually under $30",
    unlocks: "dead hangs (one of the five life tests) and the whole pull-up progression",
    why: "Worth it mainly because the dead hang is something we actually measure — you can't retest what you can't hang from. Check your door frame first; not every one takes them.",
  },
];

/** For a member who already has dumbbells and bands. */
const HOME_BASIC_LADDER: GearItem[] = [
  {
    name: "A doorway pull-up bar",
    cost: "usually under $30",
    unlocks: "dead hangs for your longevity retest, and real vertical pulling instead of banded pulldowns",
    why: "It's the one gap dumbbells and bands can't cover, and the dead hang is a test we score you on.",
  },
  {
    name: "Heavier dumbbells, or an adjustable pair",
    cost: "varies a lot",
    unlocks: "keeping the main lifts heavy enough to stay in the prescribed rep ranges on peak weeks",
    why: "The most common reason a home program stalls isn't the exercises — it's running out of load on the strength primary.",
  },
  {
    name: "A weighted vest",
    cost: "moderate",
    unlocks: "loaded carries and step-ups, and rucking for your easy cardio session",
    why: "Adds load to the movements you already do well, and turns a walk into something that counts. A loaded backpack tests the idea for free.",
  },
];

export function gearLadderFor(tier: EquipmentTier | undefined): GearItem[] {
  if (tier === "bodyweight") return BODYWEIGHT_LADDER;
  if (tier === "home_basic") return HOME_BASIC_LADDER;
  return []; // full_gym has everything the program asks for.
}

/** The single next thing, or null when there's nothing honest to suggest. */
export function nextGearFor(tier: EquipmentTier | undefined): GearItem | null {
  return gearLadderFor(tier)[0] ?? null;
}

/**
 * Prompt block. Spotter is told what it MAY say and, more importantly, when it
 * may say it — unprompted gear suggestions to someone who just told you they
 * have no equipment reads as "you bought the wrong product".
 */
export function gearCoachBlock(tier: EquipmentTier | undefined): string {
  const ladder = gearLadderFor(tier);
  if (!ladder.length) return "";

  const lines = [
    `GEAR (only if they ask, or if they hit a wall the gear would fix — NEVER volunteered out of nowhere):`,
    `- This member trains ${tier === "bodyweight" ? "with no equipment" : "at home with dumbbells and bands"}. Their program already works as it is. Say that first, and mean it: the sessions they're getting are the real program, not a consolation version.`,
    `- If they ask what to buy, or they're frustrated that a movement won't progress, you may name ONE item — the first one below — and what it unlocks. One item, one sentence, no list.`,
    `- Never name a brand, never quote a price beyond "cheap"/"under about thirty dollars", never link anywhere, and never imply the program needs it.`,
    ...ladder.map((g, i) => `  ${i + 1}. ${g.name} (${g.cost}) — unlocks ${g.unlocks}. Reason: ${g.why}`),
  ];
  return lines.join("\n");
}
