import { getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

// No remote fallback. Only initialize from a local browser.
export function localFirebase() {
  if (typeof window === "undefined" || !["127.0.0.1", "localhost", "[::1]"].includes(window.location.hostname)) {
    throw new Error("Local emulator required");
  }
  const name = "sfy-local";
  const active = getApps().find(app => app.name === name);
  const app = active ?? initializeApp({ projectId: "demo-sfy-rebuild", apiKey: "local-fixture" }, name);
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (!active) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  return { auth, db };
}
