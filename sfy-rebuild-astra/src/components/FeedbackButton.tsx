"use client";
import { useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { submitFeedback } from "@/stores/feedback";
import { localFirebase } from "@/lib/firebase";
import Icon from "./Icon";

export default function FeedbackButton() {
  const { user,profile } = useAuth();
  const path = usePathname();
  const modal = useRef<HTMLDialogElement>(null);
  const [text,setText] = useState("");
  const [state,setState] = useState<"idle"|"sending"|"sent"|"error">("idle");
  const busy = useRef(false);
  if (!user) return null;
  return <>
    <button type="button" className="utility" aria-label="Feedback" onClick={() => {
      if (state === "sent") setState("idle");
      modal.current?.showModal();
    }}><Icon name="message" size={22}/></button>
    <dialog ref={modal} aria-labelledby="feedback-label">
      <form onSubmit={async e => {
        e.preventDefault();
        if (!text.trim() || busy.current) return;
        busy.current = true;
        setState("sending");
        try {
          await submitFeedback(localFirebase().db,{ uid: user.uid, email: user.email, name: profile?.name || null,
            path, text, userAgent: navigator.userAgent });
          setText("");
          setState("sent");
        } catch { setState("error"); }
        finally { busy.current = false; }
      }}>
        <div className="flex items-center justify-between">
          <h2 id="feedback-label">Feedback</h2>
          <button type="button" className="utility" aria-label="Close feedback" onClick={() => modal.current?.close()}>×</button>
        </div>
        {state === "sent" ? <p role="status">Thanks. Your feedback is in.</p> : <>
          <label>What would make this screen better?
            <textarea required rows={5} value={text} disabled={state === "sending"}
              onChange={e => setText(e.target.value)} />
          </label>
          {state === "error" && <p role="alert">Couldn’t send. Your note is still here. Try again.</p>}
          <button className="btn-primary w-full" disabled={!text.trim() || state === "sending"}>
            {state === "sending" ? "Sending…" : "Send feedback"}
          </button>
        </>}
      </form>
    </dialog>
  </>;
}
