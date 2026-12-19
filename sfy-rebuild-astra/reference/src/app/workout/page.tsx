"use client";

import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from "react";
import { useAuth } from "@/lib/auth-context";
import { useRouter, useSearchParams } from "next/navigation";
import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { programPositionFor, BLOCKS, type BlockKey } from "@/lib/program";
import { trialDaysLeft } from "@/lib/access";
import { absWeekFor } from "@/lib/sessionPlan";
import { weeksInBlock } from "@/lib/progression";
import { phaseName, weekInPhaseLabel } from "@/lib/programLabels";
import { recordActivity } from "@/lib/gamification";
import { checkAndRecordPR, getPRs, repPRKey, revokePRForUnticked, type PRMap } from "@/lib/prs";
import { loadLastSets, type LastSetMap } from "@/lib/lastSetsStore";
import { bracketCelebrationFor } from "@/lib/bracketCelebration";
import { stripUndefined } from "@/lib/firestoreSafe";
import { hasCompletedWork, isSessionFinished } from "@/lib/sessionDone";
import { applyInjuryAction, injuriesPhrase, injuryNote, normalizeInjuries, type InjurySide } from "@/lib/injuries";
import { injuriesTouchingDay } from "@/lib/injuryDays";
import { detectPainRegion } from "@/lib/adjustFallback";
import { ageFromBirthYear } from "@/lib/scoringProfile";
import type { Celebration } from "@/lib/performanceScoring";
import type { Tier } from "@/lib/sessionPlan";
import EngineSessionView from "@/components/EngineSession";
import PRCelebration from "@/components/PRCelebration";
import WorkoutBrowser from "@/components/WorkoutBrowser";
import FirstVisitNote from "@/components/FirstVisitNote";
import type { Segment } from "@/lib/engineSession";
import { adoptAuthored, exercisesToSegments, healRests, isMemberAdjusted, mergeSavedExercises, reconcileChecklists, type ClassicExercise } from "@/lib/classicSegments";
import { effectiveTimeTier, isOnRamp } from "@/lib/onRamp";
import { applyEquipmentTier, ladderForName, readLadderRungs, writeLadderRungs, type EquipmentTier } from "@/lib/equipmentTier";
import type { AdjustResult } from "@/lib/adjust";
import type { AdjustMode } from "@/lib/spotterActions";
import Icon from "@/components/Icon";
import AgeGroupCompareOffer, { useAgeCompareDismissed } from "@/components/AgeGroupCompare";
import AddToHomeTip, { useAddToHomeDismissed } from "@/components/AddToHomeTip";
import { shouldShowAddToHome } from "@/lib/addToHome";
import { showAgeGroupCompare } from "@/lib/revealPolish";
import { sessionOneCtaLabel } from "@/lib/postSignup";
import { fireFirstSessionComplete, isFirstSessionJustFinished } from "@/lib/funnelEvents";
import { trackFirstSessionComplete } from "@/lib/metaPixel";
import { dashFreeText } from "@/lib/dashFree";
import CooperEntry from "@/components/CooperEntry";
import { COOPER_TASK_ID } from "@/lib/cooperResults";
import { hasLoggedWeight, normalizeUnit, sessionUnit, unitShort, displayLoad, toLb, parseLoad, type WeightUnit } from "@/lib/weightUnits";
import { SHELVED_SAVE_MESSAGE, noteSessionOpen, sessionSaveBlocked, type SessionOpen } from "@/lib/sessionArchive";

type Exercise = ClassicExercise;
interface Session {
  title: string;
  subtitle: string;
  /** Classic authored shape — converted to segments on load. */
  exercises?: Exercise[];
  /** EVERY day renders as typed segments — the ONE guided flow for all blocks. */
  segments?: Segment[];
}

/** The session the user has drilled into: block → week → day. */
interface Target {
  blockKey: BlockKey;
  weekInBlock: number;
  week: number; // absolute program week (1–22)
  dayId: number;
  dayLabel: string;
}

// A real hand-authored session kept only as the "preview" sample — rendered
// through the same segment flow as everything else.
const SAMPLE_EXERCISES: Exercise[] = [
  { name: "Dynamic Warmup", role: "warmup", rest: "-", coachingCue: "10 min: bike/row, band pull-aparts, scap push-ups, band dislocates, thoracic rotations.", sets: [{ targetReps: 1, weight: "", actualReps: "", completed: false }] },
  { name: "Core: Side Plank + Hollow Hold", role: "core", rest: "30s", coachingCue: "≤8 min. Side Plank 3×30s/side + Hollow Hold 3×20–30s.", sets: Array.from({ length: 3 }, () => ({ targetReps: 1, weight: "", actualReps: "", completed: false })) },
  { name: "Med Ball Rotational Throw", role: "power-primary", rest: "90s", coachingCue: "6/side, max intent. PR TRACKED — baseline.", sets: Array.from({ length: 3 }, () => ({ targetReps: 6, weight: "", actualReps: "", completed: false })) },
  { name: "Bench Press (Seedman pause)", role: "strength-primary", rest: "150s", coachingCue: "~60%, RPE 6. Pause 1–2s at chest. PR: 10RM baseline.", sets: Array.from({ length: 3 }, () => ({ targetReps: 10, weight: "", actualReps: "", completed: false })) },
];
const SAMPLE_SESSION: Session = {
  title: "Upper 1 — Bench-led (sample)",
  subtitle: "About 52 min",
  segments: exercisesToSegments(SAMPLE_EXERCISES),
};

/** The five programmed training blocks. Assessment / retest are not "live". */
const LIVE_TRAINING_BLOCKS: ReadonlySet<BlockKey> = new Set([
  "push",
  "pull",
  "engine",
  "drive",
  "balance",
]);

type SubStatus = "trialing" | "active" | "past_due" | "canceled" | "none" | undefined;

function isPaidSubscriber(status: SubStatus): boolean {
  return status === "active" || status === "past_due";
}

/** Stripe trial or signup-mode free week. Paid / past_due are never trial. */
function isTrueTrialUser(input: {
  subscriptionStatus?: SubStatus;
  trialEndsAt?: string;
  creationTime?: string;
}): boolean {
  if (isPaidSubscriber(input.subscriptionStatus)) return false;
  if (input.subscriptionStatus === "trialing") {
    const ends = Date.parse(input.trialEndsAt ?? "");
    return isNaN(ends) || ends > Date.now();
  }
  return trialDaysLeft(input) != null;
}

/** Mid-program: calendar is in a training block (or retest), or a training block is already done. */
function isInLiveTrainingBlock(
  blockKey: BlockKey,
  completedBlocks: readonly BlockKey[]
): boolean {
  if (LIVE_TRAINING_BLOCKS.has(blockKey) || blockKey === "retest") return true;
  return completedBlocks.some((k) => LIVE_TRAINING_BLOCKS.has(k));
}

function WorkoutPageInner() {
  const { user, profile, loading, updateProfile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const pos = programPositionFor(profile);
  // On-ramp members (audit item 23) stay Efficient through Engine.
  const tier: Tier = effectiveTimeTier(profile, pos.week);
  const regressionsOn = !!profile?.regressionsOn;
  const onRamp = isOnRamp(profile);
  const equipmentTier: EquipmentTier = profile?.equipmentTier ?? "full_gym";
  const completedBlocks = useMemo(() => (profile?.completedBlocks ?? []) as BlockKey[], [profile?.completedBlocks]);

  // ---- navigation ----
  const [view, setView] = useState<"browse" | "session">("browse");
  const [target, setTarget] = useState<Target | null>(null);
  const [preview, setPreview] = useState(false);

  // Deep link from Home's one-tap NEXT UP: /workout?block=push&week=2&day=0
  const deepLinked = useRef(false);
  useEffect(() => {
    if (deepLinked.current) return;
    const bk = searchParams.get("block") as BlockKey | null;
    const wk = searchParams.get("week");
    const dy = searchParams.get("day");
    if (bk && BLOCKS.some((b) => b.key === bk) && wk != null) {
      deepLinked.current = true;
      const weekInBlock = Math.max(1, Number(wk) || 1);
      // One-shot sync from the URL (an external system), guarded by deepLinked.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTarget({
        blockKey: bk,
        weekInBlock,
        week: absWeekFor(bk, weekInBlock),
        dayId: Math.max(0, Number(dy) || 0),
        dayLabel: "",
      });
      setView("session");
    } else if (searchParams.get("adjust")) {
      // Spotter chat sent us here to adjust TODAY's session — open it directly.
      deepLinked.current = true;
      setView("session");
    }
  }, [searchParams]);

  // The session location currently loaded (target when drilled in; else current pos).
  //
  // Assessment week is NOT a parseable session. `assessment_week.md` is authored
  // as prose — movement screens, test protocols, coaching notes — not as the
  // numbered day format `parseDay` expects, so running it through the block
  // parser yields a pile of empty "Warmup" and "Core" cards billed at "~70 MIN"
  // (beta pass 2, 2026-07-27). The assessment has a purpose-built home at
  // /longevity, which is where WorkoutBrowser has always sent it. During week 0
  // we default to the first real session instead, so the Workout tab always
  // opens on something trainable.
  const fallback: Target =
    pos.block.key === "assessment"
      ? { blockKey: "push", weekInBlock: 1, week: absWeekFor("push", 1), dayId: 0, dayLabel: "" }
      : { blockKey: pos.block.key, weekInBlock: pos.weekInBlock, week: pos.week, dayId: 0, dayLabel: "" };
  const active: Target = target ?? fallback;
  // Plain values for hooks: the compiler can't prove the `active` object is never mutated.
  const { week: activeWeek, blockKey: activeBlockKey, dayId: activeDayId } = active;
  const logDocId = `week${activeWeek}_${activeBlockKey}_d${activeDayId}`;
  const activeBlock = BLOCKS.find((b) => b.key === active.blockKey);

  // ---- session state ----
  const [engineSession, setEngineSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [notAuthored, setNotAuthored] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [prMsg, setPrMsg] = useState<string | null>(null);
  const [prBurst, setPrBurst] = useState(0); // >0 → confetti overlay (keyed remount)
  // Bracket result against published age/sex norms. Null almost always — only
  // squat, bench and deadlift have norms, and only for members who've given us
  // birth year, sex and bodyweight (Settings → Your numbers).
  const [bracket, setBracket] = useState<Celebration | null>(null);
  const prMapRef = useRef<PRMap>({});
  const recordedRef = useRef(false);
  // The stored "member is done with this day" stamp, mirrored here so a persist
  // only writes the field when the state actually flips. It is what stops Home
  // from serving the NEXT session over a half-finished one (sessionDone.ts).
  const finishedAtRef = useRef<string | null>(null);
  // This visit of the day. A new mount (Home → Workout) stamps again, so the
  // new pass can save. A tab that stayed on the day keeps the old stamp.
  const sessionOpenRef = useRef<SessionOpen | null>(null);
  const refuseShelvedSaveRef = useRef<() => boolean>(() => false);
  // Kept against the day it was raised, so switching days hides it without a
  // setState in an effect.
  const [shelvedNotice, setShelvedNotice] = useState<{ id: string; text: string } | null>(null);
  useEffect(() => {
    sessionOpenRef.current = noteSessionOpen(null, logDocId, Date.now());
    refuseShelvedSaveRef.current = () => {
      if (!user) return false;
      const open = sessionOpenRef.current?.docId === logDocId
        ? sessionOpenRef.current
        : noteSessionOpen(null, logDocId, Date.now());
      if (sessionOpenRef.current?.docId !== logDocId) sessionOpenRef.current = open;
      let blocked = false;
      try {
        blocked = sessionSaveBlocked(localStorage, user.uid, logDocId, open.at);
      } catch {
        return false;
      }
      if (!blocked) return false;
      setShelvedNotice({ id: logDocId, text: SHELVED_SAVE_MESSAGE });
      setSaveState("idle");
      return true;
    };
  }, [logDocId, user]);
  // "What did I use last time?" — the faint reference number in every weight
  // box. Reloaded per day so the day being logged is excluded from its own
  // history; the underlying Firestore read is cached per uid (lastSets.ts).
  const [lastSets, setLastSets] = useState<LastSetMap | null>(null);
  // Finished sessions other than the day on screen. Count is ignored until it
  // matches the day being logged, so a slow read can't attach session one to
  // the wrong workout.
  const [priorFinished, setPriorFinished] = useState<{ id: string; count: number } | null>(null);
  const ageCompare = useAgeCompareDismissed(user?.uid);
  const addToHome = useAddToHomeDismissed(user?.uid);

  // ---- Spotter Adjust (pain / time / equipment) ----
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjMode, setAdjMode] = useState<AdjustMode>("time");
  const [adjNote, setAdjNote] = useState("");
  const [adjBusy, setAdjBusy] = useState(false);
  const [adjInfo, setAdjInfo] = useState<AdjustResult | null>(null);
  // The pain note behind the adjustment on screen, so "Something hurts" can
  // offer to remember it (injuries.ts). Null for time/equipment adjustments.
  const [lastPainNote, setLastPainNote] = useState<string | null>(null);
  // Saved injury, this day: has the member answered the card (or did the
  // automatic fit run)? Stamped on the session as injuryCheckedAt, so neither
  // the card nor the automatic fit comes back after a reload or a reset.
  const [injuryChecked, setInjuryChecked] = useState(false);
  const injuryAutoRan = useRef(false);
  // One adjustment at a time, and only onto the day it was asked for. adjBusy
  // is state, so two calls fired in the same render (a Spotter deep link and
  // the automatic injury fit) both saw it false and raced; a ref doesn't.
  const adjInFlightRef = useRef(false);
  const currentDayRef = useRef(logDocId);
  useEffect(() => {
    currentDayRef.current = logDocId;
  }, [logDocId]);
  const [adjErr, setAdjErr] = useState<string | null>(null);
  const [adjRefer, setAdjRefer] = useState<string | null>(null); // red-flag → see a professional
  const [adjHint, setAdjHint] = useState<string | null>(null); // Spotter guidance (clarify / carryover) — not an error
  const [adjShowChanges, setAdjShowChanges] = useState(false);
  // Live segments + undo snapshot + a version counter that remounts
  // EngineSessionView so an adjustment is picked up immediately.
  const liveSegmentsRef = useRef<Segment[] | null>(null);
  const adjOriginalSegRef = useRef<Segment[] | null>(null);
  // Movements this member has already refused today. Sent with every adjust so
  // Spotter can't re-offer something it removed a minute ago (live bug Aug 1:
  // "can't do plyo push-ups" → med-ball throw → "no medicine ball" → plyo
  // push-ups). Persisted with the session so it survives a reload.
  const adjDeclinedRef = useRef<string[]>([]);
  // Render copy of adjDeclinedRef (refs must not be read during render).
  // Callbacks keep reading the ref; every write goes through setDeclinedList.
  const [declinedList, setDeclinedListState] = useState<string[]>([]);
  const setDeclinedList = useCallback((list: string[]) => {
    adjDeclinedRef.current = list;
    setDeclinedListState(list);
  }, []);
  // The unit THIS day is logged in (weightUnits.sessionUnit): its saved stamp,
  // pounds for a day logged before units existed, otherwise the member's
  // preference. Fixed for the day once a weight is in it, so changing the
  // setting can never reinterpret numbers already typed. Ref for callbacks,
  // state for render (same split as declinedList).
  const dayUnitRef = useRef<WeightUnit>("lb");
  const [dayUnit, setDayUnitState] = useState<WeightUnit>("lb");
  const setDayUnit = useCallback((u: WeightUnit) => {
    dayUnitRef.current = u;
    setDayUnitState(u);
  }, []);
  // The profile can arrive after the day loads, and the member can change the
  // setting mid-visit. Until a weight is typed on this day there is nothing to
  // reinterpret, so the day follows the preference; after that it stays put.
  const preferredUnit = normalizeUnit(profile?.weightUnit);
  useEffect(() => {
    if (dayUnitRef.current === preferredUnit) return;
    if (hasLoggedWeight({ segments: liveSegmentsRef.current ?? [] })) return;
    setDayUnit(preferredUnit);
  }, [preferredUnit, engineSession, setDayUnit]);
  // True whenever a pre-adjustment snapshot exists (in memory OR persisted in
  // Firestore) — drives the persistent "Reset to original" affordance so revert
  // survives navigating away and back.
  const [hasOriginal, setHasOriginal] = useState(false);
  const [adjVersion, setAdjVersion] = useState(0);

  const session = preview ? SAMPLE_SESSION : engineSession;
  const isPreview = preview;

  useEffect(() => {
    if (!loading && !user) router.push("/onboarding");
  }, [user, loading, router]);

  useEffect(() => {
    if (user && getPRs) getPRs(user.uid).then((m) => (prMapRef.current = m)).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user || isPreview) return;
    let cancelled = false;
    const id = logDocId;
    getDocs(collection(db, "workouts", user.uid, "sessions"))
      .then((snap) => {
        if (cancelled) return;
        const count = snap.docs.filter((d) => d.id !== id && isSessionFinished(d.data())).length;
        setPriorFinished({ id, count });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user, isPreview, logDocId]);

  // Mirrors `sessionOne` (computed further down, after the early returns) so
  // persistSegments can read it without a new dependency.
  const sessionOneRef = useRef(false);
  useEffect(() => {
    sessionOneRef.current = priorFinished?.id === logDocId && priorFinished.count === 0 && !isPreview;
  }, [priorFinished, logDocId, isPreview]);

  useEffect(() => {
    if (!user || isPreview) return;
    let cancelled = false;
    loadLastSets(user.uid, logDocId)
      .then((m) => { if (!cancelled) setLastSets(m); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user, isPreview, logDocId]);

  // ---- navigation handlers ----
  const openDay = useCallback((blockKey: BlockKey, weekInBlock: number, dayId: number, dayLabel: string) => {
    setEngineSession(null);
    setNotAuthored(null);
    setTarget({ blockKey, weekInBlock, week: absWeekFor(blockKey, weekInBlock), dayId, dayLabel });
    setPreview(false);
    setView("session");
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, []);

  const backToBrowse = useCallback(() => {
    setView("browse");
    setPreview(false);
    setTarget(null);
    if (searchParams.get("block")) router.replace("/workout");
  }, [router, searchParams]);

  const markBlockComplete = useCallback(
    async (blockKey: BlockKey) => {
      const set = new Set(completedBlocks);
      set.add(blockKey);
      await updateProfile({ completedBlocks: Array.from(set) as BlockKey[] });
    },
    [completedBlocks, updateProfile]
  );

  // Load the selected day's session (cache-first), then overlay any saved log.
  useEffect(() => {
    if (view !== "session" || preview) return;
    let cancelled = false;
    // Cache-first: a hit never refetches /api/session. Bump the prefix whenever
    // a deploy changes parsed session shape (embed or parser), or warm devices
    // keep the pre-fix session. v6 (Jul 20): rich repsText. v7 (2026-09-12):
    // C-reps setsReps (#52) — warmup 1×10 no longer beats a bare NRM/side.
    // v8 (2026-09-13): balance_efficient v3.0 timed embed (#57) — W18 Mon
    // drops SA DB Row / standalone Core, supersets 3→2, Session ~43→~40.
    // v9 (2026-09-15): balance_optimal v3.0 timed embed after #70 — W18 Mon
    // ~52→~58, landmine+SL hip thrust become Superset C, med-ball primer 3→2.
    // v10 (2026-09-19): pull_efficient v3.0 timed embed after #78 — W8 Wed
    // Pull-Ups TEST row appears; W5 Mon first superset leads with Goblet Squat.
    // v11 (2026-09-19): pull_optimal v3.0 timed embed after #83 — W8 Mon
    // Pull-Ups TEST row (was silently dropped), W5 Tue Hip Thrust + Step-Up
    // become one superset, supersets/rest/warmup-cooldown shape. #98 already
    // took v10; this bump is so mid-week Pull Optimal members do not keep
    // the pre-#83 session from cache.
    // v12 (2026-09-20): push_efficient W3 ramp-note embed after #94 — W3 Mon
    // Back Squat working 2×5 (ramp ×8 in the cue); W3 Wed Bench working 3×3–5
    // (ramp note in the cue). Header 35–54 → 34–46. #99 already took v11;
    // this bump is so mid-week Push Efficient members do not keep the
    // pre-#94 session from cache.
    // v13 (2026-09-20): drive_efficient embed after #102 — ramps now live on
    // the lift cards (W15 Mon BB Hip Thrust: "2 min hip thrust ramp first…";
    // DB Jump Lunge: "No ramp needed"). Cardio 3 min. Header minutes
    // re-costed. #106 already took v12; this bump is so mid-week Drive
    // Efficient members do not keep the pre-#102 session from cache.
    // v14 (2026-09-20): drive_optimal embed after #103 — ramps now live on
    // the lift cards (W14 Thu Bench: "2 min bench ramp first…"; Box Jump
    // primer: "No ramp needed"). Cardio 3 min. Header minutes re-costed.
    // #107 already took v13; this bump is so mid-week Drive Optimal
    // members do not keep the pre-#103 session from cache.
    // v16 (2026-10-11): wording sweep PR 2 — /api/session's subtitle is the
    // length only ("About 44 min"), no "Week 18 · Intensity / peak". The bump
    // is so a cached day doesn't keep the old subtitle (C-cache).
    // v25 (2026-10-22): cues are stored whole. The 150-character slice was
    // cutting Week 22 Monday Back Squat at "compare to W", and a cache hit
    // never refetches /api/session, so an opened day would keep the clipped cue.
    const cacheKey = `sfy_sess_v25_${active.blockKey}_w${active.week}_d${active.dayId}_${tier}${regressionsOn ? "_r" : ""}_${equipmentTier}${onRamp ? "_onramp" : ""}`;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSessionLoading(true);
    setEngineSession(null);
    setNotAuthored(null);
    recordedRef.current = false;
    finishedAtRef.current = null;
    setAdjInfo(null);
    setLastPainNote(null);
    setInjuryChecked(false);
    injuryAutoRan.current = false;
    setAdjErr(null);
    setAdjRefer(null);
    setAdjHint(null);
    setAdjOpen(false);
    adjOriginalSegRef.current = null;
    setHasOriginal(false);
    // Refusals are per day: a day with no saved list must not inherit the last
    // day's. The saved list, if any, is restored below.
    setDeclinedList([]);
    const preferred = normalizeUnit(profile?.weightUnit);
    setDayUnit(preferred);
    let savedDoc: unknown = null;

    (async () => {
      let sess: Session | null = null;
      try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) sess = JSON.parse(cached) as Session;
      } catch {}

      if (!sess) {
        try {
          const res = await fetch("/api/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ blockKey: active.blockKey, weekInBlock: active.weekInBlock, tier, dayId: active.dayId, regressionsOn, onRamp, equipmentTier }),
          });
          const data = await res.json();
          if (data.session) {
            sess = data.session as Session;
            try { localStorage.setItem(cacheKey, JSON.stringify(sess)); } catch {}
          } else if (data.notAuthored || data.error) {
            if (!cancelled) setNotAuthored(data.message || "This session isn't in the tracker yet — your coach can guide it live.");
          }
        } catch {}
      }
      if (cancelled) return;
      if (!sess) {
        setEngineSession(null);
        setSessionLoading(false);
        return;
      }

      // Classic days become segments here — ONE renderer for every block, so
      // the Push/Engine look can never drift apart again. Deterministic
      // equipment swaps (from the saved tier) apply FIRST, so a home/bodyweight
      // member's baseline session already fits their gear — no adjustment needed.
      if (!sess.segments?.length && Array.isArray(sess.exercises) && sess.exercises.length) {
        const geared = applyEquipmentTier(
          sess.exercises as ClassicExercise[],
          equipmentTier,
          user ? readLadderRungs(user.uid) : undefined
        );
        sess = { ...sess, segments: exercisesToSegments(geared.exercises) };
        // Frame the adapted session as ITS OWN version, not a degraded gym one.
        if (geared.changes.length) {
          const label = equipmentTier === "bodyweight" ? "Bodyweight version" : "Home version";
          sess = { ...sess, subtitle: [sess.subtitle, label].filter(Boolean).join(" · ") };
        }
      }

      // Overlay saved progress.
      try {
        if (user && sess.segments?.length) {
          const snap = await getDoc(doc(db, "workouts", user.uid, "sessions", logDocId));
          if (!cancelled && snap.exists()) {
            const data = snap.data();
            savedDoc = data;
            const savedSegs = data.segments as Segment[] | undefined;
            const savedExs = data.exercises as Exercise[] | undefined;
            // A persisted pre-adjustment snapshot means "Reset to original" must
            // be available even though this is a fresh page load.
            const savedOriginal = data.originalSegments as Segment[] | undefined;
            if (!cancelled && Array.isArray(savedOriginal) && savedOriginal.length > 0) {
              adjOriginalSegRef.current = savedOriginal;
              setHasOriginal(true);
            }
            if (typeof data.finishedAt === "string" && data.finishedAt) {
              finishedAtRef.current = data.finishedAt;
            }
            if (!cancelled && typeof data.injuryCheckedAt === "string" && data.injuryCheckedAt) {
              setInjuryChecked(true);
            }
            const savedDeclined = data.declinedMovements as string[] | undefined;
            if (!cancelled && Array.isArray(savedDeclined)) {
              setDeclinedList(savedDeclined.filter((d) => typeof d === "string"));
            }
            // Saved segments are trusted when the MEMBER changed them — a
            // Spotter adjustment may drop a segment or turn a superset into
            // straight sets, and a tap-swap replaces a movement; both must
            // survive a refresh. Untouched, a saved session is just the authored
            // session with progress logged on it, and taking it wholesale meant
            // a content fix could never reach a day the member had already
            // opened: push W1 Thursday still showed the collapsed superset a day
            // after the parser fix, because it was the "next up" session and had
            // therefore been saved (Derek, 2026-08-07). Structure now comes from
            // the authored session and the logged sets are carried across.
            if (savedSegs && Array.isArray(savedSegs) && savedSegs.length > 0) {
              const authoredIds = new Set(sess.segments.map((s) => s.id));
              const idsMatch = savedSegs.every((s) => authoredIds.has(s.id));
              const memberChanged =
                (Array.isArray(savedOriginal) && savedOriginal.length > 0) || isMemberAdjusted(savedSegs);
              if (memberChanged) {
                // Their edit wins. Checklist content still comes from the
                // AUTHORED session (✓ state carries over) so routine updates
                // reach saved logs — and a rest of 0 is healed from the
                // authored session for the same reason: how long to rest is
                // programming, not something a member ever chose (2026-08-10).
                if (idsMatch)
                  sess = {
                    ...sess,
                    segments: healRests(sess.segments, reconcileChecklists(sess.segments, savedSegs)),
                  };
              } else {
                sess = { ...sess, segments: adoptAuthored(sess.segments, savedSegs) };
              }
            } else if (savedExs && Array.isArray(savedExs) && savedExs.length > 0) {
              // Legacy log from the old exercises renderer — carry it over.
              sess = { ...sess, segments: mergeSavedExercises(sess.segments, savedExs) };
            }
          }
        }
      } catch {}
      if (!cancelled) {
        setDayUnit(sessionUnit(savedDoc, preferred));
        setEngineSession(sess);
        liveSegmentsRef.current = sess?.segments ?? null;
        setSessionLoading(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, preview, active.blockKey, active.week, active.weekInBlock, active.dayId, tier, regressionsOn, equipmentTier, onRamp, user]);

  // A logged set was unticked (Derek, 2026-10-20). If it had set the PR,
  // rebuild the PR from what is still logged, so a typo never stays a record.
  const uncheckPR = useCallback(
    async (exercise: string, weight: string, reps: string, segments: unknown[]) => {
      if (!user || isPreview) return;
      const unit = dayUnitRef.current;
      const next = await revokePRForUnticked(
        user.uid,
        exercise,
        { weight, reps, unit },
        { id: logDocId, data: { segments, weightUnit: unit } }
      );
      if (next === "keep") return;
      const key = parseLoad(weight) ? exercise : repPRKey(exercise);
      if (next === null) delete prMapRef.current[key];
      else prMapRef.current[key] = next;
    },
    [user, isPreview, logDocId]
  );

  const checkPR = useCallback(
    async (exercise: string, weight: string, reps: string) => {
      if (!user || isPreview) return;
      // Stamp the record with the bodyweight and age behind THIS lift, so a
      // future PR can be compared honestly (prs.ts PRRecord.bodyweightLb).
      // Both are undefined for members who haven't filled in Settings → Your
      // numbers, and everything below still works.
      const scoringAge = ageFromBirthYear(profile?.birthYear) ?? undefined;
      const unit = dayUnitRef.current;
      const res = await checkAndRecordPR(user.uid, exercise, weight, reps, prMapRef.current, {
        bodyweightLb: profile?.weight,
        age: scoringAge,
      }, unit);
      if (res.isPR && res.repPR) {
        // Bodyweight rep-PR — the home-member reward loop. Same confetti.
        const r = res.reps ?? 0;
        prMapRef.current[repPRKey(exercise)] = { weight: 0, reps: r, e1rm: 0, date: new Date().toISOString() };
        setPrMsg(
          `New rep PR! ${exercise}: ${r} reps${res.prevReps ? ` (previous best ${res.prevReps})` : ""}`
        );
        setPrBurst(Date.now());
        setTimeout(() => setPrMsg(null), 6000);
      } else if (res.isPR && res.e1rm > 0) {
        const typed = parseLoad(weight);
        const r = parseInt((reps || "").replace(/[^\d.]/g, ""), 10) || 0;
        // Same shape checkAndRecordPR wrote: pounds, plus what she typed.
        prMapRef.current[exercise] = {
          weight: Math.round(toLb(typed, unit) * 100) / 100,
          entered: { value: typed, unit },
          reps: r,
          e1rm: res.e1rm,
          date: new Date().toISOString(),
          ...(profile?.weight != null ? { bodyweightLb: profile.weight } : {}),
          ...(scoringAge != null ? { ageAtPR: scoringAge } : {}),
        };
        setPrMsg(`New PR! ${exercise}: ${weight ? `${weight} ${unitShort(unit)}` : "BW"} × ${reps} (est. 1RM ${displayLoad(res.e1rm, unit)})`);
        setPrBurst(Date.now()); // confetti — the jolt that keeps people coming back

        // Did this PR also move them up a bracket against published norms?
        // Wrapped because a scoring failure must never cost the member their PR.
        let earned: Celebration | null = null;
        try {
          earned = bracketCelebrationFor({
            attempt: {
              exercise,
              e1rm: res.e1rm,
              previous: res.previous
                ? {
                    e1rm: res.previous.e1rm,
                    date: res.previous.date,
                    bodyweightLb: res.previous.bodyweightLb,
                    age: res.previous.ageAtPR,
                  }
                : undefined,
            },
            member: {
              birthYear: profile?.birthYear,
              sex: profile?.sex,
              weight: profile?.weight,
              trainingStatus: profile?.trainingStatus,
            },
          });
        } catch (e) {
          console.error("bracket scoring failed (PR is unaffected):", e);
        }
        setBracket(earned);
        // The bracket line earns a longer read than the PR toast — it's two
        // sentences plus a caveat, and it is the rarer moment of the two.
        setTimeout(() => setPrMsg(null), earned ? 11000 : 6000);
        setTimeout(() => setBracket(null), 11000);
      }
    },
    [user, isPreview, profile]
  );

  // Ladder advancement — bodyweight members level up by topping the rep target
  // on EVERY set of a laddered variation. Bumps the persisted rung (next
  // session builds at the harder rung; this one is untouched) and announces it.
  // Idempotent: once the stored rung passes this exercise's rung, it no-ops.
  const maybeAdvanceLadders = useCallback(
    (segments: Segment[]) => {
      if (!user || equipmentTier !== "bodyweight") return;
      const rungs = readLadderRungs(user.uid);
      let msg: string | null = null;
      let changed = false;
      const check = (ex: { name: string; sets: { targetReps: number; actualReps: string; completed: boolean }[] }) => {
        const lad = ladderForName(ex.name);
        if (!lad) return;
        if ((rungs[lad.id] ?? lad.index) > lad.index) return; // already advanced
        if (lad.index >= lad.steps.length - 1) return; // top rung
        const topped =
          ex.sets.length > 0 &&
          ex.sets.every(
            (s) => s.completed && (s.targetReps <= 0 || (parseInt(s.actualReps, 10) || 0) >= s.targetReps)
          );
        if (topped) {
          rungs[lad.id] = lad.index + 1;
          changed = true;
          msg = `Leveled up! Next session, ${ex.name} becomes ${lad.steps[lad.index + 1]}.`;
        }
      };
      for (const seg of segments) {
        if (seg.kind === "exercises") seg.exercises.forEach(check);
        if (seg.kind === "superset") { check(seg.a); check(seg.b); }
      }
      if (changed) {
        writeLadderRungs(user.uid, rungs);
        if (msg) { setPrMsg(msg); setTimeout(() => setPrMsg(null), 6000); }
      }
    },
    [user, equipmentTier]
  );

  const persistSegments = useCallback(
    async (segments: Segment[]) => {
      liveSegmentsRef.current = segments; // adjust reads the LIVE state, not the load-time one
      if (!user || isPreview) return;
      if (refuseShelvedSaveRef.current()) return;
      if (!recordedRef.current) { recordedRef.current = true; void recordActivity(user.uid, "workout"); }
      setSaveState("saving");
      // "Done with this day" — every box ticked, or Finish Workout pressed
      // (which ticks them all). Written only when the state FLIPS, so the
      // ordinary case of tapping Done on set 3 of 12 costs nothing extra, and a
      // finished day's stamp doesn't get its timestamp bumped by a stray tap.
      // `null` on un-finish is deliberate: a member who unchecks a box to redo
      // something has reopened the session, and Home should hand it back.
      const finished = isSessionFinished({ segments });
      const stamp = finished ? finishedAtRef.current ?? new Date().toISOString() : null;
      const flipped = stamp !== finishedAtRef.current;
      finishedAtRef.current = stamp;
      const firstSessionDone = isFirstSessionJustFinished({ finished, flipped, sessionOne: sessionOneRef.current });
      try {
        await setDoc(
          doc(db, "workouts", user.uid, "sessions", logDocId),
          stripUndefined({
            week: activeWeek,
            block: activeBlockKey,
            dayId: activeDayId,
            updatedAt: new Date().toISOString(),
            segments,
            // Which unit these numbers are in. Pre-units docs have none and
            // read as pounds (weightUnits.sessionUnit).
            weightUnit: dayUnitRef.current,
            ...(flipped ? { finishedAt: stamp } : {}),
          }),
          { merge: true }
        );
        setSaveState("saved");
        setTimeout(() => setSaveState("idle"), 1500);
        // First finished workout, after the save lands. Each fires at most once per uid.
        if (firstSessionDone) {
          fireFirstSessionComplete(user.uid);
          trackFirstSessionComplete(user.uid);
        }
        maybeAdvanceLadders(segments);
      } catch (e) {
        console.error("Failed to save engine session:", e);
        setSaveState("idle");
      }
    },
    [user, isPreview, logDocId, activeWeek, activeBlockKey, activeDayId, maybeAdvanceLadders]
  );

  // Persist the pre-adjustment snapshot so "Reset to original" survives a
  // reload — the adjusted session is saved as the working copy; the untouched
  // original is kept alongside it (never overwritten by later adjustments).
  const persistOriginal = useCallback(
    async (original: Segment[]) => {
      if (!user || isPreview) return;
      if (refuseShelvedSaveRef.current()) return;
      try {
        await setDoc(
          doc(db, "workouts", user.uid, "sessions", logDocId),
          stripUndefined({ originalSegments: original }),
          { merge: true }
        );
      } catch (e) {
        console.error("Failed to save original snapshot:", e);
      }
    },
    [user, isPreview, logDocId]
  );

  // Persist the refused-movement list with the session. Without this a reload
  // wipes the memory and the next adjustment can re-offer the thing the member
  // already turned down — the same failure, one page refresh later.
  const persistDeclined = useCallback(
    async (list: string[]) => {
      if (!user || isPreview) return;
      if (refuseShelvedSaveRef.current()) return;
      try {
        await setDoc(
          doc(db, "workouts", user.uid, "sessions", logDocId),
          { declinedMovements: list },
          { merge: true }
        );
      } catch (e) {
        console.error("Failed to save declined movements:", e);
      }
    },
    [user, isPreview, logDocId]
  );

  // Spotter adjusts the session in place — visible reasoning, one-tap undo,
  // hard-validated server-side so it can only regress/swap/trim per SFY rules.
  const runAdjust = useCallback(
    /** Resolves true when an outcome (adjusted, refer, clarify or error) landed
     *  on the day it was asked for; false when it never ran or the member
     *  had moved to another day before the answer came back. */
    async (mode: AdjustMode, note: string): Promise<boolean> => {
      // Every day is a segment day now — classic days convert on load.
      const segs = engineSession?.segments?.length ? liveSegmentsRef.current ?? engineSession.segments : null;
      if (!segs || adjBusy || adjInFlightRef.current) return false;
      adjInFlightRef.current = true;
      const day = logDocId;
      setAdjBusy(true);
      setAdjErr(null);
      setAdjRefer(null);
      setAdjHint(null);
      try {
        const res = await fetch("/api/adjust", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            segments: segs,
            mode,
            note,
            blockName: activeBlock?.name,
            userProfile: profile,
            declined: adjDeclinedRef.current,
          }),
        });
        const data = await res.json();
        if (currentDayRef.current !== day) {
          // She opened another day while this was in flight. Its segments
          // belong to that earlier day; landing them here would overwrite
          // this one. Drop it; the earlier day simply stays as it was.
          adjInFlightRef.current = false;
          setAdjBusy(false);
          return false;
        }
        if (data.refer?.message) {
          // Red-flag symptoms: Derek's rule is a professional, not a substitution.
          setAdjRefer(data.refer.message as string);
          setAdjOpen(false);
          if (searchParams.get("adjust")) router.replace("/workout");
        } else if (data.adjustedSegments) {
          // Swap in the adjusted segments, remount the view, persist.
          const adj = data.adjustedSegments as { segments: Segment[]; reasoning: string; changes: string[]; estimatedMinutes: number };
          if (!adjOriginalSegRef.current) {
            adjOriginalSegRef.current = JSON.parse(JSON.stringify(segs)) as Segment[];
            setHasOriginal(true);
            void persistOriginal(adjOriginalSegRef.current);
          }
          // Remember what this adjustment took away, so the next one doesn't
          // hand it straight back.
          if (Array.isArray(data.declined)) {
            const nextDeclined = (data.declined as unknown[]).filter((d): d is string => typeof d === "string");
            setDeclinedList(nextDeclined);
            void persistDeclined(nextDeclined);
          }
          liveSegmentsRef.current = adj.segments;
          setEngineSession((s) => (s ? { ...s, segments: adj.segments } : s));
          setAdjInfo({ exercises: [], reasoning: adj.reasoning, changes: adj.changes, estimatedMinutes: adj.estimatedMinutes });
          setLastPainNote(mode === "pain" ? note : null);
          setAdjOpen(false);
          setAdjNote(""); // the next adjustment is a NEW constraint, not an edit of the last one

          setAdjVersion((v) => v + 1);
          void persistSegments(adj.segments);
          if (searchParams.get("adjust")) router.replace("/workout");
        } else if (data.clarify) {
          // Spotter needs ONE detail to act safely — a question, not a failure.
          setAdjHint(data.clarify as string);
          setAdjOpen(true);
          if (searchParams.get("adjust")) router.replace("/workout");
        } else {
          // Open the panel prefilled so the failure is VISIBLE and retryable —
          // especially when this ran automatically from a chat deep link.
          setAdjErr("Couldn't build a safe adjustment for that. Add a detail (which side, what movement hurts, what gear you have) and try again.");
          setAdjOpen(true);
        }
      } catch {
        if (currentDayRef.current !== day) {
          adjInFlightRef.current = false;
          setAdjBusy(false);
          return false;
        }
        setAdjErr("Connection hiccup. Try that again.");
        setAdjOpen(true);
      }
      adjInFlightRef.current = false;
      setAdjBusy(false);
      return true;
    },
    [logDocId, adjBusy, activeBlock?.name, persistSegments, persistOriginal, persistDeclined, setDeclinedList, engineSession, searchParams, router, profile]
  );

  // Restore the untouched original — deterministic, never regenerated. Works
  // both for the fresh in-mount "Undo" and the persistent "Reset to original"
  // (incl. Spotter's reset deep link), since the snapshot is loaded from
  // Firestore on mount. Clears the stored snapshot once restored.
  const resetToOriginal = useCallback(() => {
    const original = adjOriginalSegRef.current;
    if (!original) return;
    adjOriginalSegRef.current = null;
    // Reset means "give me the session as authored" — the refusals go with it,
    // otherwise a member who reset to start over would still be silently
    // blocked from every movement they'd ruled out on the earlier attempt.
    setDeclinedList([]);
    setHasOriginal(false);
    liveSegmentsRef.current = original;
    setEngineSession((s) => (s ? { ...s, segments: original } : s));
    setAdjInfo(null);
    setInjuryChecked(true);
    setAdjVersion((v) => v + 1);
    void (async () => {
      await persistSegments(original);
      if (user && !isPreview) {
        if (refuseShelvedSaveRef.current()) return;
        try {
          await setDoc(
            doc(db, "workouts", user.uid, "sessions", logDocId),
            // A reset is an answer to the injury card too: the member asked
            // for the session as authored, so it must not be re-fitted.
            { originalSegments: null, declinedMovements: [], injuryCheckedAt: new Date().toISOString() },
            { merge: true }
          );
        } catch (e) {
          console.error("Failed to clear original snapshot:", e);
        }
      }
    })();
  }, [persistSegments, setDeclinedList, user, isPreview, logDocId]);

  /**
   * Tap-to-choose swap of ONE exercise, from the list rendered inside it.
   *
   * Deliberately never calls the model: the options came from Derek's tables, so
   * applying one is a local edit plus a persist. That is the whole point of the
   * feature — the member who asked for it had twice said the free-text box was
   * the part she couldn't work (2026-08-02). It behaves exactly like an
   * adjustment otherwise: the pre-change snapshot is captured once so "Reset to
   * original" still works, the swapped-out movement joins the declined list so
   * nothing offers it back, and subs are never PR-tracked (invariant 6).
   */
  const swapExercise = useCallback(
    (exerciseName: string, newName: string, _cue: string, before: Segment[]) => {
      // The mutation and the persist both happen inside EngineSession, on its
      // own state, so the member keeps her scroll position and her open card.
      // What is left here is bookkeeping the view has no business owning.
      //
      // Note what is NOT here any more: the swapped-out movement is no longer
      // pushed onto the declined list. `declined` means "I refused this, never
      // offer it again" — it is what stops an adjustment handing back something
      // that hurts. Tapping a different option off a menu is a preference, not
      // a refusal, and treating the two the same is what deleted a member's own
      // choices from the list she was trying to browse (2026-08-06). The
      // authored movement now rides along on the exercise itself (`original`),
      // so going back is one tap.
      if (!adjOriginalSegRef.current) {
        adjOriginalSegRef.current = JSON.parse(JSON.stringify(before)) as Segment[];
        setHasOriginal(true);
        void persistOriginal(adjOriginalSegRef.current);
      }
      setAdjInfo({
        exercises: [],
        reasoning: `Swapped ${exerciseName} for ${newName}. Straight from Derek's playbook, same job in the session.`,
        changes: [`${exerciseName} → ${newName}`],
        estimatedMinutes: 0,
      });
    },
    [persistOriginal]
  );

  /** "Something else" on a swap list — she types what she needs INSIDE the
   *  exercise card and Spotter answers there. Selecting the option used to
   *  scroll her to the whole-session panel at the top of the page before she'd
   *  said anything, which read as being kicked out of what she was doing
   *  (reported 2026-08-06). No scroll, no panel — just the adjustment. */
  const askSpotterAbout = useCallback(
    (exerciseName: string, note: string) => {
      const detail = (note || "").trim();
      if (!detail) return;
      setAdjMode("equipment");
      setAdjInfo(null);
      void runAdjust("equipment", `I can't do ${exerciseName} — ${detail}`);
    },
    [runAdjust]
  );

  // Deep link from Spotter chat: /workout?adjust=pain|time|equipment&note=...
  // Fires for BOTH classic (exercises) and engine (segment) days — engine days
  // used to fall through here silently: chat navigated, nothing changed.
  const adjAutoRan = useRef(false);
  const adjReady = !!engineSession?.segments?.length;
  useEffect(() => {
    if (adjAutoRan.current || !adjReady || sessionLoading || isPreview) return;
    const mode = searchParams.get("adjust") as AdjustMode | null;
    if (!mode || !["pain", "time", "equipment"].includes(mode)) return;
    adjAutoRan.current = true;
    const note = searchParams.get("note") || "";
    // One-shot sync from Spotter's deep link (an external system), guarded by adjAutoRan.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAdjMode(mode);
    setAdjNote(note);
    void runAdjust(mode, note);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adjReady, sessionLoading, isPreview, searchParams]);

  // Deep link from Spotter chat: /workout?reset=1 — restore the untouched
  // original deterministically (never regenerate). Waits for the snapshot to
  // load, fires once, then cleans the URL.
  const resetRan = useRef(false);
  useEffect(() => {
    if (resetRan.current || sessionLoading || isPreview) return;
    if (searchParams.get("reset") !== "1") return;
    if (!hasOriginal) return; // snapshot still loading (or nothing to reset)
    resetRan.current = true;
    resetToOriginal();
    router.replace("/workout");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasOriginal, sessionLoading, isPreview, searchParams]);

  // ---- Saved injury (injuries.ts) ----
  // A day that loads a saved injury offers to fit itself around it, using the
  // SAME pain adjustment "Something hurts" runs (validated mods, Derek's
  // playbook, Reset to original). "Always" turns on injuryAutoAdjust, after
  // which the fit runs on open instead. Either way it happens at most once per
  // day (injuryCheckedAt), never once a set is logged, and never on top of an
  // adjustment the member already made.
  const savedInjuries = useMemo(() => normalizeInjuries(profile?.injuries), [profile?.injuries]);
  const injuriesToday = useMemo(
    () => (isPreview || sessionLoading ? [] : injuriesTouchingDay(engineSession?.segments, savedInjuries)),
    [isPreview, sessionLoading, engineSession, savedInjuries]
  );
  const injuryFitDue =
    injuriesToday.length > 0 &&
    !injuryChecked &&
    !hasOriginal &&
    !adjInfo &&
    !adjBusy &&
    // Not while Spotter is asking her something, referring her out, or showing an error.
    !adjHint &&
    !adjRefer &&
    !adjErr &&
    !hasCompletedWork({ segments: engineSession?.segments ?? [] });
  const markInjuryChecked = useCallback(async () => {
    setInjuryChecked(true);
    if (!user || isPreview || refuseShelvedSaveRef.current()) return;
    try {
      await setDoc(
        doc(db, "workouts", user.uid, "sessions", logDocId),
        { injuryCheckedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch (e) {
      console.error("Failed to save injury check:", e);
    }
  }, [user, isPreview, logDocId]);
  const fitAroundInjury = useCallback(
    (always: boolean) => {
      if (always) void updateProfile({ injuryAutoAdjust: true });
      setAdjMode("pain");
      void (async () => {
        // Stamped once the answer lands on this day, so switching days mid-call
        // leaves this one to be offered again rather than marked done unfitted.
        if (await runAdjust("pain", injuryNote(injuriesToday))) await markInjuryChecked();
      })();
    },
    [markInjuryChecked, updateProfile, runAdjust, injuriesToday]
  );
  useEffect(() => {
    if (!profile?.injuryAutoAdjust || !injuryFitDue || injuryAutoRan.current) return;
    // A Spotter deep link (?adjust= / ?reset=) is the member asking for
    // something specific; it runs instead, never alongside.
    if (searchParams.get("adjust") || searchParams.get("reset")) return;
    injuryAutoRan.current = true;
    // One-shot, guarded by injuryAutoRan and the injuryCheckedAt stamp.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fitAroundInjury(false);
  }, [profile?.injuryAutoAdjust, injuryFitDue, fitAroundInjury, searchParams]);
  // "Something hurts" → offer to remember it, when the note names one of
  // Derek's six areas and it isn't saved already.
  const painRegion = lastPainNote ? detectPainRegion(lastPainNote) : null;
  const painSide: InjurySide | undefined = !lastPainNote
    ? undefined
    : /\bboth\b/i.test(lastPainNote)
    ? "both"
    : /\bleft\b/i.test(lastPainNote)
    ? "left"
    : /\bright\b/i.test(lastPainNote)
    ? "right"
    : undefined;
  const painSaveSide = painRegion === "low back" || painRegion === null ? undefined : painSide;
  const canRememberPain =
    !!painRegion && !savedInjuries.some((i) => i.region === painRegion && i.side === painSaveSide);
  const rememberPain = async () => {
    if (!painRegion) return;
    const next = applyInjuryAction(savedInjuries, {
      name: "save_injury",
      region: painRegion,
      ...(painSaveSide ? { side: painSaveSide } : {}),
    });
    setLastPainNote(null);
    try {
      await updateProfile({ injuries: next, injuryPromptSeen: true });
      setAdjHint(`Saved. Every session checks for ${injuriesPhrase(next)} from now on. Change it any time in Settings.`);
    } catch {
      setAdjErr("Couldn't save that. Try again from Settings.");
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-screen"><p>Loading...</p></div>;
  if (!user) return null;

  const showBrowse = view === "browse" && !preview;
  const paidMember = isPaidSubscriber(profile?.subscriptionStatus);
  const trialMember = isTrueTrialUser({
    subscriptionStatus: profile?.subscriptionStatus,
    trialEndsAt: profile?.trialEndsAt,
    creationTime: user.metadata?.creationTime,
  });
  const inLiveBlock = isInLiveTrainingBlock(pos.block.key, completedBlocks);
  // #64 — brochure slogan is marketing. Hide for anyone mid-program (live block
  // or a finished training block). Keep only for trial/empty/assessment.
  const showBrochureSlogan = !inLiveBlock;
  // #65 — Preview is try-before-you-buy. Hide when paid + in a live block.
  // True trial users keep it even if they are already in a training block.
  const showSamplePreview = trialMember || !(paidMember && inLiveBlock);
  const sessionOne =
    priorFinished?.id === logDocId && priorFinished.count === 0 && !isPreview;
  const offerAgeCompare = !!(
    sessionOne &&
    user &&
    showAgeGroupCompare({
      finishedSessionCount: 1,
      dismissed: ageCompare.dismissed,
      birthYear: profile?.birthYear,
      sex: profile?.sex,
      weight: profile?.weight,
    })
  );
  const showAddToHome = shouldShowAddToHome({
    sessionOne,
    dismissed: addToHome.dismissed,
  });

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      {/* PR confetti — fires only when a designated PR lift sets a new best */}
      {prBurst > 0 && <PRCelebration key={prBurst} onDone={() => setPrBurst(0)} />}

      {/* PR announcement — PAGE-LEVEL and fixed, deliberately.
          Two bugs, two beta tests. First it rendered inline at the top of a long
          session, so a PR on set 3 was announced off-screen (2026-07-26). Then,
          made fixed, it was still nested inside the `{session && …}` branch — so
          on any day that renders through a different branch it never mounted at
          all: the confetti fired, the ring moved 0→1, and not one word was said
          (2026-07-27). It lives beside the confetti now, because the two should
          always appear together. */}
      {prMsg && (
        <div
          role="status"
          aria-live="polite"
          className="card"
          style={{
            position: "fixed",
            top: 76,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 70,
            width: "min(92vw, 460px)",
            borderColor: "var(--sfy-gold)",
            borderWidth: 1.5,
            background: "rgba(255,216,74,0.16)",
            backdropFilter: "blur(6px)",
            boxShadow: "0 8px 28px rgba(0,0,0,0.35)",
          }}
        >
          <div className="font-extrabold flex items-center gap-2" style={{ color: "var(--sfy-gold)" }}>
            <Icon name="trophy" size={18} style={{ flexShrink: 0 }} />
            <span>{prMsg}</span>
          </div>
          {/* Bracket result — only ever appears alongside a PR, never alone, and
              only for the three lifts that have published norms. The population
              caveat is not optional on tier-2 tables (scoring contract). */}
          {bracket && (
            <div className="mt-2 pt-2" style={{ borderTop: "1px solid rgba(255,216,74,0.35)" }}>
              <div className="font-extrabold text-sm">{bracket.headline}</div>
              <p className="text-sm mt-1" style={{ opacity: 0.85, lineHeight: 1.4 }}>{bracket.detail}</p>
              {bracket.populationCaveat && (
                <p className="text-xs mt-1" style={{ opacity: 0.6, lineHeight: 1.35 }}>{bracket.populationCaveat}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===== BROWSE — kept mounted so drilling in/out preserves your place ===== */}
      <div style={{ display: showBrowse ? "block" : "none" }}>
        <div className="page-photo" style={{ backgroundImage: "url(/heroes/workout.jpg)" }} aria-hidden />
        <h1 className={`page-title ${showBrochureSlogan ? "mb-1" : "mb-5"}`} style={{ fontSize: "1.9rem" }}>Training</h1>
        {showBrochureSlogan && (
          <p className="page-sub text-sm mb-5">Pick your program. The app takes care of the rest.</p>
        )}
        <FirstVisitNote screen="workout" uid={user.uid} />
        <WorkoutBrowser
          pos={pos}
          tier={tier}
          equipmentTier={equipmentTier}
          onRamp={onRamp}
          uid={user.uid}
          completedBlocks={completedBlocks}
          onOpenDay={openDay}
          onOpenAssessment={() => router.push("/longevity")}
          onMarkComplete={markBlockComplete}
          onTierChange={(t) => updateProfile({ timeTier: t })}
        />
        {showSamplePreview && (
          <button onClick={() => { setPreview(true); setView("session"); }} className="btn-ghost w-full mt-6 text-sm">
            Preview a sample session
          </button>
        )}
      </div>

      {/* ===== SESSION ===== */}
      {view === "session" && (
        <div>
          <button onClick={backToBrowse} className="flex items-center gap-1 text-sm mb-3" style={{ color: "var(--sfy-lime)", fontWeight: 700 }}>
            <span aria-hidden style={{ fontSize: 18, fontWeight: 900 }}>‹</span>{" "}
            {/* "‹ Back", not "‹ Balance · Week 4": the header right under it
                already names the phase and the week (S10, S17). Week 22 is the
                exception: that header shows the phase name only, and the
                in-block index is 1, so the label carries the program week. */}
            {isPreview || active.blockKey !== "retest"
              ? "Back"
              : `${activeBlock?.name ?? "Back"} · Week ${active.week}`}
          </button>

          {!isPreview && activeBlock && (
            <BlockProgress
              blockName={phaseName(activeBlock)}
              weekInBlock={active.weekInBlock}
              weeks={weeksInBlock(activeBlock)}
            />
          )}

          {isPreview && (
            <div className="card mb-4 flex items-center justify-between gap-3" style={{ borderColor: "var(--sfy-gold)" }}>
              <span className="text-sm opacity-80">
                <span style={{ color: "var(--sfy-gold)", fontWeight: 700 }}>Sample preview.</span> Progress isn&apos;t saved.
              </span>
              <button onClick={backToBrowse} className="text-xs opacity-60 hover:opacity-100 whitespace-nowrap">Exit</button>
            </div>
          )}

          {/* Loading */}
          {!preview && sessionLoading && !engineSession && (
            <div className="card animate-pulse mt-2">
              <div style={{ height: 16, width: "60%", background: "rgba(255,255,255,0.08)", borderRadius: 6, marginBottom: 12 }} />
              <div style={{ height: 14, width: "90%", background: "rgba(255,255,255,0.08)", borderRadius: 6, marginBottom: 8 }} />
              <div style={{ height: 14, width: "80%", background: "rgba(255,255,255,0.08)", borderRadius: 6 }} />
            </div>
          )}

          {/* Not authored */}
          {!preview && notAuthored && !engineSession && !sessionLoading && (
            <div className="card">
              <h3 className="font-bold mb-2" style={{ color: "var(--sfy-gold)" }}>Coach-guided for now</h3>
              <p className="text-sm opacity-75 mb-4">{notAuthored}</p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button onClick={() => router.push("/chat")} className="btn-primary">Ask Spotter →</button>
                <button onClick={backToBrowse} className="btn-ghost">Back</button>
              </div>
            </div>
          )}

          {/* Session */}
          {session && (
            <>
              {/* Spotter Adjust — pain / time / equipment, in place, with undo.
                  Renders on BOTH classic and engine (segment) days — hiding it on
                  engine days made Spotter look broken exactly when chat sent people here. */}
              {!isPreview && !!session.segments?.length && (
                <div className="mb-4">
                  {injuryFitDue && !profile?.injuryAutoAdjust && (
                    <div className="card mb-2" data-injury-card style={{ borderColor: "var(--sfy-gold)", borderWidth: 1.5 }}>
                      <p className="text-sm font-bold" style={{ lineHeight: 1.35 }}>
                        Today loads {injuriesPhrase(injuriesToday)}.
                      </p>
                      <p className="text-xs mt-1" style={{ opacity: 0.75, lineHeight: 1.45 }}>
                        Want Derek&apos;s swaps for it today? You can undo with Reset to original.
                      </p>
                      <div className="flex flex-col gap-2 mt-3">
                        <button onClick={() => fitAroundInjury(false)} className="btn-primary w-full text-sm" disabled={adjBusy}>
                          Fit today around it
                        </button>
                        <button onClick={() => fitAroundInjury(true)} className="btn-ghost w-full text-sm" disabled={adjBusy}>
                          Always fit it, don&apos;t ask
                        </button>
                        <button onClick={() => void markInjuryChecked()} className="text-sm py-2" style={{ opacity: 0.7, minHeight: 44 }} disabled={adjBusy}>
                          Not today
                        </button>
                      </div>
                    </div>
                  )}
                  {adjRefer && (
                    <div className="card mb-2" style={{ borderColor: "var(--sfy-gold)", borderWidth: 1.5, background: "rgba(255,216,74,0.08)" }}>
                      <div style={{ fontSize: 11, letterSpacing: 1, color: "var(--sfy-gold)", textTransform: "uppercase", fontWeight: 800 }}>
                        Check in with a professional
                      </div>
                      <p className="text-sm mt-1" style={{ opacity: 0.92, lineHeight: 1.45 }}>{adjRefer}</p>
                      <button onClick={() => setAdjRefer(null)} className="text-xs opacity-50 hover:opacity-90 mt-2">Dismiss</button>
                    </div>
                  )}
                  {adjHint && (
                    <div className="card mb-2" style={{ borderColor: "var(--sfy-lime)", borderWidth: 1.5, background: "rgba(167,244,50,0.06)" }}>
                      <div style={{ fontSize: 11, letterSpacing: 1, color: "var(--sfy-lime)", textTransform: "uppercase", fontWeight: 800 }}>
                        Spotter
                      </div>
                      <p className="text-sm mt-1" style={{ opacity: 0.92, lineHeight: 1.45 }}>{dashFreeText(adjHint)}</p>
                      <button onClick={() => setAdjHint(null)} className="text-xs opacity-50 hover:opacity-90 mt-2">OK</button>
                    </div>
                  )}
                  {/* Stays available AFTER an adjustment. Adjustments stack —
                      runAdjust always sends the live segments and the running
                      declined list, and the pre-adjustment snapshot is only taken
                      once, so a second change refines the session instead of
                      restarting it. Hiding this button once `adjInfo` existed made
                      "Undo" the only visible way back to the box, which forced a
                      member to revert and re-type every constraint to add one more
                      (reported live 2026-08-02). */}
                  <button
                    onClick={() => { setAdjErr(null); setAdjOpen((o) => !o); }}
                    className="btn-ghost w-full text-sm"
                    disabled={adjBusy}
                  >
                    {adjBusy ? (
                      "Spotter is adjusting…"
                    ) : (
                      <span className="inline-flex items-center justify-center gap-2">
                        <Icon name="sliders" size={16} style={{ flexShrink: 0 }} />
                        {adjInfo
                          ? "Something else to change? Adjust again. Your last change stays."
                          : "Adjust this session: sore, short on time, or missing gear"}
                      </span>
                    )}
                  </button>

                  {adjOpen && (
                    <div className="card mt-2" style={{ padding: 14 }}>
                      <div className="grid grid-cols-3 gap-2 mb-3">
                        {([
                          { m: "pain" as AdjustMode, label: "Something hurts" },
                          { m: "time" as AdjustMode, label: "Short on time" },
                          { m: "equipment" as AdjustMode, label: "Missing gear" },
                        ]).map(({ m, label }) => (
                          <button
                            key={m}
                            onClick={() => setAdjMode(m)}
                            className="text-xs font-bold rounded-lg py-2 px-1 transition-all"
                            style={{
                              border: "1.5px solid",
                              borderColor: adjMode === m ? "var(--sfy-lime)" : "rgba(255,255,255,0.15)",
                              background: adjMode === m ? "rgba(167,244,50,0.12)" : "rgba(255,255,255,0.04)",
                            }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      {/* Derek's time rule, IN the panel: carryover first, trim second. */}
                      {adjMode === "time" && (
                        <div
                          className="text-xs rounded-lg p-2.5 mb-3"
                          style={{ background: "rgba(167,244,50,0.08)", border: "1px solid rgba(167,244,50,0.3)", lineHeight: 1.5 }}
                        >
                          <span style={{ fontWeight: 800, color: "var(--sfy-lime)" }}>Spotter&apos;s first suggestion:</span>{" "}
                          do what you can now and check off the rest later today or tomorrow. The app saves exactly
                          where you leave off. Trim only if you can&apos;t get back to it within a day.
                        </div>
                      )}
                      <input
                        value={adjNote}
                        onChange={(e) => setAdjNote(e.target.value)}
                        placeholder={
                          adjMode === "pain" ? 'e.g. "left knee aches on squats — achy, not sharp"'
                          : adjMode === "time" ? 'e.g. "only 25 minutes"'
                          : 'e.g. "hotel gym — dumbbells only"'
                        }
                        className="input w-full text-sm mb-3"
                        disabled={adjBusy}
                      />
                      {adjMode === "time" ? (
                        <div className="flex flex-col gap-2">
                          <button
                            onClick={() => {
                              setAdjOpen(false);
                              setAdjHint(
                                "Good call. Train what you can now and leave the rest unchecked. It'll be right here waiting; knock it out later today or tomorrow."
                              );
                            }}
                            className="btn-primary w-full text-sm"
                            disabled={adjBusy}
                          >
                            I&apos;ll finish the rest later, keep today whole
                          </button>
                          <button onClick={() => runAdjust(adjMode, adjNote)} className="btn-ghost w-full text-sm" disabled={adjBusy}>
                            {adjBusy ? "Trimming…" : "I can't get back to it, trim today to fit"}
                          </button>
                        </div>
                      ) : (
                        <button onClick={() => runAdjust(adjMode, adjNote)} className="btn-primary w-full text-sm" disabled={adjBusy}>
                          {adjBusy ? "Adjusting…" : "Adjust my session"}
                        </button>
                      )}
                      {adjErr && <p className="text-xs mt-2" style={{ color: "var(--sfy-red)" }}>{adjErr}</p>}
                    </div>
                  )}

                  {adjInfo && (
                    <div className="card" style={{ borderColor: "var(--sfy-lime)", borderWidth: 1.5, background: "rgba(167,244,50,0.07)" }}>
                      <div className="flex items-start justify-between gap-3">
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 11, letterSpacing: 1, color: "var(--sfy-lime)", textTransform: "uppercase", fontWeight: 800 }}>
                            {adjInfo.changes.length > 0
                              ? `Session adjusted${adjInfo.estimatedMinutes ? ` · ~${adjInfo.estimatedMinutes} min` : ""}`
                              : "No changes needed"}
                          </div>
                          <p className="text-sm mt-1" style={{ opacity: 0.92, lineHeight: 1.4 }}>{dashFreeText(adjInfo.reasoning)}</p>
                          {canRememberPain && (
                            <button
                              onClick={() => void rememberPain()}
                              className="text-xs font-bold mt-2 block text-left"
                              style={{ color: "var(--sfy-lime)" }}
                            >
                              Remember this. Fit every session around it
                            </button>
                          )}
                          {adjInfo.changes.length > 0 && (
                            <>
                              <button
                                onClick={() => setAdjShowChanges((s) => !s)}
                                className="text-xs font-bold mt-2"
                                style={{ color: "var(--sfy-lime)" }}
                              >
                                {adjShowChanges ? "Hide changes ▴" : `See what changed (${adjInfo.changes.length}) ▾`}
                              </button>
                              {adjShowChanges && (
                                <ul className="mt-1 text-xs" style={{ opacity: 0.75 }}>
                                  {adjInfo.changes.map((c, i) => (
                                    <li key={i} style={{ marginBottom: 2 }}>• {c}</li>
                                  ))}
                                </ul>
                              )}
                            </>
                          )}
                        </div>
                        {adjInfo.changes.length > 0 ? (
                          // NOT "Undo" — adjustments stack now, so this reverts
                          // every change back to the authored session, not just
                          // the last one. Say what it does.
                          <button onClick={resetToOriginal} className="text-xs font-bold whitespace-nowrap" style={{ color: "var(--sfy-gold)" }}>
                            Reset to original
                          </button>
                        ) : (
                          <button onClick={() => setAdjInfo(null)} className="text-xs font-bold whitespace-nowrap opacity-60">
                            OK
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Persistent reset — a snapshot exists but the fresh-adjust card
                      is gone (user navigated away and came back). Restores the
                      untouched original deterministically. */}
                  {hasOriginal && !adjInfo && (
                    <div className="card flex items-center justify-between gap-3" style={{ borderColor: "rgba(255,216,74,0.5)", borderWidth: 1.5, background: "rgba(255,216,74,0.07)" }}>
                      <p className="text-sm" style={{ opacity: 0.9, lineHeight: 1.4 }}>
                        This session was adjusted.
                      </p>
                      <button onClick={resetToOriginal} className="text-xs font-bold whitespace-nowrap" style={{ color: "var(--sfy-gold)" }}>
                        Reset to original
                      </button>
                    </div>
                  )}
                </div>
              )}

              {shelvedNotice?.id === logDocId && (
                <p role="alert" className="mb-2" style={{ color: "#ffd0d0", fontSize: 16, fontWeight: 700, lineHeight: 1.35 }}>
                  {shelvedNotice.text}
                </p>
              )}
              <div className="h-4 mb-2">
                {saveState === "saving" && <span className="text-xs opacity-50">Saving…</span>}
                {saveState === "saved" && <span className="text-xs" style={{ color: "var(--sfy-lime)" }}>Saved ✓</span>}
              </div>

              {!!session.segments?.length && (
                <EngineSessionView
                  key={`${logDocId}-adj${adjVersion}`}
                  session={{ title: session.title, subtitle: session.subtitle, totalDurationMin: 0, segments: session.segments }}
                  onPersist={persistSegments}
                  onAllDone={() => { /* celebration handled inside the view */ }}
                  onSetLogged={(name, weight, reps) => void checkPR(name, weight, reps)}
                  onSetUnlogged={(name, weight, reps, segs) => void uncheckPR(name, weight, reps, segs)}
                  declined={declinedList}
                  lastSets={lastSets}
                  weightUnit={dayUnit}
                  onSwapExercise={swapExercise}
                  onAskSpotter={askSpotterAbout}
                  spotterBusy={adjBusy}
                  taskExtra={(segId, markDone) =>
                    segId === COOPER_TASK_ID && (activeBlockKey === "retest" || activeBlockKey === "assessment") ? (
                      // The 12-minute test: the distance becomes a VO2 max and,
                      // in Week 22, sits next to Week 0 (cooperResults.ts).
                      <CooperEntry
                        week={activeBlockKey === "retest" ? 22 : 0}
                        results={profile?.cooperResults ?? []}
                        metric={normalizeUnit(profile?.weightUnit) === "kg"}
                        onSave={(_next, all) => updateProfile({ cooperResults: all })}
                        onSaved={markDone}
                        weekStartIso={
                          profile?.programStartDate
                            ? new Date(new Date(profile.programStartDate).getTime() + activeWeek * 7 * 86400000).toISOString()
                            : undefined
                        }
                      />
                    ) : null
                  }
                  sessionOne={sessionOne}
                  sessionOneCtaLabel={sessionOneCtaLabel(offerAgeCompare)}
                  onSessionOneCta={() => {
                    if (offerAgeCompare) {
                      document.getElementById("age-compare-heading")?.scrollIntoView({ behavior: "smooth", block: "start" });
                      return;
                    }
                    router.push("/dashboard");
                  }}
                  afterComplete={
                    sessionOne && user ? (
                      <>
                        <AgeGroupCompareOffer
                          offer={showAgeGroupCompare({
                            finishedSessionCount: 1,
                            dismissed: ageCompare.dismissed,
                            birthYear: profile?.birthYear,
                            sex: profile?.sex,
                            weight: profile?.weight,
                          })}
                          birthYear={profile?.birthYear}
                          sex={profile?.sex}
                          weight={profile?.weight}
                          unit={normalizeUnit(profile?.weightUnit)}
                          onSave={async (patch) => {
                            await updateProfile(patch);
                          }}
                          onDismiss={ageCompare.dismiss}
                        />
                        {showAddToHome ? <AddToHomeTip onDismiss={addToHome.dismiss} /> : null}
                      </>
                    ) : null
                  }
                />
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Slim segmented bar showing your position in the current block — replaces the
 *  old text-heavy header. One segment per week; the current week glows. */
function BlockProgress({ blockName, weekInBlock, weeks }: { blockName: string; weekInBlock: number; weeks: number }) {
  return (
    <div className="mb-5">
      <div className="flex items-baseline justify-between mb-1.5">
        <span className="font-extrabold text-lg">{blockName}</span>
        {weekInPhaseLabel(weekInBlock, weeks) && (
          <span className="text-xs opacity-55">{weekInPhaseLabel(weekInBlock, weeks)}</span>
        )}
      </div>
      <div className="flex gap-1.5">
        {Array.from({ length: weeks }, (_, i) => {
          const w = i + 1;
          const done = w < weekInBlock;
          const current = w === weekInBlock;
          return (
            <div
              key={w}
              style={{
                flex: 1,
                height: 6,
                borderRadius: 999,
                background: current
                  ? "var(--sfy-lime)"
                  : done
                  ? "rgba(167,244,50,0.45)"
                  : "rgba(255,255,255,0.12)",
                boxShadow: current ? "0 0 10px rgba(167,244,50,0.55)" : undefined,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

export default function WorkoutPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center min-h-screen"><p>Loading...</p></div>}>
      <WorkoutPageInner />
    </Suspense>
  );
}
