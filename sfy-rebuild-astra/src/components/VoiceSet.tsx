"use client";
import { useEffect, useRef, useState } from "react";
import { getChimes } from "@/lib/chimes";
import type { SpokenSet } from "@/lib/spokenSet";

type Recognition = { processLocally?: boolean; lang: string; start():void; abort():void;
  onresult:(event:{results:{transcript:string}[][]})=>void; onerror:()=>void; onend:()=>void };
type VoiceWindow = Window & { SpeechRecognition?:new()=>Recognition; webkitSpeechRecognition?:new()=>Recognition };

export function VoiceSet({ parse, apply }: { parse:(words:string)=>Promise<SpokenSet>; apply:(set:SpokenSet)=>boolean }) {
  const [words,setWords] = useState("");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const mic = useRef<Recognition | null>(null);
  const current = useRef(0);
  useEffect(() => () => { current.current++; mic.current?.abort(); },[]);
  async function log(text:string) {
    if (busy || !text.trim()) return;
    getChimes().unlock();
    const version = ++current.current;
    setBusy(true);
    try {
      const parsed = await parse(text);
      if (version !== current.current) return;
      if (!parsed.reps || !apply(parsed)) setMessage("Check the set and enter the numbers by hand.");
      else { setWords(""); setMessage("Set logged. Use Undo to correct it."); }
    } catch { setMessage("Couldn't parse that one. Try again."); }
    finally { setBusy(false); }
  }
  function speak() {
    getChimes().unlock();
    const w = window as VoiceWindow;
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    const fallback = () => setMessage("On-device voice unavailable. Type the set below.");
    try {
      if (!SR) return setMessage("Voice isn't supported on this browser. Try Chrome or Safari.");
      const r = new SR();
      if (!("processLocally" in r)) return fallback();
      r.processLocally = true;
      r.lang = "en-US";
      r.onerror = () => setMessage("Mic didn't catch anything. Tap and try again.");
      r.onend = () => { mic.current = null; setBusy(false); };
      r.onresult = event => {
        const text = event.results[0][0].transcript;
        setWords(text);
        void log(text);
      };
      mic.current = r;
      r.start();
      setBusy(true);
      setMessage("Listening…");
    } catch { fallback(); }
  }
  return <details className="voice">
    <summary>Log by voice</summary>
    <button type="button" className="secondary" disabled={busy} onClick={speak}>Speak set</button>
    <form onSubmit={e => { e.preventDefault(); void log(words); }}>
      <label>Or type what you said<input disabled={busy} placeholder="135 for 8" value={words} onChange={e => setWords(e.target.value)}/></label>
      <button disabled={busy || !words.trim()} className="secondary">Log set</button>
    </form>
    <p role="status">{message}</p>
  </details>;
}
