"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useAccessFlags } from "@/lib/accessFlags";
import type { Membership } from "@/lib/adminStats";

// Private owner dashboard. The client-side gate (the admin flag from
// /api/access-flags) just hides the UI; the real security is server-side in
// /api/admin, which verifies the Firebase ID token against the server-only
// admin allowlist. The list itself never reaches the browser.

const MEMBERSHIP_LABELS: Record<Membership, string> = {
  active: "Paid",
  past_due: "Past due",
  trialing: "Trial (Stripe)",
  comped: "Comped",
  free_trial: "No card yet",
  expired: "Expired",
};

interface AdminRow {
  uid?: string;
  email?: string | null;
  name?: string | null;
  creationTime?: string;
  membership: Membership;
  subscriptionStatus?: string;
  subscriptionPlan?: "monthly" | "annual" | "pass";
  trialEndsAt?: string;
  currentPeriodEnd?: string;
  stripeCustomerId?: string | null;
}

interface Stats {
  total: number;
  byMembership: Record<Membership, number>;
  activeNow: number;
  activePaying: number;
  mrr: number;
  conversionRate: number;
  signupsLast7Days: number;
  signupsLast30Days: number;
  needsAttention: AdminRow[];
  recent: AdminRow[];
}
interface FeedbackItem {
  id: string;
  text: string;
  email: string | null;
  name: string | null;
  path: string | null;
  createdAt: string | null;
  status: string;
}

const fmtDate = (s?: string | null) => {
  if (!s) return "—";
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

export default function AdminPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [stats, setStats] = useState<Stats | null>(null);
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [errMsg, setErrMsg] = useState("");
  const [showResolved, setShowResolved] = useState(false);

  const flags = useAccessFlags(user);
  const isAdmin = flags.admin;

  const load = useCallback(async () => {
    if (!user) return;
    setState("loading");
    setErrMsg("");
    try {
      const idToken = await user.getIdToken();
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, action: "summary" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrMsg(data.detail || data.error || "Could not load dashboard.");
        setState("error");
        return;
      }
      setStats(data.stats);
      setFeedback(data.feedback || []);
      setState("ready");
    } catch {
      setErrMsg("Network error — try again.");
      setState("error");
    }
  }, [user]);

  useEffect(() => {
    if (!loading && !user) router.push("/onboarding");
  }, [user, loading, router]);

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  const resolve = async (id: string, resolved: boolean) => {
    if (!user) return;
    // optimistic
    setFeedback((f) => f.map((x) => (x.id === id ? { ...x, status: resolved ? "resolved" : "open" } : x)));
    try {
      const idToken = await user.getIdToken();
      await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, action: "resolveFeedback", feedbackId: id, resolved }),
      });
    } catch {
      load(); // reconcile on failure
    }
  };

  if (loading || !user || !flags.ready) {
    return <div className="flex items-center justify-center min-h-screen"><p>Loading…</p></div>;
  }
  if (!isAdmin) {
    return (
      <div className="flex items-center justify-center min-h-screen p-6">
        <p className="text-center muted-ink">This page is for the SFY team only.</p>
      </div>
    );
  }

  const openFeedback = feedback.filter((f) => f.status !== "resolved");
  const shownFeedback = showResolved ? feedback : openFeedback;

  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 16px 120px" }}>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold" style={{ color: "var(--sfy-ink)" }}>Team dashboard</h1>
        <button className="chip-dark" onClick={load} aria-label="Refresh">↻ Refresh</button>
      </div>

      {state === "loading" && <p className="muted-ink">Loading…</p>}
      {state === "error" && (
        <div className="card-light">
          <p className="text-sm font-bold mb-1" style={{ color: "var(--sfy-red)" }}>Couldn&apos;t load the dashboard</p>
          <p className="text-xs muted-ink">{errMsg}</p>
        </div>
      )}

      {state === "ready" && stats && (
        <>
          {/* headline numbers */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 10 }}>
            <StatCard label="Total signups" value={stats.total} />
            <StatCard label="Active now" value={stats.activeNow} />
            <StatCard label="New this week" value={stats.signupsLast7Days} />
          </div>

          {/* revenue */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 12 }}>
            <StatCard label="Paying" value={stats.activePaying} />
            <StatCard label="MRR" value={`$${stats.mrr}`} />
            <StatCard label="Trial→paid" value={`${Math.round(stats.conversionRate * 100)}%`} />
          </div>

          {/* membership breakdown */}
          <div className="card-light" style={{ marginBottom: 12 }}>
            <p className="text-sm font-bold mb-2" style={{ color: "var(--sfy-ink)" }}>Membership tiers</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {(Object.keys(MEMBERSHIP_LABELS) as Membership[]).map((m) => (
                <div key={m} className="chip-dark" style={{ display: "flex", gap: 6 }}>
                  <span>{MEMBERSHIP_LABELS[m]}</span>
                  <strong>{stats.byMembership[m]}</strong>
                </div>
              ))}
            </div>
          </div>

          {/* needs attention — payment past due */}
          {stats.needsAttention.length > 0 && (
            <div className="card-light" style={{ marginBottom: 12, border: "1.5px solid var(--sfy-gold, #e0a800)" }}>
              <p className="text-sm font-bold mb-2" style={{ color: "var(--sfy-ink)" }}>
                ⚠️ Needs attention <span className="chip-dark" style={{ marginLeft: 6 }}>{stats.needsAttention.length}</span>
              </p>
              <p className="text-xs muted-ink" style={{ marginBottom: 8 }}>Payment past due — Stripe is retrying. They keep access during the grace window.</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {stats.needsAttention.map((u) => (
                  <UserRow key={u.uid} u={u} />
                ))}
              </div>
            </div>
          )}

          {/* recent signups */}
          <div className="card-light" style={{ marginBottom: 12 }}>
            <p className="text-sm font-bold mb-2" style={{ color: "var(--sfy-ink)" }}>Recent signups</p>
            {stats.recent.length === 0 ? (
              <p className="text-xs muted-ink">No signups yet.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {stats.recent.map((u) => (
                  <UserRow key={u.uid} u={u} />
                ))}
              </div>
            )}
          </div>

          {/* feedback inbox */}
          <div className="card-light">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-bold" style={{ color: "var(--sfy-ink)" }}>
                Feedback inbox {openFeedback.length > 0 && <span className="chip-dark" style={{ marginLeft: 6 }}>{openFeedback.length} open</span>}
              </p>
              <button className="text-xs muted-ink" onClick={() => setShowResolved((s) => !s)} style={{ textDecoration: "underline" }}>
                {showResolved ? "Hide resolved" : "Show resolved"}
              </button>
            </div>
            {shownFeedback.length === 0 ? (
              <p className="text-xs muted-ink">Nothing here yet. When members tap the 💬 button, it lands here.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {shownFeedback.map((f) => (
                  <div key={f.id} style={{ borderTop: "1px solid rgba(0,0,0,0.08)", paddingTop: 8, opacity: f.status === "resolved" ? 0.55 : 1 }}>
                    <p style={{ fontSize: 14, color: "var(--sfy-ink)", whiteSpace: "pre-wrap" }}>{f.text}</p>
                    <div className="flex items-center justify-between" style={{ marginTop: 4 }}>
                      <span className="muted-ink" style={{ fontSize: 11 }}>
                        {(f.name || f.email || "anon")} · {f.path || "—"} · {fmtDate(f.createdAt)}
                      </span>
                      <button
                        className="text-xs font-bold"
                        style={{ color: f.status === "resolved" ? "var(--sfy-ink)" : "var(--sfy-green, #0a5)" }}
                        onClick={() => resolve(f.id, f.status !== "resolved")}
                      >
                        {f.status === "resolved" ? "Reopen" : "Mark done ✓"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card-light" style={{ textAlign: "center", padding: "14px 8px" }}>
      <div style={{ fontSize: 28, fontWeight: 800, color: "var(--sfy-ink)" }}>{value}</div>
      <div className="muted-ink" style={{ fontSize: 11 }}>{label}</div>
    </div>
  );
}

// One member row: identity, membership chip, a payment sub-line (plan + the date
// that matters for their state), and a direct link to their Stripe customer.
function UserRow({ u }: { u: AdminRow }) {
  const planLabel =
    u.subscriptionPlan === "annual"
      ? "Annual"
      : u.subscriptionPlan === "monthly"
        ? "Monthly"
        : u.subscriptionPlan === "pass"
          ? "Program Pass"
          : null;
  let dateLine = "";
  if (u.membership === "trialing" && u.trialEndsAt) dateLine = `trial ends ${fmtDate(u.trialEndsAt)}`;
  else if ((u.membership === "active" || u.membership === "past_due") && u.currentPeriodEnd) dateLine = `renews ${fmtDate(u.currentPeriodEnd)}`;
  else dateLine = `joined ${fmtDate(u.creationTime)}`;
  const sub = [planLabel, dateLine].filter(Boolean).join(" · ");
  return (
    <div className="flex items-center justify-between" style={{ fontSize: 13, gap: 8 }}>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: "block", color: "var(--sfy-ink)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {u.name || u.email || u.uid}
        </span>
        <span className="muted-ink" style={{ fontSize: 11 }}>{sub}</span>
      </span>
      <span className="flex items-center" style={{ gap: 8, flexShrink: 0 }}>
        <span className="chip-dark" style={{ fontSize: 11 }}>{MEMBERSHIP_LABELS[u.membership]}</span>
        {u.stripeCustomerId && (
          <a
            href={`https://dashboard.stripe.com/customers/${u.stripeCustomerId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="muted-ink"
            style={{ fontSize: 11, textDecoration: "underline" }}
          >
            Stripe ↗
          </a>
        )}
      </span>
    </div>
  );
}
