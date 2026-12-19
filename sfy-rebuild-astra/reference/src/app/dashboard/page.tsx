"use client";
// Home / Today — the v3 formula: logo → tagline → quote → four rings → countdown
// → program → NEXT UP. Clean and glanceable; the coach's note lives inside NEXT UP.

import { effectiveTimeTier, isOnRamp, isOnRampBlock, onRampIntroWhy, onRampRequestFields, onRampSessionsPerWeek, onRampWeek1Note } from "@/lib/onRamp";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import Image from "next/image";
import { programPositionFor, daysLeftInBlock, cycleRestartDue, cursorWeekFor, restartAskDue, CYCLE_RESTART_ABS_WEEK, BLOCKS, blockCopy, tierBadge, type BlockKey } from "@/lib/program";
import { weeksInBlock, nextUpFromProgress, parseSessionId, type NextDayPointer } from "@/lib/progression";
import { blockIntroEyebrow, blockIntroTitle, consistencyTip, daysLeftLabel, nextUpMeta, programLine } from "@/lib/todayChrome";
import { hasCompletedWork, isSessionFinished } from "@/lib/sessionDone";
import { buildProgramMap } from "@/lib/programMap";
import { homeStreakLine } from "@/lib/streakVoice";
import { getGamification } from "@/lib/gamification";
import ProgramMap from "@/components/ProgramMap";
import { absWeekFor } from "@/lib/sessionPlan";
import { buildPhaseRing, phaseRingBlock, type PhaseRingStatus } from "@/lib/phaseRing";
import {
  JUMP_SAVE_TIMEOUT_MS,
  SESSION_HISTORY_COLLECTION,
  clearJumpedSessionCache,
  displayedChangeTarget,
  jumpOutcomeMessage,
  markShelvedSessions,
  runProgramJump,
  type ChangePick,
} from "@/lib/sessionArchive";
import { commitProgramJump } from "@/lib/sessionArchiveStore";
import {
  answerCycleRestart,
  CYCLE_RESTART_FAIL,
  CYCLE_RESTART_QUIET_FAIL,
  readCycleRestartDeclined,
  shouldOfferQuietRestart,
  writeCycleRestartDeclined,
} from "@/lib/cycleRestartConfirm";
import { clearLastSetsCache } from "@/lib/lastSetsStore";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { getPRs, pruneUntrackedPRs, displayPRName, displayPRWeight, type PRMap } from "@/lib/prs";
import { normalizeUnit } from "@/lib/weightUnits";
import { quoteOfTheDay } from "@/lib/quotes";
import { gatherCoachContext } from "@/lib/coachContext";
import { readCardioLog, readIntervalSkips } from "@/lib/cardioLog";
import FirstVisitNote from "@/components/FirstVisitNote";
import AppTour from "@/components/AppTour";
import { noteKeysToMarkSeen, noteSeenKey, shouldStartTour, tourSeenKey } from "@/lib/appTour";
import CardioCard from "@/components/CardioCard";
import IntervalNextUp from "@/components/IntervalNextUp";
import { owedIntervalWeek, placeWhileOwed, type CardioEntry } from "@/lib/cardioMaintenance";
import AgeGroupCompareOffer, { useAgeCompareDismissed } from "@/components/AgeGroupCompare";
import InjuryPromptCard, { showInjuryPrompt } from "@/components/InjuryPromptCard";
import StartingNumbersCard from "@/components/StartingNumbersCard";
import Icon, { type IconName } from "@/components/Icon";
import { homeCoachLines, type CoachBrief, type FocusType } from "@/lib/brief";
import { useHomeFixture } from "@/lib/homeFixture";
import type { UserProfile } from "@/lib/gemini";
import type { YouthspanResult } from "@/app/api/youthspan/route";
import { showAgeGroupCompare } from "@/lib/revealPolish";
import { SNAPSHOT_STORAGE_KEY, snapshotScoreFromStorage } from "@/lib/snapshotCarry";
import { dashFreeText, dashFreeTitle, withDayListWeekday } from "@/lib/dashFree";
import { sessionDisplayTitle, sessionDurationLabel } from "@/lib/programLabels";
import { briefSessionId, pruneTodayBriefs, todayBriefKey } from "@/lib/todayBriefCache";

// localStorage read during render via useSyncExternalStore, not copied into
// state from an effect: other tabs fire "storage", this tab fires LOCAL_EVENT.
const LOCAL_EVENT = "sfy-dashboard-local";
function subscribeLocal(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(LOCAL_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(LOCAL_EVENT, onChange);
  };
}
function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

// Blocked storage counts as seen, so a one-time card can't show on every visit.
function isSeenLocal(key: string): boolean {
  try {
    return !!localStorage.getItem(key);
  } catch {
    return true;
  }
}

function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
function shortDay(label: string | undefined, idx: number): string {
  const m = (label || "").match(/Mon|Tue|Wed|Thu|Fri|Sat|Sun/i);
  if (m) return m[0][0].toUpperCase();
  return `${idx + 1}`;
}

// Focus-card accents per type — fixed layout, adaptive content.
const FOCUS_COLOR: Record<FocusType, string> = {
  recovery: "#4fd1e0",
  reentry: "var(--sfy-gold)",
  streak: "var(--sfy-lime)",
  prep: "var(--sfy-lime)",
};
// Line icons, not emoji — and they inherit FOCUS_COLOR, so the glyph, the label
// and the card border are one colour instead of three.
const FOCUS_ICON: Record<FocusType, IconName> = {
  recovery: "shield",
  reentry: "sprout",
  streak: "flame",
  prep: "target",
};

// Keep the NEXT UP headline glanceable: the card already says "Next up", so drop
// the "Session B" prefix and the trailing tier descriptor (build/optimal/efficient).
// e.g. "Session B - Total body + 30-20-10 build" reads "Total body + 30-20-10".
// sessionDisplayTitle is the same helper the Workout tab day list uses, so Today
// and the day list show the same heading.
function trimSessionTitle(t: string): string {
  // Derek's day headings carry an em dash ("Monday", dash, "Lower Body").
  // BLOCK_SOURCES stays as authored; the card shows "Monday: Lower Body".
  return dashFreeTitle(sessionDisplayTitle(t));
}

export default function Dashboard() {
  const {
    user: authUser,
    profile: authProfile,
    loading: authLoading,
    profileReady: authReady,
    signOut,
    updateProfile: authUpdate,
    mergeProfileLocal: authMerge,
  } = useAuth();
  const fixture = useHomeFixture();
  const [fixtureProfile, setFixtureProfile] = useState<UserProfile | null>(null);
  const user = fixture?.user ?? authUser;
  const profile = fixture ? (fixtureProfile ?? fixture.profile) : authProfile;
  const loading = fixture ? false : authLoading;
  const profileReady = fixture ? true : authReady;
  const updateProfile = useCallback(async (patch: Partial<UserProfile>) => {
    if (fixture) {
      setFixtureProfile((prev) => ({ ...(prev ?? fixture.profile), ...patch }));
      return;
    }
    await authUpdate(patch);
  }, [fixture, authUpdate]);
  const mergeProfileLocal = useCallback((patch: Partial<UserProfile>) => {
    if (fixture) {
      setFixtureProfile((prev) => ({ ...(prev ?? fixture.profile), ...patch }));
      return;
    }
    authMerge(patch);
  }, [fixture, authMerge]);
  const router = useRouter();
  const pos = programPositionFor(profile);
  // On-ramp members (audit item 23) stay Efficient through Engine.
  const tier = effectiveTimeTier(profile, pos.week);
  const onRampFields = onRampRequestFields(profile);
  const quote = quoteOfTheDay();

  const [brief, setBrief] = useState<CoachBrief | null>(null);
  const fetchedRef = useRef(false);
  // < 3 total check-ins → still orienting: show the starter-question chips.
  const [newish, setNewish] = useState(false);
  // Block Intro — the "why of this block" card, shown once per block per user.
  // Skipped during assessment (the NEXT UP card already explains that week).
  const blockIntroKey = user ? `sfy_blockintro_${pos.block.key}_${user.uid}` : "";
  const blockIntroSeen = useSyncExternalStore(
    subscribeLocal,
    () => !blockIntroKey || isSeenLocal(blockIntroKey),
    () => true
  );
  // Closes the card even when localStorage is blocked (private mode). Keyed to
  // the block, so switching blocks still shows the new block's intro.
  const [closedBlockIntroKey, setClosedBlockIntroKey] = useState("");

  const [prs, setPrs] = useState<PRMap>({});
  const [nourish, setNourish] = useState(0);
  const [youth, setYouth] = useState<YouthspanResult | null>(null);
  // Where finished work stands, so an unlogged interval session can take
  // Next Up once the week's lifts are done.
  const [progress, setProgress] = useState<{ lastWeek: number | null; lastBlock: BlockKey | null; pointerWeek: number | null }>({
    lastWeek: null,
    lastBlock: null,
    pointerWeek: null,
  });
  const [cardioEntries, setCardioEntries] = useState<CardioEntry[]>([]);
  const [intervalSkips, setIntervalSkips] = useState<number[]>([]);
  const [cardioVersion, setCardioVersion] = useState(0);
  const [nextTitle, setNextTitle] = useState<string | null>(null);
  const [nextDay, setNextDay] = useState<string | null>(null);
  // "About 43 min": /api/session's subtitle is the session length and nothing else.
  const [nextLength, setNextLength] = useState<string | null>(null);
  // The NEXT UP session the coach note is written for. The note waits for it
  // (or for the safety timeout below) so it names that session's lifts.
  const [briefTarget, setBriefTarget] = useState<{ pointer: NextDayPointer; title: string | null } | null>(null);
  const [briefTargetReady, setBriefTargetReady] = useState(false);
  // Completion-based Next-up target (falls back to the calendar until loaded).
  const [nextUp, setNextUp] = useState<{ href: string; meta: string; resume?: boolean } | null>(null);
  const [finishedSessions, setFinishedSessions] = useState(0);
  const [sessionLogs, setSessionLogs] = useState<{ finished: string[]; started: string[]; shelved: string[] } | null>(null);
  // Weekday letters for the phase modal, from the served week once it loads.
  const [phaseDayLabels, setPhaseDayLabels] = useState<string[] | null>(null);
  // Built from the program position, not from the session fetch. Week 0 used
  // to return before any grid existed, so the ring was a dash and the modal
  // could not open. An empty log is 0/N, which is real progress.
  const block = useMemo(
    () =>
      buildPhaseRing({
        week: pos.week,
        blockKey: pos.block.key,
        onRamp: onRampFields.onRamp,
        tier,
        finishedIds: new Set(sessionLogs?.finished ?? []),
        startedIds: new Set(sessionLogs?.started ?? []),
        shelvedIds: sessionLogs?.shelved ?? [],
        dayLabels: phaseDayLabels ?? undefined,
      }),
    [pos.week, pos.block.key, onRampFields.onRamp, tier, sessionLogs, phaseDayLabels],
  );
  const ringKey = phaseRingBlock({ week: pos.week, blockKey: pos.block.key });
  useEffect(() => {
    setPhaseDayLabels(null);
  }, [ringKey]);
  const [showingUp, setShowingUp] = useState<number | null>(null);
  // App tour: brand-new members only (lib/appTour.ts).
  const [tourOpen, setTourOpen] = useState(false);
  // Snapshot score only. The in-app Youthspan result is a different test and
  // must not be quoted as the Snapshot number.
  const snapshotRaw = useSyncExternalStore(subscribeLocal, () => readLocal(SNAPSHOT_STORAGE_KEY), () => null);
  const snapshotScore = snapshotScoreFromStorage(snapshotRaw);
  const ageCompare = useAgeCompareDismissed(user?.uid);

  const [modal, setModal] = useState<null | "block" | "prs" | "youth">(null);
  const [showSwitch, setShowSwitch] = useState(false);
  const [switchBusy, setSwitchBusy] = useState(false);
  const [switchHung, setSwitchHung] = useState(false);
  const jumpInFlight = useRef(false);
  const [switchErr, setSwitchErr] = useState<string | null>(null);
  const [alertKey, setAlertKey] = useState(0);
  // A choice the member made, anchored to the week they were on when they
  // made it. The panel does not keep its own block/week: the first render is
  // often Assessment, before the profile loads, and that guess must not stick.
  const [changePick, setChangePick] = useState<ChangePick | null>(null);
  const jumpGen = useRef(0);
  const changeTarget = displayedChangeTarget({
    profileReady,
    posBlock: pos.block.key,
    posWeekInBlock: pos.weekInBlock,
    posAbsWeek: pos.week,
    pick: changePick,
  });

  const isAssessment = pos.week === 0 && !profile?.assessmentCompleted;

  // Beginner on-ramp membership is decided once and saved (audit item 23).
  // Members who joined before the flag existed get it written on first load,
  // BEFORE a cycle restart or Change can rewrite programStartDate, the date
  // the derived rule reads. After this, the saved value always wins.
  const onRampSavedRef = useRef(false);
  useEffect(() => {
    if (!user || !profileReady || !profile || onRampSavedRef.current) return;
    if (profile.onRamp === true || profile.onRamp === false) return;
    onRampSavedRef.current = true;
    void updateProfile({ onRamp: isOnRamp(profile) }).catch(() => {
      onRampSavedRef.current = false;
    });
  }, [user, profileReady, profile, updateProfile]);
  // Shown once after they confirm and the restart actually commits.
  const [newCycle, setNewCycle] = useState(false);
  const [restartAsk, setRestartAsk] = useState(false);
  const [restartBusy, setRestartBusy] = useState(false);
  const [restartErr, setRestartErr] = useState<string | null>(null);
  // Stored for this uid + programStartDate, so a remount does not bring the card back.
  const [restartDeclined, setRestartDeclined] = useState(false);

  const onRestartChoice = async (choice: "start" | "stay") => {
    if (!user || jumpInFlight.current) return;
    if (choice === "stay") {
      setRestartErr(null);
      const start = profile?.programStartDate;
      if (start) {
        try { writeCycleRestartDeclined(localStorage, user.uid, start); } catch { /* private mode */ }
      }
      setRestartDeclined(true);
      setRestartAsk(false);
      return;
    }
    jumpInFlight.current = true;
    setRestartBusy(true);
    setRestartErr(null);
    const nowMs = Date.now();
    const outcome = await answerCycleRestart("start", () => runProgramJump({
      uid: user.uid,
      absWeek: CYCLE_RESTART_ABS_WEEK,
      currentAbsWeek: pos.week,
      shelveInProgress: true,
      nowMs,
      supersededAt: new Date(nowMs).toISOString(),
      commit: commitProgramJump,
      clearSessionCache: (week) => {
        try { clearJumpedSessionCache(localStorage, week); } catch { /* private mode */ }
      },
      clearLastSets: clearLastSetsCache,
      pruneBriefs: () => {
        try { pruneTodayBriefs(localStorage, user.uid); } catch { /* private mode */ }
      },
      mergeProfileLocal: (iso) =>
        mergeProfileLocal({ programStartDate: iso, assessmentCompleted: true, programCursorWeek: CYCLE_RESTART_ABS_WEEK }),
      markShelved: (ids, at) => {
        try { markShelvedSessions(localStorage, user.uid, ids, at); } catch { /* private mode */ }
      },
    }));
    jumpInFlight.current = false;
    setRestartBusy(false);
    if (outcome === "started") {
      setRestartAsk(false);
      setNewCycle(true);
      return;
    }
    setRestartErr(restartAsk ? CYCLE_RESTART_FAIL : CYCLE_RESTART_QUIET_FAIL);
  };

  // Past Week 22: ask before Push Week 1 (program.ts cycleRestartDue).
  // On-ramp accounts are asked one calendar week earlier.
  // The jump itself is onRestartChoice. Nothing here shelves a session.
  // A stored decline hides the full card for this cycle. Nothing is deleted:
  // every session moves to sessionHistory, PRs stay, and a single-lift card's
  // "Last time" line reads last cycle's same day (lastSets.ts).
  useEffect(() => {
    const start = profile?.programStartDate;
    let declined = false;
    if (user && start) {
      try { declined = readCycleRestartDeclined(localStorage, user.uid, start); } catch { declined = false; }
    }
    setRestartDeclined(declined);
    const calendarDue = cycleRestartDue(start, new Date(), onRampFields.onRamp);
    const retestOpen = (sessionLogs?.started ?? []).some((id) => parseSessionId(id)?.absWeek === 22);
    setRestartAsk(!!user && profileReady && restartAskDue(profile, calendarDue) && !retestOpen && !declined);
  }, [user, profileReady, profile, onRampFields.onRamp, sessionLogs?.started]);
  const showBlockIntro = !!user && !isAssessment && !blockIntroSeen && closedBlockIntroKey !== blockIntroKey;

  useEffect(() => {
    if (!loading && !user) router.push("/onboarding");
  }, [user, loading, router]);

  // Coach note (cached per day) — feeds the NEXT UP card.
  const loadBrief = useCallback(async () => {
    if (!user || !profile) return;
    // One note per day and per NEXT UP session; older entries (other days,
    // other sessions, the old day-only key) are dropped so none is reused.
    const key = todayBriefKey(
      user.uid,
      briefTarget ? briefSessionId(briefTarget.pointer, tier, profile.equipmentTier ?? "full_gym") : null
    );
    try { pruneTodayBriefs(localStorage, user.uid, key); } catch {}
    // The nervous system: hand Spotter the user's real recent activity
    // (streak, PRs, meals, gaps) so the brief + focus card feel alive.
    // Gathered even on the cached path — it's one cheap read and it also
    // drives the "still orienting" starter chips.
    let recent;
    try {
      recent = await gatherCoachContext(user.uid, profile);
      if (recent) setNewish((recent.totalCheckIns ?? 0) < 3);
    } catch {}
    try {
      const cached = localStorage.getItem(key);
      if (cached) { setBrief(JSON.parse(cached) as CoachBrief); return; }
    } catch {}
    try {
      const res = await fetch("/api/today", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userProfile: profile,
          recent,
          // Both live in localStorage, so the server can only know them if we
          // send them: the week's maintenance cardio, and the last few plate
          // analyses that drive the never-spoken nutrition signals.
          cardioEntries: readCardioLog(user.uid),
          recentPlates: recent?.recentPlates ?? [],
          // Where NEXT UP points. The server rebuilds that session itself.
          session: briefTarget ? { ...briefTarget.pointer, title: briefTarget.title } : undefined,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      setBrief(data.brief as CoachBrief);
      if (data.source !== "fallback") {
        try { localStorage.setItem(key, JSON.stringify(data.brief)); } catch {}
      }
    } catch {}
  }, [user, profile, briefTarget, tier, setNewish, setBrief]);

  useEffect(() => {
    if (user && profile && briefTargetReady && !fetchedRef.current) { fetchedRef.current = true; loadBrief(); }
  }, [user, profile, briefTargetReady, loadBrief]);

  // Never hold the note back for long: if NEXT UP has not resolved in 8s, the
  // note loads without a session, the way it always did.
  useEffect(() => {
    if (!user || !profile) return;
    const t = setTimeout(() => setBriefTargetReady(true), 8000);
    return () => clearTimeout(t);
  }, [user, profile]);

  // Count finished sessions even during Assessment. "Just train today" can
  // close session one while Home is still on week 0, and that is when the
  // age comparison is earned.
  useEffect(() => {
    if (!user) return;
    if (fixture) {
      setFinishedSessions(fixture.finishedIds.length);
      setSessionLogs({ finished: fixture.finishedIds, started: fixture.startedIds, shelved: [] });
      return;
    }
    let cancelled = false;
    getDocs(collection(db, "workouts", user.uid, "sessions"))
      .then(async (snap) => {
        if (cancelled) return;
        const finished: string[] = [];
        const started: string[] = [];
        for (const d of snap.docs) {
          const data = d.data();
          if (isSessionFinished(data)) finished.push(d.id);
          else if (hasCompletedWork(data)) started.push(d.id);
        }
        // A shelved day is not a miss. A failed history read keeps the old
        // rule: past empty weeks stay skipped.
        let shelved: string[] = [];
        try {
          const hist = await getDocs(collection(db, "workouts", user.uid, SESSION_HISTORY_COLLECTION));
          if (!cancelled) shelved = hist.docs.map((d) => d.id);
        } catch {
          shelved = [];
        }
        if (cancelled) return;
        setFinishedSessions(finished.length);
        setSessionLogs({ finished, started, shelved });
      })
      .catch(() => {
        if (!cancelled) setSessionLogs({ finished: [], started: [], shelved: [] });
      });
    return () => { cancelled = true; };
    // programStartDate: Change shelves old docs and then moves the calendar.
    // This read still hits `sessions` only; it has to run again or the 22-week
    // map keeps painting the pass that was just shelved.
  }, [user, profile?.programStartDate, fixture]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getGamification(user.uid)
      .then((g) => {
        if (cancelled) return;
        setShowingUp(g.currentStreak);
        try {
          // Settings → "Replay the tour" (TOUR_REPLAY_HREF). Drop the flag
          // from the URL so a reload doesn't replay it.
          const replay = new URLSearchParams(window.location.search).get("tour") === "1";
          if (replay) window.history.replaceState(null, "", "/dashboard");
          if (replay || shouldStartTour({
            seen: !!localStorage.getItem(tourSeenKey(user.uid)),
            noteSeenToday: !!localStorage.getItem(noteSeenKey("today", user.uid)),
            totalCheckIns: g.totalCheckIns ?? 0,
          })) setTourOpen(true);
        } catch {}
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    // Device-local reads. Re-read when Next Up or the card writes the log.
    setCardioEntries(readCardioLog(user.uid));
    setIntervalSkips(readIntervalSkips(user.uid));
  }, [user, cardioVersion]);

  // Finished or skipped, the tour has said what the first-visit notes say.
  const closeTour = useCallback(() => {
    setTourOpen(false);
    if (!user) return;
    try {
      localStorage.setItem(tourSeenKey(user.uid), "1");
      for (const k of noteKeysToMarkSeen(user.uid)) localStorage.setItem(k, "1");
    } catch {}
    // setTourOpen is stable. Once Change's hooks share this component the
    // compiler still lists it, and the manual deps have to match.
  }, [user, setTourOpen]);

  const dismissBlockIntro = () => {
    setClosedBlockIntroKey(blockIntroKey);
    try { localStorage.setItem(blockIntroKey, "1"); } catch {}
    window.dispatchEvent(new Event(LOCAL_EVENT));
  };

  // Ring + card data.
  useEffect(() => {
    if (!user || !profile) return;
    let cancelled = false;

    // Load PRs, prune any legacy never-eligible entries (rows, accessory raises)
    // from Firestore once, and show only the cleaned set.
    getPRs(user.uid)
      .then((m) => pruneUntrackedPRs(user.uid, m))
      .then((m) => !cancelled && setPrs(m))
      .catch(() => {});

    // Next session title + day label, and block consistency grid.
    (async () => {
      // local: nourish (daily five) + youthspan (inside the async body so we're
      // not calling setState synchronously in the effect body).
      try {
        const raw = localStorage.getItem(`sfy_nutri_checklist_${user.uid}_${dayKey()}`);
        if (raw && !cancelled) {
          const checks = JSON.parse(raw) as Record<string, boolean>;
          setNourish(Object.values(checks).filter(Boolean).length);
        }
      } catch {}
      try {
        const raw = localStorage.getItem(`sfy_youthspan_${user.uid}`);
        if (raw && !cancelled) setYouth(JSON.parse(raw) as YouthspanResult);
      } catch {}

      if (isAssessment) {
        if (!cancelled) setBriefTargetReady(true);
        return;
      }
      try {
        // C-progress (REVIEW.md, Derek 2026-10-20): Next Up is whatever comes
        // after the last FINISHED day at or after the member's stored place.
        // The calendar is never read. A layoff leaves them where they stopped,
        // and finishing a week early moves them on the same day. The two
        // bypasses are explicit: finishing a later day from the Workout tab,
        // and Change (which also rewrites the place).
        //
        // "Done" for the POINTER means finished, not merely started (Derek,
        // 2026-08-09). A session doc is created the moment a day is opened or
        // adjusted, so existence is never enough.
        let ids: Set<string>;
        let startedIds: Set<string>;
        if (fixture) {
          ids = new Set(fixture.finishedIds);
          startedIds = new Set(fixture.startedIds);
        } else {
          const snap = await getDocs(collection(db, "workouts", user.uid, "sessions"));
          ids = new Set(snap.docs.filter((d) => isSessionFinished(d.data())).map((d) => d.id));
          startedIds = new Set(snap.docs.filter((d) => hasCompletedWork(d.data())).map((d) => d.id));
        }
        // Engine is authored at 3 days/week for BOTH tiers; the rest follow the slider.
        // On-ramp Push runs 2 days and Pull 3 (audit item 23). With the tier
        // default here, a finished Push Week 4 pointed back at a done day.
        const perWeekFor = (k: BlockKey) =>
          onRampFields.onRamp && isOnRampBlock(k)
            ? onRampSessionsPerWeek(k)
            : k === "engine" ? 3 : tier === "optimal" ? 4 : 3;
        const daysFor = async (blockKey: BlockKey, weekInBlock: number, dayTier: typeof tier = tier) => {
          try {
            const res = await fetch("/api/session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ blockKey, weekInBlock, tier: dayTier, ...onRampFields }),
            });
            const data = await res.json();
            return Array.isArray(data.days) ? (data.days as { id: number; label: string }[]) : [];
          } catch {
            return [];
          }
        };
        // A Change or restart that starts while this runs makes it stale.
        const genAtStart = jumpGen.current;
        const storedAtStart = profile?.programCursorWeek;
        const cursorWeek = cursorWeekFor(profile);
        // The last finished day's REAL day count decides whether its week has
        // another day left (a tier guess once skipped a whole week).
        const probe = nextUpFromProgress({ cursorWeek, finishedIds: ids, daysInWeek: () => 1 });
        let lastWeekDays = 0;
        if (probe.last) {
          const lb = BLOCKS.find((b) => b.key === probe.last!.blockKey);
          const wib = lb ? probe.last.absWeek - lb.startWeek + 1 : 1;
          // That week's own time tier (an on-ramp member is Efficient only
          // through Engine), not the place's.
          lastWeekDays = (await daysFor(probe.last.blockKey, Math.max(1, wib), effectiveTimeTier(profile, probe.last.absWeek))).length;
        }
        // Without the real count the walk is a guess: show it, never save it.
        const countKnown = !probe.last || lastWeekDays > 0;
        const place = nextUpFromProgress({
          cursorWeek,
          finishedIds: ids,
          daysInWeek: (_w, k) => lastWeekDays || perWeekFor(k),
        });
        if (cancelled) return;
        const pointerWeek = place.pointer
          ? absWeekFor(place.pointer.blockKey, place.pointer.weekInBlock)
          : null;
        const owed = owedIntervalWeek({
          lastFinishedWeek: place.last?.absWeek ?? null,
          pointerWeek,
          lastBlock: place.last?.blockKey ?? null,
          entries: readCardioLog(user.uid),
          skippedWeeks: readIntervalSkips(user.uid),
          onRamp: onRampFields.onRamp,
          programStartDate: profile?.programStartDate,
        });
        // While intervals are still owed, the stored place stays on that
        // week. Saving the next lifting week would hide the finished days
        // under the cursor floor and the slot would vanish on the next open.
        const saveWeek = placeWhileOwed(place.absWeek, owed);
        setProgress({
          lastWeek: place.last?.absWeek ?? null,
          lastBlock: place.last?.blockKey ?? null,
          pointerWeek,
        });
        // Remember the place when work moved it (and once for a profile saved
        // before the field existed). Only Change and the restart move it back.
        // Never write Week 0 for an on-ramp member. The write is guarded so a
        // stale run cannot undo a Change: no jump in flight or since this run
        // began, a known day count, and the stored place still what this run read.
        if (
          countKnown &&
          storedAtStart !== place.absWeek &&
          saveWeek !== storedAtStart &&
          place.absWeek >= cursorWeek &&
          !(onRampFields.onRamp && place.absWeek <= 0) &&
          !(onRampFields.onRamp && saveWeek <= 0) &&
          !jumpInFlight.current &&
          jumpGen.current === genAtStart
        ) {
          void (async () => {
            try {
              if (fixture) {
                await updateProfile({ programCursorWeek: saveWeek });
                return;
              }
              const fresh = await getDoc(doc(db, "users", user.uid));
              const stored = (fresh.data() as { programCursorWeek?: number } | undefined)?.programCursorWeek;
              if (stored !== storedAtStart || jumpInFlight.current || jumpGen.current !== genAtStart) return;
              await updateProfile({ programCursorWeek: saveWeek });
            } catch {
              /* next visit retries */
            }
          })();
        }
        if (!place.pointer || (place.absWeek === 0 && isAssessment)) {
          // Week 0 keeps its two doors; past Week 22 the restart card speaks.
          setBriefTargetReady(true);
          return;
        }
        const target: NextDayPointer = { ...place.pointer };
        const tBlock = BLOCKS.find((b) => b.key === target.blockKey) ?? pos.block;

        // 2) Session list for the target week.
        const days = await daysFor(target.blockKey, target.weekInBlock);
        if (!cancelled) {
          setNextUp({
            href: `/workout?block=${target.blockKey}&week=${target.weekInBlock}&day=${target.dayId}`,
            // Week-in-BLOCK, not the absolute program week. The Workout tab
            // navigates Weeks 1–4 and the Block Intro card says "WEEK 1 OF 4",
            // so an absolute "Pull Block · Week 5" made Home and Training label
            // the same session differently (beta pass 3, 2026-07-31).
            meta: nextUpMeta({
              currentBlockName: pos.block.name,
              nextBlockName: tBlock.name,
              weekInBlock: target.weekInBlock,
              weeksTotal: weeksInBlock(tBlock),
            }),
            // Say which of the two it is. Handing back a session the member is
            // halfway through under the words "Start workout" reads as the app
            // having lost their sets — the opposite of what actually happened.
            resume: startedIds.has(
              `week${absWeekFor(target.blockKey, target.weekInBlock)}_${target.blockKey}_d${target.dayId}`
            ),
          });
          if (days[target.dayId]) setNextDay(days[target.dayId].label);
          // Letters for the phase modal. Only the phase the ring is counting;
          // a handoff into the next phase must not relabel this one.
          const ringKey = phaseRingBlock({ week: pos.week, blockKey: pos.block.key });
          if (target.blockKey === ringKey && days.length > 0) {
            setPhaseDayLabels(days.map((d, i) => shortDay(d.label, i)));
          }
        }

        // 3) The target day's session title.
        let sessionTitle: string | null = null;
        try {
          const sres = await fetch("/api/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ blockKey: target.blockKey, weekInBlock: target.weekInBlock, tier, dayId: target.dayId, ...onRampFields }),
          });
          const sdata = await sres.json();
          if (!cancelled && sdata.session?.title) setNextTitle(sdata.session.title as string);
          if (!cancelled && typeof sdata.session?.subtitle === "string") setNextLength(sdata.session.subtitle);
          sessionTitle = typeof sdata.session?.title === "string" ? sdata.session.title : null;
        } catch {}
        if (!cancelled) {
          setBriefTarget({
            pointer: { blockKey: target.blockKey, weekInBlock: target.weekInBlock, dayId: target.dayId },
            title: sessionTitle,
          });
          setBriefTargetReady(true);
        }
      } catch {
        if (!cancelled) setBriefTargetReady(true);
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, profile?.programStartDate, profile?.programCursorWeek, pos.block.key, pos.weekInBlock, tier, onRampFields.onRamp, onRampFields.equipmentTier, onRampFields.regressionsOn, fixture, cardioVersion]);

  const applySwitch = async () => {
    const b = BLOCKS.find((x) => x.key === changeTarget.block);
    if (!b || !user || switchBusy || jumpInFlight.current || !changeTarget.ready) return;
    // The panel opens on the week they are already on. Confirming it must not
    // shelf this week's session or slide the week boundary.
    if (changeTarget.absWeek === pos.week) {
      setSwitchErr(null);
      setShowSwitch(false);
      return;
    }
    const gen = ++jumpGen.current;
    jumpInFlight.current = true;
    setSwitchErr(null);
    setSwitchHung(false);
    setSwitchBusy(true);
    // Shelf and the date share one commit. A second profile write used to
    // fail after the shelf and then claim the place was unchanged.
    const nowMs = Date.now();
    const supersededAt = new Date(nowMs).toISOString();
    const absWeek = changeTarget.absWeek;
    let timedOut = false;
    const timer = window.setTimeout(() => {
      timedOut = true;
      if (gen !== jumpGen.current) return;
      // Stay disabled. Re-enabling here let a second tap start another jump
      // and write the history twice.
      setSwitchHung(true);
      setAlertKey((k) => k + 1);
      setSwitchErr(jumpOutcomeMessage("timeout"));
    }, JUMP_SAVE_TIMEOUT_MS);
    try {
      const result = await runProgramJump({
        uid: user.uid,
        absWeek,
        currentAbsWeek: pos.week,
        nowMs,
        supersededAt,
        commit: commitProgramJump,
        clearSessionCache: (week) => {
          try { clearJumpedSessionCache(localStorage, week); } catch { /* private mode */ }
        },
        clearLastSets: clearLastSetsCache,
        pruneBriefs: () => {
          try { pruneTodayBriefs(localStorage, user.uid); } catch { /* private mode */ }
        },
        mergeProfileLocal: (iso) => mergeProfileLocal({ programStartDate: iso, assessmentCompleted: true, programCursorWeek: absWeek }),
        markShelved: (ids, at) => {
          try { markShelvedSessions(localStorage, user.uid, ids, at); } catch { /* private mode */ }
        },
      });
      window.clearTimeout(timer);
      if (result.ok) {
        setShowSwitch(false);
        setSwitchErr(null);
        return;
      }
      if (gen !== jumpGen.current) return;
      setAlertKey((k) => k + 1);
      setSwitchErr(jumpOutcomeMessage(result));
    } catch {
      window.clearTimeout(timer);
      if (gen !== jumpGen.current || timedOut) return;
      setAlertKey((k) => k + 1);
      setSwitchErr(jumpOutcomeMessage({ ok: false, unchanged: true }));
    } finally {
      window.clearTimeout(timer);
      if (gen === jumpGen.current) {
        jumpInFlight.current = false;
        setSwitchHung(false);
        setSwitchBusy(false);
      }
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-screen"><p>Loading...</p></div>;
  if (!user) return null;

  const prCount = Object.keys(prs).length;
  const daysLeft = daysLeftInBlock(profile?.programStartDate, pos, new Date(), onRampFields.onRamp);
  // On-ramp members skip Week 0. A brief that still says "find your starting
  // numbers" (the first-visit prompt, or a note cached from before the fix)
  // is not printed. Active Week 0 is unchanged.
  const coach = homeCoachLines({
    onRamp: onRampFields.onRamp,
    position: pos,
    note: brief?.note,
    focus: brief?.focus,
  });

  const owedWeek = owedIntervalWeek({
    lastFinishedWeek: progress.lastWeek,
    pointerWeek: progress.pointerWeek,
    lastBlock: progress.lastBlock,
    entries: cardioEntries,
    skippedWeeks: intervalSkips,
    onRamp: onRampFields.onRamp,
    programStartDate: profile?.programStartDate,
  });
  const owedBlock = owedWeek != null ? BLOCKS.find((b) => b.key === progress.lastBlock) ?? null : null;
  const workoutHref = `/workout?block=${pos.block.key}&week=${pos.weekInBlock}&day=0`;
  const startedTraining = finishedSessions > 0 || (!!profile?.assessmentCompleted && pos.week > 0);
  const streakGlance = homeStreakLine(showingUp, startedTraining);
  const programMap = sessionLogs
    ? buildProgramMap({
        currentWeek: pos.week,
        tier,
        finishedIds: new Set(sessionLogs.finished),
        startedIds: new Set(sessionLogs.started),
      })
    : null;

  return (
    <div className="max-w-xl mx-auto px-4 py-6">
      <div className="page-photo" style={{ backgroundImage: "url(/heroes/nutrition.jpg)" }} aria-hidden />

      <button data-tour="settings" onClick={() => router.push("/settings")} className="absolute left-4 top-4 text-xs opacity-50 hover:opacity-100 inline-flex items-center gap-1.5" style={{ fontWeight: 700 }}>
        <Icon name="gear" size={14} />
        Settings
      </button>
      <button onClick={signOut} className="absolute right-4 top-4 text-xs opacity-40 hover:opacity-100">Sign out</button>

      {/* Logo + tagline */}
      <div className="flex flex-col items-center text-center mb-5">
        <Image src="/logo.png" alt="SFY" width={96} height={96} priority
          style={{ height: 88, width: 88, borderRadius: "50%", objectFit: "cover", boxShadow: "0 0 0 3px rgba(167,244,50,0.55), 0 6px 22px rgba(0,0,0,0.4)" }} />
        <div className="mt-2 font-extrabold tracking-tight" style={{ color: "var(--sfy-lime)", fontSize: "1.35rem" }}>
          Stronger. Faster. Younger.
        </div>
      </div>

      {fixture && (
        <p data-home-fixture={fixture.id} className="text-xs text-center mb-3" style={{ fontWeight: 700, lineHeight: 1.35 }}>
          {fixture.banner}
        </p>
      )}

      {/* Quote */}
      <div className="card mb-5 text-center" style={{ padding: "18px 20px" }}>
        <p className="italic" style={{ fontSize: "1.02rem", lineHeight: 1.4 }}>&ldquo;{quote.text}&rdquo;</p>
        <p className="mt-2 font-bold" style={{ color: "var(--sfy-lime)" }}>{quote.author}</p>
      </div>

      {/* First-visit orientation note (one-time) */}
      {!tourOpen && <FirstVisitNote screen="today" uid={user.uid} />}

      {/* Four rings */}
      <div className="card mb-4">
        <div className="grid grid-cols-4 gap-1">
          <Ring label="This phase" value={block.value}
            pct={block.total ? (block.done / block.total) * 100 : 0}
            color="var(--sfy-lime)" marker={block.value}
            onClick={() => { if (block.openable) setModal("block"); }} />
          <Ring label="PRs Hit" value={`${prCount}`}
            pct={Math.min(prCount, 40) * 2.5} color="var(--sfy-gold)" onClick={() => setModal("prs")} />
          <Ring label="Nourish" value={`${nourish}/5`}
            pct={(nourish / 5) * 100} color="var(--sfy-red)" onClick={() => router.push("/nutrition")} />
          <Ring label="Youthspan" value={youth ? `${youth.score}` : "—"}
            pct={youth?.score ?? 0} color="#4fd1e0" onClick={() => setModal("youth")} />
        </div>
      </div>

      {streakGlance && (
        <p className="text-sm font-bold text-center mb-4" data-showing-up="" style={{ color: "var(--sfy-gold)" }}>
          <span className="inline-flex items-center gap-1.5">
            <Icon name="flame" size={15} />
            {streakGlance}
          </span>
        </p>
      )}

      {/* Countdown chip */}
      {daysLeft != null && (
        <div className="flex justify-center mb-4">
          <span className="chip-dark" style={{ padding: "8px 16px", fontSize: 13 }}>
            {daysLeftLabel(daysLeft, pos.block)}
          </span>
        </div>
      )}

      {/* Program chip */}
      <button onClick={() => { setShowSwitch((s) => !s); setSwitchErr(null); }} className="card w-full mb-4 flex items-center justify-between gap-3" style={{ padding: "12px 16px" }}>
        <span className="text-sm font-bold text-left">{programLine(tier, onRampFields.onRamp && isOnRampBlock(pos.block.key) ? onRampSessionsPerWeek(pos.block.key) : undefined)}</span>
        <span style={{ color: "var(--sfy-lime)", fontWeight: 700, fontSize: 13, flexShrink: 0 }}>Change</span>
      </button>

      {shouldOfferQuietRestart(
        !!user && profileReady && restartAskDue(profile, cycleRestartDue(profile?.programStartDate, new Date(), onRampFields.onRamp)) && !(sessionLogs?.started ?? []).some((id) => parseSessionId(id)?.absWeek === 22),
        restartDeclined,
        restartAsk,
        newCycle,
      ) && (
        <div className="text-center mb-4">
          <button
            type="button"
            onClick={() => void onRestartChoice("start")}
            disabled={restartBusy}
            className="text-sm"
            style={{ minHeight: 44, background: "none", border: 0, cursor: "pointer", fontWeight: 700, color: "var(--sfy-gold)", padding: "0 12px" }}
          >
            {restartBusy ? "Starting…" : "Start next cycle"}
          </button>
          {restartErr && (
            <p role="alert" className="mt-1 text-sm" style={{ color: "#ffd0d0", fontWeight: 700, lineHeight: 1.35 }}>{restartErr}</p>
          )}
        </div>
      )}

      {showSwitch && (
        <div className="card mb-4" style={{ padding: 14 }}>
          <p className="text-xs opacity-60 mb-2">Jump to where you actually are in the program.</p>
          <div className="flex gap-2 mb-3">
            <select className="input" value={changeTarget.block} onChange={(e) => {
              setChangePick({ anchorAbsWeek: pos.week, block: e.target.value as BlockKey, week: changeTarget.week });
              setSwitchErr(null);
            }} style={{ flex: 2 }}>
              {BLOCKS.map((b) => <option key={b.key} value={b.key} style={{ color: "#000" }}>{b.name}</option>)}
            </select>
            {changeTarget.block !== "assessment" && changeTarget.block !== "retest" && (
              <select className="input" value={changeTarget.week} onChange={(e) => {
                setChangePick({ anchorAbsWeek: pos.week, block: changeTarget.block, week: Number(e.target.value) });
                setSwitchErr(null);
              }} style={{ flex: 1 }}>
                {[1, 2, 3, 4].map((w) => <option key={w} value={w} style={{ color: "#000" }}>Week {w}</option>)}
              </select>
            )}
          </div>
          <p className="text-xs mb-3" style={{ opacity: 0.65, lineHeight: 1.5 }}>
            {(() => {
              const b = BLOCKS.find((x) => x.key === changeTarget.block);
              return b ? blockCopy(b, profile?.equipmentTier).why : null;
            })()}
          </p>
          <button onClick={applySwitch} disabled={switchBusy || !changeTarget.ready} className="btn-primary w-full text-sm">
            {switchBusy ? (switchHung ? "Still saving…" : "Saving…") : "Set my current week"}
          </button>
          {switchErr && (
            <p key={alertKey} role="alert" className="mt-2" style={{ color: "#ffd0d0", fontSize: 16, fontWeight: 700, lineHeight: 1.35 }}>{switchErr}</p>
          )}
        </div>
      )}

      {restartAsk && (
        <div className="card mb-4" style={{ borderColor: "var(--sfy-gold)", borderWidth: 1.5 }}>
          <span style={{ fontSize: 11, letterSpacing: 1, textTransform: "uppercase", fontWeight: 800, color: "var(--sfy-gold)" }}>
            New cycle
          </span>
          <div className="font-extrabold text-lg mt-1" style={{ lineHeight: 1.2 }}>You finished all 22 weeks 🏆</div>
          <p className="text-sm mt-1" style={{ opacity: 0.85, lineHeight: 1.5 }}>
            Start the next cycle, or stay on this week.
          </p>
          <button
            type="button"
            onClick={() => void onRestartChoice("start")}
            disabled={restartBusy}
            className="btn-primary w-full text-sm mt-3"
            style={{ minHeight: 44 }}
          >
            {restartBusy ? "Starting…" : "Start Week 1"}
          </button>
          <button
            type="button"
            onClick={() => void onRestartChoice("stay")}
            disabled={restartBusy}
            className="w-full text-sm mt-2"
            style={{ minHeight: 44, background: "none", border: 0, cursor: "pointer", fontWeight: 700, opacity: 0.75 }}
          >
            Stay on this week
          </button>
          {restartErr && (
            <p role="alert" className="mt-2" style={{ color: "#ffd0d0", fontSize: 16, fontWeight: 700, lineHeight: 1.35 }}>{restartErr}</p>
          )}
        </div>
      )}

      {/* Block Intro — the "why" of the current block, once per block */}
      {newCycle && (
        <div className="card mb-4" style={{ borderColor: "var(--sfy-gold)", borderWidth: 1.5 }}>
          <div className="flex items-center justify-between gap-2 mb-1">
            <span style={{ fontSize: 11, letterSpacing: 1, textTransform: "uppercase", fontWeight: 800, color: "var(--sfy-gold)" }}>
              New cycle
            </span>
            <button
              type="button"
              onClick={() => setNewCycle(false)}
              aria-label="Dismiss"
              className="opacity-50 hover:opacity-100"
              style={{ fontWeight: 700, minHeight: 44, minWidth: 44, background: "none", border: 0, padding: 0, cursor: "pointer", lineHeight: 1 }}
            >
              ✕
            </button>
          </div>
          <div className="font-extrabold text-lg" style={{ lineHeight: 1.2 }}>Back to Push, Week 1</div>
          <p className="text-sm mt-1" style={{ opacity: 0.85, lineHeight: 1.5 }}>
            Where you see 'Last time on this day', that's what you lifted last cycle. Your reference, not a target.
          </p>
        </div>
      )}

      {showBlockIntro && !tourOpen && (
        <div className="card mb-4" style={{ borderColor: "var(--sfy-gold)", borderWidth: 1.5 }}>
          <div className="flex items-center justify-between gap-2 mb-1">
            <span style={{ fontSize: 11, letterSpacing: 1, textTransform: "uppercase", fontWeight: 800, color: "var(--sfy-gold)" }}>
              {blockIntroEyebrow(pos.week >= 22)}
            </span>
            <button
              onClick={dismissBlockIntro}
              aria-label="Dismiss"
              className="opacity-50 hover:opacity-100"
              style={{ fontWeight: 700, minHeight: 44, minWidth: 44, background: "none", border: 0, padding: 0, cursor: "pointer", lineHeight: 1 }}
            >✕</button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="font-extrabold text-lg" style={{ lineHeight: 1.2 }}>{blockIntroTitle()}</div>
            {tierBadge(profile?.equipmentTier) && (
              <span className="chip" style={{ fontSize: 10, background: "rgba(167,244,50,0.12)", border: "1px solid rgba(167,244,50,0.35)", color: "var(--sfy-lime)", fontWeight: 700 }}>
                {tierBadge(profile?.equipmentTier)}
              </span>
            )}
          </div>
          <p className="text-sm mt-1" style={{ opacity: 0.85, lineHeight: 1.5 }}>
            {(onRampFields.onRamp && onRampIntroWhy(pos.block.key)) || blockCopy(pos.block, profile?.equipmentTier).why}
          </p>
          {pos.weekInBlock === 1 && pos.week < 22 && (
            <p className="text-sm mt-2" style={{ opacity: 0.7, lineHeight: 1.5 }}>
              {onRampFields.onRamp && isOnRampBlock(pos.block.key)
                ? onRampWeek1Note()
                : "Week 1 is deliberately light. You're grooving the movements. The heavy work lands in weeks 3 and 4."}
            </p>
          )}
          <button onClick={dismissBlockIntro} className="text-xs mt-2" style={{ color: "var(--sfy-gold)", fontWeight: 700 }}>Got it</button>
        </div>
      )}

      {/* NEXT UP. data-tour wraps both cards so the app tour can spotlight it. */}
      <div data-tour="today">
      {owedBlock && owedWeek != null && !isAssessment ? (
        <IntervalNextUp
          uid={user.uid}
          absWeek={owedWeek}
          weekInBlock={owedWeek - owedBlock.startWeek + 1}
          meta={nextUpMeta({
            currentBlockName: owedBlock.name,
            nextBlockName: owedBlock.name,
            weekInBlock: owedWeek - owedBlock.startWeek + 1,
            weeksTotal: weeksInBlock(owedBlock),
          })}
          onLogged={(entries) => {
            setCardioEntries(entries);
            setCardioVersion((v) => v + 1);
          }}
          onSkipped={(skipped) => {
            setIntervalSkips(skipped);
            setCardioVersion((v) => v + 1);
          }}
        />
      ) : isAssessment ? (
        // TWO DOORS. One button used to say the tests unlocked Week 1, which
        // told a new member they may not train yet (2026-07-26). Training was
        // never locked. The second door opens Push week 1 day 1, not bare
        // /workout: assessment week is prose and parses as empty cards.
        <StartingNumbersCard
          score={snapshotScore}
          onStart={() => router.push("/longevity")}
          onTrain={() => router.push("/workout?block=push&week=1&day=0")}
        />
      ) : (
        <div className="card-light mb-4 breathe">
          <div className="flex items-center justify-between mb-3">
            <span className="chip-dark">{nextUp?.resume ? "Still going" : "Next up"}</span>
            <span className="text-sm muted-ink">{nextUp?.meta ?? nextUpMeta({
              currentBlockName: pos.block.name,
              nextBlockName: pos.block.name,
              weekInBlock: pos.weekInBlock,
              weeksTotal: weeksInBlock(pos.block),
            })}</span>
          </div>
          <h2 className="text-2xl font-extrabold mb-1" style={{ color: "var(--sfy-ink)", lineHeight: 1.15 }}>
            {nextTitle ? withDayListWeekday(trimSessionTitle(nextTitle), nextDay) : "Your session is ready"}
          </h2>
          {/* The day used to sit here again as a chip, cut at 16 characters
              ("SESSION 3 (Frida", S2). The title already names the day, so the
              line under it is the one thing the title doesn't say: how long. */}
          {(nextLength || sessionDurationLabel(nextDay)) && (
            <p className="text-sm muted-ink mb-3">{nextLength || sessionDurationLabel(nextDay)}</p>
          )}
          {coach.note && <p className="text-sm muted-ink mb-4" style={{ lineHeight: 1.4 }}>{dashFreeText(coach.note)}</p>}
          <button className="btn-dark" onClick={() => router.push(nextUp?.href ?? workoutHref)}>
            {nextUp?.resume ? "Finish this workout" : "Start workout"} <span className="arrow">→</span>
          </button>
        </div>
      )}
      </div>

      {programMap && <ProgramMap model={programMap} />}

      {/* Asked once, after sign-up: "anything we should train around?" (injuries.ts) */}
      {user && (
        <InjuryPromptCard
          offer={showInjuryPrompt(profile)}
          injuries={profile?.injuries}
          onSave={async (patch) => {
            await updateProfile(patch);
          }}
        />
      )}

      {user && (
        <AgeGroupCompareOffer
          offer={showAgeGroupCompare({
            finishedSessionCount: finishedSessions,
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
      )}

      {/* Spotter's focus — the ONE adaptive card, picked from a fixed menu each day */}
      {coach.focus && (
        <div className="card mb-4" style={{ borderColor: FOCUS_COLOR[coach.focus.type], borderWidth: 1.5 }}>
          <div className="flex items-center gap-2 mb-1">
            <span style={{ color: FOCUS_COLOR[coach.focus.type], display: "flex" }}>
              <Icon name={FOCUS_ICON[coach.focus.type]} size={17} />
            </span>
            <span style={{ fontSize: 11, letterSpacing: 1, textTransform: "uppercase", fontWeight: 800, color: FOCUS_COLOR[coach.focus.type] }}>
              Spotter&apos;s focus
            </span>
          </div>
          <div className="font-extrabold" style={{ lineHeight: 1.2 }}>{dashFreeTitle(coach.focus.title)}</div>
          <p className="text-sm mt-1" style={{ opacity: 0.85, lineHeight: 1.4 }}>{dashFreeText(coach.focus.text)}</p>
        </div>
      )}

      {/* The week's maintenance cardio — 1 hard session + 1 easy one, which the
          method has always required (KB §12.2) and the Workout tab has never
          served. Renders nothing during Engine, Assessment and Retest, and
          nothing once the week's sessions are logged. */}
      {user && !isAssessment && (
        <CardioCard
          uid={user.uid}
          block={owedBlock?.key ?? pos.block.key}
          weekInBlock={owedBlock && owedWeek != null ? owedWeek - owedBlock.startWeek + 1 : pos.weekInBlock}
          onRamp={onRampFields.onRamp}
          absWeek={owedWeek ?? pos.week}
          entriesVersion={cardioVersion}
          walkOnly={owedWeek != null}
          onEntries={(entries) => {
            setCardioEntries(entries);
            setCardioVersion((v) => v + 1);
          }}
        />
      )}

      {/* Starter questions — users still orienting (< 3 check-ins) get one-tap asks */}
      {newish && (
        <div className="mb-4">
          <div className="text-xs mb-2" style={{ letterSpacing: 1, textTransform: "uppercase", fontWeight: 800, opacity: 0.5 }}>
            Ask Spotter
          </div>
          <div className="flex flex-wrap gap-2">
            {["Where do I start?", "Why this phase?", "What's the 22-week plan?"].map((q) => (
              <button key={q} onClick={() => router.push(`/chat?q=${encodeURIComponent(q)}`)}
                className="text-sm px-3 py-2 rounded-full"
                style={{ background: "rgba(167,244,50,0.08)", border: "1px solid rgba(167,244,50,0.35)", color: "var(--sfy-lime)", fontWeight: 600 }}>
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Subscription nudge */}
      {profile?.subscriptionStatus !== "active" && profile?.subscriptionStatus !== "trialing" && (
        <div className="card mb-4 flex items-center justify-between gap-3" style={{ borderColor: "var(--sfy-lime)" }}>
          <div>
            <div className="font-bold text-sm">Start your 7-day free trial</div>
            <div className="text-xs opacity-70">Unlock your full 22-week program. Cancel anytime.</div>
          </div>
          <button onClick={() => router.push("/pricing")} className="btn-primary text-sm whitespace-nowrap">See plans →</button>
        </div>
      )}

      {/* ===== Modals ===== */}
      {modal === "block" && block.openable && (
        <Modal title="Consistency" onClose={() => setModal(null)}
          subtitle={(() => {
            const count = (s: PhaseRingStatus) =>
              block.grid.reduce((n, r) => n + r.cells.filter((c) => c.status === s).length, 0);
            const partial = count("partial");
            return [
              `${block.done} complete`,
              partial ? `${partial} in progress` : "",
              `${count("skipped")} skipped`,
              `${count("upcoming")} upcoming`,
            ].filter(Boolean).join(" · ");
          })()}>
          <div className="space-y-2.5">
            {block.grid.map((row) => (
              <div key={row.week} className="flex items-center gap-3">
                <span className="text-sm font-bold" style={{ color: "var(--sfy-gold)", width: 42 }}>Wk {row.week}</span>
                <div className="flex gap-2">
                  {row.cells.map((c, i) => (
                    <div key={i} className="flex items-center justify-center rounded-lg" style={{
                      width: 42, height: 42, fontSize: 12, fontWeight: 700,
                      // In progress reads as the same lime, half-strength, with
                      // a solid ring: started, not closed out. The orange of the
                      // in-progress status dot in a session would collide with
                      // "skipped" red at this size.
                      background:
                        c.status === "complete" ? "var(--sfy-lime)"
                        : c.status === "partial" ? "rgba(167,244,50,0.22)"
                        : c.status === "skipped" ? "rgba(255,122,122,0.18)"
                        : "rgba(255,255,255,0.06)",
                      color: c.status === "complete" ? "var(--sfy-lime-deep)" : "rgba(255,255,255,0.6)",
                      border: c.status === "partial" ? "1px solid var(--sfy-lime)" : "1px solid rgba(255,255,255,0.08)",
                    }}>{c.label}</div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p data-modal-tip="" className="text-sm mt-4 p-3 rounded-xl" style={{ background: "#0c4a2a", color: "#ffffff" }}>
            {consistencyTip(block.grid[0]?.cells.length || 3)}
          </p>
        </Modal>
      )}

      {modal === "prs" && (
        <Modal title="Personal Records" onClose={() => setModal(null)} subtitle={`${prCount} PRs hit`}>
          {prCount === 0 ? (
            <p className="text-sm opacity-75">Log a set in the Workout tab and your first PR shows up here.</p>
          ) : (
            <div className="space-y-2.5">
              {Object.entries(prs)
                .sort((a, b) => new Date(b[1].date).getTime() - new Date(a[1].date).getTime())
                .slice(0, 12)
                .map(([name, r]) => (
                  <div key={name} className="flex items-center justify-between gap-3 p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(167,244,50,0.18)" }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="font-bold text-sm truncate">{displayPRName(name)}</div>
                      <div className="text-xs opacity-55">
                        {r.weight > 0 ? `${r.reps}RM` : "bodyweight"} · {new Date(r.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                      </div>
                    </div>
                    <div className="font-extrabold whitespace-nowrap" style={{ color: "var(--sfy-gold)" }}>
                      {r.weight > 0 ? displayPRWeight(r, normalizeUnit(profile?.weightUnit)) : `${r.reps} reps`}
                    </div>
                  </div>
                ))}
            </div>
          )}
          <p className="text-sm mt-4 p-3 rounded-xl" style={{ background: "rgba(255,216,74,0.08)", opacity: 0.9 }}>
            Every time you beat a previous weight it&apos;s a PR. Momentum compounds.
          </p>
        </Modal>
      )}

      {modal === "youth" && (
        <Modal title="Youthspan" onClose={() => setModal(null)} subtitle={youth ? `Score ${youth.score} · ${youth.label}` : "Not measured yet"}>
          {youth ? (
            <>
              <p className="text-sm mb-4" style={{ opacity: 0.85, lineHeight: 1.45 }}>{youth.summary}</p>
              <div className="space-y-2">
                {youth.drivers.map((d, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.04)" }}>
                    <span style={{ width: 8, height: 8, borderRadius: 999, background: d.trend === "strength" ? "var(--sfy-lime)" : "var(--sfy-gold)" }} />
                    <div>
                      <div className="font-bold text-sm">{d.label}</div>
                      <div className="text-xs opacity-60">{d.note}</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm opacity-80 mb-2">Take the five Youthspan tests to get your Youthspan score and a per-marker breakdown.</p>
          )}
          <button onClick={() => { setModal(null); router.push("/longevity"); }} className="btn-primary w-full text-sm mt-4">
            {youth ? "Retake the Youthspan tests →" : "Go to Youthspan tests →"}
          </button>
        </Modal>
      )}

      {tourOpen && <AppTour onClose={closeTour} />}
    </div>
  );
}

function Ring({ label, value, pct, color, onClick, marker }: { label: string; value: string; pct: number; color: string; onClick: () => void; marker?: string }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center" {...(marker ? { "data-phase-ring": marker } : {})}>
      <div className="ring" style={{ "--pct": Math.max(0, Math.min(100, pct)), "--ring": color } as React.CSSProperties}>
        <span className="ring-value" style={{ color }}>{value}</span>
      </div>
      <div className="ring-label" style={{ fontSize: 10 }}>{label}</div>
    </button>
  );
}

function Modal({ title, subtitle, children, onClose }: { title: string; subtitle?: string; children: React.ReactNode; onClose: () => void }) {
  return (
    // .card's fill is a 10% white wash, so the page showed through the panel
    // and the tip. The surface here is a solid dark green; the scrim is only
    // the dim layer behind it.
    <div data-modal-scrim="" onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", padding: 18, zIndex: 80 }}>
      <div data-modal-panel="" onClick={(e) => e.stopPropagation()} className="card" style={{ maxWidth: 420, width: "100%", maxHeight: "82vh", overflowY: "auto", borderColor: "var(--sfy-lime)", background: "#072e1c", backdropFilter: "none" }}>
        <h3 className="text-2xl font-extrabold text-center mb-1">{title}</h3>
        {subtitle && <p className="text-center mb-4 font-bold" style={{ color: "var(--sfy-lime)" }}>{subtitle}</p>}
        {children}
        <button data-modal-close="" onClick={onClose} className="btn-ghost w-full mt-5 text-sm" style={{ minHeight: 44 }}>Close</button>
      </div>
    </div>
  );
}
