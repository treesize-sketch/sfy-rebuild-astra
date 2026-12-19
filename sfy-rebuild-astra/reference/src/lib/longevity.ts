// longevity.ts — the SFY Longevity Tests ("life tests, not gym tests").
// Canonical protocols + scoring direction from the Training KB §13.2 and
// assessment_week.md. Baseline at Wk0, retest at Wk22 — the product's "wow" moment.
// History is stored per user so the retest can show real change.

import { collection, addDoc, getDocs, query, orderBy, limit } from "firebase/firestore";
import { db } from "./firebase";

// Test definitions live in the dependency-free longevityTests.ts so pure tests
// can import them without booting Firebase. Re-exported here so every existing
// `from "./longevity"` import keeps working (same pattern as prs.ts/prRules.ts).
export { LONGEVITY_TESTS, type LongevityTestDef } from "./longevityTests";
import type { LongevityTestDef } from "./longevityTests";

export interface LongevitySession {
  takenAt: string; // ISO
  week: number;
  values: Record<string, number>;
  score?: number;
  label?: string;
}

export async function saveLongevitySession(uid: string, session: LongevitySession): Promise<void> {
  await addDoc(collection(db, "longevity_tests", uid, "sessions"), session);
}

export async function fetchLongevitySessions(uid: string, max = 12): Promise<LongevitySession[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "longevity_tests", uid, "sessions"), orderBy("takenAt", "desc"), limit(max))
    );
    return snap.docs.map((d) => d.data() as LongevitySession);
  } catch (e) {
    console.error("fetchLongevitySessions failed:", e);
    return [];
  }
}

/** Signed delta in the "improvement" direction (positive = better), or null. */
export function improvementDelta(def: LongevityTestDef, baseline?: number, latest?: number): number | null {
  if (baseline == null || latest == null) return null;
  const raw = latest - baseline;
  return def.better === "higher" ? raw : -raw;
}
