"use client";

import { useState } from "react";
import { browseSwap, type SwapDay, type SwapTarget } from "@/lib/manualSwap";
import { findDemoUrl } from "@/lib/exerciseVideos";
import type { EquipmentTier } from "@/lib/equipmentTier";
import { DemoPlayer } from "./DemoPlayer";

type Props = {
  day: SwapDay;
  target: SwapTarget;
  tier: EquipmentTier;
  onChoose: (name: string) => void;
  onAsk: () => void;
};

export function SwapMenu({ day, target, tier, onChoose, onAsk }: Props) {
  const [open, setOpen] = useState(false);
  const [choice, select] = useState("");
  const menu = browseSwap(day, target, tier);
  if (!menu) return null;
  const picked = menu.options.find(option => option.name === choice);
  const path = picked && findDemoUrl(picked.name);
  return <div>
    <button type="button" style={{ minHeight: 44 }} aria-expanded={open}
      onClick={() => { select(""); setOpen(!open); }}>{open ? "Close choices" : "Swap this exercise"}</button>
    {open && <fieldset>
      <legend>Alternatives for {target.name}</legend>
      {menu.locked && <p role="status">You’ve started this exercise. Your entries are protected.</p>}
      {menu.options.map(option => <button key={option.name} type="button" aria-pressed={choice === option.name}
        style={{ display: "block", minHeight: 44 }} onClick={() => select(option.name)}>{option.name}</button>)}
      {picked && path && <DemoPlayer title={picked.name} path={path} cue={picked.cue} />}
      {picked && !path && <p>{picked.cue}</p>}
      {picked && <button type="button" style={{ minHeight: 44 }} disabled={menu.locked}
        onClick={() => { onChoose(picked.name); select(""); setOpen(false); }}>Swap it</button>}
      <button type="button" style={{ minHeight: 44 }} onClick={onAsk}>Ask Spotter</button>
    </fieldset>}
  </div>;
}
