"use client";
import { trainingDaysLabel,isOnRamp } from "@/lib/onRamp";
import { programPositionFor } from "@/lib/program";
import { useAuth } from "@/lib/auth-context";

export function TrainingSchedule() {
  const {profile}=useAuth();
  const onRamp=isOnRamp(profile);
  const pos=programPositionFor(profile);
  const line=trainingDaysLabel(onRamp, pos.block.key);
  return line ? <p className="muted mb-3" data-days-line="onramp">{line}</p> : null;
}
