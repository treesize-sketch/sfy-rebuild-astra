// QuantityProof — optional early-member count only.
//
// 2026-09-19 polish: the hero proof line is gone. The locked string stays in
// site.ts but must not render above the fold. This slot now shows
// NEXT_PUBLIC_EARLY_MEMBER_COUNT once it clears 25, and nothing otherwise.

const MIN_WORTH_SHOWING = 25;

export default function QuantityProof() {
  const raw = process.env.NEXT_PUBLIC_EARLY_MEMBER_COUNT;
  const early = raw ? Number(raw) : NaN;
  const showEarly = Number.isFinite(early) && early >= MIN_WORTH_SHOWING;

  if (!showEarly) return null;

  return (
    <div className="flex flex-col items-center gap-1">
      <p className="text-sm opacity-60">
        {early.toLocaleString()} early members are shaping the program.
      </p>
    </div>
  );
}
