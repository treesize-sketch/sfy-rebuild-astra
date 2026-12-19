"use client";

// WorkoutBrowser — the Training tab: Blocks → Weeks → Days.
//
//   Blocks:  the five 4-week training blocks as white program cards, each with a
//            completion bar (sessions done / total). The current one is ACTIVE and
//            glows; finished ones show a check; blocks ahead show an AHEAD badge.
//            A tier slider (Optimal / Efficient) sits on top.
//   Weeks:   the 4 weeks in a block, each with phase + session count.
//   Days:    the training days in a week — tap one to open the guided session.
//
// BROWSING IS FULLY OPEN (Derek's call, Jul 15): every block/week/day in the
// whole program is viewable — no locks, no override prompts. Progress state
// only affects badges and highlights, never access.

import { useState, useEffect, useCallback } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { BLOCKS, blockCopy, blockLifts, tierBadge, type BlockDef, type BlockKey, type ProgramPosition } from "@/lib/program";
import { hasCompletedWork, isSessionFinished } from "@/lib/sessionDone";
import type { Tier, DayRef } from "@/lib/sessionPlan";
import { isOnRampBlock, onRampIntroWhy, onRampSessionsPerWeek, trainingDaysLabel } from "@/lib/onRamp";
import { absWeekFor } from "@/lib/sessionPlan";
import { dayDuration } from "@/lib/dashFree";
import { phaseName, sessionDisplayTitle } from "@/lib/programLabels";
import {
  blockState,
  weekState,
  weeksInBlock,
  weekPhaseLabel,
  nextBlockKey,
  type BlockState,
  type WeekState,
} from "@/lib/progression";

type DayEntry = DayRef[] | "loading" | "error";

interface Props {
  pos: ProgramPosition;
  tier: Tier;
  /** The member's equipment tier — block copy names the lifts they'll actually
   * do, so a home member isn't sold "Squat / Bench" for a goblet-squat session. */
  equipmentTier?: string;
  /** Beginner on-ramp (audit item 23): Push and Pull come from the on-ramp
   * files, 2 and 3 days a week. */
  onRamp?: boolean;
  uid: string;
  completedBlocks: BlockKey[];
  onOpenDay: (blockKey: BlockKey, weekInBlock: number, dayId: number, dayLabel: string) => void;
  onOpenAssessment: () => void;
  onMarkComplete: (blockKey: BlockKey) => Promise<void>;
  onTierChange: (tier: Tier) => void;
}

// The five training blocks, in canonical order. Cards lead with the block's
// NAME (Push, Pull, …) — the lift emphasis is a small hint line, not the title.
const TRAINING: BlockKey[] = ["push", "pull", "engine", "drive", "balance"];
// Week 22 is one week, not a 4-week phase, so it is a card of its own rather
// than a sixth entry in TRAINING (which opens a weeks list).
const retestBlock = BLOCKS.find((b) => b.key === "retest");
// Lift hints come from program.ts (blockLifts) so the block LIST names the same
// lifts as the Plan Reveal and the block header for this member's equipment.
// Engine is authored at a single (efficient) tier; the rest follow the slider.
function daysPerWeekFor(blockKey: BlockKey, tier: Tier, onRamp = false): number {
  if (onRamp && isOnRampBlock(blockKey)) return onRampSessionsPerWeek(blockKey);
  if (blockKey === "engine") return 3;
  return tier === "optimal" ? 4 : 3;
}
// The tier as the member feels it: "3 days a week", not the word EFFICIENT
// (S13). Only the phase page shows it; the list cards already say "3 days/wk".
function daysBadgeLabel(blockKey: BlockKey, tier: Tier, onRamp = false): string {
  return `${daysPerWeekFor(blockKey, tier, onRamp)} days a week`;
}

export default function WorkoutBrowser({
  pos,
  tier,
  equipmentTier,
  onRamp = false,
  uid,
  completedBlocks,
  onOpenDay,
  onOpenAssessment,
  onMarkComplete,
  onTierChange,
}: Props) {
  const [view, setView] = useState<"blocks" | "weeks" | "days">("blocks");
  const [block, setBlock] = useState<BlockDef | null>(null);
  const [week, setWeek] = useState<number | null>(null);
  const [dayCache, setDayCache] = useState<Record<string, DayEntry>>({});
  const [marking, setMarking] = useState(false);
  // completed session doc-ids (e.g. week5_pull_d0) — powers the per-block bars.
  const [doneIds, setDoneIds] = useState<Set<string> | null>(null);
  // Started but not closed out — shown as "In progress" and claimed as Next up,
  // never dimmed as done (Derek, 2026-08-09).
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    getDocs(collection(db, "workouts", uid, "sessions"))
      .then((snap) => {
        if (cancelled) return;
        // A session doc EXISTS as soon as the day is opened or adjusted — the
        // adjust flow persists the modified plan and its pre-adjust snapshot.
        // Counting mere existence as "completed" meant opening a session and
        // tapping Adjust pushed a block to "1 / 12 · 8%" without a single rep
        // (2026-07-26 beta test).
        //
        // Done now means FINISHED — every box ticked or Finish Workout pressed —
        // not merely "has one logged set". A day split across two sittings used
        // to be ticked off and dimmed after the first one, and Next up moved on
        // past it. See sessionDone.ts. No `finishedAt` field is required, so
        // sessions logged before this shipped still resolve from their segments.
        setDoneIds(new Set(snap.docs.filter((d) => isSessionFinished(d.data())).map((d) => d.id)));
        setOpenIds(
          new Set(
            snap.docs
              .filter((d) => hasCompletedWork(d.data()) && !isSessionFinished(d.data()))
              .map((d) => d.id)
          )
        );
      })
      .catch(() => { if (!cancelled) setDoneIds(new Set()); });
    return () => { cancelled = true; };
  }, [uid]);

  const loadDays = useCallback(
    async (blockKey: BlockKey, weekInBlock: number) => {
      const key = `${blockKey}_${weekInBlock}`;
      setDayCache((prev) => (prev[key] ? prev : { ...prev, [key]: "loading" }));
      try {
        const res = await fetch("/api/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ blockKey, weekInBlock, tier, onRamp, equipmentTier }),
        });
        const data = await res.json();
        setDayCache((prev) => ({ ...prev, [key]: Array.isArray(data.days) ? data.days : [] }));
      } catch {
        setDayCache((prev) => ({ ...prev, [key]: "error" }));
      }
    },
    [tier, onRamp, equipmentTier]
  );

  useEffect(() => {
    if (view !== "weeks" || !block) return;
    for (let w = 1; w <= weeksInBlock(block); w++) void loadDays(block.key, w);
  }, [view, block, loadDays]);

  // Fully open browsing — any block, any week, no override prompts.
  const openBlock = (b: BlockDef) => {
    setBlock(b); setWeek(null); setView("weeks");
  };
  const openWeek = (b: BlockDef, w: number) => {
    setWeek(w); setView("days"); void loadDays(b.key, w);
  };
  const markComplete = async (b: BlockDef) => {
    setMarking(true);
    try { await onMarkComplete(b.key); } finally { setMarking(false); }
  };

  // completed sessions for a block, across its 4 weeks.
  const blockDone = (b: BlockDef): number => {
    if (!doneIds) return 0;
    const dpw = daysPerWeekFor(b.key, tier, onRamp);
    let n = 0;
    for (let w = 1; w <= weeksInBlock(b); w++) {
      const absWeek = absWeekFor(b.key, w);
      for (let d = 0; d < dpw; d++) if (doneIds.has(`week${absWeek}_${b.key}_d${d}`)) n++;
    }
    return n;
  };

  // ---------- Level 1: blocks ----------
  if (view === "blocks") {
    return (
      <div>
        <p className="text-xs uppercase tracking-widest opacity-55 mb-1" style={{ fontWeight: 800, letterSpacing: "0.14em", color: "var(--sfy-lime)" }}>
          4-Week Training Phases
        </p>
        <p className="text-sm opacity-70 mb-3" style={{ lineHeight: 1.35 }}>
          Browse any phase, any week. Your active session stays highlighted.
        </p>

        {/* On-ramp schedule replaces the slider here only. Home keeps the
            plan pill and does not repeat this line. */}
        {trainingDaysLabel(onRamp, pos.block.key) ? (
          <p className="text-sm font-bold mb-4" data-days-line="onramp" style={{ lineHeight: 1.35 }}>
            {trainingDaysLabel(onRamp, pos.block.key)}
          </p>
        ) : (
          <div className="flex rounded-2xl p-1 mb-4" style={{ background: "rgba(0,0,0,0.25)", border: "1px solid var(--sfy-border)" }}>
            {(["optimal", "efficient"] as Tier[]).map((t) => {
              const on = tier === t;
              return (
                <button key={t} onClick={() => !on && onTierChange(t)} className="flex-1 rounded-xl py-2 text-center transition-all"
                  style={{ background: on ? "var(--sfy-lime)" : "transparent", color: on ? "var(--sfy-lime-deep)" : "rgba(255,255,255,0.7)" }}>
                  <div className="font-extrabold text-sm uppercase tracking-wide">{t}</div>
                  <div className="text-[11px] opacity-80">{t === "optimal" ? "4 days/wk" : "3 days/wk"}</div>
                </button>
              );
            })}
          </div>
        )}

        <div className="space-y-3">
          {TRAINING.map((key) => {
            const b = BLOCKS.find((x) => x.key === key)!;
            const state = blockState(b, pos, completedBlocks);
            const dpw = daysPerWeekFor(b.key, tier, onRamp);
            const total = weeksInBlock(b) * dpw;
            const done = state === "complete" ? total : blockDone(b);
            const pct = total ? Math.round((done / total) * 100) : 0;
            const active = state === "current";
            return (
              <button key={b.key} onClick={() => openBlock(b)} className="w-full text-left rounded-2xl transition-all"
                style={{
                  background: "rgba(255,255,255,0.9)",
                  color: "var(--sfy-ink)",
                  padding: "16px 18px",
                  border: active ? "2px solid var(--sfy-lime)" : "1px solid rgba(10,51,32,0.12)",
                  boxShadow: active ? "0 0 0 3px rgba(167,244,50,0.35), 0 8px 24px rgba(0,0,0,0.25)" : "0 6px 18px rgba(0,0,0,0.18)",
                }}>
                <div className="flex items-start justify-between gap-3 mb-1.5">
                  <h3 className="font-extrabold" style={{ fontSize: "1.15rem", lineHeight: 1.15 }}>
                    {phaseName(b)}
                  </h3>
                  <StateBadge state={state} tier="" />
                </div>
                <p className="text-xs mb-2.5" style={{ color: "rgba(10,51,32,0.6)" }}>{blockLifts(b.key, equipmentTier)} · {dpw} days/wk</p>
                <div className="h-1.5 rounded-full mb-2" style={{ background: "rgba(10,51,32,0.12)" }}>
                  <div className="h-1.5 rounded-full" style={{ width: `${pct}%`, background: "var(--sfy-green-deep)" }} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold" style={{ color: "rgba(10,51,32,0.6)" }}>{done} / {total} sessions · {pct}%</span>
                  <span className="text-sm font-extrabold flex items-center gap-1" style={{ color: "var(--sfy-green-deep)" }}>
                    {active ? "VIEW" : "OPEN"} <span aria-hidden>→</span>
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Week 22 is one week, not a 4-week block, so it opens straight to
            its days. Without this card the week could only be reached from
            Home's NEXT UP, and Back from a Week 22 session left the member on
            a list with no way back in (2026-10-11). */}
        {retestBlock && (
          <button onClick={() => { setBlock(retestBlock); openWeek(retestBlock, 1); }} className="w-full text-left card mt-3 transition-all"
            style={{ borderColor: pos.block.key === "retest" ? "var(--sfy-gold)" : "rgba(255,255,255,0.14)", borderWidth: pos.block.key === "retest" ? 2 : 1 }}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-base">Week 22 · {retestBlock.name}</h3>
                <p className="text-sm opacity-60">2 lift days · 2 fun-movement days</p>
              </div>
              <span aria-hidden style={{ color: "var(--sfy-gold)", fontWeight: 900, fontSize: 18 }}>›</span>
            </div>
          </button>
        )}

        <button onClick={onOpenAssessment} className="text-xs opacity-50 hover:opacity-100 mt-4">Youthspan Snapshot →</button>
      </div>
    );
  }

  // ---------- Level 2: weeks ----------
  if (view === "weeks" && block) {
    const bs = blockState(block, pos, completedBlocks);
    const canMarkComplete = (bs === "current" || bs === "unlocked") && !completedBlocks.includes(block.key);
    const nextKey = nextBlockKey(block.key);
    const nextBlock = nextKey ? BLOCKS.find((x) => x.key === nextKey) : undefined;
    const nextName = nextBlock ? phaseName(nextBlock) : null;
    return (
      <div>
        <BackBar label="All" onBack={() => setView("blocks")} />
        <div className="flex items-center gap-2 mb-1">
          <h2 className="page-title" style={{ fontSize: "1.6rem" }}>{phaseName(block)}</h2>
          <StateBadge state={bs} tier={daysBadgeLabel(block.key, tier, onRamp)} />
        </div>
        <p className="page-sub text-sm mb-1">
          {blockCopy(block, equipmentTier).emphasis}
          {tierBadge(equipmentTier) && (
            <span className="chip" style={{ marginLeft: 8, fontSize: 10, background: "rgba(167,244,50,0.12)", border: "1px solid rgba(167,244,50,0.35)", color: "var(--sfy-lime)", fontWeight: 700 }}>
              {tierBadge(equipmentTier)}
            </span>
          )}
        </p>
        <p className="text-sm mb-4" style={{ opacity: 0.65, lineHeight: 1.45 }}>
          {(onRamp && onRampIntroWhy(block.key)) || blockCopy(block, equipmentTier).why}
        </p>

        <div className="space-y-3">
          {Array.from({ length: weeksInBlock(block) }, (_, i) => i + 1).map((w) => {
            const ws = weekState(block, w, pos, completedBlocks);
            const days = dayCache[`${block.key}_${w}`];
            const count = Array.isArray(days) ? days.length : null;
            return (
              <button key={w} onClick={() => openWeek(block, w)} className="w-full text-left card transition-all"
                style={{ borderColor: ws === "current" ? "var(--sfy-lime)" : "rgba(255,255,255,0.14)", borderWidth: ws === "current" ? 2 : 1 }}>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <h3 className="font-extrabold text-base">Week {w}</h3>
                      <StateBadge state={ws} tier="" small />
                    </div>
                    <p className="text-sm opacity-60">
                      {weekPhaseLabel(block, w, onRamp)}{count != null ? ` · ${count}×` : ""}{days === "loading" ? " · …" : ""}
                    </p>
                  </div>
                  <span aria-hidden style={{ color: "var(--sfy-lime)", fontWeight: 900, fontSize: 18 }}>›</span>
                </div>
              </button>
            );
          })}
        </div>

        {canMarkComplete && (
          <div className="card mt-4" style={{ background: "rgba(255,216,74,0.08)", borderColor: "var(--sfy-gold)" }}>
            <p className="text-sm opacity-80 mb-3">Finished {phaseName(block)}? Mark it done to unlock {nextName ?? "the next phase"}.</p>
            <button onClick={() => markComplete(block)} disabled={marking} className="btn-gold text-sm">
              {marking ? "Saving…" : "Mark it complete →"}
            </button>
          </div>
        )}
      </div>
    );
  }

  // ---------- Level 3: days ----------
  if (view === "days" && block && week != null) {
    const days = dayCache[`${block.key}_${week}`];
    // Per-day state. `doneIds` was fetched (and correctly completion-filtered)
    // from the very first version of this component, then used ONLY for the
    // block-level "n / 12 sessions" bar — every day row rendered identically.
    // So the two places that promise "your active session stays highlighted"
    // (the blocks header, and Spotter's first-visit note) were both false, and
    // a member handed the wrong session by Home had no screen that could tell
    // them where they actually were (beta pass 3, 2026-07-31).
    const dayAbsWeek = absWeekFor(block.key, week);
    const isDayDone = (id: number) => !!doneIds?.has(`week${dayAbsWeek}_${block.key}_d${id}`);
    const isDayOpen = (id: number) => openIds.has(`week${dayAbsWeek}_${block.key}_d${id}`);
    // Only the week the member is actually training may claim "Next up" —
    // otherwise every week they browse would announce itself as current.
    const isCurrentWeek = block.key === pos.block.key && week === pos.weekInBlock;
    const nextDayId =
      isCurrentWeek && Array.isArray(days) ? days.find((d) => !isDayDone(d.id))?.id : undefined;
    return (
      <div>
        {block.key === "retest" ? (
          // No weeks level for a one-week phase: Back returns to the block list.
          <BackBar label="All" onBack={() => { setView("blocks"); setWeek(null); }} />
        ) : (
          <BackBar label={phaseName(block)} onBack={() => { setView("weeks"); setWeek(null); }} />
        )}
        <h2 className="page-title mb-1" style={{ fontSize: "1.6rem" }}>
          Week {block.key === "retest" ? dayAbsWeek : week}
        </h2>
        <p className="page-sub text-sm mb-4">{weekPhaseLabel(block, week, onRamp)}</p>

        {days === "loading" || days === undefined ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card animate-pulse"><div style={{ height: 16, width: "55%", background: "rgba(255,255,255,0.08)", borderRadius: 6 }} /></div>
            ))}
          </div>
        ) : days === "error" || days.length === 0 ? (
          <div className="card"><p className="text-sm opacity-75">No authored sessions here yet — your coach can guide this one live.</p></div>
        ) : (
          <div className="space-y-3">
            {days.map((d) => {
              const done = isDayDone(d.id);
              const inProgress = isDayOpen(d.id);
              const isNext = d.id === nextDayId;
              return (
                <button
                  key={d.id}
                  onClick={() => onOpenDay(block.key, week, d.id, d.label)}
                  className="w-full text-left card transition-all"
                  style={{
                    borderColor: isNext ? "var(--sfy-lime)" : done ? "rgba(167,244,50,0.15)" : "rgba(167,244,50,0.35)",
                    borderWidth: isNext ? 1.5 : 1,
                    // Done days stay fully tappable — this is a browse hierarchy,
                    // not a lock (Derek's call, Jul 15). Dimming is the only cue.
                    opacity: done && !isNext ? 0.55 : 1,
                  }}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs uppercase tracking-wider mb-0.5" style={{ fontWeight: 800, letterSpacing: "0.1em" }}>
                        <span style={{ opacity: 0.5 }}>Session {d.id + 1}{dayDuration(d.label) ? ` · ${dayDuration(d.label)}` : ""}</span>
                        {done && <span style={{ color: "var(--sfy-lime)", marginLeft: 8 }}>✓ Done</span>}
                        {inProgress && <span style={{ color: "#FF8B6B", marginLeft: 8 }}>In progress</span>}
                        {isNext && <span style={{ color: "var(--sfy-lime)", marginLeft: 8 }}>· Next up</span>}
                      </div>
                      <h3 className="font-extrabold text-base">{sessionDisplayTitle(d.label)}</h3>
                    </div>
                    <span aria-hidden style={{ color: "var(--sfy-lime)", fontWeight: 900, fontSize: 18 }}>›</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return null;
}

function StateBadge({ state, tier, small }: { state: BlockState | WeekState; tier: string; small?: boolean }) {
  const map: Record<string, { label: string; bg: string; fg: string }> = {
    complete: { label: "DONE", bg: "rgba(255,216,74,0.9)", fg: "#3a2c00" },
    current: { label: "ACTIVE", bg: "var(--sfy-lime)", fg: "var(--sfy-lime-deep)" },
    unlocked: { label: tier || "OPEN", bg: tier.startsWith("3") ? "#4fd1e0" : tier.startsWith("4") ? "#e8863b" : "rgba(120,120,120,0.5)", fg: tier.startsWith("4") ? "#fff" : "#06231a" },
    locked: { label: "AHEAD", bg: "rgba(120,120,120,0.45)", fg: "#fff" },
  };
  const s = map[state];
  return (
    <span style={{ fontSize: small ? 9 : 11, fontWeight: 800, letterSpacing: "0.06em", padding: small ? "2px 6px" : "4px 10px", borderRadius: 999, background: s.bg, color: s.fg, whiteSpace: "nowrap" }}>
      {s.label}
    </span>
  );
}

function BackBar({ label, onBack }: { label: string; onBack: () => void }) {
  return (
    <button onClick={onBack} className="flex items-center gap-1 text-sm mb-3" style={{ color: "var(--sfy-lime)", fontWeight: 700 }}>
      <span aria-hidden style={{ fontSize: 18, fontWeight: 900 }}>‹</span> {label}
    </button>
  );
}
