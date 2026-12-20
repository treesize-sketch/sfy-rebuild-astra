"use client";
import { redirect } from "next/navigation";
import { SignIn } from "@/components/MemberShell";
import { useAuth } from "@/lib/auth-context";
export default function Home() {
  const { user, loading } = useAuth();
  if (loading) return <main className="shell" role="status">Opening SFY…</main>;
  if (user) redirect("/dashboard");
  return <SignIn/>;
}
