"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { DemoBrief } from "@/lib/brief";

const GOALS = [
  { value: "Build strength", label: "Build strength" },
  { value: "Maintain mobility", label: "Maintain mobility" },
  { value: "More energy day-to-day", label: "More energy day-to-day" },
  { value: "Lose body fat", label: "Lose body fat" },
  { value: "Train for longevity", label: "Train for longevity" },
];
const AGES = [
  { value: "under 40", label: "Under 40" },
  { value: "in their 40s", label: "In my 40s" },
  { value: "in their 50s", label: "In my 50s" },
  { value: "in their 60s", label: "In my 60s" },
  { value: "70 or better", label: "70 or better" },
];
const EQUIPMENT = [
  { value: "a full gym", label: "Full gym" },
  { value: "some home equipment (bands, a few dumbbells)", label: "Home basics" },
  { value: "just their body weight", label: "No equipment" },
];

const APP_FEATURES = [
  {
    title: "Built by a plant-based trainer",
    text: "A 22-week strength cycle — 20 years of coaching, never improvised.",
  },
  {
    title: "A coach that adjusts",
    text: "Sore knee? Rough sleep? Today's session adapts, like a real trainer.",
  },
  {
    title: "Snap your plate",
    text: "Photo a meal, get warm feedback. No calorie math, ever.",
  },
  {
    title: "Your Youthspan score",
    text: "Five quick tests, tracked over time — watch yourself get younger.",
  },
];

export default function TrainLanding() {
  const [firstName, setFirstName] = useState("");
  const [goal, setGoal] = useState(GOALS[0].value);
  const [age, setAge] = useState(AGES[1].value);
  const [equipment, setEquipment] = useState(EQUIPMENT[2].value);
  const [context, setContext] = useState("");

  const [loading, setLoading] = useState(false);
  const [brief, setBrief] = useState<DemoBrief | null>(null);
  const [genError, setGenError] = useState(false);
  const [openMove, setOpenMove] = useState<number | null>(null);

  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [emailError, setEmailError] = useState(false);

  const briefRef = useRef<HTMLDivElement | null>(null);

  // Frame the freshly written day-one in view once it lands.
  useEffect(() => {
    if (brief && briefRef.current) {
      briefRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [brief]);

  /** Writes the personalized day-one brief (the reward shown after signup). */
  async function generateDayOne() {
    setLoading(true);
    setGenError(false);
    setBrief(null);
    setOpenMove(null);
    try {
      const res = await fetch("/api/demo-today", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: firstName || "friend",
          goal,
          age,
          equipment,
          context: context.slice(0, 240),
        }),
      });
      if (!res.ok) throw new Error("bad status");
      const data = await res.json();
      setBrief(data.brief as DemoBrief);
    } catch {
      setGenError(true);
    } finally {
      setLoading(false);
    }
  }

  /** One tap = capture the lead AND write their day one. */
  function join() {
    // Lenient but catches the common booth typos (missing domain / no dot) that
    // otherwise become dead leads we can never reach.
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setEmailError(true);
      return;
    }
    setEmailError(false);
    setDone(true);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });

    // Capture the lead — fire-and-forget so the booth is never blocked or trapped.
    fetch("/api/lead", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ firstName, email, goal, age, equipment, context, source: "vegan-summerfest-2026" }),
    }).catch(() => {});

    // Reward: write their personalized day one.
    generateDayOne();
  }

  /** Kiosk reset — booth tablet needs a clean slate for the next visitor. */
  function startOver() {
    setFirstName("");
    setGoal(GOALS[0].value);
    setAge(AGES[1].value);
    setEquipment(EQUIPMENT[2].value);
    setContext("");
    setBrief(null);
    setGenError(false);
    setOpenMove(null);
    setEmail("");
    setDone(false);
    setEmailError(false);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  }

  const lime = "var(--sfy-lime)";
  const gold = "var(--sfy-gold)";
  const ink = "#0A3D22";

  // Light fields sitting on the lime capture card.
  const capField: CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    background: "#fff",
    border: "none",
    borderRadius: 11,
    padding: "15px 14px",
    fontSize: 16,
    color: ink,
    marginBottom: 12,
  };
  const capLabel: CSSProperties = { fontSize: 13.5, fontWeight: 600, color: ink, opacity: 0.85 };

  // Shared skeleton + brief renderer (used in the success view while / after writing).
  const skeleton = (
    <div
      aria-hidden
      style={{
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.12)",
        borderRadius: 14,
        padding: 16,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
        <span style={{ fontSize: 11, letterSpacing: 1, opacity: 0.5 }}>YOUR COACH · DAY ONE</span>
        <span style={{ fontSize: 11, color: lime }}>● writing…</span>
      </div>
      {[92, 84, 68].map((w, i) => (
        <div
          key={`n${i}`}
          className="sfy-shimmer"
          style={{ height: 11, width: `${w}%`, borderRadius: 6, marginBottom: 8 }}
        />
      ))}
      {[0, 1, 2].map((i) => (
        <div key={`m${i}`} style={{ marginTop: 14 }}>
          <div
            className="sfy-shimmer"
            style={{ height: 9, width: "38%", borderRadius: 6, marginBottom: 8 }}
          />
          <div className="sfy-shimmer" style={{ height: 34, width: "100%", borderRadius: 10 }} />
        </div>
      ))}
    </div>
  );

  return (
    <div style={{ maxWidth: 480, margin: "0 auto", padding: "26px 20px 56px" }}>
      <style>{`
        .sfy-shimmer {
          background: linear-gradient(
            90deg,
            rgba(255, 255, 255, 0.06) 25%,
            rgba(255, 255, 255, 0.15) 37%,
            rgba(255, 255, 255, 0.06) 63%
          );
          background-size: 400% 100%;
          animation: sfyShimmer 1.4s ease infinite;
        }
        @keyframes sfyShimmer {
          0% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .sfy-shimmer { animation-duration: 3s; }
        }
      `}</style>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: 14, letterSpacing: 2, color: lime }}>ROOT&nbsp;FORCE</span>
        <span style={{ fontSize: 12, letterSpacing: 1, opacity: 0.5 }}>RICHMOND, VA</span>
      </div>

      <h1 style={{ fontSize: 38, lineHeight: 1.08, fontWeight: 800, marginTop: 20 }}>
        Train for the<br />next 40 years.
      </h1>
      <p style={{ fontSize: 17, lineHeight: 1.5, opacity: 0.82, marginTop: 12 }}>
        Plant-strong training to stay strong and capable at 60, 70, 80 and beyond.
      </p>

      {/* PRIMARY — the day-one questions ARE the signup. One tap joins + writes their day. */}
      {!done && (
        <div style={{ marginTop: 22, background: lime, borderRadius: 16, padding: 20 }}>
          <div style={{ fontSize: 22, fontWeight: 800, color: ink }}>See your day one, free</div>
          <p style={{ fontSize: 14.5, lineHeight: 1.5, color: ink, opacity: 0.85, margin: "7px 0 18px" }}>
            Answer a few quick things and your coach writes you a real day-one — exercises and food.
            You&apos;ll get founding access when the app opens, plus a free tote at the booth today.
          </p>

          <label style={capLabel}>First name</label>
          <input
            placeholder="e.g. Sam"
            value={firstName}
            autoComplete="given-name"
            autoCapitalize="words"
            enterKeyHint="next"
            onChange={(e) => setFirstName(e.target.value)}
            style={{ ...capField, marginTop: 5 }}
          />

          <label style={capLabel}>Email</label>
          <input
            type="email"
            placeholder="you@email.com"
            value={email}
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) setEmailError(false);
            }}
            style={{ ...capField, marginTop: 5, outline: emailError ? "2px solid var(--sfy-red)" : "none" }}
          />

          <label style={capLabel}>My #1 goal right now</label>
          <select
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            style={{ ...capField, marginTop: 5 }}
          >
            {GOALS.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>

          <label style={capLabel}>My age</label>
          <select
            value={age}
            onChange={(e) => setAge(e.target.value)}
            style={{ ...capField, marginTop: 5 }}
          >
            {AGES.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>

          <label style={capLabel}>What I can train with</label>
          <div style={{ display: "flex", gap: 8, marginTop: 6, marginBottom: 12 }}>
            {EQUIPMENT.map((eq) => {
              const active = equipment === eq.value;
              return (
                <button
                  key={eq.value}
                  type="button"
                  onClick={() => setEquipment(eq.value)}
                  style={{
                    flex: 1,
                    padding: "12px 4px",
                    borderRadius: 10,
                    fontSize: 13.5,
                    fontWeight: active ? 800 : 600,
                    cursor: "pointer",
                    background: active ? ink : "rgba(255,255,255,0.65)",
                    color: active ? "#fff" : ink,
                    border: active ? "1px solid transparent" : "1px solid rgba(10,61,34,0.25)",
                  }}
                >
                  {eq.label}
                </button>
              );
            })}
          </div>

          <label style={capLabel}>
            Anything your coach should know? <span style={{ opacity: 0.7 }}>(optional)</span>
          </label>
          <input
            placeholder="e.g. cranky left knee, new to lifting…"
            value={context}
            maxLength={240}
            onChange={(e) => setContext(e.target.value)}
            style={{ ...capField, marginTop: 5, marginBottom: 18 }}
          />

          <button
            onClick={join}
            style={{
              width: "100%",
              background: ink,
              color: "#fff",
              border: "none",
              borderRadius: 11,
              padding: 16,
              fontSize: 16.5,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            Join &amp; write my day one →
          </button>
          {emailError && (
            <p style={{ fontSize: 13, color: "#7A1200", fontWeight: 600, margin: "9px 0 0", textAlign: "center" }}>
              Hmm, that email looks off — mind checking it?
            </p>
          )}
          <p style={{ fontSize: 12.5, color: ink, opacity: 0.7, margin: "9px 0 0", textAlign: "center" }}>
            No spam, ever. Unsubscribe anytime.
          </p>
        </div>
      )}

      {/* SUCCESS — confirmation + their day one written live as the reward. */}
      {done && (
        <div className="card" style={{ marginTop: 22 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 42, color: lime }}>✓</div>
            <div style={{ fontSize: 22, fontWeight: 700, margin: "8px 0 6px" }}>
              You&apos;re in{firstName ? `, ${firstName}` : ""}.
            </div>
            <p style={{ fontSize: 15, lineHeight: 1.6, opacity: 0.82, margin: "0 0 12px" }}>
              Show this screen at the booth for your free tote. We&apos;ll email you when the app
              opens — first access and founding pricing.
            </p>
            <div
              style={{
                display: "inline-flex",
                gap: 6,
                fontSize: 11,
                letterSpacing: 1,
                opacity: 0.55,
                border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: 20,
                padding: "6px 12px",
              }}
            >
              ON THE LIST · vegan-summerfest-2026
            </div>
          </div>

          <div style={{ marginTop: 20 }}>
            <div
              style={{
                fontSize: 11,
                letterSpacing: 1,
                opacity: 0.6,
                textAlign: "center",
                marginBottom: 10,
              }}
            >
              HERE&apos;S THE DAY ONE YOUR COACH WROTE FOR YOU
            </div>

            {loading && !brief && skeleton}

            {genError && !brief && (
              <p style={{ fontSize: 14, lineHeight: 1.6, opacity: 0.8, textAlign: "center", margin: 0 }}>
                Your full day one is waiting for you in the app — we&apos;ve got your details and
                we&apos;ll have it ready when you log in.
              </p>
            )}

            {brief && (
              <div
                ref={briefRef}
                style={{
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.12)",
                  borderRadius: 14,
                  padding: 16,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                  <span style={{ fontSize: 11, letterSpacing: 1, opacity: 0.55 }}>
                    YOUR COACH · DAY ONE
                  </span>
                  <span style={{ fontSize: 11, color: lime }}>● live</span>
                </div>
                <p style={{ fontSize: 15, lineHeight: 1.6, margin: 0 }}>{brief.note}</p>

                {brief.blocks.map((b) => (
                  <div
                    key={b.label}
                    style={{
                      padding: "11px 0",
                      borderTop: "1px solid rgba(255,255,255,0.08)",
                      marginTop: 11,
                    }}
                  >
                    <div
                      style={{ fontSize: 11, letterSpacing: 1, color: gold, textTransform: "uppercase" }}
                    >
                      {b.label}
                    </div>
                    <div style={{ fontSize: 14, lineHeight: 1.55, opacity: 0.92 }}>{b.text}</div>

                    {b.label.toLowerCase() === "move" &&
                      brief.moves &&
                      brief.moves.length > 0 && (
                        <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
                          {brief.moves.map((m, i) => (
                            <div
                              key={`${m.name}-${i}`}
                              style={{
                                background: "rgba(255,255,255,0.05)",
                                border: "1px solid rgba(255,255,255,0.1)",
                                borderRadius: 10,
                                padding: "10px 12px",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => setOpenMove(openMove === i ? null : i)}
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  width: "100%",
                                  gap: 8,
                                  background: "none",
                                  border: "none",
                                  padding: 0,
                                  cursor: "pointer",
                                  color: "inherit",
                                  textAlign: "left",
                                }}
                              >
                                <span style={{ fontSize: 14, fontWeight: 600 }}>{m.name}</span>
                                <span style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                                  <span style={{ fontSize: 12.5, color: lime }}>{m.prescription}</span>
                                  <span style={{ fontSize: 11.5, opacity: 0.6 }}>
                                    {openMove === i ? "how ▴" : "how? ▾"}
                                  </span>
                                </span>
                              </button>
                              {openMove === i && (
                                <p style={{ fontSize: 13, lineHeight: 1.55, opacity: 0.78, margin: "8px 0 0" }}>
                                  {m.how}
                                </p>
                              )}
                            </div>
                          ))}
                          <p style={{ fontSize: 11.5, opacity: 0.6, margin: "2px 0 0" }}>
                            Tap any exercise for a plain-language how-to. In the app, every move has
                            full cues and video.
                          </p>
                        </div>
                      )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={{ marginTop: 18, textAlign: "center" }}>
            <button
              type="button"
              onClick={startOver}
              style={{
                background: "none",
                border: "none",
                color: "inherit",
                opacity: 0.5,
                fontSize: 13,
                cursor: "pointer",
                textDecoration: "underline",
              }}
            >
              Start over (next person)
            </button>
          </div>
        </div>
      )}

      <div style={{ marginTop: 28 }}>
        <div style={{ fontSize: 12, letterSpacing: 2, opacity: 0.55, marginBottom: 12 }}>
          INSIDE THE APP
        </div>
        <div style={{ display: "grid", gap: 10 }}>
          {APP_FEATURES.map((f) => (
            <div
              key={f.title}
              style={{
                display: "flex",
                gap: 12,
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.09)",
                borderRadius: 12,
                padding: "13px 15px",
              }}
            >
              <span style={{ color: gold, fontSize: 15, lineHeight: 1.5 }}>✦</span>
              <div>
                <div style={{ fontSize: 15.5, fontWeight: 700 }}>{f.title}</div>
                <div style={{ fontSize: 14, lineHeight: 1.5, opacity: 0.82, marginTop: 3 }}>
                  {f.text}
                </div>
              </div>
            </div>
          ))}
        </div>
        <p style={{ fontSize: 13, lineHeight: 1.6, opacity: 0.62, marginTop: 16 }}>
          Root Force Personal Training · Richmond, VA — Marcella &amp; Derek. Every program is built
          by a plant-based trainer with 20 years&apos; experience.
        </p>
      </div>
    </div>
  );
}
