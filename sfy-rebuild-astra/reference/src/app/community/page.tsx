"use client";

// Community — the Skool bridge.
//
// The in-app feed lives in ./CommunityFeed.tsx and is deliberately dark until
// after Aug 17 (see the header note in that file). This screen sends members to
// the place the community actually is, where there are already real people, real
// posts and real moderation tools: the Stronger. Faster. Younger. Skool group.
//
// Invariants: no "AI"/model/algorithm language, no grams/calories, no member
// count (it goes stale and Derek would have to remember to edit it).

import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";
import Icon, { type IconName } from "@/components/Icon";

const SKOOL_URL = "https://www.skool.com/stronger-faster-younger-7194";

const WHAT_HAPPENS: { icon: IconName; tint: string; ink: string; title: string; body: string }[] = [
  {
    icon: "megaphone",
    tint: "rgba(167,244,50,0.18)",
    ink: "#a7f432",
    title: "A post from Derek every week",
    body: "One thing worth knowing — a movement breakdown, a piece of research, a correction to something everyone repeats.",
  },
  {
    icon: "message",
    tint: "rgba(79,209,224,0.18)",
    ink: "#4fd1e0",
    title: "Ask a question, get an answer",
    body: "Stuck on a lift, unsure about a substitution, wondering whether something should hurt. Ask there and Derek answers.",
  },
  {
    icon: "trophy",
    tint: "rgba(255,216,74,0.18)",
    ink: "#ffd84a",
    title: "Other people doing this",
    body: "Plant-based, mostly over 40, training for the next few decades rather than the next month. It helps more than you'd think.",
  },
];

export default function CommunityPage() {
  const { user, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.push("/onboarding");
  }, [user, loading, router]);

  if (loading)
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Loading...</p>
      </div>
    );
  if (!user) return null;

  const firstName = (profile?.name || "").trim().split(/\s+/)[0] || "";

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="page-photo" style={{ backgroundImage: "url(/heroes/today.jpg)" }} aria-hidden />
      <h1 className="page-title">Community</h1>
      <p className="page-sub">You&apos;re not doing this on your own</p>

      <div className="card mt-5" style={{ border: "1.5px solid var(--sfy-lime)" }}>
        <span className="section-label" style={{ marginBottom: 2 }}>Where the conversation happens</span>
        <p className="text-sm mt-2" style={{ opacity: 0.9, lineHeight: 1.5 }}>
          {firstName ? `${firstName}, the ` : "The "}training lives here in the app. The talking lives in the{" "}
          {/* The {" "} is load-bearing: JSX drops the leading space of a text node
              that follows an element across the compile, and this rendered as
              "Younger.group" in the DOM (beta pass 3, 2026-07-31). */}
          <strong>Stronger. Faster. Younger.</strong>{" "}group — questions, wins, and the weekly post from
          Derek. It&apos;s the same room he&apos;s been running for years, and it&apos;s open to you.
        </p>

        <a
          href={SKOOL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary w-full mt-4"
          style={{ display: "block", textAlign: "center", textDecoration: "none" }}
        >
          Open the group →
        </a>
        <p className="text-xs mt-2 text-center" style={{ opacity: 0.5 }}>
          Opens in a new tab. Your training stays right here.
        </p>
      </div>

      <div className="mt-6">
        <span className="section-label">What you&apos;ll find in there</span>
        <div className="mt-3" style={{ display: "grid", gap: 12 }}>
          {WHAT_HAPPENS.map((w) => (
            <div key={w.title} className="card" style={{ padding: 14 }}>
              <div className="flex items-start gap-3">
                <span
                  className="icon-chip"
                  style={{ background: w.tint, width: 42, height: 42, color: w.ink, flexShrink: 0 }}
                >
                  <Icon name={w.icon} size={21} />
                </span>
                <div>
                  <div className="font-bold text-sm" style={{ lineHeight: 1.25 }}>{w.title}</div>
                  <p className="text-sm mt-1" style={{ opacity: 0.75, lineHeight: 1.45 }}>{w.body}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card mt-6" style={{ borderColor: "var(--sfy-gold)", borderWidth: 1.5 }}>
        <div
          style={{ fontSize: 11, letterSpacing: 1, color: "var(--sfy-gold)", textTransform: "uppercase", fontWeight: 800 }}
        >
          One honest note
        </div>
        <p className="text-sm mt-2" style={{ opacity: 0.9, lineHeight: 1.45 }}>
          An in-app feed is coming. It isn&apos;t here yet because a half-empty feed is worse than no
          feed — so until there are enough of you to make it worth opening, the group is the real
          room. Founding members will be the first ones in.
        </p>
      </div>

      <p className="text-sm mt-6 text-center" style={{ opacity: 0.6 }}>
        Something you&apos;d rather ask privately? Spotter is on the next tab.
      </p>
    </div>
  );
}
