/** Use this at completion, before scheduling either the countdown or its bell.
 * Within a superset the first half transitions directly to the second. */
export function restAfterCompletion(seconds: number, completed: boolean, pairPending = false): number | null {
  return completed && !pairPending && Number.isFinite(seconds) && seconds > 0 ? seconds : null;
}
