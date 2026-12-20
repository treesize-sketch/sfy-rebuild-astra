import { getApps, initializeApp } from "firebase/app";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { requireLocalFirebase } from "./environment";
import { localAdmin } from "./identity";

export function getAdminDb() {
  try { return localAdmin().db; } catch { return null; }
}

export function funnelClient() {
  requireLocalFirebase();
  const name = "sfy-local-funnel";
  const existing = getApps().find(a => a.name === name);
  if (existing) return getFirestore(existing);
  const db = getFirestore(initializeApp({ projectId: "demo-sfy-rebuild" }, name));
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  return db;
}
