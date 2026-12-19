"use client";

// The 22-week fill map on Home. Complete / in progress / ahead / open.
// Open is a past week with nothing logged: muted, never red.

import type { MapWeekStatus, ProgramMapModel } from "@/lib/programMap";

const STATUS_LABEL: Record<MapWeekStatus, string> = {
  complete: "complete",
  in_progress: "in progress",
  upcoming: "ahead",
  open: "open",
};

function cellStyle(status: MapWeekStatus): { background: string; color: string; border: string } {
  if (status === "complete") {
    return {
      background: "var(--sfy-lime)",
      color: "var(--sfy-lime-deep)",
      border: "1px solid var(--sfy-lime)",
    };
  }
  if (status === "in_progress") {
    return {
      background: "rgba(167,244,50,0.22)",
      color: "var(--sfy-lime)",
      border: "1.5px solid var(--sfy-lime)",
    };
  }
  if (status === "open") {
    return {
      background: "rgba(255,255,255,0.03)",
      color: "rgba(255,255,255,0.4)",
      border: "1px solid rgba(255,255,255,0.06)",
    };
  }
  return {
    background: "rgba(255,255,255,0.08)",
    color: "rgba(255,255,255,0.55)",
    border: "1px solid rgba(255,255,255,0.14)",
  };
}

function Swatch({ status }: { status: MapWeekStatus }) {
  const s = cellStyle(status);
  return (
    <span
      aria-hidden
      style={{
        width: 10,
        height: 10,
        borderRadius: 3,
        background: s.background,
        border: s.border,
        display: "inline-block",
        flexShrink: 0,
      }}
    />
  );
}

export default function ProgramMap({ model }: { model: ProgramMapModel }) {
  return (
    <section className="card mb-4" aria-label="22-week map" data-program-map="">
      <span className="section-label" style={{ marginBottom: 2 }}>22-week map</span>
      <p className="text-sm font-bold" style={{ lineHeight: 1.35 }}>{model.line}</p>
      <div className="mt-3" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {model.rows.map((row) => (
          <div key={row.key} className="flex items-center" style={{ gap: 8 }}>
            <span className="text-xs font-bold" style={{ width: 58, flexShrink: 0, opacity: 0.72 }}>
              {row.label}
            </span>
            <div className="flex" style={{ gap: 6 }}>
              {row.weeks.map((w) => {
                const s = cellStyle(w.status);
                const flex = w.blockKey === "flex";
                return (
                  <div
                    key={w.absWeek}
                    data-week={w.absWeek}
                    data-status={w.status}
                    data-current={w.absWeek === model.currentWeek ? "true" : "false"}
                    aria-label={flex ? `Week ${w.absWeek}, flex week, ${STATUS_LABEL[w.status]}` : `Week ${w.absWeek}, ${STATUS_LABEL[w.status]}`}
                    className="flex items-center justify-center"
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 8,
                      fontSize: 11,
                      fontWeight: 800,
                      flexShrink: 0,
                      background: s.background,
                      color: s.color,
                      border: s.border,
                    }}
                  >
                    {w.absWeek}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap mt-3 text-xs" style={{ gap: "8px 12px", opacity: 0.75 }}>
        <span className="inline-flex items-center" style={{ gap: 6 }}><Swatch status="complete" /> Complete</span>
        <span className="inline-flex items-center" style={{ gap: 6 }}><Swatch status="in_progress" /> In progress</span>
        <span className="inline-flex items-center" style={{ gap: 6 }}><Swatch status="upcoming" /> Ahead</span>
        <span className="inline-flex items-center" style={{ gap: 6 }}><Swatch status="open" /> Open</span>
      </div>
    </section>
  );
}
