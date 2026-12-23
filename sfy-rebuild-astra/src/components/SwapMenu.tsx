"use client";

import { useState } from "react";
import { browseSwap, type SwapDay, type SwapTarget } from "@/lib/manualSwap";
import { findDemoUrl } from "@/lib/exerciseVideos";
import type { EquipmentTier } from "@/lib/equipmentTier";
import { shortCue } from "@/lib/cueText";
import { dashFreeText } from "@/lib/dashFree";
import { DemoPlayer } from "./DemoPlayer";

type Props = {
  day: SwapDay;
  target: SwapTarget;
  tier: EquipmentTier;
  onChoose: (name: string) => void;
  onAsk: () => void;
};

export function SwapMenu({ day, target, tier, onChoose, onAsk }: Props) {

  const [choice, select] = useState("");
  const menu = browseSwap(day, target, tier);
  if (!menu) return null;
  const picked = menu.options.find(option => option.name === choice);
  const cue = !picked ? "" : dashFreeText(shortCue(picked.cue || "", { maxWords: Number.POSITIVE_INFINITY, exerciseName: picked.name }));
  const path = picked && findDemoUrl(picked.name);
  return <details className="swap" onToggle={e=>{if(!e.currentTarget.open)select("");}}>
    <summary>Swap exercise</summary>
    <fieldset>
      <legend>Alternatives for {target.name}</legend>
      {menu.options.some(o=>findDemoUrl(o.name)) && <p>Tap ▶ to watch any of these first. Nothing changes until you press Swap it.</p>}
      {menu.locked && <p role="status">You’ve started this exercise. Your entries are protected.</p>}
      {menu.options.map(option => <button key={option.name} type="button" aria-pressed={choice === option.name}
        style={{ display: "block", minHeight: 44 }} onClick={() => select(option.name)}>{option.name}{findDemoUrl(option.name) && <span aria-hidden> ▶</span>}</button>)}
      {picked && path && <DemoPlayer title={picked.name} path={path} cue={cue} />}
      {picked && !path && <p>{cue}</p>}
      {picked && <button type="button" style={{ minHeight: 44 }} disabled={menu.locked}
        onClick={() => { onChoose(picked.name); select(""); }}>Swap it</button>}
      <button type="button" style={{ minHeight: 44 }} onClick={onAsk}>Something else: tell Spotter</button>
    </fieldset>
  </details>;
}
