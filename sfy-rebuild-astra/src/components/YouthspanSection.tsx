// YouthspanSection — the youthspan score's own moment on the landing page.
//
// 2026-09-19 polish: the fabricated 74 / life-label marketing card is gone.
// This section now shows the real Youthspan Snapshot results chrome — the
// same score, "out of 100", journey, and Week 1 card a visitor sees on
// /snapshot — inside a phone frame. Sample 74 / "Solid base" is still the
// label fallbackYouthspan() would give that number. Life labels stay in
// homeCopy.ts; they are not rendered here.
//
// No "AI" / model / algorithm language anywhere (invariant 7).

import {
  HOME_YOUTHSPAN_CLOSE,
  HOME_YOUTHSPAN_HEADING,
  HOME_YOUTHSPAN_LEAD,
  HOME_YOUTHSPAN_SAMPLE,
} from "@/lib/homeCopy";
import {
  SNAPSHOT_HANDOFF,
  SNAPSHOT_JOURNEY_STEPS,
  journeyStatusLine,
  week1FocusHeadline,
} from "@/lib/snapshotHandoff";

const SAMPLE_SCORE = 74;
const SAMPLE_LABEL = "Solid base.";

const FRAME: React.CSSProperties = {
  width: 280,
  borderRadius: 28,
  border: "1.5px solid var(--sfy-border)",
  background: "linear-gradient(180deg, #0c4a2a 0%, #072e1c 100%)",
  boxShadow: "0 14px 40px rgba(0,0,0,0.38)",
  padding: "18px 16px 20px",
  overflow: "hidden",
};

export default function YouthspanSection() {
  const week1Headline = week1FocusHeadline({});

  return (
    <section className="home-section" aria-labelledby="youthspan-heading">
      <h2
        id="youthspan-heading"
        className="home-section-heading text-2xl md:text-3xl font-bold tracking-tight"
        style={{ lineHeight: 1.25 }}
      >
        {HOME_YOUTHSPAN_HEADING}
      </h2>
      <p
        className="home-section-body text-base opacity-70"
        style={{ lineHeight: 1.6 }}
      >
        {HOME_YOUTHSPAN_LEAD}
      </p>

      <figure className="m-0 flex justify-center">
        <div style={FRAME} aria-label="Youthspan Snapshot results">
          <div className="text-center">
            <div className="text-xs uppercase tracking-widest opacity-50">Your Youthspan</div>
            <div
              className="text-6xl font-extrabold leading-none mt-2"
              style={{ color: "var(--sfy-lime)" }}
            >
              {SAMPLE_SCORE}
            </div>
            <div className="text-xs uppercase tracking-widest opacity-50 mt-2">
              {SNAPSHOT_HANDOFF.outOf100}
            </div>
            <div className="text-base font-bold mt-2">{SAMPLE_LABEL}</div>
            <span className="sr-only">{HOME_YOUTHSPAN_SAMPLE}</span>
          </div>

          <nav className="mt-5" aria-label="Your snapshot journey">
            <ol className="relative flex items-start justify-between gap-1 list-none p-0 m-0">
              <span
                aria-hidden
                className="absolute left-[12%] right-[12%] top-[11px] h-px"
                style={{ background: "rgba(255,255,255,0.18)" }}
              />
              {SNAPSHOT_JOURNEY_STEPS.map((label, index) => {
                const done = index < 1;
                const current = index === 1;
                return (
                  <li key={label} className="relative z-[1] flex w-1/4 flex-col items-center text-center">
                    <span
                      className="flex h-[22px] w-[22px] items-center justify-center rounded-full text-[10px] font-bold"
                      style={
                        done
                          ? { background: "var(--sfy-lime)", color: "#101010" }
                          : current
                            ? { background: "transparent", color: "var(--sfy-gold)", border: "1.5px solid var(--sfy-gold)" }
                            : { background: "transparent", color: "rgba(255,255,255,0.55)", border: "1px solid rgba(255,255,255,0.28)" }
                      }
                    >
                      {done ? "✓" : index + 1}
                    </span>
                    <span
                      className="mt-1.5 text-[10px] leading-tight"
                      style={{ opacity: done || current ? 0.9 : 0.5, fontWeight: current ? 700 : 500 }}
                    >
                      {label}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="text-xs opacity-65 mt-3 text-center" style={{ lineHeight: 1.4 }}>
              {journeyStatusLine(false)}
            </p>
          </nav>

          <div
            className="mt-4 text-left"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.10)",
              borderRadius: 12,
              padding: "10px 12px",
            }}
          >
            <div className="text-xs font-bold tracking-wide" style={{ color: "var(--sfy-gold)" }}>
              {SNAPSHOT_HANDOFF.week1Eyebrow}
            </div>
            <p className="text-sm font-extrabold mt-1" style={{ lineHeight: 1.35 }}>
              {week1Headline}
            </p>
            <p className="text-xs opacity-80 mt-2" style={{ lineHeight: 1.5 }}>
              {SNAPSHOT_HANDOFF.week1Body}
            </p>
          </div>
        </div>
      </figure>

      <p
        className="text-base opacity-70 mt-5"
        style={{ lineHeight: 1.6 }}
      >
        {HOME_YOUTHSPAN_CLOSE}
      </p>
    </section>
  );
}
