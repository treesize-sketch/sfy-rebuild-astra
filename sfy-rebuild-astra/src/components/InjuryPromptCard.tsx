"use client";

// InjuryPromptCard — the one-time Home question: "anything we should train
// around?" Shown to every member who hasn't answered it, new or existing, until
// they add an injury or say there's nothing. It lives here, after sign-up, and
// not in the onboarding quiz: optional questions never sit between a new member
// and their plan (invariant 15), and the quiz is the funnel the ads are being
// measured on. The in-quiz version waits on Marcella's team.

import { useState } from "react";
import InjuryEditor from "./InjuryEditor";
import { injuriesPhrase, normalizeInjuries, type SavedInjury } from "@/lib/injuries";

interface Props {
  /** showInjuryPrompt(profile). Latched: once shown it stays for this visit, so
   *  the confirmation can render after the save flips the flag. */
  offer: boolean;
  injuries?: SavedInjury[];
  onSave: (patch: { injuries?: SavedInjury[]; injuryPromptSeen: true }) => Promise<void>;
}

/** Show it to anyone who has neither saved an injury nor said there's none. */
export function showInjuryPrompt(p: { injuries?: unknown; injuryPromptSeen?: boolean } | null | undefined): boolean {
  if (!p) return false;
  return !p.injuryPromptSeen && normalizeInjuries(p.injuries).length === 0;
}

export default function InjuryPromptCard({ offer, injuries, onSave }: Props) {
  const [shown, setShown] = useState(offer);
  if (offer && !shown) setShown(true);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (!shown) return null;
  if (done) {
    return (
      <div className="card mb-4" role="status" style={{ borderColor: "var(--sfy-lime)", borderWidth: 1.5 }}>
        <p className="text-sm" style={{ lineHeight: 1.45 }}>{done}</p>
      </div>
    );
  }

  return (
    <section className="card mb-4" aria-labelledby="injury-prompt-heading">
      <h2 id="injury-prompt-heading" className="font-extrabold text-lg mb-1">
        Training around an injury?
      </h2>
      <p className="text-sm mb-3" style={{ opacity: 0.85, lineHeight: 1.45 }}>
        Tell us once. On days that load it, we&apos;ll offer Derek&apos;s swaps.
      </p>
      {open ? (
        <InjuryEditor
          injuries={injuries}
          onSave={async (next) => {
            await onSave({ injuries: next, injuryPromptSeen: true });
            if (next.length) setDone(`Saved. Every session checks for ${injuriesPhrase(next)} from now on. Change it any time in Settings.`);
          }}
        />
      ) : (
        <div className="flex gap-2">
          <button onClick={() => setOpen(true)} className="btn-primary flex-1 text-sm">
            Add one
          </button>
          <button
            onClick={async () => {
              if (busy) return;
              setBusy(true);
              setErr("");
              try {
                await onSave({ injuryPromptSeen: true });
                setShown(false);
              } catch {
                setErr("That didn't save. Try again in a moment.");
              } finally {
                setBusy(false);
              }
            }}
            disabled={busy}
            className="btn-ghost flex-1 text-sm"
          >
            Not now
          </button>
        </div>
      )}
      {err && (
        <p className="text-xs mt-2" role="alert" style={{ color: "var(--sfy-red)" }}>
          {err}
        </p>
      )}
    </section>
  );
}
