// prs.ts — personal-record tracking per exercise. Stored at
// workouts/{uid}/meta/prs so it's covered by the existing workouts Firestore rule
// (no new rules needed). Uses estimated 1-rep-max (Epley) so a PR at any rep range
// counts — exactly the SFY "PR across every rep range" idea.

import { revokedRecord } from "./prRevoke";
import { collection, deleteField, doc, getDoc, getDocs, runTransaction, setDoc } from "firebase/firestore";
import { localFirebase } from "./firebase";
import { e1rmOf, isTrackedPRName, isRepPRName, repPRKey } from "./prRules";
import { displayLoad, parseLoad, toLb, unitShort, type WeightUnit } from "./weightUnits";
// Eligibility rules live in prRules.ts (dependency-free) — re-exported here so
// existing callers keep importing from "@/lib/prs".
export { isTrackedPRName, isRepPRName, repPRKey, isRepPRKey, displayPRName, REP_PR_SUFFIX } from "./prRules";

export interface PRRecord {
  /** POUNDS, always: a kilogram set is converted on the way in (weightUnits.ts).
   * 0 = bodyweight rep-PR record. */
  weight: number;
  reps: number;
  e1rm: number;   // 0 for rep-PR records (reps are the metric)
  date: string;   // ISO
  /** Bodyweight in POUNDS at the time this PR was set (2026-08-04).
   * The strength norm tables are ratios of 1RM to bodyweight, and the scoring
   * contract is explicit that an old lift must be compared using the bodyweight
   * from THAT DAY: "recomputing an old lift against a new bodyweight fabricates
   * progress or erases it." Someone who dropped 15 lb would otherwise appear to
   * have got stronger without touching a barbell. Optional — records set before
   * this field existed simply don't produce a bracket comparison. */
  bodyweightLb?: number;
  /** The member's age when they set it, so an age-band crossing can be detected
   * (SILENT_REBASELINE in performanceScoring.ts). */
  ageAtPR?: number;
  /** What the member actually typed, and in which unit (2026-10-12). The
   * comparison runs on `weight`/`e1rm`; this is only so the sheet can show
   * "20 kg" rather than a round trip through pounds. Written on EVERY weighted
   * PR: the save merges per record, and Firestore merges nested fields, so a
   * pound PR that left it out would keep an older kilogram value alive. */
  entered?: { value: number; unit: WeightUnit };
}
export type PRMap = Record<string, PRRecord>;

export async function getPRs(uid: string): Promise<PRMap> {
  const snap = await getDoc(doc(localFirebase().db, "workouts", uid, "meta", "prs"));
  return snap.data()?.records ?? {};
}

/** Estimated 1-rep max (Epley). */
export function e1rm(weight: number, reps: number): number {
  return e1rmOf(weight, reps);
}

const num = parseLoad;

/** A PR's weight in the member's unit: exactly what she typed when the units
 *  match, otherwise the pound record converted and rounded. */
export function displayPRWeight(rec: Pick<PRRecord, "weight" | "entered">, unit: WeightUnit): string {
  if (rec.entered && rec.entered.unit === unit) return `${rec.entered.value} ${unitShort(unit)}`;
  return displayLoad(rec.weight, unit);
}

export interface PRResult {
  isPR: boolean;
  e1rm: number;
  prevE1rm?: number;
  /** True when this was a bodyweight REP-PR attempt (weight left blank). */
  repPR?: boolean;
  /** Reps of this attempt (rep-PR path). */
  reps?: number;
  /** Previous best reps (rep-PR path). */
  prevReps?: number;
  /** The full previous record, so the caller can run a bracket comparison
   * without a second read (it needs that record's bodyweight and age). */
  previous?: PRRecord;
}

/**
 * Records a set against the exercise's PR. Returns whether it's a new best.
 * `existing` lets the caller pass a cached PR map to avoid a read per set.
 *
 * Two paths:
 *  - weight entered → classic Epley e1rm PR under the exercise name.
 *  - weight blank + rep-PR-eligible bodyweight movement → "most reps in a set"
 *    PR under `repPRKey(exercise)` ("Push-Up (reps)"). This is what gives
 *    home/bodyweight members a real PR loop (see CLARITY_PLAN item 6).
 */
export async function checkAndRecordPR(
  uid: string,
  exercise: string,
  weight: string | number,
  reps: string | number,
  existing?: PRMap,
  /** Optional scoring context stamped onto the record so a FUTURE PR can be
   * compared against this one honestly (see PRRecord.bodyweightLb). Omitted for
   * members who haven't given us their numbers — everything else still works. */
  context?: { bodyweightLb?: number; age?: number },
  /** The unit `weight` was typed in. Pounds when omitted (every caller before units). */
  unit: WeightUnit = "lb"
): Promise<PRResult> {
  const typed = num(weight);
  // Compared and stored in pounds, so a kilogram PR and a pound PR on the same
  // lift are measured against each other by real load.
  const w = toLb(typed, unit);
  const r = num(reps);
  if (!r) return { isPR: false, e1rm: 0 };
  // Never-eligible movements (banded, rows, accessory raises/holds/carries) are
  // NEVER PR-tracked — safety net regardless of what the caller passes.
  if (!isTrackedPRName(exercise)) return { isPR: false, e1rm: 0 };

  // ---- rep-PR path (bodyweight: no weight typed) ----
  if (!w) {
    if (!isRepPRName(exercise)) return { isPR: false, e1rm: 0 };
    const key = repPRKey(exercise);
    const map = existing ?? (await getPRs(uid));
    const prev = map[key];
    if (prev && r <= prev.reps) return { isPR: false, e1rm: 0, repPR: true, reps: r, prevReps: prev.reps };
    const record: PRRecord = { weight: 0, reps: r, e1rm: 0, date: new Date().toISOString() };
    try {
      await setDoc(doc(localFirebase().db, "workouts", uid, "meta", "prs"), { records: { [key]: record } }, { merge: true });
    } catch {
      throw new Error("Record could not be saved");
    }
    return { isPR: true, e1rm: 0, repPR: true, reps: r, prevReps: prev?.reps };
  }

  // ---- classic weight-PR path ----
  const est = e1rm(w, r);
  const map = existing ?? (await getPRs(uid));
  const prev = map[exercise];

  if (prev && est <= prev.e1rm) return { isPR: false, e1rm: est, prevE1rm: prev.e1rm };

  const record: PRRecord = {
    weight: Math.round(w * 100) / 100,
    reps: r,
    e1rm: est,
    date: new Date().toISOString(),
    entered: { value: typed, unit },
    // Firestore rejects explicit `undefined`, so only include these when known.
    ...(context?.bodyweightLb != null ? { bodyweightLb: context.bodyweightLb } : {}),
    ...(context?.age != null ? { ageAtPR: context.age } : {}),
  };
  try {
    await setDoc(doc(localFirebase().db, "workouts", uid, "meta", "prs"), { records: { [exercise]: record } }, { merge: true });
  } catch {
    throw new Error("Record could not be saved");
  }
  return { isPR: true, e1rm: est, prevE1rm: prev?.e1rm, previous: prev };
}

/** Drop never-eligible entries from a PR map (display filter). */
export function filterTrackedPRs(map: PRMap): PRMap {
  const out: PRMap = {};
  for (const [name, rec] of Object.entries(map)) if (isTrackedPRName(name)) out[name] = rec;
  return out;
}

// Merge only the excluded keys. A new record on another tab must survive.
export async function pruneUntrackedPRs(uid: string, map: PRMap) {
  const removed = Object.keys(map).filter(key => !isTrackedPRName(key));
  if (!removed.length) return map;
  const records = Object.fromEntries(removed.map(key => [key, deleteField()]));
  await setDoc(doc(localFirebase().db, "workouts", uid, "meta", "prs"), { records }, { merge: true });
  return filterTrackedPRs(map);
}

/**
 * A set on a PR-tracked lift was unticked. If the stored PR IS that set,
 * rebuild it from what is still logged (prRevoke.ts), or remove it when
 * nothing is. `openDay` is the day being edited, in its current state, so the
 * answer does not depend on whether its save has landed yet.
 * Returns the record now stored for that key ("keep" when untouched).
 */
export async function revokePRForUnticked(
  uid: string,
  exercise: string,
  set: { weight: string; reps: string; unit: WeightUnit },
  openDay: { id: string; data: Record<string, unknown> }
): Promise<"keep" | null | PRRecord> {
  const typed = num(set.weight);
  const repPR = !typed;
  if (!isTrackedPRName(exercise)) return "keep";
  if (repPR && !isRepPRName(exercise)) return "keep";
  const key = repPR ? repPRKey(exercise) : exercise;
  try {
    const { db } = localFirebase();
    const map = await getPRs(uid);
    const current = map[key];
    if (!current) return "keep";
    const [live, hist] = await Promise.all([
      getDocs(collection(db, "workouts", uid, "sessions")),
      getDocs(collection(db, "workouts", uid, "sessionHistory")),
    ]);
    const rows = [
      ...live.docs.filter((d) => d.id !== openDay.id).map((d) => ({ id: d.id, data: d.data() })),
      ...hist.docs.map((d) => ({ id: d.id, data: d.data() })),
      openDay,
    ];
    const next = revokedRecord({ current, set, repPR, rows, exercise });
    if (next === "keep") return "keep";
    const ref = doc(db, "workouts", uid, "meta", "prs");
    return await runTransaction(db, async tx => {
      const latest = (await tx.get(ref)).data()?.records?.[key] as PRRecord | undefined;
      if (!latest || latest.date !== current.date || latest.weight !== current.weight ||
          latest.reps !== current.reps || latest.e1rm !== current.e1rm) return "keep" as const;
      tx.set(
        ref,
        // Merge writes nest, so an optional field the rebuilt record lacks is
        // deleted explicitly; otherwise the bogus set's bodyweight/unit stays.
        {
          records: {
            [key]:
              next === null
                ? deleteField()
                : {
                    ...next,
                    entered: next.entered ?? deleteField(),
                    bodyweightLb: deleteField(),
                    ageAtPR: deleteField(),
                  },
          },
        },
        { merge: true }
      );
      return next;
    });
  } catch {
    return "keep";
  }
}
