"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { captureFunnelSource, captureSnapshotArrivalSource, fireFunnelEvent, isLandingViewPath } from "@/lib/funnelEvents";

/**
 * Campaign entry. Persists source + utm_* from the landing URL, then records
 * landing_view once per tab session — before any onboarding question.
 * markFired (sessionStorage) is the same guard the other funnel events use,
 * so a strict-mode remount, a re-render, or Back does not write a second row.
 */
export default function FunnelLanding() {
  const pathname = usePathname();

  useEffect(() => {
    // /snapshot is not a landing_view path. It records snapshot_view once,
    // with snapshot_direct when the URL has no source and no utm tags.
    if (pathname === "/snapshot") {
      try {
        captureSnapshotArrivalSource(window.location.search, window.sessionStorage);
      } catch {
        // Attribution is best-effort. The event below soft-fails on its own.
      }
      fireFunnelEvent("snapshot_view", { path: "/snapshot" });
      return;
    }
    if (!isLandingViewPath(pathname)) return;
    try {
      captureFunnelSource(window.location.search, window.sessionStorage);
    } catch {
      // Attribution is best-effort. The event below soft-fails on its own.
    }
    fireFunnelEvent("landing_view", { path: pathname });
  }, [pathname]);

  return null;
}
