"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useAuth } from "@/lib/auth-context";
import { localFirebase } from "@/lib/firebase";
import { programPositionFor } from "@/lib/program";
import FirstVisitNote, { type NoteScreen } from "./FirstVisitNote";
import AppNav from "./AppNav";
import FeedbackButton from "./FeedbackButton";
import Icon from "./Icon";

export function SignIn() {
  const [pending,setPending] = useState(false);
  const [error,setError] = useState(false);
  return <main className="signin">
    <div className="brand">SFY<span>COACH</span></div>
    <h1>Welcome back</h1>
    <form className="card space-y-4" onSubmit={async e => {
      e.preventDefault();
      if (pending) return;
      const form = new FormData(e.currentTarget);
      setError(false);
      setPending(true);
      try { await signInWithEmailAndPassword(localFirebase().auth,String(form.get("email")).trim(),String(form.get("password"))); }
      catch { setError(true); }
      finally { setPending(false); }
    }}>
      <label>Email<input name="email" required type="email" autoComplete="username" /></label>
      <label>Password<input name="password" required type="password" autoComplete="current-password" /></label>
      {error && <p role="alert">Couldn’t sign in. Check your details and connection.</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
    <p className="muted">Local test environment</p>
  </main>;
}

const notes: Record<string,NoteScreen> = { "/dashboard":"today","/workout":"workout","/nutrition":"nutrition","/longevity":"longevity" };
export default function MemberShell({ title, children }: { title: string; children?: ReactNode }) {
  const { user,profile,loading,error,refresh,signOutUser } = useAuth();
  const [failed,setFailed] = useState(false);
  const path = usePathname();
  if (loading) return <main className="shell" role="status">Opening your program…</main>;
  if (!user) return <SignIn/>;
  return <div className="shell">
    <header className="flex items-center gap-2">
      <Link href="/dashboard" className="brand mr-auto">SFY<span>COACH</span></Link>
      <FeedbackButton/>
      <Link href="/settings" aria-label="Settings" className="utility"><Icon name="gear"/></Link>
    </header>
    <main>
      <h1>{title}</h1>
      {error || !profile ? <section className="card">
        <p role="alert">{error ? "Couldn’t load your profile." : "This account doesn’t have a program yet."}</p>
        <button className="btn-primary mt-4" onClick={refresh}>Try again</button>
      </section> : <>
        {notes[path] && <FirstVisitNote key={path + user.uid} uid={user.uid} screen={notes[path]}/>}
        {children}
      </>}
      {(path === "/settings" || !profile) && <section className="card my-4">
        <h2>{profile?.name || "Account"}</h2>
        <p className="muted break-all">{user.email}</p>
        <button className="secondary mt-4" onClick={() => signOutUser().catch(() => setFailed(true))}>Sign out</button>
        {failed && <p role="alert">Sign-out failed. Please try again.</p>}
      </section>}
    </main>
    <AppNav/>
  </div>;
}

export function ProgramCard() {
  const { profile } = useAuth();
  if (!profile) return null;
  const { week, block } = programPositionFor(profile);
  return <section className="card program">
    <p className="eyebrow">Week {week} · {block.name}</p>
    <h2>{block.emphasis}</h2>
    <p className="muted">{block.why}</p>
    <Link className="btn-primary mt-5" href="/workout">Open workout <span aria-hidden>→</span></Link>
  </section>;
}
