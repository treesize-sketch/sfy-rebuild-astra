import { doc, getDoc, setDoc, type Firestore } from "firebase/firestore";
import type { UserProfile } from "@/lib/profile";
import { isOnRamp } from "@/lib/onRamp";

export const billingFields = ["subscriptionStatus", "subscriptionPlan", "stripeCustomerId", "trialEndsAt", "currentPeriodEnd"] as const;
type LegacyProfile = Partial<UserProfile> & { createdAt?: unknown };
type ProfilePatch = Omit<LegacyProfile, typeof billingFields[number]>;

function profileRef(db: Firestore, uid: string) {
  if (!uid || uid.includes("/")) throw new Error("Invalid profile ID");
  return doc(db, "users", uid);
}

export async function loadProfile(db: Firestore, uid: string) {
  const snapshot = await getDoc(profileRef(db, uid));
  if (!snapshot.exists()) return null;
  const stored = snapshot.data() as LegacyProfile;
  return { stored, onRamp: isOnRamp(stored), weightUnit: stored.weightUnit ?? "lb" };
}

export async function patchProfile(db: Firestore, uid: string, patch: ProfilePatch) {
  if (billingFields.some(key => Object.hasOwn(patch, key))) throw new Error("Billing requires server authorization");
  const fields = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
  await setDoc(profileRef(db, uid), fields, { merge: true });
}
