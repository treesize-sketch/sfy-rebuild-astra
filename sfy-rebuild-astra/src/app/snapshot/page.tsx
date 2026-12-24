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
//
// Results handoff (Builder 1, email card 2026-09-28):
// score (out of 100 + gap copy) → Week 1 focus → one gold button,
// "Build my 22-week plan", which opens the six questions with age carried
// over. The "Get your whole first week by email" card sits under that button
// and stays secondary. No route to /pricing from this screen.
// Week 1 headline is a concrete dose for the weakest test.
// First paint has no dollar amounts.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ReactionGame from "@/components/ReactionGame";
import BalanceTimer from "@/components/BalanceTimer";
import { formatAttemptSeconds } from "@/lib/balanceTimer";
import { LONGEVITY_TESTS, weakestLongevityTest } from "@/lib/longevityTests";
import { captureSnapshotArrivalSource, fireFunnelEvent } from "@/lib/funnelEvents";
import { newLeadEventId } from "@/lib/metaEvents";
import { markSnapshotEmailSaved } from "@/lib/snapshotPlanEmail";
import { readGuestOnboarding } from "@/lib/guestOnboarding";
import { snapshotStepCounter } from "@/lib/onboardingSteps";
import { SNAPSHOT_STORAGE_KEY, isSnapshotHandoffId, snapshotOnboardingHref } from "@/lib/snapshotCarry";
import {
  SNAPSHOT_BUILDING_MS,
  SNAPSHOT_EVENTS,
  SNAPSHOT_HANDOFF,
  SNAPSHOT_JOURNEY_STEPS,
  journeyCheckedCount,
  journeyStatusLine,
  snapshotGapCopy,
  week1BodyForTrack,
  week1FocusHeadline,
} from "@/lib/snapshotHandoff";
import { mergedReadings, validSnapshot, type YouthspanResult } from "@/lib/longevity";
import SnapshotIntro from "@/components/SnapshotIntro";

// Public-facing instructions, deliberately shorter than the in-app protocols in
// longevityTests.ts. Two reasons they live here rather than replacing those:
// the in-app strings are written for a member mid-Assessment-Week who has already
// bought in, and the balance protocol carries a mortality-risk statistic that has
// no business on a page a stranger just landed on. Keyed by the SAME keys, with a
// fallback to the canonical protocol, so a new test can never silently render
// nothing.
const HOW: Record<string, string> = {
  balanceSeconds:
    "Hands on hips, eyes open. Tap Start as you lift one foot, and tap again the moment it touches down or your hands leave your hips. 3 tries on each leg — we stop at 60 seconds and keep your best.",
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

const TRAINING_FRAMES = [
  { src: "/results-screen/still-00-dashboard.png", alt: "Today overall progress dashboard" },
  { src: "/results-screen/still-01-todays-session.png", alt: "Today's session overview" },
  { src: "/results-screen/still-02-daily-five-or-adjust.png", alt: "Daily five or adjust guidance" },
] as const;

type SnapshotEventProperties = Record<string, string | number | boolean>;

function fireSnapshotEvent(name: string, properties: SnapshotEventProperties = {}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(name, { detail: properties }));
  const analyticsWindow = window as Window & {
    va?: (command: "event", event: { name: string; data?: SnapshotEventProperties }) => void;
  };
  try {
    analyticsWindow.va?.("event", { name, data: properties });
  } catch {
    // Analytics must never interrupt the results flow.
  }
  try {
    fireFunnelEvent(name, {
      score: typeof properties.score === "number" ? properties.score : undefined,
      weakArea: typeof properties.weakArea === "string" ? properties.weakArea : undefined,
    });
  } catch {
    // Ticket 7 storage is best-effort. Save / trial must still work.
  }
}

type Stage = "intro" | "age" | "test" | "scoring" | "result";

function readGuestTrainingStatus(): string | null {
  try {
    const v = readGuestOnboarding(window.localStorage)?.answers.trainingStatus;
    return typeof v === "string" ? v : null;
  } catch {
    return null; // private mode
  }
}

export default function SnapshotPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("intro");
  const [testIndex, setTestIndex] = useState(0);
  const [invalid, setInvalid] = useState(false);
  const [age, setAge] = useState("");
  const [values, setValues] = useState<Record<string, number>>({});
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<YouthspanResult | null>(null);
  const [trainingFrame, setTrainingFrame] = useState(0);
  const [week1Ready, setWeek1Ready] = useState(false);
  // Track picked in the questions on this browser, if they answered them
  // first. Null keeps the locked Week 1 line.
  const [track, setTrack] = useState<string | null>(null);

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
  const [delivered,setDelivered]=useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [planBusy, setPlanBusy] = useState(false);
  const buildingBeatRef = useRef<HTMLElement>(null);

  const test = LONGEVITY_TESTS[testIndex];
  const total = LONGEVITY_TESTS.length;
  const weakArea = weakestLongevityTest(values) ?? "Overall movement";
  const gapCopy = snapshotGapCopy(values);
  const week1Headline = week1FocusHeadline(values);
  const hasReadings = Object.keys(values).length > 0;
  const journeyDone = journeyCheckedCount(delivered);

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
  const legacyWeakAreaCta =
    startHereFocusKey.includes("hang") || startHereFocusKey.includes("grip") || startHereFocusKey.includes("dead hang")
      ? "Train grip & hang strength"
      : startHereFocusKey.includes("floor") || startHereFocusKey.includes("get off") || (startHereFocusKey.includes("sit-to-stand") && !startHereFocusKey.includes("chair"))
        ? "Train getting off the floor"
        : startHereFocusKey.includes("single-leg") || startHereFocusKey.includes("balance")
          ? "Train single-leg balance"
          : startHereFocusKey.includes("chair") || startHereFocusKey.includes("power") || startHereFocusKey.includes("rise")
            ? "Train lower-body power"
            : startHereFocusKey.includes("reaction")
              ? "Train reaction speed"
              : "See your START HERE focus";
  const ctaForStartHereFocus = (focus: string) => {
    const key = focus.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    return key.includes("hang") || key.includes("grip")
      ? "Train grip & hang strength"
      : key.includes("single leg") || key.includes("balance")
        ? "Train single-leg balance"
        : legacyWeakAreaCta;
  };
  const weakAreaCta = ctaForStartHereFocus(startHereFocus);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTrainingFrame((frame) => (frame + 1) % TRAINING_FRAMES.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      captureSnapshotArrivalSource(window.location.search, window.sessionStorage);
    } catch {
      // Source persistence is best-effort.
    }
  }, []);


  useEffect(() => {
    if (stage !== "result") return;
    fireSnapshotEvent(SNAPSHOT_EVENTS.resultsView, result ? { score: result.score, WEAKAREA: weakArea, weakArea } : {});
    if (result) {
      fireSnapshotEvent(SNAPSHOT_EVENTS.successMomentView, { score: result.score });
      fireSnapshotEvent(SNAPSHOT_EVENTS.momentumView, { step: 1, WEAKAREA: weakArea, weakArea });
    }
  }, [stage, result, weakArea]);

  useEffect(() => {
    if (stage === "result" && result && delivered) {
      fireSnapshotEvent(SNAPSHOT_EVENTS.momentumView, { step: 2, WEAKAREA: weakArea, weakArea });
    }
  }, [delivered, stage, result, weakArea]);

  // The building beat scrolls itself into view. When it ends, come back to the
  // score so the plan button and the number share the first screen.
  useEffect(() => {
    if (stage !== "result" || !week1Ready) return;
    window.scrollTo({ top: 0 });
  }, [stage, week1Ready]);

  // Building beat is 2–3s only, then the Week 1 preview is real next content.
  // A miss here must still reveal the rest of the page — never a dead end.
  useEffect(() => {
    if (stage !== "result" || !result || week1Ready) return;
    fireSnapshotEvent(SNAPSHOT_EVENTS.buildingBeatView, {
      duration_ms: SNAPSHOT_BUILDING_MS,
      focus: result.topLever,
      WEAKAREA: weakArea,
      weakArea,
    });
    // Phone-width: score + success + momentum otherwise push the locked line
    // under the fold. The beat must SHOW the Marcella copy, not only mount it.
    requestAnimationFrame(() => {
      buildingBeatRef.current?.scrollIntoView({ block: "center", behavior: "auto" });
    });
    const id = window.setTimeout(() => setWeek1Ready(true), SNAPSHOT_BUILDING_MS);
    const failsafe = window.setTimeout(() => setWeek1Ready(true), SNAPSHOT_BUILDING_MS + 1500);
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(failsafe);
    };
  }, [stage, result, week1Ready, weakArea]);

  useEffect(() => {
    if (stage !== "result" || !result || !week1Ready) return;
    fireSnapshotEvent(SNAPSHOT_EVENTS.week1PreviewView, {
      focus: result.topLever,
      WEAKAREA: weakArea,
      weakArea,
      cta: weakAreaCta,
    });
  }, [stage, result, week1Ready, weakArea, weakAreaCta]);

  async function score(finalValues: Record<string, number>) {
    if (!Object.keys(finalValues).length) {
      setResult(null); setWeek1Ready(true); setStage("result"); window.scrollTo(0,0); return;
    }
    setWeek1Ready(false);
    setStage("scoring");
    try {
      setTrack(readGuestOnboarding(window.localStorage)?.answers.timeTier ?? null);
    } catch {
      // Private mode. The locked Week 1 line stands.
    }
    const inputs: Record<string, number> = { ...finalValues };

    try {
      const res = await fetch("/api/snapshot-score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inputs }),
      });
      const data = await res.json();
      if (!res.ok || !validSnapshot(data.result)) throw Error("Score unavailable");
      setResult(data.result);
    } catch {
      // Network died. Rather than a dead end, send them on with nothing scored;
      // the page below handles a null result by offering the program anyway.
      setResult(null);
      setWeek1Ready(true);
    }
    setStage("result");
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  }

  function advance(recorded?: number) {
    setInvalid(false);
    const skipped = recorded == null || !Number.isFinite(recorded);
    fireFunnelEvent("snapshot_test_done", { test: test.key, skipped }, { dedupe: test.key });
    const next = { ...values };
    if (!skipped && recorded != null) next[test.key] = recorded;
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
    if (!draft.trim() || !mergedReadings({}, {[test.key]:n}) || (test.key==="chairStandSeconds" && n===0)) { setInvalid(true); return; }
    advance(n);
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
    fireSnapshotEvent(SNAPSHOT_EVENTS.shareClick, { score: result?.score ?? 0 });
    const text = `My Youthspan score is ${result?.score}. Five tests, about five minutes - see yours:`;
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: "My Youthspan score", text, url });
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
    fireSnapshotEvent(SNAPSHOT_EVENTS.saveBaselineSubmit, { score: result?.score ?? 0, WEAKAREA: weakArea, weakArea });
    setEmailSending(true);
    let saved = false;

    // Awaited rather than fire-and-forget (changed 2026-08-31). A capture that
    // failed has to leave the form standing and retryable instead of claiming it
    // saved -- the optimistic version told people to watch their inbox for an
    // email that was never going to arrive. Nothing on this screen waits on this
    // call: the score, Week 1 focus, Build and Share are already rendered and read
    // none of this state, so the only thing a slow network delays is the button
    // that asked for it.
    //
    // /api/snapshot-capture tags Mailchimp youthspan-snapshot-2026 and sets the
    // SCORE and WEAKAREA merge fields, then sends the Day-0 Week 1 email via
    // Resend. It answers non-2xx only when the capture reached neither Mailchimp
    // nor Firestore -- i.e. only when it is really lost, which is exactly when
    // the retry below is worth offering. A missed Resend send does not fail the
    // form; Elli's Mailchimp 6003 Email 1 is not fired from this path.
    try {
      const res = await fetch("/api/snapshot-capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          score: result?.score ?? null,
          values,
          age: Number(age) || null,
          // Same track the Week 1 card shows. Null keeps the four-session email.
          timeTier: track,
          // Activity answer, so a new beginner is emailed the on-ramp Week 1.
          trainingStatus: readGuestTrainingStatus(),
          eventId: newLeadEventId(),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setDelivered((await res.json()).week1EmailSent===true);
      setEmailSent(true);
      saved = true;
      try {
        markSnapshotEmailSaved(window.localStorage);
      } catch {
        // Private mode. The questions screen may ask again.
      }
    } catch {
      setEmailError("failed");
    } finally {
      setEmailSending(false);
    }
    if (!saved) return;
    try {
      fireFunnelEvent("email_submitted", { score: result?.score ?? 0, weakArea });
    } catch {
      // Analytics must never un-save a successful capture.
    }
  }

  async function buildPlan() {
    if (planBusy) return;
    setPlanBusy(true);
    fireFunnelEvent(SNAPSHOT_EVENTS.trialClick, result ? { score: result.score, weakArea } : {});
    // Same-browser backup. The email link does not use this.
    try {
      localStorage.setItem(
        SNAPSHOT_STORAGE_KEY,
        JSON.stringify({ age, score: result?.score ?? null, at: new Date().toISOString() })
      );
    } catch {
      // Private mode. The server token still carries age when the write works.
    }
    let handoffId: string | null = null;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4000);
    try {
      const res = await fetch("/api/snapshot-handoff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          age: Number(age) || null,
          score: result?.score ?? null,
          weakArea,
        }),
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as { id?: unknown };
        if (isSnapshotHandoffId(typeof data.id === "string" ? data.id : null)) handoffId = data.id as string;
      }
    } catch {
      // Questions still open. Age prefills from localStorage on this browser.
    } finally {
      window.clearTimeout(timer);
    }
    router.push(snapshotOnboardingHref(handoffId));
  }

  // ---------- INTRO ----------
  // Trust copy for the printed-ad QR lives in SnapshotIntro. Start still
  // records snapshot_started and nothing else on this screen does.
  if (stage === "intro") {
    return (
      <Shell>
        <SnapshotIntro
          onStart={() => {
            fireFunnelEvent("snapshot_started");
            setStage("age");
          }}
        />
      </Shell>
    );
  }

  // ---------- AGE ----------
  if (stage === "age") {
    return (
      <Shell>
        <Progress {...snapshotStepCounter({ onAge: true, testIndex: 0, testCount: total })} />
        <h2 className="text-2xl font-extrabold mb-1">How old are you?</h2>
        <p className="text-sm opacity-60 mb-6">Optional. Your age helps set up your plan. The five tests use fixed targets at every age.</p>
        <input
          className="input"
          type="number"
          inputMode="numeric"
          aria-label="Age" min="1" max="120" step="1"
          placeholder="Age"
          value={age}
          onChange={(e) => setAge(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || !e.currentTarget.reportValidity()) return;
            fireFunnelEvent("snapshot_age_done");
            setStage("test");
          }}
          autoFocus
        />
        <button
          disabled={age!=="" && (!Number.isInteger(Number(age))||Number(age)<1||Number(age)>120)}
          onClick={() => {
            fireFunnelEvent("snapshot_age_done");
            setStage("test");
          }}
          className="btn-gold w-full text-lg mt-6"
        >
          Next &rarr;
        </button>
      </Shell>
    );
  }

  // ---------- ONE TEST PER SCREEN ----------
  if (stage === "test") {
    const isReaction = test.widget === "reaction";
    const isBalance = test.widget === "balance";
    return (
      <Shell>
        <Progress {...snapshotStepCounter({ onAge: false, testIndex, testCount: total })} />
        <h2 className="text-2xl font-extrabold mb-1">{test.name}</h2>
        <p className="text-sm opacity-70 mb-6" style={{ lineHeight: 1.5 }}>
          {HOW[test.key] ?? test.protocol}
        </p>

        {isReaction ? (
          <ReactionGame value={values[test.key]} onComplete={(ms) => advance(ms)} />
        ) : (
          <>
            {isBalance && (
              <div className="mb-4">
                <BalanceTimer
                  tone="on-dark"
                  value={draft}
                  onBest={(seconds) => setDraft(formatAttemptSeconds(seconds))}
                  onClear={() => setDraft("")}
                />
              </div>
            )}
            <input
              className="input"
              key={test.key}
              type="number"
              inputMode="decimal"
              aria-label={test.name}
              placeholder={PLACEHOLDER[test.key] ?? test.unit}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitCurrent()}
              autoFocus={!isBalance}
            />
            {invalid && <p role="alert">Check the number and unit for this test, or skip it.</p>}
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
        <div className="text-center py-16" aria-live="polite" aria-labelledby="scoring-building-heading">
          <div
            className="mx-auto mb-4 h-8 w-8 rounded-full animate-spin"
            style={{ border: "3px solid rgba(255,255,255,0.2)", borderTopColor: "var(--sfy-lime)" }}
            aria-hidden
          />
          <h2 id="scoring-building-heading" className="text-lg font-bold mb-2">
            {SNAPSHOT_HANDOFF.building}
          </h2>
          <p className="text-sm opacity-60" style={{ lineHeight: 1.5 }}>
            {SNAPSHOT_HANDOFF.buildingMicro}
          </p>
        </div>
      </Shell>
    );
  }

  // ---------- RESULT ----------
  // The plan button sits in the page, after the Week 1 block and before
  // "What training looks like". A fixed bar painted on top of that heading.
  return (
    <Shell pad="pt-3 pb-10">
      {result ? (
        <>
          <section className="text-center mb-6" aria-labelledby="youthspan-score-heading">
            <div id="youthspan-score-heading" className="text-xs uppercase tracking-widest opacity-50 mb-2">
              Your Youthspan
            </div>
            <div className="text-7xl font-extrabold leading-none" style={{ color: "var(--sfy-lime)" }}>
              {result.score}
            </div>
            <div className="text-xs uppercase tracking-widest opacity-50 mt-2">
              {SNAPSHOT_HANDOFF.outOf100}
            </div>
            <div className="text-lg font-bold mt-2">{result.label}</div>

            <p className="text-sm opacity-80 mt-3" style={{ lineHeight: 1.6 }}>
              {gapCopy}
            </p>
          </section>

          {!week1Ready ? (
            <section
              ref={buildingBeatRef}
              className="card mb-6 text-center"
              aria-live="polite"
              aria-labelledby="building-beat-heading"
            >
              <div
                className="mx-auto mb-4 h-8 w-8 rounded-full animate-spin"
                style={{ border: "3px solid rgba(255,255,255,0.2)", borderTopColor: "var(--sfy-lime)" }}
                aria-hidden
              />
              <h2 id="building-beat-heading" className="text-base font-extrabold mb-2">
                {SNAPSHOT_HANDOFF.building}
              </h2>
              <p className="text-sm opacity-70" style={{ lineHeight: 1.5 }}>
                {SNAPSHOT_HANDOFF.buildingMicro}
              </p>
              <div className="mt-4 h-1 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
                <div
                  className="h-full rounded-full"
                  style={{
                    width: "100%",
                    background: "var(--sfy-lime)",
                    transformOrigin: "left",
                    animation: `snapshot-build ${SNAPSHOT_BUILDING_MS}ms linear forwards`,
                  }}
                />
              </div>
            </section>
          ) : (
              <section className="card mb-6" aria-labelledby="week1-preview-heading">
                <div className="text-xs font-bold tracking-wide mb-1" style={{ color: "var(--sfy-gold)" }}>
                  {SNAPSHOT_HANDOFF.week1Eyebrow}
                </div>
                <h2 id="week1-preview-heading" className="text-lg font-extrabold mb-2" style={{ lineHeight: 1.35 }}>
                  {week1Headline}
                </h2>
                <p className="text-sm opacity-80" style={{ lineHeight: 1.55 }}>
                  {week1BodyForTrack(track)}
                </p>
              </section>
          )}
        </>
      ) : (
        <div className="mb-8">
          <h2 className="text-2xl font-extrabold mb-2">{hasReadings ? "Score unavailable" : "No tests recorded"}</h2>
          <p>{hasReadings ? "Your numbers are still here. Try scoring again." : "Enter at least one test result to get a score. You can also go straight to your plan."}</p>
          <button type="button" className="btn-ghost" onClick={()=>{
            if(hasReadings)void score(values);
            else {setTestIndex(0);setDraft("");setStage("test");}
          }}>{hasReadings?"Try again":"Take the tests"}</button>
        </div>
      )}

      {result && <JourneyStepper checkedCount={journeyDone} emailSent={delivered} />}

      {week1Ready && (
        <div className="snapshot-plan-bar mb-8">
          <button
            type="button"
            onClick={() => void buildPlan()}
            disabled={planBusy}
            className="btn-gold w-full text-lg"
          >
            {SNAPSHOT_HANDOFF.planCta}
          </button>
          <p className="text-xs text-center opacity-80" style={{ lineHeight: 1.4, marginTop: 20 }}>
            {result ? SNAPSHOT_HANDOFF.planHelper : "Continue to your plan without a score."}
          </p>
          {result && (
            <div
              className="mt-6 text-left"
              id="save-baseline"
              style={{
                border: "1px solid rgba(255,255,255,0.14)",
                borderRadius: 12,
                padding: "14px 14px 16px",
                background: "rgba(255,255,255,0.03)",
              }}
            >
              {emailSent ? (
                <p className="text-base font-bold" style={{ lineHeight: 1.4 }}>
                  {delivered ? SNAPSHOT_HANDOFF.emailSaved : "Saved. Email delivery is unavailable. You can still build your plan here."}
                </p>
              ) : (
                <>
                  <h2 className="text-base font-bold mb-3" style={{ lineHeight: 1.4 }}>
                    {SNAPSHOT_HANDOFF.emailHeadline}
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
                  <p className="text-xs opacity-65 mt-2" style={{ lineHeight: 1.45 }}>
                    {SNAPSHOT_HANDOFF.emailHelper}
                  </p>
                  {emailError && (
                    <p className="text-sm mt-2" role="alert" style={{ color: "var(--sfy-gold)" }}>
                      {emailError === "invalid" ? "That email doesn't look right." : "That didn't save. Give it another go."}
                    </p>
                  )}
                  <button
                    onClick={() => void sendResults()}
                    disabled={emailSending}
                    className="btn-ghost w-full mt-4"
                    style={{ lineHeight: 1.3 }}
                  >
                    {SNAPSHOT_HANDOFF.saveButton}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {!result && (
        <p className="text-xs opacity-55 text-center -mt-5 mb-8">Your snapshot will be ready when you start.</p>
      )}

      {result && week1Ready && (
        <>
          <section className="mb-8" aria-labelledby="training-preview-heading">
            <h2 id="training-preview-heading" className="text-xl font-extrabold mb-3">What training looks like</h2>
            <p className="text-sm opacity-70 mb-4" style={{ lineHeight: 1.5 }}>
              Adaptive workouts and plant-forward nutrition aimed at the gaps in your Youthspan score.
            </p>
            <div className="relative overflow-hidden rounded-xl" role="region" aria-roledescription="carousel" aria-label="What training looks like">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={TRAINING_FRAMES[trainingFrame].src}
                alt={TRAINING_FRAMES[trainingFrame].alt}
                className="block w-full aspect-[9/16] rounded-xl object-contain"
              />
              <div className="mt-3 flex items-center justify-between gap-3">
                <button type="button" onClick={() => setTrainingFrame((frame) => (frame + TRAINING_FRAMES.length - 1) % TRAINING_FRAMES.length)} aria-label="Previous training preview">Previous</button>
                <div className="flex gap-2">
                  {TRAINING_FRAMES.map((frame, index) => (
                    <button
                      key={frame.src}
                      type="button"
                      aria-label={`Show ${frame.alt}`}
                      aria-pressed={trainingFrame === index}
                      onClick={() => setTrainingFrame(index)}
                      className={`h-2 w-2 rounded-full ${trainingFrame === index ? "bg-yellow-300" : "bg-white/30"}`}
                    />
                  ))}
                </div>
                <button type="button" onClick={() => setTrainingFrame((frame) => (frame + 1) % TRAINING_FRAMES.length)} aria-label="Next training preview">Next</button>
              </div>
            </div>
          </section>

          <div className="text-center">
            <p className="text-sm opacity-80">Anyone with the link can see your score{age ? " and age" : ""}.</p>
            <button onClick={() => void shareScore()} className="btn-ghost w-full">
              Share my score
            </button>
            {shareNote && <p className="text-xs opacity-60 mt-2 break-all">{shareNote}</p>}
          </div>
        </>
      )}
    </Shell>
  );
}

function Shell({ children, pad = "py-10" }: { children: React.ReactNode; pad?: string }) {
  return (
    <div className={`min-h-screen flex flex-col items-center px-4 ${pad}`}>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}

/** Step and total both come from snapshotStepCounter. Nothing is added here. */
function Progress({ step, total }: { step: number; total: number }) {
  return (
    <div className="mb-8">
      <div className="text-xs opacity-40 mb-2">
        {step} of {total}
      </div>
      <div className="h-1 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${(step / total) * 100}%`, background: "var(--sfy-lime)" }}
        />
      </div>
    </div>
  );
}

/** Slim horizontal journey — not a card. Save/email is not a step. */
function JourneyStepper({ checkedCount, emailSent }: { checkedCount: number; emailSent: boolean }) {
  return (
    <nav className="mb-2" aria-label="Your snapshot journey">
      <ol className="relative flex items-start justify-between gap-1">
        <span
          aria-hidden
          className="absolute left-[12%] right-[12%] top-[11px] h-px"
          style={{ background: "rgba(255,255,255,0.18)" }}
        />
        {SNAPSHOT_JOURNEY_STEPS.map((label, index) => {
          const done = index < checkedCount;
          const current = index === checkedCount;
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
                aria-current={current ? "step" : undefined}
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
        {journeyStatusLine(emailSent)}
      </p>
    </nav>
  );
}
