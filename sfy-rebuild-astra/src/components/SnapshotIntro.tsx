// First screen of /snapshot. The printed Root Force ad QR lands here with no
// campaign parameters, so this screen has to say what the ad could not fit:
// it's an app, it's Derek's, it's in Richmond, and a plan is optional after
// the score. Start stays the primary action. The mail link only opens the
// reader's own email with the snapshot URL — it does not write a lead or
// fire a funnel event.

import { FOUNDER, PRICING, SITE_URL } from "@/lib/site";

const WHAT_THIS_IS =
  "A free strength check from Stronger Faster Younger, the coaching app by Derek of Root Force Personal Training in Richmond.";

const TRUST_LINE =
  "Derek Tresize · Plant-based training since 2012 · 1410\u00a0Hull\u00a0St, Richmond.";

const GETS = [
  "Your score",
  "The one thing to work on first",
  `A plan built for your level, with a ${PRICING.trialDays}-day free trial if you want it`,
] as const;

/** Mailto the public snapshot URL so a reader can send the link home. */
export function snapshotLaterMailto(url = `${SITE_URL}/snapshot`): string {
  const subject = "Your free Youthspan Snapshot";
  const body = `Do this at home when you have five minutes. No account.\n\n${url}`;
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export default function SnapshotIntro({ onStart }: { onStart: () => void }) {
  return (
    <div>
      <header data-snapshot-hero="hero">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold mb-3">Find out where you actually stand.</h1>
          <p className="text-base" style={{ lineHeight: 1.55, color: "rgba(255,255,255,0.92)" }}>
            {WHAT_THIS_IS}
          </p>
        </div>
      </header>

      <section data-snapshot-gets="gets" className="mt-8">
        <div className="text-left">
          <h2 className="text-xl font-bold mb-3">What you get</h2>
          <ul className="space-y-3 text-base" style={{ lineHeight: 1.5 }}>
            {GETS.map((item) => (
              <li key={item} className="flex gap-3">
                <span aria-hidden="true" style={{ color: "var(--sfy-lime)" }}>
                  •
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section data-snapshot-trust="trust" className="mt-8">
        <div className="text-left flex items-center gap-3">
          {FOUNDER.photo ? (
            // Same headshot FounderCard uses on the home page and /pricing.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={FOUNDER.photo}
              {...(FOUNDER.photoSrcSet ? { srcSet: FOUNDER.photoSrcSet, sizes: "64px" } : {})}
              alt="Derek Tresize"
              width={64}
              height={64}
              className="shrink-0 rounded-full"
              style={{ width: 64, height: 64, objectFit: "cover" }}
            />
          ) : null}
          <p className="text-base min-w-0" style={{ lineHeight: 1.45 }}>
            {TRUST_LINE}
          </p>
        </div>
      </section>

      <div data-snapshot-actions="actions" className="mt-8 flex flex-col gap-3">
        <button
          type="button"
          data-snapshot-cta="start"
          onClick={onStart}
          className="btn-gold w-full text-lg min-h-[44px]"
        >
          Start →
        </button>
        <a
          data-snapshot-cta="later"
          href={snapshotLaterMailto()}
          onClick={event=>{ event.currentTarget.href=snapshotLaterMailto(window.location.origin+"/snapshot"); }}
          className="btn-ghost w-full min-h-[44px] inline-flex items-center justify-center text-center text-base"
        >
          Email me this for later
        </a>
        <p className="text-base text-left" style={{ lineHeight: 1.5, color: "rgba(255,255,255,0.88)" }}>
          About five minutes. Skip any test you can&apos;t do.
        </p>
      </div>
    </div>
  );
}
