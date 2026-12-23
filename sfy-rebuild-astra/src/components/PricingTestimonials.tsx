// PricingTestimonials: named quotes under the /pricing plan cards only.
//
// Text-first. Photos are optional and not a ship blocker; without one the card
// shows initials, same pattern as TestimonialWall. Outcome chips are data-driven
// so Nafis cannot pick up a muscle line by accident.

import { PRICING_TESTIMONIALS } from "@/data/testimonials";

export default function PricingTestimonials() {
  return (
    <section className="mb-8" aria-label="Member quotes">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {PRICING_TESTIMONIALS.map((t) => {
          const ageBit = t.ageText ?? (t.age != null ? String(t.age) : "");
          return (
          <figure key={t.name} className="card text-left">
            <figcaption className="flex items-start gap-3 mb-3">
              {t.photo ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={t.photo}
                  alt=""
                  width={36}
                  height={36}
                  style={{ width: 36, height: 36, borderRadius: 999, objectFit: "cover" }}
                />
              ) : (
                <span
                  className="flex items-center justify-center text-xs font-bold shrink-0"
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 999,
                    background: "rgba(167,244,50,0.14)",
                    color: "var(--sfy-lime)",
                  }}
                  aria-hidden="true"
                >
                  {t.name[0]}
                </span>
              )}
              <span>
                <span className="text-sm font-bold block">
                  {ageBit ? `${t.name}, ${ageBit}` : t.name}
                </span>
                <span className="text-xs opacity-55">{t.label}</span>
              </span>
            </figcaption>
            <blockquote className="text-sm opacity-85" style={{ lineHeight: 1.6 }}>
              &ldquo;{t.quote}&rdquo;
            </blockquote>
            {t.outcome ? (
              <p className="mt-4">
                <span
                  className="inline-block text-xs font-bold px-3 py-1 rounded-full"
                  style={{
                    background: "rgba(167,244,50,0.14)",
                    color: "var(--sfy-lime)",
                    lineHeight: 1.4,
                  }}
                >
                  {t.outcome}
                </span>
              </p>
            ) : null}
          </figure>
          );
        })}
      </div>
    </section>
  );
}
