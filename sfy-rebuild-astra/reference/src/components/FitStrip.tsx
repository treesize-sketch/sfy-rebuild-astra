// Fit strip — Marcella locks 2026-09-19. Three lines under the hero.
// Goal / food / exclusion. No invented heading. No ages.

import {
  HOME_FIT_EXCLUSION,
  HOME_FIT_FOOD,
  HOME_FIT_GOAL,
} from "@/lib/homeCopy";

export default function FitStrip() {
  return (
    <section id="fit" className="mt-6 w-full max-w-2xl text-left card">
      <h2 className="text-sm font-normal opacity-80 mb-2" style={{ lineHeight: 1.6 }}>
        {HOME_FIT_GOAL}
      </h2>
      <p className="text-sm opacity-80 mb-2" style={{ lineHeight: 1.6 }}>
        {HOME_FIT_FOOD}
      </p>
      <p className="text-sm opacity-70" style={{ lineHeight: 1.6 }}>
        {HOME_FIT_EXCLUSION}
      </p>
    </section>
  );
}
