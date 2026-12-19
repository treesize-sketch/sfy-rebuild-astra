"use client";

// ScoringInputsCard — birth year, sex and bodyweight, for comparing results to
// published age-and-sex standards.
//
// Self-contained so it can be dropped into Settings with one line and removed
// with one line. All the rules live in scoringProfile.ts; this is only the form.
//
// THE TONE IS THE DESIGN. This audience is plant-based, 40+, and several of them
// chose this product specifically because it doesn't ask them to weigh and count
// things. So: every field is optional and says so, the explanation of why we're
// asking comes before the inputs rather than after, "prefer not to say" is a
// first-class answer with a real consequence stated plainly, and nothing here is
// ever presented as unlocking the app. It unlocks one comparison. That's all.

import { useEffect, useState } from "react";
import {
  resolveScoringProfile,
  WHY_WE_ASK,
  SEX_DECLINED_NOTE,
  type SexAnswer,
} from "@/lib/scoringProfile";
import { bodyweightLbFromInput, formatBodyweightInput, unitShort, type WeightUnit } from "@/lib/weightUnits";

interface Props {
  birthYear?: number;
  sex?: SexAnswer;
  /** POUNDS, as stored. Shown and typed in `unit`. */
  weight?: number;
  /** The member's unit. The field reads and writes in it; the profile keeps pounds. */
  unit?: WeightUnit;
  onSave: (patch: { birthYear?: number; sex?: SexAnswer; weight?: number }) => Promise<void>;
  /** Settings keeps the titled card. After session one, the parent owns the headline. */
  bare?: boolean;
}

const SEX_OPTIONS: { key: SexAnswer; label: string }[] = [
  { key: "female", label: "Women's charts" },
  { key: "male", label: "Men's charts" },
  { key: "prefer_not_to_say", label: "Skip this" },
];

export default function ScoringInputsCard({ birthYear, sex, weight, unit = "lb", onSave, bare }: Props) {
  // Bodyweight is stored in pounds whatever the member's unit; the field shows it in hers.
  // Pounds show exactly as stored (as before units); kilograms to one decimal.
  const shownWeight = (lb?: number) => formatBodyweightInput(lb, unit);
  const [yearText, setYearText] = useState(birthYear ? String(birthYear) : "");
  const [weightText, setWeightText] = useState(shownWeight(weight));
  // Separate flags: the text fields may show a busy state without that busy
  // state being able to swallow a tap on the chart buttons (see pickSex).
  const [saving, setSaving] = useState(false);
  const [savingSex, setSavingSex] = useState(false);
  const [saved, setSaved] = useState(false);

  // Keep the fields in step if the profile loads or changes underneath us.
  useEffect(() => {
    setYearText(birthYear ? String(birthYear) : "");
  }, [birthYear]);
  useEffect(() => {
    setWeightText(shownWeight(weight));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weight, unit]);

  const resolved = resolveScoringProfile({ birthYear, sex, weight });

  const flash = () => {
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  };

  const commitYear = async () => {
    const t = yearText.trim();
    const n = t === "" ? undefined : Number(t);
    if (t !== "" && (!isFinite(n as number) || String(Math.round(n as number)).length !== 4)) return;
    if (n === birthYear) return;
    setSaving(true);
    try {
      await onSave({ birthYear: n === undefined ? undefined : Math.round(n as number) });
      flash();
    } finally {
      setSaving(false);
    }
  };

  const commitWeight = async () => {
    const t = weightText.trim();
    // Untouched (or re-typed to the same shown value): no write, so a round
    // trip through kilograms never nudges the stored pounds.
    if (t === shownWeight(weight)) return;
    const lb = bodyweightLbFromInput(t, unit);
    if (lb === null) return;
    setSaving(true);
    try {
      await onSave({ weight: lb });
      flash();
    } finally {
      setSaving(false);
    }
  };

  // NEVER gated on `saving`, and the buttons are never disabled by it. Filling
  // this card top-to-bottom means typing the birth year and then immediately
  // tapping a chart — which fires the year field's onBlur commit and this click
  // in the same instant. While `saving` blocked the pick, that first tap was
  // swallowed silently, so the member set the one field that decides whether
  // they get any percentile at all and nothing happened (found in beta,
  // 2026-08-04). The two writes patch different keys and Firestore merges them,
  // so letting them overlap is safe; dropping one is not.
  const pickSex = async (key: SexAnswer) => {
    if (key === sex) return;
    setSavingSex(true);
    try {
      await onSave({ sex: key });
      flash();
    } finally {
      setSavingSex(false);
    }
  };

  const inputStyle: React.CSSProperties = {
    border: "1.5px solid rgba(10,51,32,0.18)",
    background: "rgba(10,51,32,0.03)",
    borderRadius: 12,
    padding: "10px 12px",
    width: "100%",
    fontSize: 15,
  };

  const fields = (
    <>
      <div className="space-y-3">
        <div>
          <label htmlFor="sfy-birth-year" className="text-xs font-bold" style={{ opacity: 0.7 }}>
            Birth year <span style={{ fontWeight: 400, opacity: 0.7 }}>(optional)</span>
          </label>
          <input
            id="sfy-birth-year"
            inputMode="numeric"
            placeholder="1974"
            value={yearText}
            onChange={(e) => setYearText(e.target.value.replace(/[^\d]/g, "").slice(0, 4))}
            onBlur={commitYear}
            disabled={saving}
            style={{ ...inputStyle, marginTop: 4 }}
          />
        </div>

        <div>
          <div className="text-xs font-bold mb-1" style={{ opacity: 0.7 }}>
            Which charts <span style={{ fontWeight: 400, opacity: 0.7 }}>(optional)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {SEX_OPTIONS.map((o) => {
              const active = o.key === sex;
              return (
                <button
                  key={o.key}
                  onClick={() => pickSex(o.key)}
                  aria-pressed={active}
                  className="text-sm px-3 py-2 rounded-full"
                  style={{
                    border: "1.5px solid",
                    borderColor: active ? "var(--sfy-lime)" : "rgba(10,51,32,0.18)",
                    background: active ? "rgba(167,244,50,0.12)" : "rgba(10,51,32,0.03)",
                    fontWeight: 600,
                  }}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
          {resolved.declinedSex && (
            <p className="text-xs mt-2" style={{ opacity: 0.7, lineHeight: 1.45 }}>
              {SEX_DECLINED_NOTE}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="sfy-bodyweight" className="text-xs font-bold" style={{ opacity: 0.7 }}>
            Bodyweight, {unitShort(unit)} <span style={{ fontWeight: 400, opacity: 0.7 }}>(optional)</span>
          </label>
          <input
            id="sfy-bodyweight"
            inputMode="decimal"
            placeholder={unit === "kg" ? "80" : "175"}
            value={weightText}
            onChange={(e) => setWeightText(e.target.value.replace(/[^\d.]/g, "").slice(0, 6))}
            onBlur={commitWeight}
            disabled={saving}
            style={{ ...inputStyle, marginTop: 4 }}
          />
          <p className="text-xs mt-1" style={{ opacity: 0.6, lineHeight: 1.4 }}>
            Only used to put the big lifts on the strength charts, which are ratios of weight lifted to
            bodyweight. No graphs, no goal weight, nothing to hit.
          </p>
        </div>
      </div>

      {/* Lime, not --sfy-green-deep (#072e1c): that is the exact colour the page
          background gradient ends on, so the only confirmation this card gave
          was invisible on every screen it renders on. */}
      {(saved || savingSex) && (
        <p className="text-xs mt-3" style={{ color: "var(--sfy-lime)", fontWeight: 700 }}>
          {savingSex ? "Saving…" : "Saved ✓"}
        </p>
      )}
    </>
  );

  if (bare) return <div>{fields}</div>;

  return (
    <div className="card mb-6">
      <h2 className="font-bold mb-1">Your numbers</h2>
      <p className="text-sm mb-3" style={{ opacity: 0.75, lineHeight: 1.45 }}>
        {WHY_WE_ASK}
      </p>
      {fields}
    </div>
  );
}
