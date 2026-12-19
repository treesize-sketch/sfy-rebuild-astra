"use client";

// /snapshot - the Youthspan Snapshot. Public, no account, no card.
//
// This is the front door (2026-08-10). Derek: "I want the longevity test to come
// before the payment page so there's real agency and value first." A visitor gets
// a real number about their own body before the app asks them for anything -
// which is also why the orientation card in /onboarding is skipped for anyone
// arriving from here (see `from=snapshot`): they are already oriented and
// invested, so re-explaining the product is the density problem all over again.
//
// DESIGN RULE for this page, and the thing to preserve if you edit it: ONE test
// per screen, and every screen answers "what do I do right now?" in its first
// line. Derek on the old onboarding: "busy, wordy and complicated... we want
// people to feel like we're taking the reins and freeing up their headspace for
// them, not adding to it." Five short screens is not the same cost as one long
// one, even though the tap count is higher. Do not consolidate these into a
// single form, and do not add explanation above an input.
//
// Every test is SKIPPABLE. /api/youthspan treats every input as optional and has
// a deterministic fallback, so a partial battery still returns a real score. An
// all-or-nothing battery on a public page is a wall for anyone without a pull-up
// bar, and the dead hang is exactly that for most people at home.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ReactionGame from "@/components/ReactionGame";
import { LONGEVITY_TESTS, weakestLongevityTest } from "@/lib/longevityTests";
import type { YouthspanResult } from "@/app/api/youthspan/route";

// Public-facing instructions, deliberately shorter than the in-app protocols in
// longevityTests.ts. Two reasons they live here rather than replacing those:
// the in-app strings are written for a member mid-Assessment-Week who has already
// bought in, and the balance protocol carries a mortality-risk statistic that has
// no business on a page a stranger just landed on. Keyed by the SAME keys, with a
// fallback to the canonical protocol, so a new test can never silently render
// nothing.
const HOW: Record<string, string> = {
  balanceSeconds: "Hands on hips, eyes open, stand on one leg. Time your best of three.",
  floorSitRise: "Sit down to the floor and stand back up. Start at 10, take off 1 for each hand or knee you lean on.",
  deadHangSeconds: "Hang from a bar, palms forward, until you have to let go. No bar? Hold your heaviest dumbbells at your sides and time your grip.",
  chairStandSeconds: "Arms crossed, no hands. Stand all the way up and sit back down five times. Time it.",
  reactionMs: "Tap when the box turns green. Five rounds.",
};

const PLACEHOLDER: Record<string, string> = {
  balanceSeconds: "seconds",
  floorSitRise: "score out of 10",
  deadHangSeconds: "seconds",
  chairStandSeconds: "seconds",
};

type SnapshotEventProperties = Record<string, string | number | boolean>;

function fireSnapshotEvent(name: string, properties: SnapshotEventProperties = {}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(name, { detail: properties }));
  const analyticsWindow = window as Window & {
    va?: (command: "event", eventName: string, eventProperties?: SnapshotEventProperties) => void;
  };
  try {
    analyticsWindow.va?.("event", name, properties);
  } catch {
    // Analytics must never interrupt the results flow.
  }
}

type Stage = "intro" | "age" | "test" | "scoring" | "result";

const TRAINING_FRAMES = [
  { src: "/results-screen/still-00-dashboard.png", alt: "Today dashboard with progress dials" },
  { src: "/results-screen/still-01-todays-session.png", alt: "Today's session overview" },
  { src: "/results-screen/still-02-daily-five-or-adjust.png", alt: "Daily five or adjust guidance" },
];

export default function SnapshotPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("intro");
  const [testIndex, setTestIndex] = useState(0);
  const [age, setAge] = useState("");
  const [values, setValues] = useState<Record<string, number>>({});
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<YouthspanResult | null>(null);

  // Share card (site audit 2026-08-13, bigger bet #14): the youthspan score is the
  // sharpest thing this product produces and it had no way out of the browser tab.
  const [shareNote, setShareNote] = useState<string | null>(null);

  // Email capture. `emailError` is a reason rather than a boolean because the
  // two failure modes need different words and different recoveries: a typo is
  // the visitor's to fix, a dead API is ours and only needs the same button
  // pressed a second time.
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<"invalid" | "failed" | null>(null);
  const [emailSending, setEmailSending] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [previewFrame, setPreviewFrame] = useState(0);
  const startHereRef = useRef<HTMLDivElement>(null);

  const test = LONGEVITY_TESTS[testIndex];
  const total = LONGEVITY_TESTS.length;
    const weakArea = weakestLongevityTest(values) ?? "Overall movement";

    // START HERE is the source of truth for this CTA. Normalize punctuation and
    // spacing because the focus copy can come from either the live result or the
    // deterministic fallback, but both are rendered from result.topLever below.
    const startHereFocus = result?.topLever ?? "";
    const startHereFocusKey = startHereFocus
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const legacyWeakAreaCta = startHereFocusKey.includes("hang") || startHereFocusKey.includes("grip") || startHereFocusKey.includes("dead hang")
      ? "Train grip & hang strength"
          : startHereFocusKey.includes("floor") || startHereFocusKey.includes("get off") || (startHereFocusKey.includes("sit-to-stand") && !startHereFocusKey.includes("chair"))
        ? "Train getting off the floor"
            : startHereFocusKey.includes("single-leg") || startHereFocusKey.includes("balance")
          ? "Train single-leg balance"
              : startHereFocusKey.includes("chair") || startHereFocusKey.includes("power") || startHereFocusKey.includes("rise")
            ? "Train lower-body power"
                : startHereFocusKey.includes("reaction")
              ? "Train reaction speed"
                  : "See your START HERE focus";  const ctaForStartHereFocus = (focus: string) => {
          const key = focus.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
          return key.includes("hang") || key.includes("grip")
            ? "Train grip & hang strength"
                  : key.includes("single leg") || key.includes("balance")
              ? "Train single-leg balance"
                    : legacyWeakAreaCta;
    };
    const weakAreaCta = ctaForStartHereFocus(startHereFocus);
    if (process.env.NODE_ENV !== "production") {
          console.assert(ctaForStartHereFocus("single-leg balance") === "Train single-leg balance", "START HERE CTA must follow rendered focus");
          console.assert(ctaForStartHereFocus("dead hang") === "Train grip & hang strength", "START HERE hang CTA must follow rendered focus");
    }
    
  

  useEffect(() => {
    if (stage !== "result") return;
    const timer = window.setInterval(() => {
      setPreviewFrame((frame) => (frame + 1) % TRAINING_FRAMES.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    if (stage !== "result") return;
    fireSnapshotEvent("snapshot_results_view", result ? { score: result.score, WEAKAREA: weakArea, weakArea } : {});
    if (result) {
      fireSnapshotEvent("snapshot_success_moment_view", { score: result.score });
      fireSnapshotEvent("snapshot_momentum_view", { step: 1, WEAKAREA: weakArea, weakArea });
    }
  }, [stage, result, weakArea]);

  useEffect(() => {
    if (stage === "result" && result && emailSent) {
      fireSnapshotEvent("snapshot_momentum_view", { step: 2, WEAKAREA: weakArea, weakArea });
    }
  }, [emailSent, stage, result, weakArea]);

  async function score(finalValues: Record<string, number>) {
    setStage("scoring");
    const inputs: Record<string, number> = { ...finalValues };
    const parsedAge = Number(age);
    if (Number.isFinite(parsedAge) && parsedAge > 0) inputs.age = parsedAge;

    try {
      const res = await fetch("/api/youthspan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inputs }),
      });
      const data = await res.json();
      // The route always returns a result - live or its deterministic fallback -
      // so there is no error branch to design here (invariant 4).
      setResult(data.result as YouthspanResult);
    } catch {
      // Network died. Rather than a dead end, send them on with nothing scored;
      // the page below handles a null result by offering the program anyway.
      setResult(null);
    }
    setStage("result");
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  }

  function advance(recorded?: number) {
    const next = { ...values };
    if (recorded != null && Number.isFinite(recorded)) next[test.key] = recorded;
    setValues(next);
    setDraft("");

    if (testIndex + 1 >= total) {
      void score(next);
    } else {
      setTestIndex(testIndex + 1);
      if (typeof window !== "undefined") window.scrollTo({ top: 0 });
    }
  }

  function submitCurrent() {
    const n = Number(draft);
    advance(Number.isFinite(n) && draft.trim() !== "" ? n : undefined);
  }

  function shareUrl(): string {
    if (!result) return "";
    const q = new URLSearchParams({ score: String(result.score) });
    const parsedAge = Number(age);
    if (Number.isFinite(parsedAge) && parsedAge > 0) q.set("age", String(parsedAge));
    if (result.label) q.set("label", result.label);
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/snapshot/card?${q.toString()}`;
  }

  async function shareScore() {
    const url = shareUrl();
    if (!url) return;
    fireSnapshotEvent("snapshot_share_click", { score: result?.score ?? 0 });
    const text = `My youthspan score is ${result?.score}. Five tests, about five minutes - see yours:`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: "My youthspan score", text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setShareNote("Link copied.");
    } catch {
      // A cancelled share dialog lands here too, which is why this says nothing
      // alarming - the fallback is just showing them the link.
      setShareNote(url);
    }
  }

  async function sendResults() {
    if (emailSending) return; // guards a double tap; the button is disabled too
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setEmailError("invalid");
      return;
    }
    setEmailError(null);
    fireSnapshotEvent("snapshot_save_baseline_submit", { score: result?.score ?? 0, WEAKAREA: weakArea, weakArea });
    setEmailSending(true);

    // Awaited rather than fire-and-forget (changed 2026-08-31). A capture that
    // failed has to leave the form standing and retryable instead of claiming it
    // saved -- the optimistic version told people to watch their inbox for an
    // email that was never going to arrive. Nothing on this screen waits on this
    // call: the score, START HERE, Build and Share are already rendered and read
    // none of this state, so the only thing a slow network delays is the button
    // that asked for it.
    //
    // /api/snapshot-capture tags Mailchimp youthspan-snapshot-2026 and sets the
    // SCORE and WEAKAREA merge fields. It answers non-2xx only when the capture
    // reached neither Mailchimp nor Firestore -- i.e. only when it is really
    // lost, which is exactly when the retry below is worth offering.
    try {
      const res = await fetch("/api/snapshot-capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          score: result?.score ?? null,
          values,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setEmailSent(true);
    } catch {
      setEmailError("failed");
    } finally {
      setEmailSending(false);
    }
  }

  function startProgram() {
    fireSnapshotEvent("snapshot_trial_click", { score: result?.score ?? 0, WEAKAREA: weakArea, weakArea });
    // Carry what we already know so onboarding doesn't ask twice, and tell it to
    // skip the orientation card.
    try {
      localStorage.setItem(
        "sfy_snapshot",
        JSON.stringify({ age, values, score: result?.score ?? null, at: new Date().toISOString() })
      );
    } catch {}
    router.push("/pricing");
  }

  // ---------- INTRO ----------
  if (stage === "intro") {
    return (
      <Shell>
        <h1 className="text-3xl font-extrabold mb-3">Find out where you actually stand.</h1>
        <p className="text-base opacity-75 mb-8" style={{ lineHeight: 1.55 }}>
          Five tests you can do at home, right now. No account, no card. You&apos;ll get a score and
          the one thing worth working on first.
        </p>
        <button onClick={() => setStage("age")} className="btn-gold w-full text-lg">
          Start &rarr;
        </button>
        <p className="text-xs opacity-45 mt-4 text-center">About five minutes. Skip any test you can&apos;t do.</p>
      </Shell>
    );
  }

  // ---------- AGE ----------
  if (stage === "age") {
    return (
      <Shell>
        <Progress step={0} total={total + 1} />
        <h2 className="text-2xl font-extrabold mb-1">How old are you?</h2>
        <p className="text-sm opacity-60 mb-6">Scores are read against people your own age.</p>
        <input
          className="input"
          type="number"
          inputMode="numeric"
          placeholder="Age"
          value={age}
          onChange={(e) => setAge(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && setStage("test")}
          autoFocus
        />
        <button onClick={() => setStage("test")} className="btn-gold w-full text-lg mt-6">
          Next &rarr;
        </button>
      </Shell>
    );
  }

  // ---------- ONE TEST PER SCREEN ----------
  if (stage === "test") {
    const isReaction = test.widget === "reaction";
    return (
      <Shell>
        <Progress step={testIndex + 1} total={total + 1} />
        <h2 className="text-2xl font-extrabold mb-1">{test.name}</h2>
        <p className="text-sm opacity-70 mb-6" style={{ lineHeight: 1.5 }}>
          {HOW[test.key] ?? test.protocol}
        </p>

        {isReaction ? (
          <ReactionGame value={values[test.key]} onComplete={(ms) => advance(ms)} />
        ) : (
          <>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              placeholder={PLACEHOLDER[test.key] ?? test.unit}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitCurrent()}
              autoFocus
            />
            <button
              onClick={submitCurrent}
              disabled={draft.trim() === ""}
              className="btn-gold w-full text-lg mt-6"
            >
              {testIndex + 1 >= total ? "See my score \u2192" : "Next \u2192"}
            </button>
          </>
        )}

        <button onClick={() => advance()} className="text-sm opacity-50 hover:opacity-100 w-full mt-4">
          Skip this one
        </button>
      </Shell>
    );
  }

  // ---------- SCORING ----------
  if (stage === "scoring") {
    return (
      <Shell>
        <div className="text-center py-16">
          <p className="text-lg font-bold mb-2">Reading your results&hellip;</p>
          <p className="text-sm opacity-60">A few seconds.</p>
        </div>
      </Shell>
    );
  }

  // ---------- RESULT ----------
  return (
    <Shell>
      {result ? (
        <>
          <section className="text-center mb-6" aria-labelledby="youthspan-score-heading">
            <div id="youthspan-score-heading" className="text-xs uppercase tracking-widest opacity-50 mb-2">
              Your Youthspan
            </div>
            <div className="text-7xl font-extrabold leading-none" style={{ color: "var(--sfy-lime)" }}>
              {result.score}
            </div>
            <div className="text-lg font-bold mt-2">{result.label}</div>
            <p className="text-sm opacity-80 mt-3" style={{ lineHeight: 1.6 }}>
              {result.summary}
            </p>
          </section>

          <section className="card mb-6" aria-labelledby="success-moment-heading">
            <h2 id="success-moment-heading" className="text-xl font-extrabold mb-2">Baseline locked.</h2>
            <p className="text-sm opacity-75" style={{ lineHeight: 1.5 }}>
              You finished all five Youthspan tests. That&rsquo;s your Week 0 number.
            </p>
          </section>

          <section className="card mb-6" aria-labelledby="momentum-heading">
            <h2 id="momentum-heading" className="text-base font-extrabold mb-2">
              {emailSent ? "Baseline saved \u2014 2 of 3" : "Snapshot complete \u2014 1 of 3"}
            </h2>
            <p className="text-xs opacity-65 mb-4">Next: save this number, then try the program that trains it.</p>
            <ol className="space-y-3 text-sm" aria-label="Snapshot momentum checklist">
              <li className="flex items-center gap-3">
                <span className="flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold" style={{ background: "var(--sfy-lime)", color: "#101010" }}>✓</span>
                <span>Snapshot complete</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-5 w-5 items-center justify-center rounded-full border text-xs opacity-60">{emailSent ? "\u2713" : "2"}</span>
                <span>Save your baseline</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-5 w-5 items-center justify-center rounded-full border text-xs opacity-60">3</span>
                <span>Start your 7-day free trial</span>
              </li>
            </ol>
          </section>

          <div
            ref={startHereRef}
            id="start-here"
            tabIndex={-1}
            className="rounded-xl p-4 mb-4 outline-none"
            style={{ background: "rgba(255,216,74,0.08)", border: "1px solid rgba(255,216,74,0.28)" }}
          >
            <div className="text-xs font-bold tracking-wide mb-1" style={{ color: "var(--sfy-gold)" }}>START HERE</div>
            <p className="text-sm" style={{ lineHeight: 1.55 }}>{result.topLever}</p>
          </div>

          <div className="mb-10 text-center">
            <button
              type="button"
              onClick={() => {
                fireSnapshotEvent("snapshot_weakarea_cta_click", { WEAKAREA: weakArea, weakArea });
                startHereRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                startHereRef.current?.focus({ preventScroll: true });
              }}
              className="btn-gold flex min-h-[4rem] w-full items-center justify-center px-6 py-4 text-center text-lg"
              style={{ lineHeight: 1.3 }}
            >
              {weakAreaCta}
            </button>
          </div>

          <section className="mb-8" aria-labelledby="training-preview-heading">
            <h2 id="training-preview-heading" className="text-xl font-extrabold mb-3">What training looks like</h2>
            <p className="text-sm opacity-70 mb-4" style={{ lineHeight: 1.5 }}>
              Adaptive workouts and plant-forward nutrition aimed at the gaps in your Youthspan score.
            </p>
            <div
              className="overflow-hidden rounded-xl"
              role="region"
              aria-roledescription="carousel"
              aria-label="What training looks like"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-black/10">
                {TRAINING_FRAMES.map((frame, index) => (
                  <img
                    key={frame.src}
                    src={frame.src}
                    alt={index === previewFrame ? frame.alt : ""}
                    aria-hidden={index !== previewFrame}
                    className={`absolute inset-0 h-full w-full rounded-xl object-cover object-top transition-opacity duration-500 ${
                      index === previewFrame ? "opacity-100" : "pointer-events-none opacity-0"
                    }`}
                    style={{ transform: "scaleX(1.04)", transformOrigin: "left top" }}
                  />
                ))}
                <button
                  type="button"
                  aria-label="Previous training preview"
                  onClick={() => setPreviewFrame((frame) => (frame - 1 + TRAINING_FRAMES.length) % TRAINING_FRAMES.length)}
                  className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-lg text-white"
                >
                  &larr;
                </button>
                <button
                  type="button"
                  aria-label="Next training preview"
                  onClick={() => setPreviewFrame((frame) => (frame + 1) % TRAINING_FRAMES.length)}
                  className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-lg text-white"
                >
                  &rarr;
                </button>
              </div>
              <div className="flex justify-center gap-2 py-3" role="tablist" aria-label="Training preview frames">
                {TRAINING_FRAMES.map((frame, index) => (
                  <button
                    key={frame.src}
                    type="button"
                    role="tab"
                    aria-label={`Show ${frame.alt}`}
                    aria-selected={index === previewFrame}
                    onClick={() => setPreviewFrame(index)}
                    className={`h-2.5 w-2.5 rounded-full ${index === previewFrame ? "bg-[var(--sfy-gold)]" : "bg-white/35"}`}
                  />
                ))}
              </div>
            </div>
            <figure className="mt-3 max-w-[240px] mx-auto">
              <div className="w-full overflow-hidden rounded-xl" style={{ aspectRatio: "9 / 16" }}>
                <video
                  src="/results-screen/in-app-clip-20s.mp4"
                  aria-label="Preview of the in-app training flow"
                  className="w-full h-full object-cover object-top"
                  autoPlay
                  muted
                  loop
                  playsInline
                  controls
                  preload="metadata"
                />
              </div>
              
            </figure>
          </section>
        </>
      ) : (
        <div className="mb-8">
          <h2 className="text-2xl font-extrabold mb-2">That didn&apos;t come through.</h2>
          <p className="text-sm opacity-70" style={{ lineHeight: 1.55 }}>
            The connection dropped before we could read your numbers. Your tests are still worth
            having - the program starts by taking them properly anyway.
          </p>
        </div>
      )}

      {result && (
        <div className="card mb-6">
          {emailSent ? (
            <p className="text-base font-bold" style={{ lineHeight: 1.4 }}>
              Saved. Watch your inbox for your Week 22 projection.
            </p>
          ) : (
            <>
              <h2 className="text-base font-bold" style={{ lineHeight: 1.4 }}>
                Save your score, and we&apos;ll show you how far you&apos;ve come at Week 22
              </h2>

              <input
                className="input-light"
                type="email"
                inputMode="email"
                autoComplete="email"
                aria-label="Your email address"
                placeholder="you@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void sendResults()}
              />
              {emailError && (
                <p className="text-sm mt-2" role="alert" style={{ color: "var(--sfy-gold)" }}>
                  {emailError === "invalid" ? "That email doesn&apos;t look right." : "That didn&apos;t save. Give it another go."}
                </p>
              )}
              <button
                onClick={() => void sendResults()}
                disabled={emailSending}
                className="btn-gold w-full mt-4"
                style={{ lineHeight: 1.3 }}
              >
                Save Your Baseline &amp; Get Your Week 22 Projection
              </button>
            </>
          )}
        </div>
      )}

      <button
        onClick={startProgram}
        className="btn-gold w-full text-lg mb-8"
        style={{ background: "transparent", color: "var(--sfy-gold)", border: "1px solid var(--sfy-gold)", boxShadow: "none" }}
      >
        Start 7-day free trial &rarr;
      </button>

      {!result && (
        <p className="text-xs opacity-55 text-center -mt-5 mb-8">Your snapshot will be ready when you start.</p>
      )}

      {result && (
        <div className="text-center">
          <button onClick={() => void shareScore()} className="btn-ghost w-full">
            Share my score
          </button>
          {shareNote && <p className="text-xs opacity-60 mt-2 break-all">{shareNote}</p>}
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col items-center px-4 py-10">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}

function Progress({ step, total }: { step: number; total: number }) {
  return (
    <div className="mb-8">
      <div className="text-xs opacity-40 mb-2">
        {step + 1} of {total + 1}
      </div>
      <div className="h-1 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${((step + 1) / (total + 1)) * 100}%`, background: "var(--sfy-lime)" }}
        />
      </div>
    </div>
  );
}
