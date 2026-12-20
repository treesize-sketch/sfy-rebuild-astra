"use client";

import { useState } from "react";
import Image from "next/image";
import AppTour from "@/components/AppTour";

// Stand-in for the dashboard's top: same Settings button and NEXT UP card
// anchors the tour spotlights, sample copy only.
export default function AppTourReview() {
  const [open, setOpen] = useState(true);
  return (
    <div className="max-w-xl mx-auto px-4 py-6" style={{ minHeight: "140vh" }}>
      <button data-tour="settings" className="absolute left-4 top-4 text-xs opacity-50" style={{ fontWeight: 700 }}>
        Settings
      </button>
      <div className="flex flex-col items-center text-center mb-5">
        <Image src="/logo.png" alt="SFY" width={96} height={96}
          style={{ height: 88, width: 88, borderRadius: "50%", objectFit: "cover", boxShadow: "0 0 0 3px rgba(167,244,50,0.55)" }} />
        <div className="mt-2 font-extrabold tracking-tight" style={{ color: "var(--sfy-lime)", fontSize: "1.35rem" }}>
          Stronger. Faster. Younger.
        </div>
      </div>
      <div className="card mb-5 text-center" style={{ padding: "18px 20px" }}>
        <p className="italic">&ldquo;Sample quote of the day.&rdquo;</p>
      </div>
      <div data-tour="today">
        <div className="card-light mb-4">
          <span className="chip-dark">Next up</span>
          <h2 className="text-2xl font-extrabold mt-3 mb-1" style={{ color: "var(--sfy-ink)" }}>Your starting numbers</h2>
          <p className="text-sm muted-ink mb-4">Sample Week 0 card.</p>
          <button className="btn-dark">Start the tests</button>
        </div>
      </div>
      {!open && (
        <button className="btn-primary w-full" onClick={() => setOpen(true)}>Replay the tour</button>
      )}
      {open && <AppTour onClose={() => setOpen(false)} />}
    </div>
  );
}
