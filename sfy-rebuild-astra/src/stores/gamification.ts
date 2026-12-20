import { doc, getDoc, runTransaction, type Firestore } from "firebase/firestore";
import { applyActivity, EMPTY, type ActivitySource, type Gamification } from "@/lib/gamification";

function gameRef(db: Firestore, uid: string) {
  if (!uid || uid.includes("/")) throw Error("Invalid account");
  return doc(db, "gamification", uid);
}

export async function getGamification(db: Firestore, uid: string): Promise<Gamification> {
  const snap = await getDoc(gameRef(db,uid));
  return { ...EMPTY, badges: [], ...snap.data() };
}

// Bind one action to one day and account. Repeated callbacks share the write
// and only the first callback presents newly earned badges.
export function activityRecorder(db: Firestore, uid: string, source: ActivitySource, now:Date | (()=>Date) = ()=>new Date()) {
  const ref = gameRef(db,uid);
  let pending: Promise<ReturnType<typeof applyActivity>> | undefined;
  return async () => {
    if (pending) return { state: (await pending).state, newBadges: [] };
    const at = new Date(typeof now === "function" ? now() : now);
    pending = runTransaction(db, async tx => {
      const snap = await tx.get(ref);
      const change = applyActivity(snap.data() ?? {}, source, at);
      tx.set(ref, change.state, { merge: true });
      return change;
    });
    try { return await pending; }
    catch (error) { pending = undefined; throw error; }
  };
}
