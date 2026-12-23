"use client";

// TestimonialWall — homepage §7 proof quotes (audit D3.2).
//
// Three-card ship (capability / adherence / usability). Chrome and quotes come from
// TESTIMONIALS / HOME_PROOF_* — not the /pricing quote list. Photos are
// optional; without one the card shows initials. Mic McConnell is never quoted.

import {
  HOME_PROOF_HEADING,
  TESTIMONIALS,
} from "@/data/testimonials";

export default function TestimonialWall({
  showHeading = true,
}: {
  /** Home's proof section owns the H2 so Derek's card can sit under it. */
  showHeading?: boolean;
}) {
  if (TESTIMONIALS.length === 0) return null;

  const Root = showHeading ? "section" : "div";

  return (
    <Root className="w-full" {...(showHeading ? { "aria-labelledby": "home-proof-heading" } : {})}>
      {showHeading ? (
        <h2
          id="home-proof-heading"
          className="text-2xl md:text-3xl font-bold tracking-tight text-left"
          style={{ lineHeight: 1.25 }}
        >
          {HOME_PROOF_HEADING}
        </h2>
      ) : null}
      <div className={`grid grid-cols-1 md:grid-cols-3 gap-4${showHeading ? " mt-5" : ""}`}>
        {TESTIMONIALS.map((t) => (
          <figure key={`${t.name}-${t.tag ?? t.label}`} className="card text-left">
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
                  {t.tag ? `${t.name}, ${t.tag}` : t.name}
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
        ))}
      </div>
    </Root>
  );
}
