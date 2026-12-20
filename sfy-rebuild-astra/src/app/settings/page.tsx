"use client";
import ScoringInputsCard from "@/components/ScoringInputsCard";
import { normalizeUnit } from "@/lib/weightUnits";
import { useAuth } from "@/lib/auth-context";
import MemberShell from "@/components/MemberShell";

export default function Page() {
  const { profile } = useAuth();
  return <MemberShell title="Settings">
    <ScoringInputsCard unit={normalizeUnit(profile?.weightUnit)} chooseUnit/>
  </MemberShell>;
}
