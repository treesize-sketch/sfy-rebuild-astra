"use client";

// Plan Reveal: the plan they just built, shown before checkout. Deterministic
// (profile + BLOCKS data), no model call. Block 1 starts open. Later blocks
// stay collapsed. Age comparison lives after session one, not on this screen.

import { isOnRamp } from "@/lib/onRamp";
import { useState } from "react";
import { BLOCKS, blockCopy } from "@/lib/program";
import { planAnswerChips } from "@/lib/planCard";
import {
  REVEAL_COPY,
  REVEAL_OPEN_BLOCK,
  revealBlockStartsOpen,
  revealGoalLine,
  revealHeadline,
  revealProof,
  revealShapeLine,
  revealWhy,
} from "@/lib/revealPolish";
import { ONRAMP_WEEK0_BODY, REVEAL_PROGRESS, week0ScoreLine, week1Day1Peek } from "@/lib/revealDepth";
import type { UserProfile } from "@/lib/gemini";

function RevealProgress() {
  return (
    <div className="mt-3" role="group" data-reveal-progress="plan" aria-label="Plan progress">
      <div aria-hidden style={{ display: "flex", gap: 6 }}>
        {REVEAL_PROGRESS.map((stop) => (
          <div
            key={stop.id}
            style={{
              flex: 1,
              height: 6,
              borderRadius: 99,
              background: stop.current ? "var(--sfy-lime)" : "rgba(255,255,255,0.16)",
            }}
          />
        ))}
      </div>
      <ol style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)", listStyle: "none", margin: "8px 0 0", padding: 0 }}>
        {REVEAL_PROGRESS.map((stop) => (
          <li
            key={stop.id}
            data-progress-stop={stop.id}
            data-current={stop.current ? "true" : "false"}
            aria-current={stop.current ? "step" : undefined}
            className="text-xs font-bold"
            style={{
              textAlign: "center",
              lineHeight: 1.25,
              overflowWrap: "break-word",
              color: stop.current ? "var(--sfy-lime)" : "rgba(255,255,255,0.55)",
            }}
          >
            {stop.current ? `${stop.label} ✓` : stop.label}
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function PlanReveal({
  known,
  snapshotScore,
  defaultShowAll = false,
}: {
  known: Partial<UserProfile>;
  snapshotScore?: number | null;
  /** Start with all 22 weeks listed. The reveal itself starts folded. */
  defaultShowAll?: boolean;
}) {
  const [openKey, setOpenKey] = useState(REVEAL_OPEN_BLOCK);
  const [showAll, setShowAll] = useState(defaultShowAll);
  const tier = known.equipmentTier;
  const chips = planAnswerChips(known);
  const strip = BLOCKS.filter((b) => b.key !== "assessment");
  const shown = showAll ? strip : strip.filter((b) => b.key === REVEAL_OPEN_BLOCK);
  const onRamp = isOnRamp(known);
  const peek = week1Day1Peek({ timeTier: known.timeTier, equipmentTier: tier, onRamp });
  const scoreLine = week0ScoreLine(snapshotScore, onRamp);
  const proof = revealProof();
  return (
    <div className="space-y-4 min-w-0 max-w-full">
      <div>
        <h2 className="text-xl font-extrabold mb-1">{revealHeadline(known.name)}</h2>
        <RevealProgress />
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2 mb-3 min-w-0" data-reveal-chips="answers">
            {chips.map((chip) => (
              <span
                key={chip.key}
                data-plan-chip={chip.key}
                className="text-xs font-bold"
                style={{
                  display: "inline-block",
                  maxWidth: "100%",
                  minWidth: 0,
                  padding: "6px 10px",
                  borderRadius: 999,
                  background: "rgba(167,244,50,0.10)",
                  border: "1px solid rgba(167,244,50,0.35)",
                  color: "var(--sfy-lime)",
                  lineHeight: 1.35,
                  overflowWrap: "break-word",
                }}
              >
                {chip.text}
              </span>
            ))}
          </div>
        )}
        <p className="text-sm opacity-75" style={{ lineHeight: 1.5 }} data-reveal-body="goal">
          {revealGoalLine(known.primaryGoal)}
        </p>
        <p className="text-sm opacity-75" style={{ lineHeight: 1.5, marginTop: 8 }} data-reveal-body="shape">
          {revealShapeLine({ onRamp, timeTier: known.timeTier })}
        </p>
      </div>
      <section
        data-reveal-peek="day1"
        aria-label="Week 1, Day 1"
        className="rounded-xl p-3"
        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
      >
        <div className="text-sm font-bold" style={{ color: "var(--sfy-gold)" }}>{peek.heading}</div>
        <div className="text-xs opacity-75" style={{ lineHeight: 1.35 }}>{peek.day}</div>
        <div className="text-xs opacity-60" style={{ lineHeight: 1.35 }}>First three movements.</div>
        <ul style={{ listStyle: "none", margin: "8px 0 0", padding: 0 }}>
          {peek.lines.map((line) => (
            <li key={line} data-peek-line="" className="text-sm" style={{ lineHeight: 1.4 }}>
              {line}
            </li>
          ))}
        </ul>
      </section>
      {proof && (
        <p className="text-sm" style={{ lineHeight: 1.5 }} data-reveal-proof="quote">
          <span style={{ opacity: 0.85 }}>&ldquo;{proof.quote}&rdquo;</span>{" "}
          <span className="font-bold" style={{ color: "var(--sfy-gold)" }}>
            {proof.name}, {proof.label}
          </span>
        </p>
      )}
      <div className="space-y-2" id="reveal-blocks">
        {shown.map((b) => {
          const copy = blockCopy(b, tier);
          const open = openKey === b.key;
          return (
            <div key={b.key}>
              <button
                type="button"
                aria-expanded={open}
                data-block={b.key}
                data-default-open={revealBlockStartsOpen(b.key) ? "true" : "false"}
                onClick={() => setOpenKey(open ? "" : b.key)}
                className="flex gap-3 p-3 rounded-xl w-full text-left items-center"
                style={{
                  background: "rgba(255,255,255,0.04)",
                  border: `1px solid ${b.key === "retest" ? b.color : "rgba(255,255,255,0.08)"}`,
                  borderStyle: b.key === "retest" ? "dashed" : "solid",
                  minWidth: 0,
                  maxWidth: "100%",
                  overflow: "hidden",
                  boxSizing: "border-box",
                }}
              >
                <span className="text-xs font-bold whitespace-nowrap" style={{ color: b.color, minWidth: 62 }}>
                  Wk {b.startWeek}{b.endWeek !== b.startWeek ? `–${b.endWeek}` : ""}
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="font-bold text-sm">{b.name}</div>
                  {open && (
                    <div className="text-xs opacity-60" style={{ lineHeight: 1.4 }}>{revealWhy(b.key, copy.why)}</div>
                  )}
                </div>
                <span
                  aria-hidden
                  style={{
                    opacity: 0.45,
                    flex: "0 0 16px",
                    width: 16,
                    textAlign: "center",
                    lineHeight: 1,
                    overflow: "hidden",
                    transform: open ? "rotate(90deg)" : "none",
                  }}
                >›</span>
              </button>
              {b.key === "engine" && (
                <div
                  data-flex-week="13"
                  className="flex gap-3 p-3 rounded-xl w-full text-left mt-2"
                  style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                >
                  <span className="text-xs font-bold whitespace-nowrap" style={{ color: "rgba(255,255,255,0.6)", minWidth: 62 }}>
                    Week 13
                  </span>
                  <div className="text-sm" style={{ minWidth: 0, flex: 1, lineHeight: 1.4 }}>
                    <span className="font-bold">Flex week:</span> catch up on missed days, travel, or rest
                  </div>
                </div>
              )}
            </div>
          );
        })}
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls="reveal-blocks"
          data-reveal-toggle="blocks"
          onClick={() => setShowAll((v) => !v)}
          className="text-sm underline"
          style={{ opacity: 0.75, minHeight: 44, display: "inline-flex", alignItems: "center" }}
        >
          {showAll ? REVEAL_COPY.hideBlocks : REVEAL_COPY.showAllBlocks}
        </button>
      </div>
      <p
        className="text-sm opacity-75"
        style={{ lineHeight: 1.5, overflowWrap: "break-word" }}
        data-reveal-body="first"
        data-reveal-week0={scoreLine ? "score" : "plain"}
      >
        <span className="font-bold" style={{ color: "var(--sfy-gold)" }}>{REVEAL_COPY.firstMoveLead}</span>{" "}
        {scoreLine ?? (onRamp ? ONRAMP_WEEK0_BODY : REVEAL_COPY.firstMoveBody)}
      </p>
    </div>
  );
}
