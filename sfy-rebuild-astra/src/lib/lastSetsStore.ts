// lastSetsStore.ts — the Firestore half of the "what did I use last time?"
// reference. All the logic lives in dependency-free `lastSets.ts` so pure tests
// can import it without Firebase; this file is the read, the cache, and a
// re-export so callers only need one import (same shape as prs.ts ↔ prRules.ts).
//
// Reads `sessions` and `sessionHistory`. A program jump moves the previous
// pass out of `sessions` (sessionArchive.ts); without the second read, "last
// time" would go blank on the day they just shelved.

import { collection, getDocs } from "firebase/firestore";
import { localFirebase } from "./firebase";
import { collectLastSets, type LastSetMap, type SessionRow } from "./lastSets";

export * from "./lastSets";

// One read per uid per page session. The workout page opens several days as the
// member browses, and re-reading the whole collection each time would multiply
// the cost of the tab for a number that cannot change while they're looking at
// it. It is also why the current day is excluded at FOLD time rather than at
// read time — one cached read serves every day they open.
const CACHE = new Map<string, Promise<SessionRow[]>>();

async function readSub(uid: string, sub: string): Promise<SessionRow[] | null> {
  try {
    const snap = await getDocs(collection(localFirebase().db, "workouts", uid, sub));
    return snap.docs.map((d) => ({ id: d.id, data: d.data() }));
  } catch {
    return null;
  }
}

function rowsFor(uid: string): Promise<SessionRow[]> {
  const hit = CACHE.get(uid);
  if (hit) return hit;
  // The promise has to see its own cache slot so a failed read can drop it.
  // A `let` that is assigned once trips prefer-const; the box is the slot.
  const slot: { current: Promise<SessionRow[]> | null } = { current: null };
  slot.current = (async () => {
    // Live logs and passes Change moved aside. A history miss must not blank
    // the live numbers; a live miss retries next open (same as before).
    const [live, history] = await Promise.all([
      readSub(uid, "sessions"),
      readSub(uid, "sessionHistory"),
    ]);
    if (live === null) {
      if (CACHE.get(uid) === slot.current) CACHE.delete(uid);
      return [] as SessionRow[];
    }
    // A history miss must not stick for the page session. The next open
    // retries it. Caching the live rows alone is how "last time" stayed
    // blank after a jump whose history read failed once.
    if (history === null) {
      if (CACHE.get(uid) === slot.current) CACHE.delete(uid);
      return live;
    }
    return [...live, ...history];
  })();
  const pending = slot.current;
  CACHE.set(uid, pending);
  return pending;
}

export function clearLastSetsCache(uid?: string): void {
  if (uid) CACHE.delete(uid);
  else CACHE.clear();
}

/** Movement → the top set of the last session that contained it. */
export async function loadLastSets(uid: string, excludeDocId?: string): Promise<LastSetMap> {
  return collectLastSets(await rowsFor(uid), excludeDocId);
}
