"use client";

import { useEffect, useState } from "react";
import {
  FOUNDING_LINE_STATIC,
  foundingLine,
} from "@/lib/foundingSeats";

// Live founding remaining on /pricing.
//
// Served markup is FOUNDING_LINE_STATIC ("first N members") so a Stripe/API
// failure never invents a number and the page stays a server component aside
// from this one line (same isolation as CanceledNotice).

export default function FoundingRemaining() {
  const [line, setLine] = useState(FOUNDING_LINE_STATIC);

  useEffect(() => {
    const ac = new AbortController();
    fetch("/api/founding-remaining", { signal: ac.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("unavailable"))))
      .then((data: { remaining?: unknown }) => {
        if (typeof data?.remaining !== "number" || !Number.isFinite(data.remaining)) return;
        setLine(foundingLine(data.remaining));
      })
      .catch(() => {
        // keep FOUNDING_LINE_STATIC
      });
    return () => ac.abort();
  }, []);

  return (
    <p
      className="text-sm font-semibold mb-2"
      style={{ color: "var(--sfy-gold)" }}
      aria-live="polite"
    >
      {line}
    </p>
  );
}
