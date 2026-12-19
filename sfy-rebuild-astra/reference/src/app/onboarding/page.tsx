"use client";

import { isOnRamp } from "@/lib/onRamp";
import { useState, useEffect, useRef, useCallback, useSyncExternalStore, type CSSProperties } from "react";
import { defaultUnitForLocale } from "@/lib/weightUnits";
import { getAdditionalUserInfo } from "firebase/auth";
import { useAuth, isComped } from "@/lib/auth-context";
import { useRouter, useSearchParams } from "next/navigation";
import { hasAccess } from "@/lib/access";
import { REVEAL_COPY } from "@/lib/revealPolish";
import PlanReveal from "@/components/PlanReveal";
import LivePlanCard from "@/components/LivePlanCard";
import { BUILDING_HEADLINE, PLAN_BUILD_PAUSE_MS } from "@/lib/planCard";
import {
  otherPlanChoices,
  planForReveal,
  parseCheckoutPlan,
  resolveChosenPlan,
  revealAuthNext,
  revealAuthOffer,
  revealAuthTitle,
  revealCta,
  runRevealCheckout,
  unchosenPlanTerms,
  writeStoredCheckoutPlan,
  type StoredCheckoutPlan,
} from "@/lib/checkoutPlan";
import { checkoutFunnelFields, fireFunnelEvent, newlyAnsweredOnboardingQuestions, startLevelForReveal, stitchFunnelAnonToUid } from "@/lib/funnelEvents";
import {
  guestProgressFromQuiz,
  readGuestOnboarding,
  resumeQuizPosition,
  writeGuestOnboarding,
} from "@/lib/guestOnboarding";
import { NAME_STEP_LABEL, quizStepCounter } from "@/lib/onboardingSteps";
import {
  ONBOARDING_INTRO,
  introOfferLine,
  introProofLine,
  introQ1Line,
  isPaidLinkPlan,
  showOnboardingIntro,
} from "@/lib/onboardingIntro";
import {
  SNAPSHOT_STORAGE_KEY,
  coerceSnapshotScore,
  firstUnansweredIndex,
  isSnapshotHandoffId,
  profileFromSnapshotAge,
  snapshotAgeFromStorage,
  snapshotScoreFromStorage,
} from "@/lib/snapshotCarry";
import { newLeadEventId } from "@/lib/metaEvents";
import { trackMetaEvent } from "@/lib/metaPixel";
import {
  PLAN_PATH_EMAIL,
  planPathCaptureBody,
  planPathEmailLooksOff,
  sendPlanPathCapture,
  showPlanPathEmailField,
  snapshotEmailAlreadySaved,
} from "@/lib/snapshotPlanEmail";
import type { UserProfile } from "@/lib/gemini";

type ChatMsg = { role: "coach" | "user"; text: string };

// ---------- QUIZ DEFINITION ----------
// The tap-to-select fast path. Every required field maps to a set of options, so
// it's fully deterministic — it can never loop or misread an answer. Shared by the
// "skip the chat" button below.

type Choice = { value: string; label: string; hint?: string };
type ChoiceStep = {
  key: "primaryGoal" | "trainingStatus" | "ageBand" | "dietaryPreference" | "timeTier" | "equipmentTier";
  title: string;
  subtitle?: string;
  /** What this answer actually changes. Shown under every question — being
   * asked your age with no reason attached is what made a first-time user
   * uncomfortable enough to say he'd have quit before the payment page.
   *
   * KEEP THESE TO ONE SHORT SENTENCE (2026-08-10). They had grown to 25–35 words
   * each, which put a paragraph above every question and turned a two-minute
   * quiz into homework. Derek: "busy, wordy and complicated... we want people to
   * feel like we're taking the reins and freeing up their headspace for them,
   * not adding to it." The reader needs to know the answer matters, not to
   * understand the mechanism. Detail belongs in Settings, not above a choice. */
  why: string;
  choices: Choice[];
};

const STEPS: ChoiceStep[] = [
  {
    key: "primaryGoal",
    title: "What are you here to build?",
    subtitle: REVEAL_COPY.signupLead,
    why: "Decides what gets protected when a session has to be cut short.",
    choices: [
      { value: "longevity", label: "Longevity", hint: "Stay strong and independent for the long haul" },
      { value: "physique", label: "Build muscle", hint: "Add lean size and shape" },
      { value: "performance", label: "Performance", hint: "Athletic power and conditioning" },
      { value: "fat_loss", label: "Fat loss", hint: "Lean out and lose fat" },
      { value: "balanced", label: "A bit of everything", hint: "Look good, feel good, live long" },
    ],
  },
  {
    key: "trainingStatus",
    title: "How active are you right now?",
    why: "Helps your coach tailor guidance to where you're starting.",
    choices: [
      { value: "sedentary", label: "Just getting started", hint: "Not training regularly" },
      { value: "light", label: "Lightly active", hint: "1–2 sessions a week" },
      { value: "moderate", label: "Regularly active", hint: "3–4 sessions a week" },
      { value: "serious", label: "Very active", hint: "5+ sessions a week" },
    ],
  },
  {
    key: "ageBand",
    title: "Which age range are you in?",
    why: REVEAL_COPY.ageWhy,
    choices: [
      { value: "under30", label: "Under 30" },
      { value: "30-44", label: "30–44" },
      { value: "45-64", label: "45–64" },
      { value: "65+", label: "65+" },
    ],
  },
  {
    key: "dietaryPreference",
    title: "How do you eat?",
    why: "Changes your food ideas only. Your training is the same either way.",
    choices: [
      { value: "vegan", label: "Vegan", hint: "100% plant-based" },
      { value: "mostly_plant", label: "Mostly plant-based", hint: "Plant-forward with some flexibility" },
      { value: "omnivore", label: "Omnivore", hint: "Everything's on the table" },
    ],
  },
  {
    key: "timeTier",
    title: "How many days a week can you train?",
    subtitle: REVEAL_COPY.timeSubtitle,
    why: "Both tracks cover the same 22 weeks. The 3-day one is written tighter.",
    choices: [
      { value: "efficient", label: "About 3 days", hint: "Efficient track" },
      { value: "optimal", label: "About 4 days", hint: "Optimal track" },
    ],
  },
  {
    key: "equipmentTier",
    title: "Where will you train, and with what?",
    why: "Your sessions only ever show exercises you can actually do.",
    choices: [
      { value: "full_gym", label: "Full gym", hint: "Commercial gym, or barbell + rack + machines at home" },
      { value: "home_basic", label: "Home basics", hint: "Dumbbells and/or bands, maybe a bench" },
      { value: "bodyweight", label: "Bodyweight", hint: "Little to no equipment" },
    ],
  },
];

function ageChoiceLabel(band: string | undefined): string {
  const step = STEPS.find((s) => s.key === "ageBand");
  return step?.choices.find((c) => c.value === band)?.label ?? "";
}

/** Text link with a 44px tap box. The words stay the same size. */
function quietLinkStyle(opacity: number): CSSProperties {
  return {
    opacity,
    background: "none",
    border: 0,
    padding: 0,
    minHeight: 44,
    minWidth: 44,
    display: "inline-flex",
    alignItems: "center",
    cursor: "pointer",
  };
}

function subscribeGuestReady() {
  return () => undefined;
}
function guestReadyOnClient() {
  return true;
}
function guestReadyOnServer() {
  return false;
}

export default function Onboarding() {
  const { user, profile, loading, profileReady, signInWithGoogle, signUpWithEmail, signInWithEmail, updateProfile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isLogin = searchParams.get("login") === "true";

  // ---- auth state ----
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"signup" | "login">(isLogin ? "login" : "signup");
  const [error, setError] = useState("");

  // ---- flow state ----
  // Quiz is the screen. Chat is a small "Ask the coach" link, not a second button.
  const [mode, setMode] = useState<"chat" | "quiz">("quiz");
  const [known, setKnown] = useState<Partial<UserProfile>>({});
  // Only this visit's ?plan= (set by the pricing tap) picks the reveal button.
  // A plan an earlier visit left in localStorage never does: it hid the free
  // trial from a fresh guest (2026-10-02). No plan means the monthly trial
  // with Other plans.
  const snapId = searchParams.get("snap");
  const snapshotArrival =
    searchParams.get("source") === "snapshot" ||
    searchParams.get("from") === "snapshot" ||
    isSnapshotHandoffId(snapId);
  const queryPlan = resolveChosenPlan(searchParams.toString(), null);
  const chosenPlan = queryPlan;
  const paidLink = isPaidLinkPlan(queryPlan);
  const [complete, setComplete] = useState(false);
  const [building, setBuilding] = useState(false);
  const [phase, setPhase] = useState<"idle" | "checkout" | "leaving">("idle");
  const [otherPlansOpen, setOtherPlansOpen] = useState(false);
  /** Age band carried from Snapshot. Null when this visit did not bring one. */
  const [snapshotAgeBand, setSnapshotAgeBand] = useState<UserProfile["ageBand"] | null>(null);
  /** Youthspan score from the Snapshot handoff. Null when this visit has none. */
  const [snapshotScore, setSnapshotScore] = useState<number | null>(null);
  const [checkoutError, setCheckoutError] = useState("");
  const [authSheet, setAuthSheet] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authResult, setAuthResult] = useState<{ method: "google" | "email"; isNew: boolean } | null>(null);
  const [pendingPlan, setPendingPlan] = useState<StoredCheckoutPlan | null>(null);
  const resolvedAuth = useRef(false);

  // ---- chat state ----
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const startedRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Set before the profile write. Otherwise the "already onboarded" effect
  // sends them to the dashboard in the gap between save and Stripe.
  const stayForCheckout = useRef(false);
  const buildTimer = useRef<number | null>(null);

  // Last answer holds a little longer than two seconds, with a bar that
  // fills across that wait, then the reveal. The reveal event stays on
  // `complete`, so the pause itself is not a reveal view.
  const beginReveal = useCallback(() => {
    if (buildTimer.current != null) return;
    setBuilding(true);
    buildTimer.current = window.setTimeout(() => {
      buildTimer.current = null;
      setBuilding(false);
      setComplete(true);
    }, PLAN_BUILD_PAUSE_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (buildTimer.current != null) window.clearTimeout(buildTimer.current);
    };
  }, []);

  useEffect(() => {
    try {
      setEmailAlreadySaved(snapshotEmailAlreadySaved(window.localStorage));
    } catch {
      setEmailAlreadySaved(false);
    }
    setPlanEmailReady(true);
  }, []);

  // ---- quiz state ----
  const [quizSteps, setQuizSteps] = useState<ChoiceStep[]>(STEPS);
  const [quizIndex, setQuizIndex] = useState(0);
  const [weekEmail, setWeekEmail] = useState("");
  const [weekEmailLooksOff, setWeekEmailLooksOff] = useState(false);
  const weekEmailRef = useRef<HTMLInputElement>(null);
  const [emailAlreadySaved, setEmailAlreadySaved] = useState(false);
  const [planEmailReady, setPlanEmailReady] = useState(false);
  const [nameInput, setNameInput] = useState("");
  // The name is asked last, after the six questions, and only when we don't
  // already have it (chat or the Google account). Campaign A walk 2026-10-07:
  // a cold click that opened on a name field left 92% of the time.
  const [onNameStep, setOnNameStep] = useState(false);
  // Opening card: give before asking. Hidden once anything is answered.
  const [showIntro, setShowIntro] = useState(() =>
    showOnboardingIntro({ answeredCount: 0, complete: false, snapshotArrival, paidLink })
  );
  // localStorage is empty during SSR. The client snapshot flips this once,
  // and the saved answers are applied in that same render.
  const guestStoreReady = useSyncExternalStore(subscribeGuestReady, guestReadyOnClient, guestReadyOnServer);
  const [guestReady, setGuestReady] = useState(false);
  if (guestStoreReady && !guestReady) {
    const saved = readGuestOnboarding(window.localStorage);
    setGuestReady(true);
    if (saved) {
      setKnown((saved.name ? { ...saved.answers, name: saved.name } : { ...saved.answers }) as Partial<UserProfile>);
      setNameInput(saved.name);
      const resume = resumeQuizPosition(saved);
      setQuizIndex(resume.quizIndex);
      setOnNameStep(resume.onNameStep);
      setComplete(saved.complete);
      setShowIntro(
        showOnboardingIntro({
          answeredCount: Object.keys(saved.answers).length,
          complete: saved.complete,
          snapshotArrival,
          paidLink,
        })
      );
    }
  }
  const accountFirst = profile?.primaryGoal ? "" : (user?.displayName?.split(" ")[0] ?? "");
  const [seenAccountName, setSeenAccountName] = useState("");
  if (accountFirst && accountFirst !== seenAccountName) {
    setSeenAccountName(accountFirst);
    setKnown((k) => (k.name ? k : { ...k, name: accountFirst }));
    setNameInput((n) => n || accountFirst);
  }

  // Returning members who already finished onboarding shouldn't redo it.
  // Suppressed while this visit is on its way to Stripe, or while the reveal
  // auth sheet is deciding whether this sign-in keeps the existing profile.
  useEffect(() => {
    if (stayForCheckout.current || authSheet || authResult) return;
    if (user && profile?.primaryGoal) router.push("/dashboard");
  }, [user, profile, router, authSheet, authResult]);

  // Prefill age from the server token when the URL has one (email link, or the
  // results button). Same-browser localStorage is only the backup, and only
  // for a Snapshot arrival. A stored answer on this page always wins.
  useEffect(() => {
    if (!guestReady) return;
    let cancelled = false;
    const apply = (age: unknown) => {
      const seed = profileFromSnapshotAge(age);
      if (!seed.ageBand) return;
      setSnapshotAgeBand((prev) => prev ?? seed.ageBand ?? null);
      setKnown((k) => ({ ...seed, ...k }));
      setQuizIndex((i) => (i === 0 ? firstUnansweredIndex(STEPS, seed) : i));
    };
    (async () => {
      if (snapId && isSnapshotHandoffId(snapId)) {
        try {
          const res = await fetch(`/api/snapshot-handoff?id=${encodeURIComponent(snapId)}`);
          if (cancelled) return;
          if (res.ok) {
            const data = (await res.json()) as { age?: unknown; score?: unknown };
            apply(data.age);
            setSnapshotScore(coerceSnapshotScore(data.score));
            return;
          }
        } catch {
          // Lookup missed. Fall through to localStorage on a Snapshot arrival.
        }
      }
      if (!snapshotArrival) return;
      try {
        const raw = localStorage.getItem(SNAPSHOT_STORAGE_KEY);
        apply(snapshotAgeFromStorage(raw));
        setSnapshotScore(coerceSnapshotScore(snapshotScoreFromStorage(raw)));
      } catch {
        // Private mode.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [guestReady, snapId, snapshotArrival]);

  useEffect(() => {
    if (!guestReady) return;
    try {
      writeGuestOnboarding(
        guestProgressFromQuiz({
          name: known.name || nameInput,
          answers: known,
          step: onNameStep ? -1 : quizIndex,
          needName: !(known.name || nameInput).trim(),
          complete,
        }),
        window.localStorage
      );
    } catch {
      // Private mode.
    }
  }, [guestReady, known, nameInput, quizIndex, onNameStep, complete]);

  const callCoach = useCallback(
    async (history: ChatMsg[], knownSoFar: Partial<UserProfile>) => {
      setThinking(true);
      try {
        const res = await fetch("/api/onboard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ history, known: knownSoFar }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "bad status");
        const nextProfile = data.profile || knownSoFar;
        for (const answered of newlyAnsweredOnboardingQuestions(knownSoFar, nextProfile)) {
          fireFunnelEvent(answered.event, { question: answered.question });
        }
        setKnown(nextProfile);
        setMessages((m) => [...m, { role: "coach", text: data.reply }]);
        if (data.complete) beginReveal();
      } catch {
        setMessages((m) => [
          ...m,
          { role: "coach", text: "I lost my train of thought for a second — say that once more?" },
        ]);
      } finally {
        setThinking(false);
      }
    },
    [beginReveal]
  );

  // Remember a pricing-page choice so a refresh mid-question still has it.
  useEffect(() => {
    if (queryPlan) writeStoredCheckoutPlan(queryPlan);
  }, [queryPlan]);

  // Name can arrive from the Google account. The coach call waits until they
  // open chat, so the questions are not sitting behind a model request.
  useEffect(() => {
    if (!user || profile?.primaryGoal) return;
    if (mode !== "chat" || startedRef.current) return;
    startedRef.current = true;
    const first = user.displayName?.split(" ")[0];
    callCoach([], first ? { name: first } : {});
  }, [user, profile, callCoach, mode]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, thinking]);

  const handleAuth = async () => {
    setError("");
    setAuthBusy(true);
    try {
      if (authMode === "signup") {
        await signUpWithEmail(email, password);
        if (authSheet) setAuthResult({ method: "email", isNew: true });
        else setAuthBusy(false);
      } else {
        await signInWithEmail(email, password);
        if (authSheet) setAuthResult({ method: "email", isNew: false });
        else setAuthBusy(false);
      }
    } catch (e: unknown) {
      setAuthBusy(false);
      const code = e && typeof e === "object" && "code" in e ? String((e as { code: string }).code) : "";
      if (code === "auth/email-already-in-use") {
        setAuthMode("login");
        setError("You already have an account. Sign in to keep your plan.");
        return;
      }
      if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found" || code === "auth/invalid-email") {
        setError("That email and password don't match. Try again.");
        return;
      }
      if (code === "auth/weak-password") {
        setError("Use at least 6 characters.");
        return;
      }
      setError(e instanceof Error ? e.message : "Authentication failed");
    }
  };

  const handleGoogleAuth = async () => {
    setError("");
    setAuthBusy(true);
    try {
      const cred = await signInWithGoogle();
      const info = getAdditionalUserInfo(cred);
      const created = Date.parse(cred.user.metadata.creationTime ?? "");
      const signedInAt = Date.parse(cred.user.metadata.lastSignInTime ?? "");
      const fresh =
        !Number.isNaN(created) && !Number.isNaN(signedInAt) && Math.abs(signedInAt - created) < 15000;
      const isNew = info?.isNewUser === true || (info?.isNewUser !== false && fresh);
      if (authSheet) setAuthResult({ method: "google", isNew });
      else setAuthBusy(false);
    } catch (e: unknown) {
      setAuthBusy(false);
      const code = e && typeof e === "object" && "code" in e ? String((e as { code: string }).code) : "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        setError("Google sign-in was closed. You can try again.");
        return;
      }
      setError(e instanceof Error ? e.message : "Google sign-in failed");
    }
  };

  const closeAuthSheet = () => {
    if (authBusy || phase !== "idle") return;
    setAuthSheet(false);
    fireFunnelEvent("reveal_auth_abandon", { start_level: startLevelForReveal(known) });
  };

  const send = () => {
    const text = input.trim();
    if (!text || thinking || complete) return;
    const next = [...messages, { role: "user" as const, text }];
    setMessages(next);
    setInput("");
    callCoach(next, known);
  };

  // Switch to the tap quiz, carrying over anything the chat already learned.
  const switchToQuiz = () => {
    setQuizSteps(STEPS);
    const open = firstUnansweredIndex(STEPS, known);
    setQuizIndex(open >= STEPS.length && !known.name ? STEPS.length - 1 : open);
    setOnNameStep(open >= STEPS.length && !known.name);
    if (known.name) setNameInput(known.name);
    setShowIntro(false);
    setMode("quiz");
  };

  const editSnapshotAge = () => {
    const i = STEPS.findIndex((s) => s.key === "ageBand");
    if (i < 0) return;
    setQuizSteps(STEPS);
    setMode("quiz");
    setOnNameStep(false);
    setQuizIndex(i);
  };

  const submitName = () => {
    const name = nameInput.trim();
    if (!name) return;
    setKnown((k) => ({ ...k, name }));
    setOnNameStep(false);
    beginReveal();
  };

  const pick = (key: ChoiceStep["key"], value: string) => {
    const merged = { ...known, [key]: value };
    for (const answered of newlyAnsweredOnboardingQuestions(known, merged)) {
      fireFunnelEvent(answered.event, { question: answered.question });
    }
    setKnown(merged);
    const last = quizIndex >= quizSteps.length - 1;
    if (last && key === "equipmentTier") {
      // The field sits above the cards. Whatever is in it at the moment of the
      // tap is what we send (read off the input, so autofill counts too).
      const typedEmail = weekEmailRef.current?.value ?? weekEmail;
      const body = planPathCaptureBody({
        email: typedEmail,
        handoffId: snapId,
        timeTier: typeof merged.timeTier === "string" ? merged.timeTier : null,
        equipmentTier: value,
        eventId: newLeadEventId(),
      });
      if (
        body &&
        showPlanPathEmailField({
          source: searchParams.get("source"),
          emailAlreadySaved,
        })
      ) {
        sendPlanPathCapture(body);
        // Back from the name screen re-shows equipment; never send this twice.
        setEmailAlreadySaved(true);
      }
    }
    if (last && !merged.name) setOnNameStep(true);
    else if (last) beginReveal();
    else setQuizIndex(quizIndex + 1);
  };

  const quizBack = () => {
    if (onNameStep) setOnNameStep(false);
    else if (quizIndex > 0) setQuizIndex(quizIndex - 1);
  };

  useEffect(() => {
    if (complete) fireFunnelEvent("reveal_viewed", { start_level: startLevelForReveal(known) });
  }, [complete, known]);

  const persistProfile = async () => {
    await updateProfile({
      ...known,
      name: known.name || user?.displayName?.split(" ")[0] || "",
      // Sensible defaults for anything onboarding didn't cover.
      mealPreference: known.mealPreference || "moderate",
      schedule: known.schedule || "standard",
      skillTier: known.skillTier || "foundation",
      interventionLevel: known.interventionLevel ?? 0,
      programStartDate: known.programStartDate || new Date().toISOString(),
      // Beginner on-ramp (audit item 23): decided once, here, and saved, so a
      // later restart or Change (which rewrite programStartDate) never flips it.
      onRamp:
        known.onRamp ??
        isOnRamp({ ...known, programStartDate: known.programStartDate || new Date().toISOString() }),
      subscriptionStatus: known.subscriptionStatus || "none",
      // No question for this: a US browser starts in pounds, everyone else in
      // kilograms, and Settings changes it. Never overwrites a chosen unit.
      weightUnit:
        profile?.weightUnit ??
        defaultUnitForLocale(typeof navigator !== "undefined" ? navigator.language : undefined),
    } as UserProfile);
  };

  const finish = async (planOverride?: StoredCheckoutPlan) => {
    if (!user || phase !== "idle") return;
    const override = parseCheckoutPlan(planOverride ?? null);
    stayForCheckout.current = true;
    setCheckoutError("");
    const { plan } = override ? { plan: override } : planForReveal(chosenPlan);
    if (override) writeStoredCheckoutPlan(override);
    if (isComped(user.email)) {
      setPhase("leaving");
      try {
        await persistProfile();
        router.push("/dashboard");
      } catch {
        setCheckoutError("Couldn't save your answers. Try again.");
        setPhase("idle");
      }
      return;
    }
    setPhase("checkout");
    let idToken: string;
    try {
      idToken = await user.getIdToken();
    } catch {
      setCheckoutError("Couldn't start checkout. Try again.");
      setPhase("idle");
      return;
    }
    // Profile save and the Stripe session overlap. Redirect waits for both.
    const outcome = await runRevealCheckout({
      plan,
      email: user.email,
      idToken,
      persist: persistProfile,
      post: async (body) => {
        try {
          const res = await fetch("/api/checkout", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ...body, ...checkoutFunnelFields() }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data.url) return { ok: false, error: data.error };
          return { ok: true, url: data.url };
        } catch {
          return null;
        }
      },
    });
    if (!outcome.ok) {
      setCheckoutError(outcome.error);
      setPhase("idle");
      return;
    }
    fireFunnelEvent("checkout_started", { plan, start_level: startLevelForReveal(known) }, { dedupe: plan });
    // Mid-funnel only. StartTrial and Purchase wait until Stripe confirms.
    trackMetaEvent("InitiateCheckout", { content_name: plan });
    window.location.href = outcome.url;
  };

  // ---------- AUTH SCREEN ----------
  // Reveal auth is a sheet (RevealAuthSheet), not a page in front of the questions.
  useEffect(() => {
    if (!authSheet || !authResult || !user || !profileReady || resolvedAuth.current) return;
    resolvedAuth.current = true;
    const planOverride = pendingPlan ?? undefined;
    void (async function continueAfterAuth() {
      stitchFunnelAnonToUid(user.uid);
      if (authResult.isNew) {
        fireFunnelEvent("account_created", { method: authResult.method, start_level: startLevelForReveal(known) }, { uid: user.uid });
      }
      const entitled = hasAccess({
        subscriptionStatus: profile?.subscriptionStatus,
        trialEndsAt: profile?.trialEndsAt,
        creationTime: user.metadata?.creationTime,
      });
      // Active trial, pass, or subscription: dashboard, profile untouched.
      if (entitled) {
        router.push("/dashboard");
        return;
      }
      setAuthSheet(false);
      await finish(planOverride);
      setAuthBusy(false);
    })();
  }, [authSheet, authResult, user, profileReady, profile, router, pendingPlan, finish, known]);

  if (loading || !guestReady) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <p className="opacity-60">Loading…</p>
      </div>
    );
  }

  // Nav "Sign in" (?login=true). Pricing and Snapshot do not use this branch.
  if (isLogin && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="card max-w-lg w-full">
          <h2 className="text-2xl font-bold mb-1">Welcome back</h2>
          <p className="text-sm opacity-60 mb-6">Sign in to pick up where you left off.</p>
          <div className="space-y-4">
            <button onClick={() => void handleGoogleAuth()} className="btn-primary w-full" disabled={authBusy}>
              Continue with Google
            </button>
            <div className="text-center text-sm opacity-50">or</div>
            <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
            <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="input"
              onKeyDown={(e) => e.key === "Enter" && void handleAuth()} />
            {error && <p className="text-sm" style={{ color: "var(--sfy-red)" }}>{error}</p>}
            <button onClick={() => void handleAuth()} className="btn-gold w-full" disabled={authBusy}>
              Sign in
            </button>
            <a href="/onboarding" className="text-sm opacity-60 hover:opacity-100 w-full text-center block">
              New here? Start with the questions
            </a>
          </div>
        </div>
      </div>
    );
  }

  // ---------- PLAN REVEAL (shared finish for both paths) ----------
  if (complete) {
    const { plan, explicit } = planForReveal(chosenPlan);
    const cta = revealCta(plan);
    const terms = !explicit && plan === "monthly" ? unchosenPlanTerms() : cta.terms;
    return (
      <div className="min-h-screen flex flex-col items-center px-4 py-8">
        <div className="w-full max-w-lg min-w-0 flex flex-col text-left" style={{ minHeight: "calc(100vh - 4rem)" }}>
          {/* overflow-y:auto computes overflow-x to auto. A few px of spill
              (progress columns, or padding on the scrollport) then draws a
              horizontal bar on the bottom edge, under the Week 0 line. */}
          <div className="min-w-0 flex-1 overflow-x-clip overflow-y-auto">
            <div className="pr-1">
              <PlanReveal known={known} snapshotScore={snapshotScore} />
            </div>
          </div>
          {/* Campaign A walk (2026-10-07), fix 2: on a 375 x 812 phone the
              button sat at ~1,233 px of a 1,389 px page. It now stays pinned
              to the bottom of the screen while the plan scrolls under it. */}
          <div
            className="sticky bottom-0 z-10 pt-4 text-left"
            data-reveal-cta="sticky"
            hidden={authSheet}
            style={{
              background: "linear-gradient(to bottom, rgba(7,46,28,0) 0, var(--sfy-green-deep) 16px)",
              paddingBottom: "max(12px, env(safe-area-inset-bottom))",
            }}
          >
            <button
              onClick={() => {
                if (phase !== "idle") return;
                if (!user) {
                  setPendingPlan(null);
                  setAuthSheet(true);
                  fireFunnelEvent("reveal_auth_open", { start_level: startLevelForReveal(known) });
                  return;
                }
                if (!isComped(user.email) && hasAccess({
                  subscriptionStatus: profile?.subscriptionStatus,
                  trialEndsAt: profile?.trialEndsAt,
                  creationTime: user.metadata?.creationTime,
                })) {
                  router.push("/dashboard");
                  return;
                }
                void finish();
              }}
              disabled={phase !== "idle"}
              className="btn-gold w-full text-lg"
            >
              {phase === "checkout" ? "Starting…" : cta.label}
            </button>
            {terms && (
              <p className="text-sm mt-3" style={{ lineHeight: 1.5 }}>
                {terms}
              </p>
            )}
            {/* Inside the bar: below it, a failed checkout was off screen. */}
            {checkoutError && (
              <p className="text-sm mt-2" style={{ color: "var(--sfy-red)" }}>{checkoutError}</p>
            )}
          </div>
          <div className="text-left">
            {!explicit && !isComped(user?.email) && (
              <div className="text-sm mt-3">
                <button
                  type="button"
                  onClick={() => setOtherPlansOpen((open) => !open)}
                  disabled={phase !== "idle"}
                  className="underline"
                  style={quietLinkStyle(0.7)}
                >
                  Other plans
                </button>
                {otherPlansOpen && (
                  <div className="mt-1 flex flex-col items-start">
                    {otherPlanChoices().map((choice) => (
                      <button
                        key={choice.plan}
                        type="button"
                        disabled={phase !== "idle"}
                        onClick={() => {
                          if (!user) {
                            setPendingPlan(choice.plan);
                            setAuthSheet(true);
                            fireFunnelEvent("reveal_auth_open", { start_level: startLevelForReveal(known) });
                            return;
                          }
                          void finish(choice.plan);
                        }}
                        className="underline"
                        style={quietLinkStyle(0.85)}
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        {authSheet && (
          <RevealAuthSheet
            mode={authMode}
            plan={plan}
            email={email}
            password={password}
            error={error}
            busy={authBusy}
            offer={revealAuthOffer(plan)}
            onEmail={setEmail}
            onPassword={setPassword}
            onMode={setAuthMode}
            onGoogle={() => void handleGoogleAuth()}
            onSubmit={() => void handleAuth()}
            onClose={closeAuthSheet}
          />
        )}
      </div>
    );
  }

  // ---------- PLAN PAUSE (after the last answer, before the reveal) ----------
  if (building && !complete) {
    return (
      <div className="min-h-screen flex flex-col items-center px-4 py-8">
        <div className="w-full max-w-lg text-left" aria-live="polite">
          <h2 className="text-2xl font-extrabold mb-4">{BUILDING_HEADLINE}</h2>
          <div
            className="mb-4 h-1.5 rounded-full overflow-hidden"
            style={{ background: "rgba(255,255,255,0.08)" }}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={BUILDING_HEADLINE}
            data-reveal-build="bar"
          >
            <div
              className="reveal-build-bar h-full rounded-full"
              style={{
                width: "100%",
                background: "var(--sfy-lime)",
                transformOrigin: "left center",
                animation: `reveal-build ${PLAN_BUILD_PAUSE_MS}ms linear forwards`,
              }}
            />
          </div>
          <LivePlanCard known={known} />
        </div>
      </div>
    );
  }

  // ---------- QUIZ (fast path) ----------
  if (mode === "quiz") {
    // ---------- OPENING CARD (before the first question) ----------
    if (showIntro) {
      return (
        <div className="min-h-screen flex flex-col items-center px-4 py-8">
          <div className="w-full max-w-lg flex flex-col text-left" data-onboarding="intro">
            <h1 className="text-3xl font-extrabold mb-3" style={{ lineHeight: 1.15 }}>
              {ONBOARDING_INTRO.headline}
            </h1>
            <p className="text-base opacity-80 mb-2">{ONBOARDING_INTRO.howLong}</p>
            <p className="text-sm font-bold mb-6" style={{ color: "var(--sfy-lime)" }}>
              {introOfferLine(chosenPlan)}
            </p>
            <button onClick={() => setShowIntro(false)} className="btn-gold w-full text-lg">
              {ONBOARDING_INTRO.button}
            </button>
            <p className="text-sm opacity-70 mt-6" style={{ lineHeight: 1.5 }}>
              {introProofLine()}
            </p>
          </div>
        </div>
      );
    }

    // Six questions, one total. The name comes after them as the "Last step".
    const counter = quizStepCounter({ quizIndex, questionCount: quizSteps.length });
    const choiceStep = onNameStep ? null : quizSteps[quizIndex];
    return (
      <div className="min-h-screen flex flex-col items-center px-4 py-8">
        <div className="w-full max-w-lg flex flex-col text-left" style={{ minHeight: "calc(100vh - 4rem)" }}>
          <LivePlanCard known={known} />
          {/* progress */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              {onNameStep || quizIndex > 0 ? (
                <button onClick={quizBack} className="text-sm opacity-60 hover:opacity-100">← Back</button>
              ) : (
                <span />
              )}
              <span className="text-xs opacity-50">
                {onNameStep ? NAME_STEP_LABEL : `${counter.step} of ${counter.total}`}
              </span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.08)" }}>
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: onNameStep ? "100%" : `${(counter.step / counter.total) * 100}%`,
                  background: "var(--sfy-lime)",
                }}
              />
            </div>
          </div>

          {snapshotAgeBand && choiceStep?.key !== "ageBand" && (
            <p className="text-sm mb-4" data-prefilled="age">
              <span className="font-bold">✓ {ageChoiceLabel(known.ageBand ?? snapshotAgeBand)}</span>
              {known.ageBand === snapshotAgeBand && (
                <span style={{ opacity: 0.7 }}> · from your Snapshot</span>
              )}
              {!onNameStep && (
                <button type="button" onClick={editSnapshotAge} className="underline ml-3" style={quietLinkStyle(0.75)}>
                  Change
                </button>
              )}
            </p>
          )}

          {/* name step: last, after the six questions */}
          {onNameStep && (
            <div className="flex flex-col">
              <h2 className="text-2xl font-extrabold mb-1 text-left">Last one. What should we call you?</h2>
              <p className="text-sm opacity-60 mb-6">Just your first name, so the plan is yours.</p>
              <input
                className="input"
                placeholder="Your first name"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitName()}
                autoFocus
              />
              <div className="pt-6">
                <button onClick={submitName} disabled={!nameInput.trim()} className="btn-gold w-full text-lg">
                  Show my plan →
                </button>
              </div>
            </div>
          )}

          {/* choice steps */}
          {choiceStep && (
            <div className="flex flex-col">
              <h2 className="text-2xl font-extrabold mb-1">{choiceStep.title}</h2>
              {/* Paid link: the opening card, folded to one line on Q1. It
                  stands in for Q1's subtitle, which says the same thing. */}
              {paidLink && quizIndex === 0 ? (
                <p className="text-sm font-bold mb-3" style={{ color: "var(--sfy-lime)" }} data-onboarding="q1-line">
                  {introQ1Line(chosenPlan)}
                </p>
              ) : (
                choiceStep.subtitle && <p className="text-sm opacity-60 mb-3">{choiceStep.subtitle}</p>
              )}
              {/* Never behind a tap: the discomfort was being asked at all, and
                  a "why?" someone has to go looking for doesn't answer it. */}
              <div
                className="text-xs mb-5 rounded-lg px-3 py-2"
                style={{
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.07)",
                  lineHeight: 1.5,
                  opacity: 0.75,
                }}
              >
                <span className="font-bold" style={{ color: "var(--sfy-gold)" }}>Why we ask · </span>
                {choiceStep.why}
              </div>
              {/* Optional Week 1 email, Snapshot arrivals only. Above the cards
                  because a tap on a card advances (to the name screen or the reveal). */}
              {planEmailReady &&
                choiceStep.key === "equipmentTier" &&
                showPlanPathEmailField({
                  source: searchParams.get("source"),
                  emailAlreadySaved,
                }) && (
                  <div className="mb-5">
                    <label htmlFor="plan-week-email" className="text-sm font-bold block mb-2">
                      {PLAN_PATH_EMAIL.label}
                    </label>
                    <input
                      id="plan-week-email"
                      ref={weekEmailRef}
                      className="input-light"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder={PLAN_PATH_EMAIL.placeholder}
                      value={weekEmail}
                      onChange={(e) => {
                        setWeekEmail(e.target.value);
                        if (weekEmailLooksOff && !planPathEmailLooksOff(e.target.value)) setWeekEmailLooksOff(false);
                      }}
                      onBlur={(e) => setWeekEmailLooksOff(planPathEmailLooksOff(e.target.value))}
                      enterKeyHint="done"
                      onKeyDown={(e) => {
                        // Enter/Go only puts the keyboard away. Nothing here submits
                        // or advances; a card tap is the only way forward.
                        if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                        e.preventDefault();
                        e.currentTarget.blur();
                      }}
                      aria-describedby="plan-week-email-help"
                    />
                    {/* The note swaps into the helper line, and the line always holds
                        two rows, so the cards never move when it appears. A card
                        press blurs the field first; a shift there made taps miss. */}
                    <p
                      id="plan-week-email-help"
                      className={weekEmailLooksOff ? "text-xs mt-2" : "text-xs opacity-65 mt-2"}
                      aria-live="polite"
                      style={{
                        lineHeight: 1.45,
                        minHeight: "2.9em",
                        color: weekEmailLooksOff ? "var(--sfy-gold)" : undefined,
                      }}
                    >
                      {weekEmailLooksOff ? PLAN_PATH_EMAIL.checkAddress : PLAN_PATH_EMAIL.helper}
                    </p>
                  </div>
                )}
              {choiceStep.key === "ageBand" && snapshotAgeBand && known.ageBand === snapshotAgeBand && (
                <p className="text-sm mb-3" style={{ opacity: 0.75 }}>
                  From your Snapshot. Tap to keep it or change it.
                </p>
              )}
              <div className="space-y-3">
                {choiceStep.choices.map((c) => {
                  const selected = known[choiceStep.key] === c.value;
                  const carried = choiceStep.key === "ageBand" && c.value === snapshotAgeBand && selected;
                  return (
                    <button
                      key={c.value}
                      onClick={() => pick(choiceStep.key, c.value)}
                      className="w-full text-left p-4 rounded-xl transition-all"
                      style={{
                        background: selected ? "rgba(167,244,50,0.12)" : "rgba(255,255,255,0.04)",
                        border: `1px solid ${selected ? "var(--sfy-lime)" : "rgba(255,255,255,0.10)"}`,
                      }}
                      aria-pressed={selected}
                    >
                      <div className="font-bold text-sm" style={{ color: selected ? "var(--sfy-lime)" : "inherit" }}>
                        {carried ? "✓ " : ""}
                        {c.label}
                      </div>
                      {c.hint && <div className="text-xs opacity-60 mt-0.5" style={{ lineHeight: 1.4 }}>{c.hint}</div>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* edge case: nothing left to ask */}
          {!onNameStep && !choiceStep && (
            <div className="flex flex-col text-left">
              <p className="opacity-70 mb-4">That&apos;s everything. Building your plan.</p>
              <button onClick={() => beginReveal()} className="btn-gold px-6">Continue →</button>
            </div>
          )}
          <p className="pt-6 text-sm">
            <button
              type="button"
              onClick={() => setMode("chat")}
              className="underline"
              style={quietLinkStyle(0.6)}
            >
              Ask the coach
            </button>
          </p>
        </div>
      </div>
    );
  }

  // ---------- CHAT (default) ----------
  return (
    <div className="min-h-screen flex flex-col items-center px-4 py-8">
      <div className="w-full max-w-lg flex flex-col" style={{ height: "calc(100vh - 4rem)" }}>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span style={{ fontSize: 18, color: "var(--sfy-gold)" }}>✦</span>
            <span className="text-sm tracking-wide opacity-70">Meet your SFY coach</span>
          </div>
          {/* Persistent escape hatch: impatient users (and any chat hiccup) can
              jump straight to the quick tap version, keeping whatever's known. */}
          <button
            type="button"
            onClick={switchToQuiz}
            className="text-sm underline"
            style={{ opacity: 0.6, background: "none", border: 0, padding: 0, cursor: "pointer" }}
          >
            Back to the questions
          </button>
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-3 pr-1">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className="px-4 py-3 rounded-2xl text-sm leading-relaxed"
                style={{
                  maxWidth: "85%",
                  background: m.role === "user" ? "var(--sfy-lime)" : "rgba(255,255,255,0.06)",
                  color: m.role === "user" ? "#0A3D22" : "inherit",
                  borderTopRightRadius: m.role === "user" ? 4 : 16,
                  borderTopLeftRadius: m.role === "user" ? 16 : 4,
                }}
              >
                {m.text}
              </div>
            </div>
          ))}
          {thinking && (
            <div className="flex justify-start">
              <div className="px-4 py-3 rounded-2xl text-sm opacity-50" style={{ background: "rgba(255,255,255,0.06)" }}>
                <span className="inline-flex gap-1">
                  <span className="animate-pulse">●</span>
                  <span className="animate-pulse" style={{ animationDelay: "0.2s" }}>●</span>
                  <span className="animate-pulse" style={{ animationDelay: "0.4s" }}>●</span>
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="pt-4">
          <div className="flex gap-2">
            <input
              className="input flex-1"
              placeholder="Type your reply…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              disabled={thinking}
              autoFocus
            />
            <button onClick={send} disabled={thinking || !input.trim()} className="btn-primary px-5">
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function RevealAuthSheet(props: {
  mode: "signup" | "login";
  plan: StoredCheckoutPlan;
  email: string;
  password: string;
  error: string;
  busy: boolean;
  offer: string;
  onEmail: (value: string) => void;
  onPassword: (value: string) => void;
  onMode: (mode: "signup" | "login") => void;
  onGoogle: () => void;
  onSubmit: () => void;
  onClose: () => void;
}) {
  const emailRef = useRef<HTMLInputElement>(null);
  const focusEmail = useRef(false);
  // Signup starts collapsed. Login shows the fields: returning members use email.
  const [openedInSignup, setOpenedInSignup] = useState(false);
  const emailOpen = props.mode === "login" || openedInSignup;

  useEffect(() => {
    if (!emailOpen || !focusEmail.current) return;
    focusEmail.current = false;
    emailRef.current?.focus();
  }, [emailOpen]);

  const openEmail = () => {
    focusEmail.current = true;
    setOpenedInSignup(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center px-4"
      style={{ background: "rgba(6,36,23,0.72)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-plan-title"
      data-auth-sheet="save-plan"
    >
      <div
        className="max-w-lg w-full mb-4 sm:mb-0"
        data-auth-surface="solid"
        style={{
          background: "var(--sfy-green)",
          borderRadius: "1.1rem",
          padding: "1.5rem",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          boxShadow: "0 8px 28px rgba(0, 0, 0, 0.18)",
          backdropFilter: "none",
          WebkitBackdropFilter: "none",
        }}
      >
        <button type="button" onClick={props.onClose} disabled={props.busy} className="text-sm opacity-60 hover:opacity-100 mb-3">
          ← Back
        </button>
        <h2 id="save-plan-title" className="text-2xl font-bold mb-4">{revealAuthTitle(props.mode, props.plan)}</h2>
        <div className="space-y-4">
          <button type="button" onClick={props.onGoogle} className="btn-primary w-full" disabled={props.busy}>
            Continue with Google
          </button>
          {emailOpen ? (
            <>
              <div className="text-center text-sm opacity-50">or</div>
              <input
                ref={emailRef}
                id="reveal-auth-email"
                type="email"
                placeholder="Email"
                value={props.email}
                onChange={(e) => props.onEmail(e.target.value)}
                className="input"
                autoComplete="email"
              />
              <input
                id="reveal-auth-password"
                type="password"
                placeholder="Password"
                value={props.password}
                onChange={(e) => props.onPassword(e.target.value)}
                className="input"
                autoComplete={props.mode === "signup" ? "new-password" : "current-password"}
                onKeyDown={(e) => {
                  if (e.key === "Enter") props.onSubmit();
                }}
              />
              {props.error && <p className="text-sm" style={{ color: "var(--sfy-red)" }}>{props.error}</p>}
              <button type="button" onClick={props.onSubmit} className="btn-gold w-full" disabled={props.busy}>
                {props.busy ? "One moment…" : props.mode === "signup" ? "Continue" : "Sign in"}
              </button>
              {props.mode === "signup" && (
                <>
                  <p className="text-sm" style={{ lineHeight: 1.5 }}>{props.offer}</p>
                  <p className="text-sm" style={{ lineHeight: 1.5, color: "var(--sfy-muted)" }} data-auth-next="step">
                    {revealAuthNext(props.plan)}
                  </p>
                </>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={openEmail}
              className="text-sm opacity-60 hover:opacity-100 w-full text-center"
              disabled={props.busy}
              data-auth-email="closed"
            >
              Use email instead
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (props.mode === "login") setOpenedInSignup(false);
              props.onMode(props.mode === "signup" ? "login" : "signup");
            }}
            className="text-sm opacity-60 hover:opacity-100 w-full text-center"
            disabled={props.busy}
          >
            {props.mode === "signup" ? "Already have an account? Sign in" : "New here? Create an account"}
          </button>
        </div>
      </div>
    </div>
  );
}
