"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { hasAccess,trialDaysLeft,type PaywallMode } from "@/lib/access";
import type {ReactNode} from "react";

const open=["/","/onboarding","/train","/pricing","/welcome","/snapshot","/about","/faq","/faqs","/review/checkout-c3"];
export default function AccessGate({mode,children}:{mode:PaywallMode;children:ReactNode}){
  const path=usePathname();
  const {user,profile,loading,signOutUser,error,refresh}=useAuth();
  if(open.includes(path)||path.startsWith("/vs/")||path.startsWith("/faq/")||!user)return children;
  if(loading)return <main className="shell" role="status">Checking membership…</main>;
  if(error)return <main className="shell"><p>Couldn’t check membership.</p><button className="secondary" onClick={refresh}>Try again</button></main>;
  const input={mode,subscriptionStatus:profile?.subscriptionStatus,trialEndsAt:profile?.trialEndsAt,creationTime:user.metadata.creationTime};
  if(!hasAccess(input))return <main className="shell"><section className="card program">
    <h1>Start your membership</h1><p className="muted">Choose a plan to open your program. Your training history stays saved.</p>
    <Link className="btn-primary w-full my-4" href="/pricing">View plans</Link>
    <button className="btn-ghost w-full" onClick={()=>void signOutUser()}>Sign out</button>
  </section></main>;
  const days=trialDaysLeft(input);
  return <>{days!=null&&days<=3&&<Link className="block p-3 text-center text-amber-200" href="/pricing">
    {days===0?"Last day of your free trial":days+" day"+(days===1?"":"s")+" left in your free trial"} · Manage plan</Link>}{children}</>;
}
