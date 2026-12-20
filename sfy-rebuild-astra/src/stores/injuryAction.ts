import { doc, runTransaction, type Firestore } from "firebase/firestore";
import { applyInjuryAction, normalizeInjuries } from "@/lib/injuries";
import { parseSpotterAction } from "@/lib/spotterActions";

// One action against the latest saved list, including changes from other tabs.
export function persistInjuryAction(db: Firestore, uid: string, name: string, args: unknown, now = new Date()) {
  const action = parseSpotterAction(name, args);
  if (!uid || uid.includes("/") || !action || (action.name !== "save_injury" && action.name !== "clear_injury"))
    throw Error("Invalid injury action");
  const ref = doc(db, "users", uid);
  return runTransaction(db, async tx => {
    const profile = (await tx.get(ref)).data();
    if (!profile) throw Error("Profile unavailable");
    const injuries = applyInjuryAction(normalizeInjuries(profile.injuries), action, now);
    if (action.name === "save_injury" && !injuries.some(i => i.region === action.region && i.side === action.side))
      throw Error("Saved injury list is full");
    tx.update(ref, { injuries });
    return injuries;
  });
}
