// firestoreSafe.ts — make a value safe to hand to setDoc().
//
// Firestore rejects an explicit `undefined` ANYWHERE in a document and fails the
// entire write, not just that field. That is a brutal failure mode for session
// logging: one optional key left unset takes down the whole save, the catch
// block logs to a console nobody is watching, and the member's completed sets
// are silently gone when they come back.
//
// This bit us for real (2026-08-04). `toSegExercise` set `intensity` from a
// lookup table with no entry for the "core" or "superset" roles, so it wrote
// `intensity: undefined`. Every authored day has a Core item, so no classic
// session persisted at all. There were three more latent instances of the same
// shape at the time — `videoUrl = undefined` in the swap and adjust paths, and
// `set`/`totalSets` on single-set interval phases.
//
// So the fix is in two places on purpose: each site stops creating the value,
// AND the write boundary refuses to pass one on. Belt and braces, because the
// cost of missing one is a member losing a workout.
//
// Dependency-free (no Firebase import) so pure tests can use it.

/**
 * Deep copy with every `undefined`-valued property dropped.
 *
 * - Objects: keys whose value is `undefined` are omitted entirely.
 * - Arrays: preserved positionally — an `undefined` ELEMENT becomes `null`,
 *   because dropping it would shift every later index and silently renumber
 *   someone's sets. `null` is a value Firestore accepts.
 * - Dates and primitives pass through untouched.
 */
export function stripUndefined<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  if (value instanceof Date) return value;

  if (Array.isArray(value)) {
    return value.map((v) => (v === undefined ? null : stripUndefined(v))) as unknown as T;
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v === undefined) continue;
    out[k] = stripUndefined(v);
  }
  return out as T;
}
