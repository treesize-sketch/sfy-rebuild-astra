"use client";

// Daily Five checklist card. Items come from the page (unchanged). The streak
// line only celebrates a live run. A zero stays warm and does not mention a gap.

import Icon, { type IconName } from "@/components/Icon";
import { dailyFiveStreakCopy } from "@/lib/streakVoice";

const CHECK_ICON: Record<string, { icon: IconName; tint: string; ink: string }> = {
  log: { icon: "note", tint: "rgba(79,209,224,0.18)", ink: "#4fd1e0" },
  salad: { icon: "bowl", tint: "rgba(167,244,50,0.18)", ink: "#a7f432" },
  beans: { icon: "bean", tint: "rgba(255,216,74,0.18)", ink: "#ffd84a" },
  plants: { icon: "apple", tint: "rgba(255,122,122,0.18)", ink: "#ff7a7a" },
  protein: { icon: "strength", tint: "rgba(167,139,250,0.18)", ink: "#a78bfa" },
  half: { icon: "plate", tint: "rgba(52,199,159,0.18)", ink: "#34c79f" },
  walk: { icon: "walk", tint: "rgba(52,199,159,0.18)", ink: "#34c79f" },
};

export default function DailyFiveCard({
  items,
  streak,
  isChecked,
  onToggle,
  autoLog,
}: {
  items: { key: string; label: string }[];
  /** Null while the streak is still loading. */
  streak: number | null;
  isChecked: (key: string) => boolean;
  onToggle: (key: string) => void;
  /** The "notice what you ate" tile was ticked by a logged meal. */
  autoLog: boolean;
}) {
  const doneCount = items.filter((i) => isChecked(i.key)).length;
  const allDone = items.length > 0 && doneCount === items.length;
  const copy = dailyFiveStreakCopy(streak, allDone);

  return (
    <div className="card mt-5" style={{ border: "1.5px solid var(--sfy-border)" }} data-daily-five="">
      <span className="section-label" style={{ marginBottom: 2 }}>The daily five</span>
      <div className="mb-4">
        <div className="text-2xl font-extrabold">
          {doneCount} of {items.length} today
        </div>
        {copy.badge && (
          <span
            className="text-sm font-bold inline-flex items-center gap-1.5"
            data-streak-badge=""
            style={{
              marginTop: 8,
              padding: "5px 11px",
              borderRadius: 999,
              maxWidth: "100%",
              background: "rgba(255,216,74,0.14)",
              border: "1px solid var(--sfy-gold)",
              color: "var(--sfy-gold)",
            }}
          >
            <Icon name="flame" size={15} />
            {copy.badge}
          </span>
        )}
      </div>
      {copy.note && (
        <p
          className="text-sm mb-4"
          data-streak-note=""
          style={{
            color: allDone ? "var(--sfy-lime)" : "rgba(255,255,255,0.72)",
            fontWeight: allDone ? 700 : 600,
          }}
        >
          {copy.note}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        {items.map((item) => {
          const done = isChecked(item.key);
          const auto = item.key === "log" && autoLog;
          const st =
            CHECK_ICON[item.key] ??
            ({ icon: "sprout", tint: "rgba(167,244,50,0.18)", ink: "#a7f432" } as const);
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                if (!auto) onToggle(item.key);
              }}
              className="text-left p-3 rounded-xl transition-all"
              style={{
                cursor: auto ? "default" : "pointer",
                background: done ? "rgba(167,244,50,0.12)" : "rgba(255,255,255,0.05)",
                border: "1.5px solid",
                borderColor: done ? "var(--sfy-lime)" : "rgba(255,255,255,0.1)",
              }}
            >
              <div className="flex items-start justify-between mb-2">
                <span className="icon-chip" style={{ background: st.tint, width: 42, height: 42, color: st.ink }}>
                  <Icon name={st.icon} size={21} />
                </span>
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: "50%",
                    border: "2px solid",
                    borderColor: done ? "var(--sfy-lime)" : "rgba(255,255,255,0.3)",
                    background: done ? "var(--sfy-lime)" : "transparent",
                    color: "#0b1f10",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 14,
                    fontWeight: 800,
                    flexShrink: 0,
                  }}
                >
                  {done ? "✓" : ""}
                </span>
              </div>
              <div className="text-sm font-bold" style={{ lineHeight: 1.25, opacity: done ? 0.6 : 1 }}>
                {item.label}
                {auto && <span className="text-xs ml-1" style={{ color: "var(--sfy-lime)" }}>auto</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
