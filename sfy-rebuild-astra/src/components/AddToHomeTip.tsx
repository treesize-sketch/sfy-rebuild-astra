"use client";

// Soft tip under the session-one win. One quiet dismiss, not a second primary button.

import { useState, useSyncExternalStore } from "react";
import { ADD_TO_HOME, A2HS_DISMISS_EVENT, a2hsDismissKey } from "@/lib/addToHome";

function subscribeDismiss(onChange: () => void) {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener("storage", onChange);
  window.addEventListener(A2HS_DISMISS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(A2HS_DISMISS_EVENT, onChange);
  };
}

function readDismissed(uid: string): boolean {
  try {
    return localStorage.getItem(a2hsDismissKey(uid)) === "1";
  } catch {
    return false;
  }
}

/** Same-tab dismiss plus a storage event, so a return to this session stays quiet. */
export function useAddToHomeDismissed(uid: string | undefined): { dismissed: boolean; dismiss: () => void } {
  const dismissed = useSyncExternalStore(
    subscribeDismiss,
    () => (uid ? readDismissed(uid) : false),
    () => false
  );
  const dismiss = () => {
    if (!uid || typeof window === "undefined") return;
    try {
      localStorage.setItem(a2hsDismissKey(uid), "1");
    } catch {
      // Private mode. The card still closes for this visit.
    }
    window.dispatchEvent(new Event(A2HS_DISMISS_EVENT));
  };
  return { dismissed, dismiss };
}

function Steps({ title, steps }: { title: string; steps: readonly string[] }) {
  return (
    <div className="mt-3">
      <div className="text-xs font-extrabold" style={{ letterSpacing: "0.04em" }}>
        {title}
      </div>
      <ol className="text-sm mt-1" style={{ margin: 0, paddingLeft: "1.15rem", lineHeight: 1.45 }}>
        {steps.map((step) => (
          <li key={step} className="mt-0.5" style={{ opacity: 0.9 }}>
            {step}
          </li>
        ))}
      </ol>
    </div>
  );
}

export default function AddToHomeTip({ onDismiss }: { onDismiss: () => void }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  return (
    <section className="card mt-4" data-a2hs="tip" aria-label={ADD_TO_HOME.headline}>
      <div
        className="text-xs font-extrabold"
        style={{ letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.7 }}
      >
        {ADD_TO_HOME.kicker}
      </div>
      <h2 className="font-extrabold mt-1" style={{ fontSize: "1.15rem", lineHeight: 1.25 }}>
        {ADD_TO_HOME.headline}
      </h2>
      <p className="text-sm mt-2" style={{ opacity: 0.9, lineHeight: 1.45 }}>
        {ADD_TO_HOME.body}
      </p>
      <Steps title={ADD_TO_HOME.iphoneTitle} steps={ADD_TO_HOME.iphone} />
      <Steps title={ADD_TO_HOME.androidTitle} steps={ADD_TO_HOME.android} />
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          onDismiss();
        }}
        className="text-sm mt-3"
        style={{
          opacity: 0.7,
          background: "none",
          border: 0,
          padding: 0,
          minHeight: 44,
          cursor: "pointer",
          color: "inherit",
        }}
      >
        {ADD_TO_HOME.dismiss}
      </button>
    </section>
  );
}
