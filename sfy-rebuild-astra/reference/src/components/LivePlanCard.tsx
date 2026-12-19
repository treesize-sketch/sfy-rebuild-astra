// The plan card on the six questions. It shows only the lines already
// answered. No button: the question under it is the only action.

import { PLAN_CARD_TITLE, planAnswerChips, type PlanChipInput } from "@/lib/planCard";

export default function LivePlanCard({ known }: { known: PlanChipInput }) {
  const lines = planAnswerChips(known);
  return (
    <section
      aria-label={PLAN_CARD_TITLE}
      data-plan-card="live"
      data-plan-lines={lines.length}
      className="mb-5 rounded-xl px-4 py-3"
      style={{
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.10)",
      }}
    >
      <div className="text-xs font-bold" style={{ color: "var(--sfy-gold)" }}>
        {PLAN_CARD_TITLE}
      </div>
      {lines.length > 0 && (
        <ul className="space-y-1" style={{ listStyle: "none", margin: "8px 0 0", padding: 0 }}>
          {lines.map((line) => (
            <li key={line.key} data-plan-line={line.key} className="text-sm font-bold" style={{ lineHeight: 1.35 }}>
              {line.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
