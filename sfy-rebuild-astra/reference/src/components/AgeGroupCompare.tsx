"use client";

// Age-group comparison. Shown after session one, not on the plan reveal.
// Once this visit offers the card, it stays through field saves so a birth
// year blur doesn't unmount the charts button under the next tap.

import { useState, useSyncExternalStore } from "react";
import ScoringInputsCard from "./ScoringInputsCard";
import type { WeightUnit } from "@/lib/weightUnits";
import { REVEAL_COPY, ageCompareDismissKey } from "@/lib/revealPolish";
import type { SexAnswer } from "@/lib/scoringProfile";

const DISMISS_EVENT = "sfy-age-compare";

function subscribeDismiss(onChange: () => void) {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener("storage", onChange);
  window.addEventListener(DISMISS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(DISMISS_EVENT, onChange);
  };
}

function readDismissed(uid: string): boolean {
  try {
    return localStorage.getItem(ageCompareDismissKey(uid)) === "1";
  } catch {
    return false;
  }
}

/** Same-tab dismiss plus a storage event, so Home and the workout agree. */
export function useAgeCompareDismissed(uid: string | undefined): { dismissed: boolean; dismiss: () => void } {
  const dismissed = useSyncExternalStore(
    subscribeDismiss,
    () => (uid ? readDismissed(uid) : false),
    () => false
  );
  const dismiss = () => {
    if (!uid || typeof window === "undefined") return;
    try {
      localStorage.setItem(ageCompareDismissKey(uid), "1");
    } catch {
      // Private mode. The button still closes the card for this visit.
    }
    window.dispatchEvent(new Event(DISMISS_EVENT));
  };
  return { dismissed, dismiss };
}

interface Props {
  offer: boolean;
  birthYear?: number;
  sex?: SexAnswer;
  weight?: number;
  unit?: WeightUnit;
  onSave: (patch: { birthYear?: number; sex?: SexAnswer; weight?: number }) => Promise<void>;
  onDismiss: () => void;
}

export default function AgeGroupCompareOffer({ offer, onDismiss, ...fields }: Props) {
  // Stay open through a field save. `offer` flips false once birth year and
  // charts are both stored, and unmounting on that flip ate the next tap.
  const [open, setOpen] = useState(offer);
  const [trackedOffer, setTrackedOffer] = useState(offer);
  if (offer !== trackedOffer) {
    setTrackedOffer(offer);
    if (offer) setOpen(true);
  }

  if (!open) return null;

  return (
    <section
      className="card mb-4"
      data-age-compare="reward"
      aria-labelledby="age-compare-heading"
      style={{ borderColor: "var(--sfy-gold)", borderWidth: 1.5, scrollMarginTop: 80 }}
    >
      <h2 id="age-compare-heading" className="font-extrabold text-lg mb-1">
        {REVEAL_COPY.ageCompareHeadline}
      </h2>
      <p className="text-sm mb-3" style={{ opacity: 0.88, lineHeight: 1.45 }}>
        {REVEAL_COPY.ageCompareBody}
      </p>
      <ScoringInputsCard bare {...fields} />
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          onDismiss();
        }}
        className="text-sm mt-2"
        style={{
          opacity: 0.65,
          background: "none",
          border: 0,
          padding: 0,
          minHeight: 44,
          cursor: "pointer",
        }}
      >
        Not now
      </button>
    </section>
  );
}
