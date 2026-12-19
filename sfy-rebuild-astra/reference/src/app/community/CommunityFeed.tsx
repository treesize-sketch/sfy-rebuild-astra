"use client";

// ─────────────────────────────────────────────────────────────────────────────
// DARK until after Aug 17, 2026. This is the in-app social feed — intro gate,
// composer, reactions, tribe digest. It is complete and it works; it is simply
// the right feature at the wrong month. With ~10 founding members split across
// five goals, the modal tribe size is one, so a new member's most likely first
// experience is "publish something personal, then read 'No posts here yet.'"
// It also carries a moderation obligation nobody can staff during launch week.
//
// `/community` now renders the Skool bridge in page.tsx instead. To bring this
// back: make page.tsx re-export this component. Nothing else has to change.
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";
import { programPositionFor } from "@/lib/program";
import {
  ensureMember,
  createPost,
  reactToPost,
  fetchRecentPosts,
  fetchMembers,
  tribeFilter,
  REACTIONS,
  type CommunityPost,
  type CommunityMember,
  type PostKind,
} from "@/lib/community";

interface Digest {
  digest: string;
  connections: { firstName: string; why: string }[];
  nudge: string;
}

const KINDS: { key: PostKind; label: string; placeholder: string }[] = [
  { key: "win", label: "🎉 Win", placeholder: "Hit a PR? Showed up when you didn't want to? Share it." },
  { key: "checkin", label: "✅ Check-in", placeholder: "How did today go? What are you working on?" },
  { key: "intro", label: "👋 Intro", placeholder: "Say hi — who are you and what are you training for?" },
];

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

function getReacted(): Record<string, string[]> {
  try {
    return JSON.parse(localStorage.getItem("sfy_reacted") || "{}");
  } catch {
    return {};
  }
}

export default function CommunityPage() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();
  const pos = programPositionFor(profile);

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [digest, setDigest] = useState<Digest | null>(null);
  const [scope, setScope] = useState<"tribe" | "all">("tribe");
  const [kind, setKind] = useState<PostKind>("win");
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [loadingFeed, setLoadingFeed] = useState(true);

  // Intro gate — the community unlocks once you've said hi.
  const [introduced, setIntroduced] = useState(false);
  const [introText, setIntroText] = useState("");
  const [suggesting, setSuggesting] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push("/onboarding");
  }, [user, loading, router]);

  const me = {
    uid: user?.uid || "",
    goal: profile?.primaryGoal || "balanced",
    ageBand: profile?.ageBand || "30-44",
  };

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoadingFeed(true);
    try {
      const [p, m] = await Promise.all([fetchRecentPosts(), fetchMembers()]);
      setPosts(p);
      setMembers(m);
    } catch (e) {
      console.error("community load failed:", e);
    } finally {
      setLoadingFeed(false);
    }
  }, [user]);

  // Load the feed. Membership registration deliberately does NOT happen here.
  //
  // PRIVACY (fixed 2026-07-27): this used to call ensureMember() the instant the
  // tab was opened, publishing the member's first name, goal, age band and
  // training week to the publicly-readable `community_members` collection —
  // before the intro gate, and without them ever agreeing to be listed. Merely
  // looking at a room is not consent to be listed in it. Registration now
  // happens only when they post an intro (see postIntro), which is an explicit,
  // deliberate act. Anyone who never introduces themselves is never published.
  useEffect(() => {
    if (!user || !profile) return;
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, profile]);

  // Members who introduced themselves BEFORE this fix are already listed; keep
  // their entry fresh so the roster doesn't go stale, but never create one.
  useEffect(() => {
    if (!user || !profile || !introduced) return;
    ensureMember(user.uid, profile, pos).catch((e) => console.error("ensureMember failed:", e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, profile, introduced]);

  // Generate the AI tribe digest once we have data.
  useEffect(() => {
    if (!user || !profile || loadingFeed) return;
    const tribeMembers = tribeFilter(members, me).map((m) => ({
      firstName: m.firstName,
      goal: m.goal,
      ageBand: m.ageBand,
      blockName: m.blockName,
      week: m.week,
    }));
    const tribePosts = tribeFilter(posts, me).slice(0, 10).map((p) => ({
      firstName: p.firstName,
      kind: p.kind,
      text: p.text,
    }));
    (async () => {
      try {
        const res = await fetch("/api/community-digest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ profile, members: tribeMembers, posts: tribePosts }),
        });
        setDigest(await res.json());
      } catch {
        setDigest(null);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingFeed]);

  // Restore "already introduced" from this device for an instant unlock.
  useEffect(() => {
    if (!user) return;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (localStorage.getItem(`sfy_introduced_${user.uid}`) === "1") setIntroduced(true);
    } catch {}
  }, [user]);

  // Once the feed loads, unlock if they've already posted an intro.
  useEffect(() => {
    if (!user) return;
    if (posts.some((p) => p.uid === user.uid && p.kind === "intro")) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIntroduced(true);
      try {
        localStorage.setItem(`sfy_introduced_${user.uid}`, "1");
      } catch {}
    }
  }, [posts, user]);

  const suggestIntro = async () => {
    if (suggesting) return;
    setSuggesting(true);
    try {
      const res = await fetch("/api/intro", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userProfile: profile }),
      });
      const data = await res.json();
      if (data.intro) setIntroText(data.intro);
    } catch (e) {
      console.error("suggest intro failed:", e);
    } finally {
      setSuggesting(false);
    }
  };

  const postIntro = async () => {
    if (!user || !introText.trim() || posting) return;
    setPosting(true);
    try {
      await createPost(user.uid, profile, pos, "intro", introText.trim());
      // Posting an intro IS the consent to be listed in the member roster — so
      // this is the only place a member entry is created (see the load effect).
      await ensureMember(user.uid, profile, pos).catch((e) => console.error("ensureMember failed:", e));
      try {
        localStorage.setItem(`sfy_introduced_${user.uid}`, "1");
      } catch {}
      setIntroduced(true);
      setIntroText("");
      await refresh();
    } catch (e) {
      console.error("intro post failed:", e);
    } finally {
      setPosting(false);
    }
  };

  const submit = async () => {
    if (!user || !text.trim() || posting) return;
    setPosting(true);
    try {
      await createPost(user.uid, profile, pos, kind, text.trim());
      setText("");
      await refresh();
    } catch (e) {
      console.error("post failed:", e);
    } finally {
      setPosting(false);
    }
  };

  const react = async (postId: string, key: string) => {
    const reacted = getReacted();
    const mine = reacted[postId] || [];
    if (mine.includes(key)) return; // one of each reaction per post per device
    reacted[postId] = [...mine, key];
    try {
      localStorage.setItem("sfy_reacted", JSON.stringify(reacted));
    } catch {}
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, reactions: { ...p.reactions, [key]: (p.reactions[key] || 0) + 1 } } : p
      )
    );
    try {
      await reactToPost(postId, key);
    } catch (e) {
      console.error("react failed:", e);
    }
  };

  if (loading) return <div className="flex items-center justify-center min-h-screen"><p>Loading...</p></div>;
  if (!user) return null;

  const visible =
    scope === "all" ? posts : posts.filter((p) => p.goal === me.goal || p.uid === me.uid);

  return (
    <div className="max-w-2xl mx-auto px-4 py-6">
      <div className="page-photo" style={{ backgroundImage: "url(/heroes/community.jpg)" }} aria-hidden />
      <h1 className="page-title mb-1">Community</h1>
      <p className="page-sub mb-5">Train alongside people chasing the same thing you are</p>

      {/* Intro gate — say hi to unlock everything */}
      {!introduced && (
        <div className="card mb-5" style={{ borderColor: "var(--sfy-lime)", borderWidth: 1.5 }}>
          <div style={{ fontSize: 11, letterSpacing: 1, opacity: 0.55 }}>FIRST THINGS FIRST</div>
          <h2 className="text-lg font-extrabold mt-1" style={{ color: "var(--sfy-gold)" }}>
            Introduce yourself to unlock the community
          </h2>
          <p className="text-sm opacity-75 mt-1">
            A quick hello — who you are and what you&apos;re training for. It&apos;s the easiest way to break the ice,
            and it opens up the full feed. Not sure what to say? Let your coach draft it.
          </p>
          <textarea
            className="input mt-3"
            rows={4}
            placeholder="Hey everyone, I'm…"
            value={introText}
            onChange={(e) => setIntroText(e.target.value)}
            style={{ resize: "vertical" }}
          />
          <div className="flex flex-col sm:flex-row gap-2 mt-3">
            <button onClick={suggestIntro} disabled={suggesting} className="btn-ghost" style={{ flex: 1 }}>
              {suggesting ? "Drafting…" : "✨ Suggest one for me"}
            </button>
            <button
              onClick={postIntro}
              disabled={posting || !introText.trim()}
              className="btn-primary"
              style={{ flex: 1 }}
            >
              {posting ? "Posting…" : "Post & unlock →"}
            </button>
          </div>
        </div>
      )}

      {introduced && (
        <>
      {/* AI tribe panel */}
      <div className="card mb-5" style={{ borderColor: "var(--sfy-lime)" }}>
        <span className="section-label" style={{ marginBottom: 0 }}>Your tribe</span>
        {digest ? (
          <>
            <p className="text-sm mt-2" style={{ opacity: 0.92 }}>{digest.digest}</p>
            {digest.connections.length > 0 && (
              <div className="mt-3 space-y-2">
                {digest.connections.map((c, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm">
                    <span style={{ color: "var(--sfy-lime)" }}>●</span>
                    <span><span className="font-semibold">{c.firstName}</span> <span className="opacity-70">— {c.why}</span></span>
                  </div>
                ))}
              </div>
            )}
            {digest.nudge && (
              <p className="text-sm mt-3" style={{ color: "var(--sfy-gold)" }}>→ {digest.nudge}</p>
            )}
          </>
        ) : (
          <p className="text-sm mt-2 opacity-50">Reading the room…</p>
        )}
      </div>

      {/* Composer */}
      <div className="card mb-5">
        <div className="flex gap-2 mb-3">
          {KINDS.map((k) => (
            <button
              key={k.key}
              onClick={() => setKind(k.key)}
              className="text-sm px-3 py-1.5 rounded-full transition-all"
              style={{
                border: "1px solid",
                borderColor: kind === k.key ? "var(--sfy-lime)" : "rgba(255,255,255,0.15)",
                background: kind === k.key ? "rgba(167,244,50,0.15)" : "transparent",
                color: kind === k.key ? "var(--sfy-lime)" : "rgba(255,255,255,0.7)",
              }}
            >
              {k.label}
            </button>
          ))}
        </div>
        <textarea
          className="input"
          rows={3}
          placeholder={KINDS.find((k) => k.key === kind)?.placeholder}
          value={text}
          onChange={(e) => setText(e.target.value)}
          style={{ resize: "vertical" }}
        />
        <button onClick={submit} disabled={posting || !text.trim()} className="btn-primary mt-3 w-full">
          {posting ? "Sharing…" : "Share with your tribe"}
        </button>
      </div>

      {/* Scope toggle */}
      <div className="flex gap-2 mb-4">
        {(["tribe", "all"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setScope(s)}
            className="text-sm px-4 py-1.5 rounded-full transition-all"
            style={{
              border: "1px solid",
              borderColor: scope === s ? "var(--sfy-lime)" : "rgba(255,255,255,0.15)",
              background: scope === s ? "rgba(167,244,50,0.15)" : "transparent",
              color: scope === s ? "var(--sfy-lime)" : "rgba(255,255,255,0.7)",
            }}
          >
            {s === "tribe" ? "My tribe" : "Everyone"}
          </button>
        ))}
      </div>

      {/* Feed */}
      {loadingFeed ? (
        <p className="text-sm opacity-50">Loading the feed…</p>
      ) : visible.length === 0 ? (
        <div className="card text-center py-8">
          <p className="opacity-70 text-sm">No posts here yet. Be the first to share a win — your tribe will follow.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((p) => {
            const edge = p.kind === "win" ? "var(--sfy-lime)" : p.kind === "intro" ? "var(--sfy-gold)" : "#4fd1e0";
            return (
              <div key={p.id} className="card-edge" style={{ "--edge": edge } as React.CSSProperties}>
                <div className="flex items-center justify-between mb-1">
                  <div className="text-sm font-bold">
                    {p.firstName}
                    <span className="font-normal" style={{ color: "rgba(10,51,32,0.5)" }}> · {p.blockName || "SFY"}{p.week ? ` wk${p.week}` : ""}</span>
                  </div>
                  <span className="text-xs" style={{ color: "rgba(10,51,32,0.45)" }}>{timeAgo(p.createdAt)}</span>
                </div>
                <p className="text-sm" style={{ color: "var(--sfy-ink)" }}>{p.text}</p>
                <div className="flex gap-2 mt-3">
                  {REACTIONS.map((r) => (
                    <button
                      key={r.key}
                      onClick={() => react(p.id, r.key)}
                      className="text-xs px-2.5 py-1 rounded-full"
                      style={{ border: "1px solid rgba(10,51,32,0.2)", color: "var(--sfy-ink)" }}
                      title={r.label}
                    >
                      {r.emoji} {p.reactions[r.key] ? p.reactions[r.key] : ""}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
        </>
      )}
    </div>
  );
}
