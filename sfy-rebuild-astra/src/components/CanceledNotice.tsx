"use client";

// CanceledNotice — the one thing on /pricing that genuinely needs the query
// string, isolated so useSearchParams bails out of static prerender for this
// paragraph alone instead of for the whole page (audit D2.4, D1.4).
//
// Anything you add to /pricing goes OUTSIDE this component unless it truly
// depends on the URL. That mistake has now cost this page two findings: the FAQ
// once, the plan cards once.

import { useSearchParams } from "next/navigation";

export default function CanceledNotice() {
  const canceled = useSearchParams().get("canceled");
  if (!canceled) return null;

  return (
    <p className="mt-4 text-sm" style={{ color: "var(--sfy-gold)" }}>
      Checkout canceled. No charge was made. Pick a plan whenever you&apos;re ready.
    </p>
  );
}
