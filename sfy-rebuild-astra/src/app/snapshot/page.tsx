"use client";
import { useState } from "react";
import BalanceTimer from "@/components/BalanceTimer";

// Standalone public balance practice. This page collects no identity or readings.
export default function Snapshot() {
  const [best,setBest] = useState<number>();
  return <main className="shell">
    <p className="eyebrow">Youthspan Snapshot · Practice</p>
    <h1>Single-leg balance</h1>
    <p className="my-4">Hands on hips, eyes open. Tap Start as you lift one foot, and tap again the moment it touches down or your hands leave your hips. 3 tries on each leg — we stop at 60 seconds and keep your best.</p>
    <BalanceTimer value={best?.toString()} onBest={setBest} onClear={()=>setBest(undefined)}
      doneNote="Practice complete. This reading is temporary."/>
  </main>;
}
