"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { addDoc, collection } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import Icon from "@/components/Icon";

// Floating feedback button — the beta channel. Signed-in users only, hidden on
// public routes. Writes to the `feedback` collection (create-only rule).
const HIDE_ON = ["/", "/onboarding", "/train", "/pricing", "/welcome", "/snapshot"];

export default function FeedbackButton() {
  const { user, profile } = useAuth();
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  if (!user || HIDE_ON.includes(pathname)) return null;

  const send = async () => {
    if (!text.trim() || state === "sending") return;
    setState("sending");
    try {
      await addDoc(collection(db, "feedback"), {
        uid: user.uid,
        email: user.email || null,
        name: profile?.name || null,
        path: pathname,
        text: text.trim(),
        userAgent: typeof navigator !== "undefined" ? navigator.userAgent : null,
        status: "open", // triage state for the /admin feedback inbox
        createdAt: new Date().toISOString(),
      });
      setState("sent");
      setText("");
      setTimeout(() => {
        setOpen(false);
        setState("idle");
      }, 1800);
    } catch (e) {
      console.error("feedback send failed:", e);
      setState("error");
    }
  };

  return (
    <>
      {open && (
        <div
          style={{
            position: "fixed",
            bottom: 152,
            right: 16,
            left: 16,
            maxWidth: 420,
            marginLeft: "auto",
            zIndex: 60,
          }}
          className="card-light"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="chip-dark">Feedback</span>
            <button
              onClick={() => setOpen(false)}
              className="text-sm font-bold"
              style={{ color: "var(--sfy-ink)", opacity: 0.6 }}
              aria-label="Close feedback"
            >
              ✕
            </button>
          </div>
          {state === "sent" ? (
            <p className="text-sm font-bold" style={{ color: "var(--sfy-ink)" }}>
              Got it — thank you. Derek reads every one.
            </p>
          ) : (
            <>
              <p className="text-xs muted-ink mb-2">
                Bug, confusion, idea — anything. Tell us what happened and where.
              </p>
              <textarea
                className="input"
                rows={3}
                placeholder="What's on your mind?"
                value={text}
                onChange={(e) => setText(e.target.value)}
                style={{ resize: "vertical" }}
              />
              {state === "error" && (
                <p className="text-xs mt-2" style={{ color: "var(--sfy-red)" }}>
                  Couldn&apos;t send — check your connection and try again.
                </p>
              )}
              <button
                className="btn-dark mt-3"
                onClick={send}
                disabled={state === "sending" || !text.trim()}
              >
                {state === "sending" ? "Sending…" : "Send"} <span className="arrow">→</span>
              </button>
            </>
          )}
        </div>
      )}

      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Send feedback"
        style={{
          position: "fixed",
          bottom: 100,
          right: 16,
          zIndex: 60,
          width: 44,
          height: 44,
          borderRadius: "50%",
          border: "1.5px solid rgba(167,244,50,0.4)",
          background: "rgba(6,36,23,0.92)",
          color: "var(--sfy-lime)",
          display: "grid",
          placeItems: "center",
          cursor: "pointer",
          boxShadow: "0 6px 18px rgba(0,0,0,0.3)",
        }}
      >
        {/* Icon-only control, so it carries a title for its accessible name. */}
        <Icon name="message" size={20} title="Send feedback" />
      </button>
    </>
  );
}
