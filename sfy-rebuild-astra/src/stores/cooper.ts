import { doc, runTransaction, type Firestore } from "firebase/firestore";
import { cooperEntry, saveCooper } from "@/lib/cooperResults";
import { isScoreableBenchmark, type BenchmarkModality, type DistanceUnit } from "@/lib/vo2Estimate";

type Entry = { week: 0 | 22; distance: number | string; unit: DistanceUnit;
  modality: BenchmarkModality; durationMinutes: number };

export async function recordCooper(db: Firestore, uid: string, input: Entry, now = new Date()) {
  if (!uid || uid.includes("/") || ![0,22].includes(input.week) ||
      !isScoreableBenchmark(input.modality, input.durationMinutes)) throw Error("Unsupported benchmark");
  const entry = cooperEntry({ ...input, nowIso: now.toISOString() });
  if (!entry.ok) return entry;
  const ref = doc(db, "users", uid);
  await runTransaction(db, async tx => {
    const profile = (await tx.get(ref)).data();
    if (!profile || (profile.cooperResults != null && !Array.isArray(profile.cooperResults)))
      throw Error("Cannot load benchmark history");
    tx.update(ref, { cooperResults: saveCooper(profile.cooperResults, entry.result) });
  });
  return entry;
}
