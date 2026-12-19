"use client";

// EngineSession — THE guided workout flow for every block (engine AND classic
// days — classic days convert to segments via classicSegments.ts, so this is
// the single renderer and the blocks can never drift apart again). Styled after
// the refined v3 native app: collapsed cards with status dots and chevrons,
// supersets grouped by ROUNDS (Set 1: A + B → rest bell → Set 2 …), interval
// card with protocol chips + WORK/REST boxes, Finish Workout at the bottom.
//
// Demo videos: a labelled "▶ Watch video" chip is the tap target. When the
// card header already is the lift name, the chip does not repeat it. Clips
// open in DemoPlayer with cues as subtitles.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import IntervalTimer from "./IntervalTimer";
import RestTimer from "./RestTimer";
import DemoPlayer from "./DemoPlayer";
import { getChimes } from "@/lib/chimes";
import { findDemoUrl } from "@/lib/exerciseVideos";
import { swapOptionsFor } from "@/lib/substituteOptions";
import { shortCue, fullCue } from "@/lib/cueText";
import { extraDetailCues } from "./extraDetailCues";
import { watchChipHidesName } from "@/lib/watchChip";
import { lookupLastSet, type LastSet, type LastSetMap } from "@/lib/lastSets";
import { convertTyped, type WeightUnit } from "@/lib/weightUnits";
import { setBoxPlaceholder } from "./setBoxPlaceholder";
import { targetLine, lastTimeLine } from "@/lib/setTarget";
import SessionOneWin from "./SessionOneWin";
import type { ParsedSet } from "@/app/api/parse-set/route";
import type { EngineSession as EngineSessionData, Segment, SegExercise, IntervalSegment } from "@/lib/engineSession";
import { dashFreeText, warmupItemLabel } from "@/lib/dashFree";

/** A demo the user asked to watch. */
interface DemoReq { name: string; src: string; cues: string[] }

// ---------- segment completion ----------

function segDone(s: Segment): boolean {
  switch (s.kind) {
    case "checklist":
      return s.items.every((i) => i.done);
    case "exercises":
      return s.exercises.every((e) => e.sets.every((x) => x.completed));
    case "superset":
      return [s.a, s.b].every((e) => e.sets.every((x) => x.completed));
    case "interval":
      return s.completed;
  }
}

function segStarted(s: Segment): boolean {
  switch (s.kind) {
    case "checklist":
      return s.items.some((i) => i.done);
    case "exercises":
      return s.exercises.some((e) => e.sets.some((x) => x.completed));
    case "superset":
      return [s.a, s.b].some((e) => e.sets.some((x) => x.completed));
    case "interval":
      return s.completed;
  }
}

// Status dot: pending grey → in-progress orange → done lime.
function StatusDot({ seg }: { seg: Segment }) {
  const done = segDone(seg);
  const color = done ? "var(--sfy-lime)" : segStarted(seg) ? "#FF8B6B" : "rgba(128,138,132,0.5)";
  return <span style={{ width: 12, height: 12, borderRadius: "50%", background: color, flexShrink: 0 }} />;
}

function fmtRest(sec: number): string {
  return sec >= 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}` : `${sec}s`;
}

// ---------- exercise name = the demo tap target ----------

function demoOf(ex: SegExercise): string | undefined {
  // Explicit videoUrl wins; otherwise Derek's demo library matches by name.
  return ex.videoUrl ?? findDemoUrl(ex.name) ?? undefined;
}

/** Exercise name — a labelled "Watch video" button when a demo clip exists.
 *
 * 2026-08-01, real member: "when I click on the exercises, I don't see a video
 * or description, so I'm not sure what to do for some of them." The clips were
 * there and matched fine — she just never knew the name was a button. A bare ▶
 * glyph at 0.72em with no word next to it is not an affordance for a member in
 * her fifties, which is the whole target audience. Her own fix, and it's the
 * right one: "label that button 'click here for video'... the jitterbug version
 * with big obvious buttons." An invisible feature is a missing feature.
 *
 * 2026-09-13, Critiquito #32 blocker 2: when the card header already IS the
 * lift name, do not print it again on the chip. The labelled button stays
 * ("▶ Watch video"); the name does not. aria-label still names the movement. */
function ExName({
  ex,
  className,
  style,
  onDemo,
  hideName,
}: {
  ex: SegExercise;
  className?: string;
  style?: React.CSSProperties;
  onDemo: (d: DemoReq) => void;
  /** Card header already shows this movement — chip is Watch only. */
  hideName?: boolean;
}) {
  const demo = demoOf(ex);
  const pr = ex.prTracked ? (
    <span className="ml-1.5 text-[10px] font-black align-middle" style={{ color: "var(--sfy-gold)", letterSpacing: "0.08em" }}>PR</span>
  ) : null;
  const watch = (
    <span
      className="whitespace-nowrap"
      style={{
        fontSize: hideName ? "0.92em" : "0.78em",
        fontWeight: 800,
        verticalAlign: "middle",
        letterSpacing: "0.02em",
        opacity: 0.95,
      }}
    >
      <span aria-hidden>▶</span> Watch video
    </span>
  );
  if (!demo) {
    if (hideName && !pr) return null;
    return (
      <span className={className} style={style}>
        {hideName ? pr : <>{ex.name}{pr}</>}
      </span>
    );
  }
  return (
    <button
      aria-label={`Watch a demo video of ${ex.name}`}
      title={`Watch a demo video of ${ex.name}`}
      onClick={(e) => {
        e.stopPropagation();
        // Subtitles are burned over the bottom of the video, so they must be
        // SHORT — the raw authored cue ran 45 words and covered the
        // demonstrator's legs at the bottom of the squat (beta pass 2).
        onDemo({ name: ex.name, src: demo, cues: ex.cues.map((c) => dashFreeText(shortCue(c, { maxWords: 10 }))).filter(Boolean) });
      }}
      className={className}
      // Chip-style so it reads as a BUTTON: deep green on a soft green pill —
      // legible on the light open-card background (lime text washed out there).
      style={{
        ...style,
        color: "var(--sfy-green-deep)",
        background: "rgba(10,51,32,0.07)",
        border: "1px solid rgba(10,51,32,0.28)",
        borderRadius: 8,
        padding: "2px 8px",
        textAlign: "left",
      }}
    >
      {!hideName && <>{ex.name}{" "}</>}
      {watch}
      {pr}
    </button>
  );
}

/**
 * Per-exercise "Swap it" — named options, chosen by tapping, no typing.
 *
 * 2026-08-02, the same member, after the first round of fixes: "I'm still
 * finding it tricky to word my request correctly... maybe click on the exercise
 * and see a list of substitutions already listed there that I can choose from
 * like a dropdown menu?" Her design, and it answers the thing she'd raised
 * twice — that the free-text box asks her to phrase a constraint well enough to
 * be understood, which she'd told us she isn't confident doing.
 *
 * Every option here is resolved from Derek's own tables with NO model call (see
 * substituteOptions.ts). When the playbook has nothing for a movement we show
 * only the "tell Spotter" route rather than an empty menu.
 */
function SwapPanel({
  ex,
  roleHint,
  declined,
  spotterBusy,
  onSwap,
  onAskSpotter,
  onDemo,
}: {
  ex: SegExercise;
  /** Segments carry no role field, so the segment TITLE is the hint — Derek's
   *  power blocks are titled with the word ("Strength-Based Power"). Movement
   *  names carry the rest of the signal (jump / plyo / slam / throw). */
  roleHint: string;
  declined?: string[];
  spotterBusy?: boolean;
  onSwap?: (exerciseName: string, newName: string, cue: string) => void;
  onAskSpotter?: (exerciseName: string, note: string) => void;
  onDemo: (d: DemoReq) => void;
}) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [asked, setAsked] = useState(false);

  // Built from what DEREK PROGRAMMED and always including the way back — see
  // swapOptionsFor, where the rule and the reason it exists are pinned by tests.
  const options = useMemo(
    () => (open ? swapOptionsFor(ex.name, ex.original?.name, roleHint, { declined }) : []),
    [open, ex.name, ex.original?.name, roleHint, declined]
  );

  if (!onSwap && !onAskSpotter) return null;

  // A small link under the set rows (wording sweep, Oct 2026): logging is the
  // job on an open card, so swap must not compete with the Done buttons.
  if (!open)
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-xs"
        style={{ color: "var(--sfy-green-deep)", opacity: 0.72, textDecoration: "underline" }}
      >
        {ex.original ? "Change this one again" : "Swap this exercise"}
      </button>
    );

  const askingSpotter = choice === ASK_SPOTTER;
  const canCommit = askingSpotter ? note.trim().length > 1 : !!choice;

  return (
    <div
      className="rounded-lg"
      style={{ border: "1px solid rgba(10,51,32,0.22)", background: "rgba(10,51,32,0.04)", padding: 10, flexBasis: "100%" }}
    >
      <div className="text-xs font-bold mb-1" style={{ color: "var(--sfy-green-deep)" }}>
        Swap {ex.name} for:
      </div>
      {/* Her actual goal was to WATCH the options, not to commit to one — she
          was swapping movements in just to get at their video, then finding she
          couldn't get back. Say up front that watching is free. */}
      <div className="text-xs mb-2" style={{ opacity: 0.62, lineHeight: 1.4 }}>
        Tap ▶ to watch any of these first. Nothing changes until you press Swap it.
      </div>
      <div className="space-y-1.5">
        {options.map((o) => {
          const clip = findDemoUrl(o.name);
          return (
            <div key={o.name} className="flex items-start gap-2">
              <label className="flex items-start gap-2 text-sm cursor-pointer" style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>
                <input
                  type="radio"
                  name={`swap-${ex.name}`}
                  checked={choice === o.name}
                  onChange={() => setChoice(o.name)}
                  style={{ marginTop: 3, flexShrink: 0 }}
                />
                <span style={{ minWidth: 0 }}>
                  <span style={{ fontWeight: 600 }}>{o.name}</span>
                  {o.cue && (
                    <span className="block text-xs" style={{ opacity: 0.6, lineHeight: 1.4 }}>
                      {/* Whole cue, wrapped: no word cap, so a note like Goblet
                          Squat's is never cut off with an ellipsis. */}
                      {dashFreeText(shortCue(o.cue, { maxWords: Number.POSITIVE_INFINITY, exerciseName: o.name }) || o.cue)}
                    </span>
                  )}
                </span>
              </label>
              {clip && (
                <button
                  onClick={() => onDemo({ name: o.name, src: clip, cues: o.cue ? [dashFreeText(shortCue(o.cue, { maxWords: 10 }))].filter(Boolean) : [] })}
                  aria-label={`Watch a demo video of ${o.name}`}
                  className="text-xs whitespace-nowrap"
                  style={{
                    flexShrink: 0,
                    color: "var(--sfy-green-deep)",
                    background: "rgba(10,51,32,0.07)",
                    border: "1px solid rgba(10,51,32,0.28)",
                    borderRadius: 8,
                    padding: "2px 8px",
                    fontWeight: 700,
                  }}
                >
                  <span aria-hidden>▶</span> Watch
                </button>
              )}
            </div>
          );
        })}
        <label className="flex items-start gap-2 text-sm cursor-pointer" style={{ lineHeight: 1.35 }}>
          <input
            type="radio"
            name={`swap-${ex.name}`}
            checked={askingSpotter}
            onChange={() => setChoice(ASK_SPOTTER)}
            style={{ marginTop: 3 }}
          />
          <span style={{ opacity: 0.8 }}>Something else: tell Spotter</span>
        </label>
      </div>

      {/* The box lives HERE, inside the exercise. It used to jump to the panel
          at the top of the page the instant this option was selected, which
          reads as being thrown out of what you were doing and pointed at the
          whole workout instead of the one movement you asked about (reported
          2026-08-06: "it takes me back to the main page to modify the whole
          workout. This is a little confusing."). */}
      {askingSpotter && (
        <div className="mt-2">
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={`e.g. "no bar to hang from" or "this bothers my shoulder"`}
            className="input w-full text-sm"
            disabled={spotterBusy}
            autoFocus
          />
        </div>
      )}

      <div className="flex items-center gap-3 mt-3">
        <button
          className="btn-primary text-xs"
          style={{ padding: "6px 14px" }}
          disabled={!canCommit || spotterBusy}
          onClick={() => {
            if (askingSpotter) {
              setAsked(true);
              onAskSpotter?.(ex.name, note.trim());
              return; // panel stays put — the answer lands on this card
            }
            const picked = options.find((o) => o.name === choice);
            if (!picked) return;
            setOpen(false);
            setChoice(null);
            onSwap?.(ex.name, picked.name, picked.cue);
          }}
        >
          {askingSpotter ? (spotterBusy ? "Asking Spotter…" : "Ask Spotter") : "Swap it"}
        </button>
        <button
          className="text-xs opacity-55"
          onClick={() => { setOpen(false); setChoice(null); setNote(""); setAsked(false); }}
        >
          Cancel
        </button>
      </div>
      {asked && !spotterBusy && (
        <p className="text-xs mt-2" style={{ opacity: 0.7 }}>
          Spotter&apos;s answer is on this card. Check the movement above.
        </p>
      )}
    </div>
  );
}


const ASK_SPOTTER = "__ask_spotter__";

/**
 * True when an "exercises" segment should share ONE cue toggle instead of
 * giving each movement its own visible lead line (see GroupCues).
 *
 * Deliberately narrow. A weighted lift's lead line is load guidance — "@ ~78%",
 * "leave 2 reps in the tank" — and hiding it behind a tap is the bug two beta
 * passes were spent fixing. A card of check-type movements (Core, timed holds)
 * has no load question, so its cues are form notes that read fine one tap away.
 * One movement alone keeps its lead too: a single line is not clutter.
 */
export function groupedCues(exercises: SegExercise[]): boolean {
  return exercises.length > 1 && exercises.every((e) => e.logType === "check");
}

/** The plain-English "how" under a checklist row. Deliberately NOT behind a
 *  tap: a member who has never heard of the movement is exactly the member who
 *  won't go looking for an explanation (Derek, 2026-08-06). */
function ItemNote({ text, dim }: { text: string; dim?: boolean }) {
  return (
    <p className="text-xs mt-1" style={{ opacity: dim ? 0.4 : 0.62, lineHeight: 1.45 }}>
      {text}
    </p>
  );
}

// ---------- cue toggles (text only — demos live on the names) ----------

function CueToggle({ ex }: { ex: SegExercise }) {
  const [open, setOpen] = useState(false);
  // The ONE thing to do, always visible; extra author notes behind the tap.
  // Previously the whole 45-word prescription hid behind a "Cues" label with no
  // affordance, so the member's actual question ("what do I do?") was both
  // buried and, once opened, unreadable (beta passes 1 and 2).
  // Pass the name so the cue can drop a leading echo of it — the title is
  // directly above this line.
  // More detail must not restate name + sets/reps + the same face cue (#62).
  const lead = ex.cues.length ? dashFreeText(shortCue(ex.cues[0], { exerciseName: ex.name })) : "";
  const details = extraDetailCues(ex.cues, { exerciseName: ex.name }).map(dashFreeText).filter(Boolean);
  if (!lead && !details.length) return null;
  return (
    <div className="mb-2">
      {lead && <div className="text-sm mb-1" style={{ opacity: 0.9 }}>{lead}</div>}
      {details.length > 0 && (
        <button onClick={() => setOpen((o) => !o)} className="text-xs opacity-50">
          {open ? "Hide detail" : "More detail"}
        </button>
      )}
      {open && (
        <ul className="mt-1" style={{ listStyle: "disc", paddingLeft: 18 }}>
          {details.map((c, i) => (
            <li key={i} className="text-xs opacity-60 mb-0.5">{c}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * ONE quiet toggle for a whole group of movements — two side-by-side "Cues"
 * buttons read as clutter ("Cues Cues") under the segment title. Less words,
 * one tap.
 *
 * Used by supersets from the start, and by the Core card since 2026-08-09.
 * Derek: "engine block week 2 day 2 the core superset is wordy, the next
 * superset looks clean and great." The two cards render the same information
 * and the difference was purely layout — Core gave every movement its own
 * always-visible lead line plus its own "More detail" toggle, so a two-movement
 * core block stacked four lines of prose above the buttons, while the superset
 * underneath it hid all of it behind one "Form cues ▾". A weighted lift keeps
 * its visible lead (that's where "@ ~78%" answers "how heavy?"); a check-type
 * movement has no load question to answer, so it gets the collapsed treatment.
 */
function GroupCues({ exercises }: { exercises: SegExercise[] }) {
  const [open, setOpen] = useState(false);
  const items = exercises.filter((ex) => ex.cues.length > 0);
  if (!items.length) return null;
  return (
    <div className="mb-3">
      <button onClick={() => setOpen((o) => !o)} className="text-xs opacity-50">
        {open ? "Hide form cues ▴" : "Form cues ▾"}
      </button>
      {open &&
        items.map((ex, k) => (
          <div key={k} className="mt-1.5">
            <div className="text-xs font-bold" style={{ opacity: 0.7 }}>{ex.name}</div>
            <ul style={{ listStyle: "disc", paddingLeft: 18 }}>
              {ex.cues.map((c, i) => {
                const t = dashFreeText(fullCue(c));
                return t ? <li key={i} className="text-xs opacity-60 mb-0.5">{t}</li> : null;
              })}
            </ul>
          </div>
        ))}
    </div>
  );
}

// ---------- one loggable row: name + (weight ×) reps + done ----------

function LogRow({
  name,
  nameNode,
  set,
  setNumber,
  rowLabel,
  showWeight,
  last,
  unit = "lb",
  onPatch,
  onBlurPersist,
}: {
  name?: string;
  /** Rich name (clickable demo name) — takes precedence over `name`. */
  nameNode?: React.ReactNode;
  set: SegExercise["sets"][number];
  /** 1-based set number, shown at the left of a nameless row. */
  setNumber?: number;
  /** The row's own target ("12 easy"), ONLY when it differs from its siblings.
   *  A uniform target is said once under the card title (UI rule 3); stamping
   *  "×4/side" on every row was S11/S12/S16/S20. */
  rowLabel?: string;
  showWeight: boolean;
  /** Top set of the last session that contained this movement, if any.
   *  Its weight is already in `unit`. */
  last?: LastSet | null;
  /** The unit this day is logged in. */
  unit?: WeightUnit;
  onPatch: (patch: Partial<SegExercise["sets"][number]>) => void;
  onBlurPersist: () => void;
}) {
  // Derek, 2026-08-09: "I find myself wondering what weight I used last time
  // when I start a workout." It goes in the PLACEHOLDER, never the value — a
  // number that looks logged but wasn't would be recorded by the next tap of
  // Done and fed straight into PR checks.
  //
  // Marcella 2026-09-13 (#59): the boxes are 64px on a 390px phone. Prefixing
  // "last " truncated to "las" and hid the number. Placeholder is the prior
  // digits only (or lbs/reps). A superset has no line of its own, so the same
  // "Last time" sentence rides the input title. A stored 0 is not a load.
  const line = lastTimeLine(last);
  const lastHint = line || undefined;
  // When a name is present it gets its OWN LINE — squeezing it beside the
  // inputs left ~1 character visible on phones ("B…"), which made the name
  // useless. Inputs live on the row below with room to breathe.
  const hasName = !!nameNode || !!name;
  return (
    <div className={set.completed ? "opacity-50" : ""}>
      {hasName && (
        <div className="flex items-baseline justify-between gap-2 mb-1">
          {nameNode ?? (
            <span className="text-sm font-semibold" style={{ minWidth: 0, lineHeight: 1.25, overflowWrap: "anywhere" }}>
              {name}
            </span>
          )}
          {rowLabel && <span className="text-xs opacity-55 whitespace-nowrap">×{rowLabel}</span>}
        </div>
      )}
      <div className="flex items-center gap-2">
        {!hasName && (
          <span
            className="text-sm font-bold whitespace-nowrap"
            style={{ minWidth: 20, flexShrink: 0, textAlign: "center", opacity: 0.55 }}
            aria-label={setNumber ? `Set ${setNumber}` : undefined}
          >
            {setNumber ?? ""}
          </span>
        )}
        {!hasName && rowLabel && (
          <span className="text-xs opacity-55 whitespace-nowrap" style={{ flexShrink: 0 }}>
            ×{rowLabel}
          </span>
        )}
        {showWeight && (
          <input
            type="text"
            inputMode="decimal"
            placeholder={setBoxPlaceholder("weight", last, unit)}
            title={lastHint}
            value={set.weight}
            onChange={(e) => onPatch({ weight: e.target.value })}
            onBlur={onBlurPersist}
            className="input set-box text-center text-sm py-1.5 px-2"
            style={{ flex: 1, minWidth: 0, maxWidth: hasName ? undefined : 96 }}
            disabled={set.completed}
          />
        )}
        <input
          type="text"
          inputMode="numeric"
          placeholder={setBoxPlaceholder("reps", last)}
          title={lastHint}
          value={set.actualReps}
          onChange={(e) => onPatch({ actualReps: e.target.value })}
          onBlur={onBlurPersist}
          className="input set-box text-center text-sm py-1.5 px-2"
          style={{ flex: 1, minWidth: 0, maxWidth: hasName ? undefined : 96 }}
          disabled={set.completed}
        />
        <button
        // Derek, 2026-10-20: a set logged by mistake must come back. Tapping
        // the tick un-logs it and unlocks the boxes; the parent rebuilds any
        // PR that set created (prs.ts revokePRForUnticked).
        onClick={() => onPatch({ completed: !set.completed })}
        aria-label={set.completed ? "Logged. Tap to undo" : "Done"}
        title={set.completed ? "Tap to undo" : undefined}
        className="text-sm px-3 py-1.5 rounded-lg font-bold"
        style={
          set.completed
            ? { background: "rgba(167,244,50,0.35)", color: "var(--sfy-ink)" }
            : { background: "var(--sfy-green-deep)", color: "#fff" }
        }
        >
          {set.completed ? "✓" : "Done"}
        </button>
      </div>
    </div>
  );
}

// ---------- main ----------

/** Renders the parent's extra for one checklist card. A component, not a
 *  call in the render body, so `markDone` stays an event-time callback. */
function TaskExtra({ render, segId, markDone }: {
  render: (segId: string, markDone: () => void) => ReactNode;
  segId: string;
  markDone: () => void;
}) {
  return <>{render(segId, markDone)}</>;
}

interface Props {
  session: EngineSessionData;
  onPersist: (segments: Segment[]) => void;
  onAllDone: () => void;
  /** Fired when a weighted set is logged complete — the parent runs PR checks. */
  onSetLogged?: (exercise: string, weight: string, reps: string) => void;
  /** Fired when a logged weighted set is unticked; `segments` is the day after
   *  the untick, so the parent can rebuild a PR that set created. */
  onSetUnlogged?: (exercise: string, weight: string, reps: string, segments: Segment[]) => void;
  /** Movements the member has already refused this session — filtered out of
   *  every per-exercise swap list so one is never offered back to them. */
  declined?: string[];
  /** Movement → the top set of the last session that contained it. Drives the
   *  faint reference number in each weight/reps box. Absent until the read
   *  resolves, which is fine: the boxes just show "lbs"/"reps" until then. */
  lastSets?: LastSetMap | null;
  /** The unit this day's weights are logged in (the session's `weightUnit`
   *  stamp, else the member's preference; weightUnits.sessionUnit). "Last
   *  time" numbers logged in the other unit are converted for display only. */
  weightUnit?: WeightUnit;
  /**
   * Tap-to-choose swap. The swap itself is applied HERE, through the same
   * `apply()` every other edit uses, so the member keeps her scroll position
   * and her open card — the parent used to own the mutation and force a
   * remount via `key`, which collapsed the whole session and read as being
   * thrown back to the top ("it takes me back to the main screen", 2026-08-06).
   * The parent gets the pre-swap segments so it can still take the
   * reset-to-original snapshot, and owns everything else about bookkeeping.
   */
  onSwapExercise?: (exerciseName: string, newName: string, cue: string, before: Segment[]) => void;
  /** "Something else" — the member's own words, asked from inside the card. */
  onAskSpotter?: (exerciseName: string, note: string) => void;
  /** True while an adjustment is in flight, so the inline ask can say so. */
  spotterBusy?: boolean;
  /** Rendered under the session-complete card. Used for the age-group reward after session one. */
  afterComplete?: ReactNode;
  /** First finished session in the program. Replaces the generic receipt with one short win. */
  sessionOne?: boolean;
  sessionOneCtaLabel?: string;
  onSessionOneCta?: () => void;
  /** Extra content under one checklist card, by segment id (the Cooper
   *  distance box). `markDone` ticks that card. */
  taskExtra?: (segId: string, markDone: () => void) => ReactNode;
}

export default function EngineSession({
  session,
  onPersist,
  onAllDone,
  onSetLogged,
  onSetUnlogged,
  declined,
  lastSets,
  weightUnit = "lb",
  onSwapExercise,
  onAskSpotter,
  spotterBusy,
  afterComplete,
  sessionOne,
  sessionOneCtaLabel,
  onSessionOneCta,
  taskExtra,
}: Props) {
  // State initializes ONCE from props; the parent remounts via `key` on day
  // change. (Prop-sync on parent re-render was the "reps disappeared" bug.)
  const [segments, setSegments] = useState<Segment[]>(() => session.segments);
  const [openIdx, setOpenIdx] = useState<number | null>(() => {
    const idx = session.segments.findIndex((s) => !segDone(s));
    return idx === -1 ? null : idx;
  });
  const [timerOpen, setTimerOpen] = useState(false);
  const [rest, setRest] = useState<{ seconds: number; label: string; key: number } | null>(null);
  const [demo, setDemo] = useState<DemoReq | null>(null);
  const [voiceState, setVoiceState] = useState<"idle" | "listening" | "parsing">("idle");
  const [voiceMsg, setVoiceMsg] = useState<string | null>(null);
  // Voice feedback is a snackbar, not a fixture: it clears itself.
  useEffect(() => {
    if (!voiceMsg) return;
    const t = setTimeout(() => setVoiceMsg(null), 4000);
    return () => clearTimeout(t);
  }, [voiceMsg]);
  const allDoneFired = useRef(session.segments.every(segDone));

  // What the member actually did, for the completion card.
  const sessionTally = (() => {
    let sets = 0;
    const lifts = new Set<string>();
    for (const s of segments) {
      const list: { name?: string; sets?: { completed?: boolean }[] }[] = [];
      if (s.kind === "exercises") list.push(...s.exercises);
      if (s.kind === "superset") list.push(s.a, s.b);
      for (const ex of list) {
        const n = (ex.sets || []).filter((x) => x?.completed).length;
        if (n > 0) {
          sets += n;
          if (ex.name) lifts.add(ex.name);
        }
      }
    }
    return { sets, lifts: lifts.size };
  })();

  // Direct (non-updater) state computation so side effects — rest timer,
  // persistence, advancing — run exactly once, outside React's updater.
  const apply = (
    mut: (next: Segment[]) => void,
    opts?: { advanceFrom?: number; persist?: boolean; rest?: { seconds: number; label: string } }
  ) => {
    const next = structuredClone(segments);
    mut(next);
    setSegments(next);
    if (opts?.persist !== false) onPersist(next);
    // `seconds > 0` is load-bearing, not defensive noise. RestTimer counts down
    // from `Date.now() + seconds*1000`, so a 0 is already expired on its first
    // 200ms tick: the bar mounts, rings the bell and unmounts in the same
    // breath. Marcella hit exactly that on Drive W1 core (2026-08-10) — every
    // classic core row was built with restSec 0. The data is fixed in
    // classicSegments.ts; this is the guarantee that no future 0 from any
    // source (authored rest, a Spotter mod, a saved log) can resurrect the
    // flicker. A rest of 0 means NO timer.
    //
    // The set that FINISHES a block earns its rest too. Suppressing it — and
    // clearing the running bar on the same tap — is why Marcella still had a
    // "timer issue" on core after the 0-rest fix: core is the one segment that
    // holds two movements, so her fourth tap ended the block, and at 45s rest
    // against 30s holds the bar was ALWAYS still counting when it landed — the
    // timer she was watching vanished under her (Drive core, 2026-08-12). Every
    // other block is one lift per segment at 90-150s rest, where the bar has
    // long since ended on its own before the last set, which is exactly why she
    // saw this on core and nowhere else. A logged set is owed its rest until
    // there is nothing left to do, so the only suppression left is the end of
    // the SESSION.
    const logged = !!opts?.rest && opts.rest.seconds > 0 && opts.advanceFrom != null;
    const sessionOver = next.every(segDone);
    if (logged && !sessionOver) {
      setRest({ ...opts!.rest!, key: Date.now() });
    }
    if (opts?.advanceFrom != null && segDone(next[opts.advanceFrom])) {
      const after = next.findIndex((s, i) => i > opts.advanceFrom! && !segDone(s));
      const before = next.findIndex((s) => !segDone(s));
      setOpenIdx(after !== -1 ? after : before !== -1 ? before : null);
      // Clear a dangling bar only when the block ended WITHOUT a set being
      // logged — Finish Workout, a checklist tick, the interval timer closing.
      // A logged set has just started its own bar; don't kill it.
      if (!logged || sessionOver) setRest(null);
    }
    if (next.every(segDone) && !allDoneFired.current) {
      allDoneFired.current = true;
      onAllDone();
    }
    return next;
  };

  /**
   * Put a different movement in one slot, in place.
   *
   * Two rules make this reversible, which is the whole point of the change:
   *  - the AUTHORED movement is stashed on `original` the first time only, so a
   *    member who swaps twice still gets back to Derek's plan and not to her own
   *    intermediate pick;
   *  - swapping back to that original restores its cues and PR flag and clears
   *    `original`, leaving the slot exactly as the day was written.
   * A substitution is never PR-tracked (invariant 6) — but the authored lift
   * regains its tag the moment it comes back.
   */
  const swapExercise = (exerciseName: string, newName: string, cue: string) => {
    const before = segments;
    apply((next) => {
      for (const seg of next) {
        const list =
          seg.kind === "exercises" ? seg.exercises : seg.kind === "superset" ? [seg.a, seg.b] : [];
        for (const ex of list) {
          if (ex.name !== exerciseName) continue;
          const authored = ex.original ?? { name: ex.name, cues: ex.cues, prTracked: !!ex.prTracked };
          delete ex.videoUrl; // let the demo library re-match on the new name
          // `delete`, not `= undefined`: an explicit undefined anywhere in the
          // document makes Firestore reject the entire write (see firestoreSafe).
          if (newName === authored.name) {
            ex.name = authored.name;
            ex.cues = authored.cues;
            ex.prTracked = authored.prTracked;
            delete ex.original;
          } else {
            ex.name = newName;
            ex.cues = cue ? [cue] : [];
            ex.prTracked = false;
            ex.original = authored;
          }
          for (const s of ex.sets) {
            s.weight = "";
            s.actualReps = "";
            s.completed = false;
          }
        }
      }
    });
    onSwapExercise?.(exerciseName, newName, cue, before);
  };

  const allDone = segments.every(segDone);
  const timerSeg = segments.find((s): s is IntervalSegment => s.kind === "interval");

  // A swapped-in movement looks up its OWN history, not the movement it
  // replaced — a member doing goblet squats has no business being shown her
  // back-squat weight. The lookup is by name, so this is automatic; noted
  // because the opposite would be a plausible-looking bug.
  const lastFor = (ex: SegExercise): LastSet | null => {
    const l = lookupLastSet(lastSets ?? null, ex.name);
    if (!l) return null;
    return { ...l, weight: convertTyped(l.weight, l.unit ?? "lb", weightUnit), unit: weightUnit };
  };

  // ---- voice logging ("135 for 8") — targets the next open weighted set ----

  type VoiceSlot =
    | { type: "ex"; segIdx: number; exIdx: number; setIdx: number; ex: SegExercise }
    | { type: "ss"; segIdx: number; k: "a" | "b"; r: number; ex: SegExercise };

  const nextWeightedSlot = (segIdx: number): VoiceSlot | null => {
    const seg = segments[segIdx];
    if (!seg) return null;
    if (seg.kind === "exercises") {
      for (let exIdx = 0; exIdx < seg.exercises.length; exIdx++) {
        const ex = seg.exercises[exIdx];
        if (ex.logType !== "weights") continue;
        const setIdx = ex.sets.findIndex((s) => !s.completed);
        if (setIdx >= 0) return { type: "ex", segIdx, exIdx, setIdx, ex };
      }
    }
    if (seg.kind === "superset") {
      for (let r = 0; r < seg.rounds; r++) {
        for (const k of ["a", "b"] as const) {
          if (seg[k].sets[r] && !seg[k].sets[r].completed) return { type: "ss", segIdx, k, r, ex: seg[k] };
        }
      }
    }
    return null;
  };

  const applyVoiceSet = (slot: VoiceSlot, parsed: ParsedSet) => {
    const weightVal = parsed.bodyweight ? "BW" : parsed.weight != null ? String(parsed.weight) : "";
    const repsVal = parsed.reps != null ? String(parsed.reps) : "";

    // A voice-logged set is a logged set: it must start the rest clock exactly
    // as tapping Done does. It didn't, so anyone using voice — the hands-busy
    // case the feature exists for — silently lost their rest timer and had to
    // count it themselves (reported 2026-08-04).
    //
    // Mirrors the two tap paths deliberately rather than always firing: inside a
    // superset the bell belongs at the END of the round (A+B back to back), and
    // starting a rest between A and B would break the pairing the segment is
    // built on. `restSec` falls back to 90s for weighted work, so a straight
    // exercise always gets a timer.
    const seg = segments[slot.segIdx];
    const rest =
      slot.type === "ex"
        ? slot.ex.restSec > 0
          ? { seconds: slot.ex.restSec, label: slot.ex.name }
          : undefined
        : seg?.kind === "superset" &&
            (slot.k === "a" ? seg.b.sets[slot.r]?.completed : seg.a.sets[slot.r]?.completed)
          ? {
              seconds: seg.restAfterPairSec,
              label: `${seg.title} · Set ${slot.r + 2 <= seg.rounds ? slot.r + 2 : slot.r + 1} next`,
            }
          : undefined;

    apply(
      (n) => {
        const s = n[slot.segIdx];
        const patch = { completed: true, ...(weightVal ? { weight: weightVal } : {}), ...(repsVal ? { actualReps: repsVal } : {}) };
        if (slot.type === "ex" && s.kind === "exercises") Object.assign(s.exercises[slot.exIdx].sets[slot.setIdx], patch);
        if (slot.type === "ss" && s.kind === "superset") Object.assign(s[slot.k].sets[slot.r], patch);
      },
      { advanceFrom: slot.segIdx, rest }
    );
    if (slot.ex.prTracked) onSetLogged?.(slot.ex.name, weightVal, repsVal);
    setVoiceMsg(`Logged ${slot.ex.name}: ${weightVal || "—"} × ${repsVal || "—"}${parsed.rpe ? ` @ RPE ${parsed.rpe}` : ""}`);
  };

  const startVoice = (segIdx: number) => {
    // Unlock audio HERE, not where the set is applied: the rest bar that follows
    // rings a chime, and the only real user gesture in the voice flow is this
    // tap. `onresult` fires from the speech callback, which autoplay policy does
    // not treat as a gesture — unlocking there is too late and stays silent.
    getChimes().unlock();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setVoiceMsg("Voice isn't supported on this browser. Try Chrome or Safari."); return; }
    const slot = nextWeightedSlot(segIdx);
    if (!slot) { setVoiceMsg("All sets here are already logged."); return; }
    setVoiceMsg(null);
    setVoiceState("listening");
    const rec = new SR();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    rec.onresult = async (e: any) => {
      const transcript = e.results?.[0]?.[0]?.transcript ?? "";
      setVoiceState("parsing");
      try {
        const res = await fetch("/api/parse-set", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transcript, exercise: slot.ex.name, unit: weightUnit }),
        });
        const data = await res.json();
        if (data.set) applyVoiceSet(slot, data.set as ParsedSet);
        else setVoiceMsg(`Didn't catch that. Heard "${transcript}". Try "135 for 8".`);
      } catch {
        setVoiceMsg("Couldn't parse that one. Try again.");
      } finally {
        setVoiceState("idle");
      }
    };
    rec.onerror = () => { setVoiceState("idle"); setVoiceMsg("Mic didn't catch anything. Tap and try again."); };
    rec.onend = () => setVoiceState((s) => (s === "listening" ? "idle" : s));
    rec.start();
  };

  // Voice is a secondary way to log, so it is a small link under the set rows,
  // never the biggest button on the card (UI rule 4; it sat above the rows in
  // S11/S16 and out-weighed the lbs/reps boxes). Its feedback is ephemeral: the
  // set row itself shows what was logged, and the note clears on its own (UI
  // rule 5 — no lime transcript left sitting on the card).
  const voiceLink = (segIdx: number) => (
    <button
      onClick={() => startVoice(segIdx)}
      disabled={voiceState !== "idle"}
      className="text-xs"
      style={{ color: "var(--sfy-green-deep)", opacity: 0.72, textDecoration: "underline" }}
    >
      {voiceState === "listening" ? 'Listening… say "135 for 8"' : voiceState === "parsing" ? "Logging…" : "Log by voice"}
    </button>
  );
  const voiceNote = voiceMsg ? (
    <p className="text-xs mt-1.5" style={{ opacity: 0.7, flexBasis: "100%" }} role="status">{voiceMsg}</p>
  ) : null;

  const finishWorkout = () => {
    getChimes().unlock();
    apply((n) => {
      for (const s of n) {
        if (s.kind === "checklist") s.items.forEach((it) => (it.done = true));
        if (s.kind === "exercises") s.exercises.forEach((e) => e.sets.forEach((x) => (x.completed = true)));
        if (s.kind === "superset") [s.a, s.b].forEach((e) => e.sets.forEach((x) => (x.completed = true)));
        if (s.kind === "interval") s.completed = true;
      }
    });
    setOpenIdx(null);
    setRest(null); // nothing left to rest for
  };

  return (
    <div>
      <div className="space-y-3">
        {segments.map((seg, i) => {
          const open = openIdx === i;
          const headerTitle =
            seg.kind === "interval" ? `Intervals (${seg.totalDurationMin} min)` :
            seg.kind === "superset" ? seg.title :
            `${seg.title}${"durationMin" in seg && seg.durationMin ? ` (${seg.durationMin} min)` : ""}`;
          // A one-lift card (the classic strength/power card) reads: title, the
          // target once ("3 sets × 4 per side"), then a quiet meta row with the
          // video, PR and the role. The role used to sit under the title and the
          // target was restamped on every set row instead.
          const lift = seg.kind === "exercises" && seg.exercises.length === 1 && seg.exercises[0].logType === "weights" ? seg.exercises[0] : null;
          const liftTarget = lift ? targetLine(lift.sets) : null;
          const headerSub =
            seg.kind === "superset" ? seg.subtitle :
            seg.kind === "exercises" && liftTarget?.line ? liftTarget.line :
            seg.kind === "exercises" && seg.subtitle && !seg.subtitle.endsWith("min") ? seg.subtitle : "";
          return (
            <div
              key={seg.id}
              className={open ? "card-light" : "card"}
              style={{ cursor: "pointer", transition: "all 200ms" }}
              onClick={() => setOpenIdx(open ? null : i)}
            >
              {/* header row: dot · title · chevron */}
              <div className="flex items-center gap-3">
                <StatusDot seg={seg} />
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold" style={{ lineHeight: 1.25 }}>{headerTitle}</div>
                  {headerSub && <div className="text-xs opacity-55 truncate">{headerSub}</div>}
                </div>
                <span
                  className="opacity-40"
                  style={{ transform: open ? "rotate(90deg)" : "none", transition: "transform 150ms", fontSize: 18 }}
                >
                  ›
                </span>
              </div>

              {/* body */}
              {open && (
                <div className="mt-4" onClick={(e) => e.stopPropagation()}>
                  {seg.kind === "checklist" && (
                    <>
                      <div className="space-y-2">
                        {seg.items.map((item, j) => {
                          const toggle = () => {
                            getChimes().unlock();
                            apply((n) => {
                              const s = n[i];
                              if (s.kind === "checklist") s.items[j].done = !s.items[j].done;
                            }, { advanceFrom: i });
                          };
                          return (
                            <div
                              key={j}
                              className="flex items-start gap-3 w-full p-2 rounded-lg"
                              style={{ background: item.done ? "rgba(167,244,50,0.10)" : "rgba(10,51,32,0.05)" }}
                            >
                              <button
                                onClick={toggle}
                                aria-label={item.done ? "Mark not done" : "Mark done"}
                                style={{
                                  width: 44, height: 44, flexShrink: 0,
                                  background: "none", border: 0, padding: 0, cursor: "pointer",
                                  display: "flex", alignItems: "center", justifyContent: "center",
                                }}
                              >
                                <span
                                  aria-hidden
                                  style={{
                                    width: 20, height: 20, borderRadius: 6,
                                    border: "2px solid", borderColor: item.done ? "var(--sfy-lime)" : "rgba(10,51,32,0.35)",
                                    background: item.done ? "var(--sfy-lime)" : "transparent",
                                    color: "#0A2413", fontSize: 13, fontWeight: 900,
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                  }}
                                >
                                  {item.done ? "✓" : ""}
                                </span>
                              </button>
                              {item.videoUrl ? (
                                // Mobility sections: the label opens its clip (the
                                // square still toggles done) — same chip-button
                                // treatment as exercise names.
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <button
                                    onClick={() => setDemo({ name: seg.id === "warmup" ? warmupItemLabel(item.label) : item.label, src: item.videoUrl!, cues: [] })}
                                    className="text-sm text-left"
                                    style={{
                                      color: "var(--sfy-green-deep)",
                                      background: "rgba(10,51,32,0.07)",
                                      border: "1px solid rgba(10,51,32,0.28)",
                                      borderRadius: 8,
                                      padding: "2px 8px",
                                      fontWeight: 600,
                                      opacity: item.done ? 0.6 : 1,
                                    }}
                                  >
                                    {seg.id === "warmup" ? warmupItemLabel(item.label) : item.label}{" "}
                                    <span aria-hidden style={{ fontSize: "0.72em", verticalAlign: "middle", opacity: 0.75 }}>▶</span>
                                  </button>
                                  {item.note && <ItemNote text={item.note} dim={item.done} />}
                                </div>
                              ) : (
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <button onClick={toggle} className="text-sm text-left" style={{ opacity: item.done ? 0.55 : 0.9 }}>
                                    {/* Warmup rows only: the stored label is the done-state key
                                        and stays as built. The cooldown keeps its own template. */}
                                    {seg.id === "warmup" ? warmupItemLabel(item.label) : item.label}
                                  </button>
                                  {item.note && <ItemNote text={item.note} dim={item.done} />}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      {taskExtra && (
                        <TaskExtra
                          render={taskExtra}
                          segId={seg.id}
                          markDone={() =>
                            apply((n) => {
                              const s = n[i];
                              if (s.kind === "checklist") s.items.forEach((it) => (it.done = true));
                            })
                          }
                        />
                      )}
                      <button
                        className="btn-ghost w-full mt-3 text-sm"
                        onClick={() =>
                          apply((n) => {
                            const s = n[i];
                            if (s.kind === "checklist") s.items.forEach((it) => (it.done = true));
                          }, { advanceFrom: i })
                        }
                      >
                        Mark all done
                      </button>
                    </>
                  )}

                  {seg.kind === "exercises" && (
                    <div className="space-y-4">
                      {/* Core-style card (several check-type movements, no load
                          to decide): one shared cue toggle, exactly like the
                          superset below it. See GroupCues. */}
                      {groupedCues(seg.exercises) && <GroupCues exercises={seg.exercises} />}
                      {seg.exercises.map((ex, exIdx) => {
                        // Check-type single entry titled like the card (classic
                        // Core): repeating "Core" + hiding the moves behind a
                        // "Cues" toggle read as broken. Show the movement list
                        // inline instead and skip the redundant name row.
                        const redundantName =
                          seg.exercises.length === 1 &&
                          ex.logType === "check" &&
                          ex.name.toLowerCase().startsWith(seg.title.toLowerCase());
                        const target = targetLine(ex.sets);
                        const isLift = ex === lift;
                        const last = ex.logType === "weights" ? lastFor(ex) : null;
                        const lastLine = isLift ? lastTimeLine(last) : "";
                        const swap = !redundantName && (
                          <SwapPanel
                            ex={ex}
                            roleHint={seg.title}
                            declined={declined}
                            spotterBusy={spotterBusy}
                            onSwap={onSwapExercise ? swapExercise : undefined}
                            onAskSpotter={onAskSpotter}
                            onDemo={setDemo}
                          />
                        );
                        return (
                        <div key={exIdx}>
                          {!redundantName && (
                            // Meta row: Watch video + PR, and on its right the
                            // role (a one-lift card, whose target is under the
                            // title) or this movement's target (a multi-movement
                            // card, said once here rather than on every set).
                            <div className="flex items-baseline justify-between mb-1">
                              <ExName
                                ex={ex}
                                hideName={watchChipHidesName(ex.name, seg.title, seg.exercises.length)}
                                onDemo={setDemo}
                                className="font-bold text-sm"
                                style={{ minWidth: 0, lineHeight: 1.25, overflowWrap: "anywhere" }}
                              />
                              <span className="text-xs opacity-55 whitespace-nowrap ml-2">
                                {isLift ? seg.subtitle : target.perRow ? "" : ex.sets[0]?.repsLabel}
                              </span>
                            </div>
                          )}
                          {redundantName ? (
                            ex.cues.length > 0 && (
                              <p className="text-sm mb-2" style={{ opacity: 0.75, lineHeight: 1.45 }}>{ex.cues.join(" · ")}</p>
                            )
                          ) : (
                            !groupedCues(seg.exercises) && <CueToggle ex={ex} />
                          )}
                          {/* Invariant 22: a read-only reference above the rows,
                              never a value in the boxes. */}
                          {lastLine && (
                            <div className="mb-2">
                              <div className="text-xs" style={{ opacity: 0.6 }}>{lastLine}</div>
                              <div className="text-xs" style={{ opacity: 0.45, marginTop: 1 }}>Your reference, not a target.</div>
                            </div>
                          )}
                          {ex.logType === "weights" ? (
                            // Weighted lift: set number · lbs · reps · Done.
                            <div className="space-y-2">
                              {ex.sets.map((set, setIdx) => (
                                <LogRow
                                  key={setIdx}
                                  set={set}
                                  setNumber={setIdx + 1}
                                  rowLabel={target.perRow ? set.repsLabel : undefined}
                                  showWeight
                                  unit={weightUnit}
                                  // The one-lift card says "Last time" on its own
                                  // line, so its boxes just say lbs / reps.
                                  last={lastLine ? null : last}
                                  onPatch={(patch) => {
                                    getChimes().unlock();
                                    const after = apply((n) => {
                                      const s = n[i];
                                      if (s.kind === "exercises") Object.assign(s.exercises[exIdx].sets[setIdx], patch);
                                    }, {
                                      advanceFrom: i,
                                      persist: patch.completed !== undefined,
                                      rest: patch.completed && ex.restSec > 0 ? { seconds: ex.restSec, label: ex.name } : undefined,
                                    });
                                    // PR checks only on DESIGNATED lifts (authored
                                    // prTracked flag) — accessories stay out so PRs
                                    // mean going heaviest where it counts.
                                    if (patch.completed && ex.prTracked) onSetLogged?.(ex.name, set.weight, set.actualReps);
                                    if (patch.completed === false && set.completed && ex.prTracked) onSetUnlogged?.(ex.name, set.weight, set.actualReps, after);
                                  }}
                                  onBlurPersist={() => onPersist(segments)}
                                />
                              ))}
                            </div>
                          ) : (
                            // Core / bodyweight / timed: one tap per set. The
                            // target is printed on each box only when the sets
                            // differ, or when no name row above already says it.
                            <div className="flex gap-2">
                              {ex.sets.map((set, setIdx) => (
                                <button
                                  key={setIdx}
                                  onClick={() => {
                                    getChimes().unlock();
                                    apply((n) => {
                                      const s = n[i];
                                      if (s.kind === "exercises") s.exercises[exIdx].sets[setIdx].completed = !set.completed;
                                    }, {
                                      advanceFrom: i,
                                      rest: !set.completed ? { seconds: ex.restSec, label: ex.name } : undefined,
                                    });
                                  }}
                                  className="flex-1 py-2.5 rounded-xl font-bold text-sm leading-tight"
                                  style={{
                                    background: set.completed ? "rgba(167,244,50,0.2)" : "rgba(10,51,32,0.05)",
                                    border: "1.5px solid",
                                    borderColor: set.completed ? "var(--sfy-lime)" : "rgba(10,51,32,0.2)",
                                    color: set.completed ? "var(--sfy-green-deep)" : "inherit",
                                  }}
                                >
                                  <div>Set {setIdx + 1} {set.completed ? "✓" : ""}</div>
                                  {set.repsLabel && (redundantName || target.perRow) && (
                                    <div className="text-xs font-semibold opacity-65 mt-0.5">{set.repsLabel}</div>
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                          {/* Small links under the rows: logging is the job. */}
                          {isLift ? (
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3">
                              {voiceLink(i)}
                              {swap}
                              {voiceNote}
                            </div>
                          ) : (
                            swap && <div className="flex flex-wrap mt-2">{swap}</div>
                          )}
                        </div>
                        );
                      })}
                      {!lift && seg.exercises.some((e) => e.logType === "weights") && (
                        <div className="flex flex-wrap items-center">
                          {voiceLink(i)}
                          {voiceNote}
                        </div>
                      )}
                    </div>
                  )}

                  {seg.kind === "superset" && (
                    <>
                      <GroupCues exercises={[seg.a, seg.b]} />
                      <div className="space-y-4">
                        {Array.from({ length: seg.rounds }, (_, r) => {
                          const aSet = seg.a.sets[r];
                          const bSet = seg.b.sets[r];
                          const roundDone = !!aSet?.completed && !!bSet?.completed;
                          return (
                            <div
                              key={r}
                              className="p-3 rounded-xl"
                              style={{
                                background: roundDone ? "rgba(167,244,50,0.08)" : "rgba(10,51,32,0.04)",
                                border: "1px solid",
                                borderColor: roundDone ? "rgba(167,244,50,0.4)" : "rgba(10,51,32,0.12)",
                              }}
                            >
                              <div className="text-xs font-black mb-2" style={{ letterSpacing: "0.08em", opacity: 0.6 }}>
                                SET {r + 1}{roundDone ? "  ✓" : ""}
                              </div>
                              <div className="space-y-2">
                                {(["a", "b"] as const).map((k) => {
                                  const ex = seg[k];
                                  const set = ex.sets[r];
                                  if (!set) return null;
                                  return (
                                    <LogRow
                                      key={k}
                                      nameNode={
                                        <ExName ex={ex} onDemo={setDemo} className="text-sm font-semibold" style={{ minWidth: 0, lineHeight: 1.25, overflowWrap: "anywhere" }} />
                                      }
                                      set={set}
                                      // Each movement's target once, on Set 1;
                                      // every round when the rounds differ.
                                      rowLabel={r === 0 || targetLine(ex.sets).perRow ? set.repsLabel : undefined}
                                      showWeight
                                      unit={weightUnit}
                                      last={lastFor(ex)}
                                      onPatch={(patch) => {
                                        getChimes().unlock();
                                        const after = apply((n) => {
                                          const s = n[i];
                                          if (s.kind === "superset") Object.assign(s[k].sets[r], patch);
                                        }, {
                                          advanceFrom: i,
                                          persist: patch.completed !== undefined,
                                          // Bell-timed rest when this tap completes the ROUND (both rows logged).
                                          rest:
                                            patch.completed &&
                                            (k === "a" ? seg.b.sets[r]?.completed : seg.a.sets[r]?.completed)
                                              ? { seconds: seg.restAfterPairSec, label: `${seg.title} · Set ${r + 2 <= seg.rounds ? r + 2 : r + 1} next` }
                                              : undefined,
                                        });
                                        if (patch.completed && ex.prTracked) onSetLogged?.(ex.name, set.weight, set.actualReps);
                                        if (patch.completed === false && set.completed && ex.prTracked) onSetUnlogged?.(ex.name, set.weight, set.actualReps, after);
                                      }}
                                      onBlurPersist={() => onPersist(segments)}
                                    />
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap items-center mt-3">
                        {voiceLink(i)}
                        {voiceNote}
                      </div>
                    </>
                  )}

                  {seg.kind === "interval" && (
                    <>
                      <div className="font-bold mb-2">{seg.title}</div>
                      {/* protocol chips, old-app style */}
                      <div className="flex flex-wrap gap-2 mb-3">
                        {(() => {
                          const work = seg.phases.find((p) => p.kind !== "rest");
                          const rst = seg.phases.find((p) => p.kind === "rest");
                          const chips = seg.continuous
                            ? [`${seg.totalDurationMin} min continuous`]
                            : [
                                `${Math.max(...seg.phases.map((p) => p.totalRounds))} rounds`,
                                work ? `${fmtRest(work.durationSec)} work` : "",
                                rst ? `${fmtRest(rst.durationSec)} rest` : "",
                              ].filter(Boolean);
                          return chips.map((c) => (
                            <span
                              key={c}
                              className="text-xs font-bold px-3 py-1.5 rounded-full"
                              style={{ background: "rgba(255,139,107,0.18)", color: "#C2410C" }}
                            >
                              {c}
                            </span>
                          ));
                        })()}
                      </div>
                      {/* WORK / REST boxes */}
                      <div className="space-y-2 mb-4">
                        <div className="p-3 rounded-xl" style={{ background: "rgba(255,139,107,0.10)" }}>
                          <div className="text-xs font-black mb-0.5" style={{ color: "#C2410C", letterSpacing: "0.06em" }}>WORK</div>
                          <div className="text-sm">{seg.phases[0]?.intensity}</div>
                          {seg.phases[0]?.hrTarget && <div className="text-xs opacity-55 mt-0.5">{seg.phases[0].hrTarget}</div>}
                        </div>
                        {!seg.continuous && seg.phases.find((p) => p.kind === "rest") && (
                          <div className="p-3 rounded-xl" style={{ background: "rgba(167,244,50,0.10)" }}>
                            <div className="text-xs font-black mb-0.5" style={{ color: "var(--sfy-green-deep)", letterSpacing: "0.06em" }}>REST</div>
                            <div className="text-sm">{seg.phases.find((p) => p.kind === "rest")!.intensity}</div>
                          </div>
                        )}
                      </div>
                      {seg.completed ? (
                        <div className="font-bold text-sm" style={{ color: "var(--sfy-green-deep)" }}>✓ Intervals complete</div>
                      ) : (
                        <button className="btn-primary w-full" style={{ fontSize: 16 }} onClick={() => setTimerOpen(true)}>
                          Start Intervals
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Finish workout — old-app style closer */}
      {allDone ? (
        <>
          {sessionOne && sessionOneCtaLabel && onSessionOneCta ? (
            <SessionOneWin
              sets={sessionTally.sets}
              movements={sessionTally.lifts}
              ctaLabel={sessionOneCtaLabel}
              onCta={onSessionOneCta}
            />
          ) : (
            <div className="card mt-5 text-center" style={{ borderColor: "var(--sfy-lime)", borderWidth: 1.5 }}>
              <div className="font-extrabold text-lg" style={{ color: "var(--sfy-lime)" }}>Session complete</div>
              {/* Later sessions stay a receipt. Session one has its own beat above. */}
              <div className="font-extrabold mt-1" style={{ fontSize: "1.35rem" }}>
                {sessionTally.sets} {sessionTally.sets === 1 ? "set" : "sets"} logged
                {sessionTally.lifts > 0 && ` · ${sessionTally.lifts} ${sessionTally.lifts === 1 ? "movement" : "movements"}`}
              </div>
              <div className="text-sm opacity-70 mt-1">That&apos;s today done. Your coach picks it up from here.</div>
            </div>
          )}
          {afterComplete ? <div className="mt-4">{afterComplete}</div> : null}
        </>
      ) : (
        <button
          onClick={finishWorkout}
          className="w-full mt-5 py-4 rounded-2xl font-bold text-base"
          style={{ background: "var(--sfy-green-deep)", color: "#fff" }}
        >
          Finish Workout
        </button>
      )}

      {/* auto rest timer (bell-cued) — floats above the tab bar */}
      {rest && !timerOpen && (
        <RestTimer key={rest.key} seconds={rest.seconds} label={rest.label} onFinish={() => setRest(null)} />
      )}

      {/* demo clip player — cues overlay as subtitles */}
      {demo && <DemoPlayer name={demo.name} src={demo.src} cues={demo.cues} onClose={() => setDemo(null)} />}

      {/* fullscreen interval timer */}
      {timerOpen && timerSeg && (
        <IntervalTimer
          title={timerSeg.title}
          phases={timerSeg.phases}
          continuous={timerSeg.continuous}
          cues={timerSeg.cues}
          onClose={(completed) => {
            setTimerOpen(false);
            if (completed)
              apply((n) => {
                const s = n.find((x) => x.kind === "interval");
                if (s && s.kind === "interval") s.completed = true;
              }, { advanceFrom: segments.findIndex((x) => x.kind === "interval") });
          }}
        />
      )}
    </div>
  );
}
