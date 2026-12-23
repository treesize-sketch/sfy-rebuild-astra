"use client";

// AppPreview — "a peek at what you're signing up for" for the landing page.
//
// Three phone-framed screens a visitor can swipe through before they hand over a
// card. Every app they've compared this to has this and we don't, which makes
// the page read as a promise rather than a product.
//
// There were FOUR until ticket 2 (`feat/youthspan-section`, 2026-08-21). The
// Longevity screen — the youthspan score and the five tests — was the page's
// only home for its main differentiator, and it sat behind three swipes on a
// phone. It is now a real section directly below the hero, in
// components/YouthspanSection.tsx. It is not lost, it is promoted, and it is
// deliberately NOT also here: Marcella's ticket is "pull the youthspan score out
// of the screenshot carousel", and showing the same number twice on one page
// spends the differentiator on repetition. The app's own Longevity tab is
// untouched.
//
// Built as MARKUP, not screenshots, on purpose:
//   · nothing to re-shoot when a screen changes, and no stale image of an old UI
//   · pin-sharp on every display, and ~0 KB added to the page weight
//   · no device chrome, status bars or personal data to scrub
//
// Accuracy rules this file lives under — all content below is real:
//   · block names, order and emphases come from BLOCKS in lib/program.ts
//   · the Daily Five items match buildChecklist() in app/nutrition/page.tsx
//   · no calorie, gram or macro numbers anywhere (Level 0 canon)
//   · no "AI" / model / algorithm / machine-learning language anywhere
// If a screen changes materially, change it here too.

import Icon, { type IconName } from "@/components/Icon";
import {
  HOME_SCREEN_CAPTIONS,
  HOME_SCREEN_SPOTTER_LABEL,
  HOME_SCREENS_HEADING,
  HOME_SCREENS_INTRO,
} from "@/lib/homeCopy";

const FRAME: React.CSSProperties = {
  width: 208,
  flexShrink: 0,
  borderRadius: 26,
  border: "1.5px solid var(--sfy-border)",
  background: "linear-gradient(180deg, #0c4a2a 0%, #072e1c 100%)",
  boxShadow: "0 14px 40px rgba(0,0,0,0.38)",
  padding: 12,
  scrollSnapAlign: "center",
  overflow: "hidden",
};

const SCREEN_LABEL: React.CSSProperties = {
  fontSize: 10,
  letterSpacing: 1.2,
  textTransform: "uppercase",
  fontWeight: 800,
  color: "var(--sfy-lime)",
  opacity: 0.85,
};

const TINY = { fontSize: 9.5, lineHeight: 1.35 } as React.CSSProperties;
const SMALL = { fontSize: 11, lineHeight: 1.3 } as React.CSSProperties;

function Pill({ children, color = "var(--sfy-lime)" }: { children: React.ReactNode; color?: string }) {
  return (
    <span
      style={{
        ...TINY,
        fontWeight: 800,
        color,
        border: `1px solid ${color}`,
        borderRadius: 999,
        padding: "2px 7px",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </span>
  );
}

function Ring({ pct, label, color }: { pct: number; label: string; color: string }) {
  const r = 14;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ textAlign: "center", flex: 1 }}>
      <svg viewBox="0 0 36 36" width={36} height={36} aria-hidden>
        <circle cx="18" cy="18" r={r} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="4" />
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${(c * pct) / 100} ${c}`}
          transform="rotate(-90 18 18)"
        />
      </svg>
      <div style={{ ...TINY, opacity: 0.65, marginTop: 2 }}>{label}</div>
    </div>
  );
}

function Row({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div
      style={{
        background: "rgba(255,255,255,0.06)",
        border: "1px solid rgba(255,255,255,0.10)",
        borderRadius: 9,
        padding: "6px 8px",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/* ── 1. Today ──────────────────────────────────────────────────────────── */
function TodayScreen() {
  return (
    <>
      <div style={SCREEN_LABEL}>Today</div>
      <div style={{ fontSize: 14, fontWeight: 800, marginTop: 3 }}>This week · Day 2</div>
      <div style={{ display: "flex", gap: 4, marginTop: 9 }}>
        <Ring pct={62} label="Phase" color="var(--sfy-lime)" />
        <Ring pct={80} label="Lifts" color="var(--sfy-gold)" />
        <Ring pct={60} label="Food" color="#4fd1e0" />
        <Ring pct={74} label="Youthspan" color="#a78bfa" />
      </div>
      <div
        style={{
          marginTop: 10,
          border: "1.5px solid var(--sfy-lime)",
          background: "rgba(167,244,50,0.10)",
          borderRadius: 11,
          padding: 9,
        }}
      >
        <div style={{ ...TINY, letterSpacing: 1, fontWeight: 800, color: "var(--sfy-lime)" }}>NEXT UP</div>
        <div style={{ ...SMALL, fontWeight: 800, marginTop: 2 }}>Deadlift + Pull-Up · Day 2</div>
        <div style={{ ...TINY, opacity: 0.7, marginTop: 2 }}>Week 6 of 22 · about 50 min</div>
        <div
          style={{
            marginTop: 7,
            background: "var(--sfy-lime)",
            color: "#062417",
            borderRadius: 7,
            textAlign: "center",
            fontWeight: 800,
            padding: "5px 0",
            ...SMALL,
          }}
        >
          Start
        </div>
      </div>
      <Row style={{ marginTop: 8 }}>
        <div style={{ ...TINY, letterSpacing: 1, fontWeight: 800, color: "var(--sfy-gold)" }}>
          {HOME_SCREEN_SPOTTER_LABEL}
        </div>
        <div style={{ ...TINY, opacity: 0.85, marginTop: 2 }}>
          Grip gave out before your back did last week. Straps on the last two sets today.
        </div>
      </Row>
    </>
  );
}

/* ── 2. Workout ────────────────────────────────────────────────────────── */
function WorkoutScreen() {
  const sets = [
    { w: "185 × 5", done: true },
    { w: "205 × 5", done: true },
    { w: "225 × 5", done: false },
  ];
  return (
    <>
      <div style={SCREEN_LABEL}>Lifts</div>
      <div style={{ fontSize: 14, fontWeight: 800, marginTop: 3 }}>Deadlift + Pull-Up</div>
      <div style={{ ...TINY, opacity: 0.6, marginTop: 1 }}>Week 6 · Day 2</div>

      <Row style={{ marginTop: 9 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ ...SMALL, fontWeight: 800 }}>Deadlift</span>
          <Pill color="var(--sfy-gold)">Best</Pill>
        </div>
        <div style={{ display: "flex", gap: 4, marginTop: 5 }}>
          {sets.map((s) => (
            <span
              key={s.w}
              style={{
                ...TINY,
                fontWeight: 700,
                flex: 1,
                textAlign: "center",
                padding: "4px 0",
                borderRadius: 6,
                background: s.done ? "rgba(167,244,50,0.16)" : "rgba(255,255,255,0.06)",
                border: `1px solid ${s.done ? "var(--sfy-lime)" : "rgba(255,255,255,0.14)"}`,
                color: s.done ? "var(--sfy-lime)" : "inherit",
              }}
            >
              {s.w}
            </span>
          ))}
        </div>
      </Row>

      <Row style={{ marginTop: 6 }}>
        <span style={{ ...SMALL, fontWeight: 800 }}>Pull-Up</span>
        <div style={{ ...TINY, opacity: 0.6, marginTop: 2 }}>3 sets · as many as you own</div>
      </Row>
      <Row style={{ marginTop: 6 }}>
        <span style={{ ...SMALL, fontWeight: 800 }}>Single-Arm Row</span>
        <div style={{ ...TINY, opacity: 0.6, marginTop: 2 }}>3 × 10 each side</div>
      </Row>

      <div
        style={{
          marginTop: 9,
          border: "1px solid var(--sfy-gold)",
          borderRadius: 8,
          padding: "5px 8px",
          textAlign: "center",
          ...SMALL,
          fontWeight: 800,
          color: "var(--sfy-gold)",
        }}
      >
        Adjust. Hurts, short on time, no gear
      </div>
    </>
  );
}

/* ── 3. Nutrition ──────────────────────────────────────────────────────── */
function NutritionScreen() {
  // Line icons and tints mirror the real Nutrition tab's CHECK_ICON map — the
  // preview is a promise about what they'll open, so it should be the same
  // picture.
  //
  // "Log every meal" was also wrong, and wrong in the one way this audience
  // punishes: the screen it previews promises no counting and no weighing, and
  // the real first item reads "Notice what you ate today" precisely because an
  // instruction to record everything is the tracking burden that promise
  // disowns. Fixed here to match.
  const tiles: { icon: IconName; ink: string; label: string; done: boolean }[] = [
    { icon: "note", ink: "#4fd1e0", label: "Notice what you ate", done: true },
    { icon: "bowl", ink: "#a7f432", label: "One big salad", done: true },
    { icon: "bean", ink: "#ffd84a", label: "Beans or tofu", done: true },
    { icon: "apple", ink: "#ff7a7a", label: "Plants every meal", done: false },
  ];
  return (
    <>
      <div style={SCREEN_LABEL}>Food</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 3 }}>
        <span style={{ fontSize: 14, fontWeight: 800 }}>3 of 5 today · 9-day streak</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 5, marginTop: 8 }}>
        {tiles.map((t) => (
          <div
            key={t.label}
            style={{
              borderRadius: 8,
              padding: "6px 7px",
              background: t.done ? "rgba(167,244,50,0.12)" : "rgba(255,255,255,0.05)",
              border: `1px solid ${t.done ? "var(--sfy-lime)" : "rgba(255,255,255,0.10)"}`,
            }}
          >
            <div style={{ color: t.ink, display: "flex" }}>
              <Icon name={t.icon} size={14} />
            </div>
            <div style={{ ...TINY, fontWeight: 700, marginTop: 2, opacity: t.done ? 0.6 : 1 }}>{t.label}</div>
          </div>
        ))}
      </div>

      <div
        style={{
          marginTop: 8,
          border: "1.5px dashed var(--sfy-border)",
          borderRadius: 10,
          padding: "12px 6px",
          textAlign: "center",
        }}
      >
        <div style={{ display: "flex", justifyContent: "center", color: "var(--sfy-lime)" }}>
          <Icon name="camera" size={17} />
        </div>
        <div style={{ ...SMALL, fontWeight: 800, marginTop: 2 }}>Snap a meal</div>
      </div>

      <Row style={{ marginTop: 8, borderColor: "var(--sfy-lime)" }}>
        <div style={{ ...TINY, letterSpacing: 1, fontWeight: 800, color: "var(--sfy-lime)" }}>
          THIS WEEK ON YOUR PLATE
        </div>
        <div style={{ ...TINY, opacity: 0.85, marginTop: 2 }}>
          Beans showed up almost every day. That&apos;s the anchor working. Greens went missing after
          Tuesday.
        </div>
      </Row>
    </>
  );
}

const SCREENS: { id: string; caption: string; node: React.ReactNode }[] = [
  { id: "today", caption: HOME_SCREEN_CAPTIONS[0], node: <TodayScreen /> },
  { id: "workout", caption: HOME_SCREEN_CAPTIONS[1], node: <WorkoutScreen /> },
  { id: "nutrition", caption: HOME_SCREEN_CAPTIONS[2], node: <NutritionScreen /> },
];

export default function AppPreview() {
  return (
    <section className="home-section" aria-labelledby="home-screens-heading">
      <h2
        id="home-screens-heading"
        className="home-section-heading text-2xl md:text-3xl font-bold tracking-tight"
        style={{ lineHeight: 1.25 }}
      >
        {HOME_SCREENS_HEADING}
      </h2>
      <p className="home-section-body text-base opacity-70" style={{ lineHeight: 1.6 }}>
        {HOME_SCREENS_INTRO}
      </p>

      {/* Blueprint §8: stack on a phone with the caption under each screen.
          Desktop keeps the three frames in one centered row. One markup path
          for both widths — no duplicate hidden copy. */}
      <div className="flex flex-col items-center md:flex-row md:justify-center gap-[18px] px-1 pb-4">
        {SCREENS.map((s) => (
          <figure key={s.id} className="m-0 shrink-0">
            <div style={FRAME}>{s.node}</div>
            <figcaption
              className="text-xs opacity-55 text-center mt-3"
              style={{ width: 208, lineHeight: 1.4 }}
            >
              {s.caption}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
