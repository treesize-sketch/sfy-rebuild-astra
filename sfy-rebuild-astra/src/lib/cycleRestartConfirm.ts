// Home used to restart the cycle the moment Week 22 was over. Marcella wants
// a confirm first: the shelf-and-move runs only after "Start Week 1". Staying
// leaves programStartDate, sessions, and the Week 22 position alone.

export type CycleRestartChoice = "start" | "stay";
export type CycleRestartAnswer = "started" | "stayed" | "failed";

/** The jump result Home needs. A no-op did not move the member. */
export interface CycleRestartJumpResult {
  ok: boolean;
  noop?: boolean;
}

/** Remembered per member and per cycle. A new programStartDate asks again. */
export function cycleRestartDeclineKey(uid: string, programStartDate: string): string {
  return `sfy_cycle_restart_declined_${uid}_${programStartDate}`;
}

export function readCycleRestartDeclined(
  storage: { getItem(key: string): string | null },
  uid: string,
  programStartDate: string | undefined,
): boolean {
  if (!uid || !programStartDate) return false;
  try {
    return storage.getItem(cycleRestartDeclineKey(uid, programStartDate)) === "1";
  } catch {
    return false;
  }
}

export function writeCycleRestartDeclined(
  storage: { setItem(key: string, value: string): void },
  uid: string,
  programStartDate: string,
): void {
  storage.setItem(cycleRestartDeclineKey(uid, programStartDate), "1");
}

/**
 * The full card asks once per cycle. A stored decline hides it across remounts.
 * The due date stays, so a later cycle (a new programStartDate) can ask again.
 */
export function shouldAskCycleRestart(
  programStartDate: string | undefined,
  declined: boolean,
  due: boolean,
): boolean {
  return due && !declined && !!programStartDate;
}

/** After they stay, a small link can still run the same jump. Not the full card. */
export function shouldOfferQuietRestart(
  due: boolean,
  declined: boolean,
  asking: boolean,
  started: boolean,
): boolean {
  return due && declined && !asking && !started;
}

export const CYCLE_RESTART_FAIL =
  "Couldn't start Week 1. Check your connection and tap Start Week 1 again.";

/** The quiet link is not the Start Week 1 button, so its failure names itself. */
export const CYCLE_RESTART_QUIET_FAIL =
  "Couldn't start the next cycle. Check your connection and try again.";

/**
 * "start" runs the jump. "stay" does not call it. The new-cycle card is only
 * for a jump that actually committed (`ok` and not a no-op).
 */
export async function answerCycleRestart(
  choice: CycleRestartChoice,
  jump: () => Promise<CycleRestartJumpResult>,
): Promise<CycleRestartAnswer> {
  if (choice === "stay") return "stayed";
  try {
    const result = await jump();
    if (result.ok && !result.noop) return "started";
    return "failed";
  } catch {
    return "failed";
  }
}
