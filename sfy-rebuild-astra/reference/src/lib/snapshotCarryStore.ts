// Server read/write for the Snapshot handoff token.
// Admin first (rules do not apply). Client SDK only when Admin is unwired.
// The document has age, score, and weak area. It does not have an email.

import { randomBytes } from "crypto";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { getAdminDb } from "./firebaseAdmin";
import {
  SNAPSHOT_HANDOFF_COLLECTION,
  captureHandoffFields,
  handoffRecord,
  isSnapshotHandoffId,
  publicHandoff,
} from "./snapshotCarry";

export type SnapshotHandoffCapture = {
  age: number | null;
  score: number | null;
  weakArea: string | null;
};

export function newSnapshotHandoffId(): string {
  return randomBytes(18).toString("base64url");
}

export async function saveSnapshotHandoff(input: {
  age?: unknown;
  score?: unknown;
  weakArea?: unknown;
}): Promise<string | null> {
  const id = newSnapshotHandoffId();
  const record = handoffRecord(input);
  try {
    const adminDb = getAdminDb();
    if (adminDb) {
      await adminDb.collection(SNAPSHOT_HANDOFF_COLLECTION).doc(id).set(record);
      return id;
    }
    await setDoc(doc(db, SNAPSHOT_HANDOFF_COLLECTION, id), record);
    return id;
  } catch (e) {
    console.error("snapshot handoff write failed:", e);
    return null;
  }
}

export async function readSnapshotHandoffForCapture(id: string): Promise<SnapshotHandoffCapture | null> {
  if (!isSnapshotHandoffId(id)) return null;
  try {
    const adminDb = getAdminDb();
    if (adminDb) {
      const snap = await adminDb.collection(SNAPSHOT_HANDOFF_COLLECTION).doc(id).get();
      if (!snap.exists) return null;
      return captureHandoffFields(snap.data());
    }
    const snap = await getDoc(doc(db, SNAPSHOT_HANDOFF_COLLECTION, id));
    if (!snap.exists()) return null;
    return captureHandoffFields(snap.data());
  } catch (e) {
    console.error("snapshot handoff capture read failed:", e);
    return null;
  }
}

export async function readSnapshotHandoff(
  id: string
): Promise<{ age: number | null; score: number | null } | null> {
  if (!isSnapshotHandoffId(id)) return null;
  try {
    const adminDb = getAdminDb();
    if (adminDb) {
      const snap = await adminDb.collection(SNAPSHOT_HANDOFF_COLLECTION).doc(id).get();
      if (!snap.exists) return null;
      return publicHandoff(snap.data());
    }
    const snap = await getDoc(doc(db, SNAPSHOT_HANDOFF_COLLECTION, id));
    if (!snap.exists()) return null;
    return publicHandoff(snap.data());
  } catch (e) {
    console.error("snapshot handoff read failed:", e);
    return null;
  }
}
