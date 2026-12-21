import type { LongevityTestDef } from "./longevityTests";
export interface LongevitySession {
  takenAt: string; // ISO
  week: number;
  values: Record<string, number>;
  score?: number;
  label?: string;
}

/** Signed delta in the "improvement" direction (positive = better), or null. */
export function improvementDelta(def: LongevityTestDef, baseline?: number, latest?: number): number | null {
  if (baseline == null || latest == null) return null;
  const raw = latest - baseline;
  return def.better === "higher" ? raw : -raw;
}

export interface YouthspanInputs {
  age?: number;
  // The SFY longevity tests
  balanceSeconds?: number;
  floorSitRise?: number; // /10
  deadHangSeconds?: number;
  chairStandSeconds?: number; // lower = better
  reactionMs?: number; // lower = better (reaction-time game)
  // Supporting markers
  pushups?: number;
  sitToStand?: number;
  trainingDays?: number;
  sleepHours?: number;
  restingHR?: number;
  bpSystolic?: number;
  bpDiastolic?: number;
}

export interface YouthspanResult {
  score: number;
  label: string;
  summary: string;
  drivers: { label: string; note: string; trend: "strength" | "watch" }[];
  topLever: string;
  encouragement: string;
}


export function validSnapshot(input:unknown):input is YouthspanResult {
  if(!input || typeof input!=="object")return false;
  const r=input as YouthspanResult;
  const line=(s:unknown)=>typeof s==="string" && !!s.trim() && s.length<=800 && !/\b(?:a[.\s-]*i|artificial intelligence)\b/i.test(s);
  return Number.isInteger(r.score)&&r.score>=0&&r.score<=100&&[r.label,r.summary,r.topLever,r.encouragement].every(line)
    && Array.isArray(r.drivers)&&r.drivers.every(d=>d&&line(d.label)&&line(d.note)&&["watch","strength"].includes(d.trend));
}

const caps:Record<keyof YouthspanInputs,number>={
  balanceSeconds:60,floorSitRise:10,deadHangSeconds:120,chairStandSeconds:Infinity,reactionMs:Infinity,
  age:Infinity,pushups:Infinity,sitToStand:Infinity,trainingDays:7,sleepHours:24,restingHR:Infinity,bpSystolic:Infinity,bpDiastolic:Infinity
};
export function mergedReadings(previous:Record<string,number>,input:unknown){
  if(!input||typeof input!=="object"||Array.isArray(input))return null;
  const values={...previous};
  for(const [key,v] of Object.entries(input)){
    if(!Object.hasOwn(caps,key)||typeof v!=="number"||!Number.isFinite(v)||v<0||v>caps[key as keyof YouthspanInputs])return null;
    values[key]=v;
  }
  return values;
}
