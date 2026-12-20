// injuries.ts — an injury the member tells us about ONCE.
//
// October 2026: a new member canceled partly because she "felt her injury
// wasn't well enough accounted for". Pain only ever existed per session — the
// "Something hurts" panel, the check-in pain flag, Spotter's adjust_workout —
// and nothing survived to the next day, so she had to explain her knee again
// every time she trained. A saved injury lives on the profile until she clears
// it, and every surface reads it from here.
//
// Nothing here invents programming. Whether a day loads the injured area is
// decided by Derek's own pain playbook rules (`fallbackPainAdjust`, the
// deterministic table in adjustFallback.ts): if those rules would change
// nothing, the day doesn't load it. Fitting the day uses the same pain
// adjustment the "Something hurts" panel already runs.
//
// Pure, Firebase-free and import-free (types aside), so the chat client and
// the prompt builders can use it without pulling in the adjust engine. Which
// days load an injury lives in injuryDays.ts, which does need that engine.

import type { PainRegion } from "./adjustFallback";

export type InjuryRegion = PainRegion | "other";
export type InjurySide = "left" | "right" | "both";

export interface SavedInjury {
  region: InjuryRegion;
  side?: InjurySide;
  /** Her words, short: "achy on stairs", "old ACL repair". */
  note?: string;
  /** ISO date it was saved. Derek's playbook: no improvement after two weeks
   *  means recommend a professional, so the age of an injury matters. */
  since: string;
}

/** The six areas Derek's pain playbook covers, plus "somewhere else". */
export const INJURY_REGIONS: { key: InjuryRegion; label: string; sided: boolean }[] = [
  { key: "knee", label: "Knee", sided: true },
  { key: "low back", label: "Low back", sided: false },
  { key: "shoulder", label: "Shoulder", sided: true },
  { key: "elbow/wrist", label: "Elbow or wrist", sided: true },
  { key: "hip", label: "Hip", sided: true },
  { key: "ankle", label: "Ankle or foot", sided: true },
  { key: "other", label: "Somewhere else", sided: false },
];

const REGION_KEYS = new Set(INJURY_REGIONS.map((r) => r.key));
export const MAX_INJURIES = 4;
export const MAX_NOTE = 80;

/** Clean whatever is stored (or proposed by Spotter) into a valid list. */
export function normalizeInjuries(raw: unknown): SavedInjury[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedInjury[] = [];
  for (const r of raw) {
    const region = (r as { region?: unknown })?.region;
    if (typeof region !== "string" || !REGION_KEYS.has(region as InjuryRegion)) continue;
    const sideRaw = (r as { side?: unknown }).side;
    const side = sideRaw === "left" || sideRaw === "right" || sideRaw === "both" ? sideRaw : undefined;
    const noteRaw = (r as { note?: unknown }).note;
    const note = typeof noteRaw === "string" ? noteRaw.trim().slice(0, MAX_NOTE) : "";
    const sinceRaw = (r as { since?: unknown }).since;
    const since = typeof sinceRaw === "string" && sinceRaw ? sinceRaw : new Date(0).toISOString();
    const regionDef = INJURY_REGIONS.find((d) => d.key === region);
    const inj: SavedInjury = {
      region: region as InjuryRegion,
      ...(side && regionDef?.sided ? { side } : {}),
      ...(note ? { note } : {}),
      since,
    };
    // One entry per region and side; the later one wins (it is the edit).
    const at = out.findIndex((o) => o.region === inj.region && o.side === inj.side);
    if (at >= 0) out[at] = inj;
    else out.push(inj);
  }
  return out.slice(0, MAX_INJURIES);
}

/** "left knee", "low back", "both shoulders", "elbow or wrist". */
export function injuryLabel(i: Pick<SavedInjury, "region" | "side" | "note">): string {
  const def = INJURY_REGIONS.find((d) => d.key === i.region);
  if (i.region === "other") return i.note ? i.note : "an injury";
  const base = (def?.label ?? i.region).toLowerCase();
  if (i.side === "both") {
    const plural: Partial<Record<InjuryRegion, string>> = {
      "elbow/wrist": "elbows or wrists",
      ankle: "ankles or feet",
    };
    return `both ${plural[i.region] ?? `${base}s`}`;
  }
  return i.side ? `${i.side} ${base}` : base;
}

/** "your left knee", "your low back and right shoulder". */
export function injuriesPhrase(list: Pick<SavedInjury, "region" | "side" | "note">[]): string {
  const labels = list.map(injuryLabel);
  if (labels.length === 0) return "";
  const joined =
    labels.length === 1 ? labels[0] : `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
  return list.length === 1 && list[0].region === "other" && list[0].note ? joined : `your ${joined}`;
}

/**
 * The note handed to the pain adjustment, in the same shape a member types
 * into "Something hurts". The region word comes first because the
 * deterministic fallback reads the first region it finds.
 */
export function injuryNote(list: SavedInjury[]): string {
  return list
    .map((i) => {
      const where = injuryLabel({ ...i, note: i.region === "other" ? i.note : undefined });
      return i.note && i.region !== "other" ? `${where} (${i.note})` : where;
    })
    .join("; ")
    .concat(list.length ? ". Saved injury: train around it." : "");
}

/** A Spotter save/clear applied to the saved list. Saving an area again
 *  updates it (same region and side) and keeps its original date. */
export function applyInjuryAction(
  list: SavedInjury[],
  action:
    | { name: "save_injury"; region: InjuryRegion; side?: InjurySide; note?: string }
    | { name: "clear_injury"; region: InjuryRegion | "all" },
  now: Date = new Date()
): SavedInjury[] {
  if (action.name === "clear_injury") {
    return action.region === "all" ? [] : list.filter((i) => i.region !== action.region);
  }
  const prev = list.find((i) => i.region === action.region && i.side === action.side);
  return normalizeInjuries([
    ...list,
    {
      region: action.region,
      ...(action.side ? { side: action.side } : {}),
      ...(action.note ? { note: action.note } : prev?.note ? { note: prev.note } : {}),
      since: prev?.since ?? now.toISOString(),
    },
  ]);
}

/** Days since it was saved, for the two-week check-in. */
export function injuryAgeDays(i: SavedInjury, now: Date = new Date()): number {
  const t = Date.parse(i.since);
  if (!isFinite(t) || t <= 0) return 0;
  return Math.floor((now.getTime() - t) / 86400000);
}

/**
 * Prompt text for Spotter, the Today brief and the adjust call. Addressed to
 * the MODEL, never rendered. Empty when nothing is saved, so a member without
 * an injury gets exactly the prompt she got before.
 */
export function savedInjuriesBlock(list: SavedInjury[], now: Date = new Date()): string {
  if (!list.length) return "";
  const lines = list.map((i) => {
    const days = injuryAgeDays(i, now);
    const age = days >= 1 ? `, on file ${days} day${days === 1 ? "" : "s"}` : "";
    const note = i.note && i.region !== "other" ? ` (${i.note})` : "";
    return `- ${injuryLabel(i)}${note}${age}`;
  });
  const longest = Math.max(...list.map((i) => injuryAgeDays(i, now)));
  return `SAVED INJURIES (the member told the app once so they never have to repeat it; it stays until they clear it):
${lines.join("\n")}
- Treat these as known. Work AROUND them in anything you suggest, using Derek's pain playbook, and never name a movement that loads one without saying how it has been fitted.
- Never diagnose and never alarm. Don't ask them to re-explain it.${
    longest >= 14
      ? `\n- One has been on file two weeks or more. Derek's rule: no improvement after two weeks means seeing a professional. You may ask ONCE, kindly, whether it's improving, and suggest that if it isn't.`
      : ""
  }`;
}
