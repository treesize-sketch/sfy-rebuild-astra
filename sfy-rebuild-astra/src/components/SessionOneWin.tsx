"use client";

// The beat after session one. Plain and short. One button. No confetti.

import { sessionOneWin } from "@/lib/postSignup";

interface Props {
  sets: number;
  movements: number;
  ctaLabel: string;
  onCta: () => void;
}

export default function SessionOneWin({ sets, movements, ctaLabel, onCta }: Props) {
  const copy = sessionOneWin({ sets, movements });
  return (
    <div
      className="card mt-5"
      data-session-one="win"
      style={{ borderColor: "var(--sfy-lime)", borderWidth: 1.5 }}
    >
      <div className="font-extrabold" style={{ fontSize: "1.35rem", lineHeight: 1.2 }}>
        {copy.headline}
      </div>
      {copy.did && (
        <p className="text-sm mt-2" style={{ opacity: 0.9, lineHeight: 1.45 }}>
          {copy.did}
        </p>
      )}
      <p className="text-sm mt-1" style={{ opacity: 0.75, lineHeight: 1.45 }}>
        {copy.next}
      </p>
      <button type="button" className="btn-primary w-full mt-4" onClick={onCta}>
        {ctaLabel}
      </button>
    </div>
  );
}
