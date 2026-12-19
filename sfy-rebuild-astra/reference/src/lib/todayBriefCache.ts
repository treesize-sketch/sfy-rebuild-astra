// Today coach-note cache (localStorage). The note is written for one session,
// the one on the NEXT UP card, so the key carries the day AND that session:
// finishing a workout moves NEXT UP to another session and the next visit
// writes a fresh note instead of showing one about the session just done.
// Client safe: no program data imported here.

/** The NEXT UP pointer the dashboard resolves (progression.ts NextDayPointer). */
export interface BriefSessionPointer {
  blockKey: string;
  weekInBlock: number;
  dayId: number;
}

/** Local calendar day, the same "2026-10-4" shape the key has always used. */
export function todayDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** One id per rebuilt session: the pointer plus the two tiers that change it. */
export function briefSessionId(p: BriefSessionPointer, timeTier: string, equipmentTier: string): string {
  return `${p.blockKey}_w${p.weekInBlock}_d${p.dayId}_${timeTier}_${equipmentTier}`;
}

/**
 * `sfy_today_<uid>_<day>_<sessionId>`. Without a session (Assessment week, or
 * the pointer could not be resolved) it is the old `sfy_today_<uid>_<day>`.
 */
export function todayBriefKey(uid: string, sessionId?: string | null, d: Date = new Date()): string {
  const base = `sfy_today_${uid}_${todayDateKey(d)}`;
  return sessionId ? `${base}_${sessionId}` : base;
}

/** Every cached note for this member except `keep`: other days, other sessions,
 * and entries written under the old day-only key. */
export function staleTodayBriefKeys(keys: readonly string[], uid: string, keep?: string): string[] {
  const prefix = `sfy_today_${uid}_`;
  return keys.filter((k) => k.startsWith(prefix) && k !== keep);
}

type KeyedStorage = Pick<Storage, "length" | "key" | "removeItem">;

function storageKeys(storage: KeyedStorage): string[] {
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k) keys.push(k);
  }
  return keys;
}

/** Drop every cached note for this member except `keep`. */
export function pruneTodayBriefs(storage: KeyedStorage, uid: string, keep?: string): void {
  for (const k of staleTodayBriefKeys(storageKeys(storage), uid, keep)) storage.removeItem(k);
}
