"use client";

import { useState, useRef, useEffect, useCallback, Suspense } from "react";
import { useAuth } from "@/lib/auth-context";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { doc, getDoc, setDoc, collection, getDocs, deleteDoc, query, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { gatherCoachContext, type CoachContext } from "@/lib/coachContext";
import { actionHref, actionConfirmation, type SpotterAction } from "@/lib/spotterActions";
import { applyInjuryAction, normalizeInjuries } from "@/lib/injuries";
import { starterChips } from "@/lib/starterChips";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface ConversationMeta {
  id: string;
  title: string;
  updatedAt: string;
}

const WELCOME: Message = {
  role: "assistant",
  content:
    "Hey, Spotter here. I can answer anything about your training or food — and I can actually do things: take you to a screen, swap what hurts, or squeeze today's session into the time you've got. What's up?",
};

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** Render **bold** spans as actual bold. The coach is told not to use markdown,
 * but it reaches for it anyway, and members were seeing literal asterisks
 * ("**Today**") in replies (2026-07-27 beta pass 2). Handles the one syntax that
 * actually shows up; anything else is left as typed. */
function renderInlineBold(text: string): React.ReactNode {
  const parts = (text || "").split(/(\*\*[^*]+\*\*)/g);
  if (parts.length === 1) return text;
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
      <strong key={i}>{p.slice(2, -2)}</strong>
    ) : (
      p
    )
  );
}

function extractTitle(messages: Message[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  if (!firstUser) return "New conversation";
  const text = firstUser.content.slice(0, 60);
  return text.length < firstUser.content.length ? text + "…" : text;
}

function ChatInner() {
  const { user, profile, updateProfile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [messages, setMessages] = useState<Message[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [conversationId, setConversationId] = useState<string>(generateId());
  const [conversations, setConversations] = useState<ConversationMeta[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Spotter's shared context — gathered once so every reply knows the user's
  // recent streak, PRs, meals, and gaps (the "nervous system").
  //
  // Kept as a PROMISE, not just a value. It used to be a plain ref filled in by
  // an async effect, which meant any message sent before the Firestore read
  // landed went out with `recent: undefined` — Spotter answering with no idea
  // who it was talking to. That wasn't an edge case: the starter-chip deep link
  // (/chat?q=…) fires on mount, so the FIRST answer a new member or a judge ever
  // saw was reliably the context-free one. sendText now waits on this, briefly.
  const ctxRef = useRef<CoachContext | null>(null);
  const ctxPromiseRef = useRef<Promise<CoachContext | null> | null>(null);
  const [ctx, setCtx] = useState<CoachContext | null>(null); // for the starter chips
  useEffect(() => {
    if (!user || ctxPromiseRef.current) return;
    ctxPromiseRef.current = gatherCoachContext(user.uid, profile ?? null)
      .then((c) => {
        ctxRef.current = c;
        setCtx(c);
        return c;
      })
      .catch(() => null);
  }, [user, profile]);

  /** Context if we have it, or a short wait for it — never a stalled reply. */
  const awaitContext = async (): Promise<CoachContext | null> => {
    if (ctxRef.current || !ctxPromiseRef.current) return ctxRef.current;
    return Promise.race([
      ctxPromiseRef.current,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
    ]);
  };

  // Load conversation list
  const loadConversationList = useCallback(async (): Promise<ConversationMeta[]> => {
    if (!user) return [];
    try {
      const q = query(collection(db, "chats", user.uid, "conversations"), orderBy("updatedAt", "desc"));
      const snap = await getDocs(q);
      const list: ConversationMeta[] = [];
      snap.forEach((d) => {
        const data = d.data();
        list.push({ id: d.id, title: data.title || "Untitled", updatedAt: data.updatedAt || "" });
      });
      setConversations(list);
      return list;
    } catch {
      // subcollection doesn't exist yet
      return [];
    }
  }, [user]);

  // Migrate old single-doc chat to new subcollection format
  useEffect(() => {
    if (!user || loaded) return;
    const migrate = async () => {
      const oldSnap = await getDoc(doc(db, "chats", user.uid));
      if (oldSnap.exists()) {
        const data = oldSnap.data();
        if (data.messages?.length > 1) {
          const oldId = generateId();
          await setDoc(doc(db, "chats", user.uid, "conversations", oldId), {
            messages: data.messages,
            title: extractTitle(data.messages),
            updatedAt: data.updatedAt || new Date().toISOString(),
          });
          await deleteDoc(doc(db, "chats", user.uid));
        }
      }
      const list = await loadConversationList();

      // Rehydrate the most recent conversation instead of always opening a blank
      // one. Without this, ANY navigation away from /chat destroyed the exchange
      // — and because Spotter answers many questions BY navigating (to the
      // workout it just adjusted, say), a member who typed a question came back
      // to an empty chat and reasonably concluded the app had swallowed their
      // message (2026-07-26 pass 1 "history not persisted"; reported again in
      // pass 2 as "typing into chat silently drops the message"). Coaching
      // advice a member can't find again may as well never have been given.
      const newest = list[0];
      if (newest) {
        try {
          const snap = await getDoc(doc(db, "chats", user.uid, "conversations", newest.id));
          const msgs = snap.exists() ? (snap.data().messages as Message[] | undefined) : undefined;
          if (Array.isArray(msgs) && msgs.length > 1) {
            setConversationId(newest.id);
            setMessages(msgs);
          }
        } catch {
          // fall through to a fresh conversation
        }
      }
      setLoaded(true);
    };
    migrate();
  }, [user, loaded, loadConversationList]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Never throws. A failed history write used to propagate into sendText's catch,
  // which replaced the message list with a generic "trouble connecting" line —
  // destroying the answer Spotter had ALREADY given and displayed. Losing the
  // reply is far worse than losing the transcript.
  const saveMessages = useCallback(async (msgs: Message[], convId: string) => {
    if (!user || msgs.length <= 1) return;
    try {
      await setDoc(doc(db, "chats", user.uid, "conversations", convId), {
        messages: msgs,
        title: extractTitle(msgs),
        updatedAt: new Date().toISOString(),
      });
      await loadConversationList();
    } catch (e) {
      console.error("chat history save failed:", e);
    }
  }, [user, loadConversationList]);

  const sendText = async (raw: string, opts?: { fromChip?: boolean }) => {
    const text = raw.trim();
    if (!text || loading) return;

    const userMessage: Message = { role: "user", content: text };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const recent = await awaitContext();
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: newMessages, userProfile: profile, recent: recent ?? undefined }),
      });
      const data = await res.json();
      const action = (data.action ?? null) as SpotterAction | null;

      // Spotter acted — show what it's doing, then do it.
      if (action) {
        const href = actionHref(action);
        // Starter-chip asks must never be answered with a navigation.
        //
        // Live bug (2026-07-26 beta test): the chips read as completely dead. They
        // weren't unwired — Spotter answered "where do I start?" by calling
        // navigate→today. From the dashboard the chip deep-links to /chat?q=…, the
        // auto-ask fired, and the navigation bounced the user straight back to the
        // dashboard they started on: no answer, same URL, apparently nothing
        // happened. Chips tapped on /chat itself bounced them off to /dashboard
        // instead, which looked equally broken.
        //
        // A chip is a request for an ANSWER, so suppress `navigate` for chip asks
        // (adjust_workout / reset_workout still act — those the user wants done).
        // The prompt also now forbids navigating instead of answering; this is the
        // deterministic floor, because prompts are not guarantees (invariant 4).
        const isSameScreen = !!href && href.split("?")[0] === pathname;
        const suppressNav = action.name === "navigate" && (opts?.fromChip || isSameScreen);
        const content = [data.response, suppressNav ? "" : actionConfirmation(action)]
          .filter(Boolean)
          .join(" ")
          .trim();
        const withResponse = [
          ...newMessages,
          {
            role: "assistant" as const,
            // Never leave the bubble empty: if the model sent only an action and we
            // suppressed it, say something rather than nothing.
            content: content || "You're already here — what would you like to know?",
          },
        ];
        setMessages(withResponse);
        await saveMessages(withResponse, conversationId);
        if (action.name === "set_nutrition_level") {
          try { await updateProfile({ interventionLevel: action.level }); } catch {}
        } else if (action.name === "save_injury" || action.name === "clear_injury") {
          // Saved on the profile, so every later session, the Today brief and
          // every adjustment see it (injuries.ts). Same list the Settings editor edits.
          try {
            await updateProfile({ injuries: applyInjuryAction(normalizeInjuries(profile?.injuries), action) });
          } catch {}
        } else if (href && !suppressNav) {
          setTimeout(() => router.push(href), 900); // beat: let them read the line
        }
        setLoading(false);
        return;
      }

      const withResponse = [...newMessages, { role: "assistant" as const, content: data.response || data.error }];
      setMessages(withResponse);
      await saveMessages(withResponse, conversationId);
    } catch {
      const withError = [...newMessages, { role: "assistant" as const, content: "Sorry, I had trouble connecting. Try again?" }];
      setMessages(withError);
    }
    setLoading(false);
  };

  const sendMessage = () => sendText(input);

  // Deep link from Home's suggested chips: /chat?q=Where%20do%20I%20start
  // — send the question immediately so it's a true one-tap ask. Flagged as a chip
  // ask so a navigate action can't bounce the user back to the screen they tapped
  // from (see the suppressNav comment in sendText).
  const autoAskedRef = useRef(false);
  useEffect(() => {
    const q = searchParams.get("q");
    if (q && user && !autoAskedRef.current && !loading) {
      autoAskedRef.current = true;
      sendText(q, { fromChip: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, user]);

  const startNewConversation = () => {
    setConversationId(generateId());
    setMessages([WELCOME]);
    setShowHistory(false);
  };

  const loadConversation = async (convId: string) => {
    if (!user) return;
    const snap = await getDoc(doc(db, "chats", user.uid, "conversations", convId));
    if (snap.exists()) {
      setConversationId(convId);
      setMessages(snap.data().messages || [WELCOME]);
    }
    setShowHistory(false);
  };

  return (
    <div className="flex h-[calc(100vh-65px)]">
      {/* History sidebar */}
      {showHistory && (
        <div className="w-72 border-r border-white/10 flex flex-col bg-black/20">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <span className="text-sm font-medium opacity-70">History</span>
            <button onClick={() => setShowHistory(false)} className="text-xs opacity-40 hover:opacity-70">Close</button>
          </div>
          <div className="flex-1 overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="text-xs opacity-30 px-4 py-6 text-center">No past conversations yet.</p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => loadConversation(c.id)}
                  className={`w-full text-left px-4 py-3 text-sm border-b border-white/5 hover:bg-white/5 transition ${
                    c.id === conversationId ? "bg-white/10" : ""
                  }`}
                >
                  <div className="truncate opacity-80">{c.title}</div>
                  <div className="text-xs opacity-30 mt-1">
                    {new Date(c.updatedAt).toLocaleDateString()}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Main chat */}
      <div className="flex-1 flex flex-col">
        <div className="flex justify-between px-4 pt-2">
          <button onClick={() => setShowHistory(!showHistory)} className="text-xs opacity-40 hover:opacity-70">
            {showHistory ? "" : "History"}
          </button>
          <button onClick={startNewConversation} className="text-xs opacity-40 hover:opacity-70">
            New conversation
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 max-w-3xl mx-auto w-full">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                m.role === "user"
                  ? "bg-[var(--sfy-green)] text-white"
                  : "bg-[var(--sfy-gray)] text-[var(--sfy-light)]"
              }`} style={{ whiteSpace: "pre-wrap" }}>
                {renderInlineBold(m.content)}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-[var(--sfy-gray)] rounded-2xl px-4 py-3 text-sm opacity-60">
                Thinking...
              </div>
            </div>
          )}
          {/* Starter chips — empty conversation only */}
          {messages.length === 1 && !loading && (
            <div className="flex flex-wrap gap-2 pt-1">
              {starterChips(ctx).map((q) => (
                <button
                  key={q}
                  onClick={() => sendText(q, { fromChip: true })}
                  className="text-sm px-3 py-2 rounded-full"
                  style={{ background: "rgba(167,244,50,0.08)", border: "1px solid rgba(167,244,50,0.35)", color: "var(--sfy-lime)", fontWeight: 600 }}
                >
                  {q}
                </button>
              ))}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
        <div className="border-t border-white/10 px-4 py-4">
          <div className="max-w-3xl mx-auto flex gap-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
              placeholder="Ask Spotter anything..."
              className="input flex-1"
              // Deliberately NOT disabled while Spotter is thinking. Disabling it
              // dismisses the keyboard on a phone mid-thought; only Send is held.
            />
            <button onClick={sendMessage} className="btn-gold" disabled={loading}>
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// useSearchParams requires a Suspense boundary in the app router (same pattern
// as /welcome and /workout).
export default function ChatPage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-[calc(100vh-65px)]"><p className="opacity-60">Loading…</p></div>}>
      <ChatInner />
    </Suspense>
  );
}
