"use client";

// Week 0 on Home. A gift of baselines, not a test assignment.
// One filled button. "Just train today" stays, because the first workout
// is not locked behind the tests (2026-07-26).

import { WEEK0_GIFT, week0CardCopy } from "@/lib/postSignup";

interface Props {
  score?: number | null;
  onStart: () => void;
  onTrain: () => void;
}

export default function StartingNumbersCard({ score, onStart, onTrain }: Props) {
  const copy = week0CardCopy(score);
  return (
    <div className="card-light mb-4 breathe min-w-0" data-week0={copy.mode} style={{ overflowX: "clip" }}>
      <div className="flex items-center justify-between mb-2">
        <span className="chip-dark">Next up</span>
        <span className="text-sm muted-ink">{WEEK0_GIFT.eyebrow}</span>
      </div>
      <h2 className="text-2xl font-extrabold mb-1" style={{ color: "var(--sfy-ink)", lineHeight: 1.15, overflowWrap: "break-word" }}>
        {WEEK0_GIFT.title}
      </h2>
      <p className="text-sm muted-ink mb-4" data-week0-body={copy.mode} style={{ lineHeight: 1.45 }}>
        {copy.body}
      </p>
      <button className="btn-dark" onClick={onStart}>
        {WEEK0_GIFT.cta} <span className="arrow">→</span>
      </button>
      <button className="btn-outline mt-2" onClick={onTrain}>
        {WEEK0_GIFT.train}
      </button>
    </div>
  );
}
