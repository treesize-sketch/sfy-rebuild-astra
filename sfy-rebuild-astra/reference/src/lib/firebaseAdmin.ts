// Server-side Firebase Admin. Used for trusted writes and ID-token checks
// that must NOT be forgeable from the browser — checkout, verify-session,
// billing portal, and the admin dashboard.
//
// Configured via ONE env var, FIREBASE_ADMIN_CREDENTIALS, holding the full
// service-account JSON (as one line, escaped). When the var is missing the
// helpers return null so the deploy still runs (with a warning). Checkout
// and verify-session then return 503: they will not trust a client uid.
//
// To enable hard subscription gating in production:
//   1. Firebase console → Project settings → Service accounts → Generate
//      new private key. Copy the JSON.
//   2. Vercel → Project → Settings → Environment Variables →
//      FIREBASE_ADMIN_CREDENTIALS = (paste the JSON, all one line).
//   3. Redeploy.
//   4. Tighten the Firestore rules per FIRESTORE_RULES.md (subscription
//      fields become server-only writes).

import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getAuth, type Auth } from "firebase-admin/auth";

let cachedApp: App | null = null;
let warned = false;

function loadCredentials(): Record<string, unknown> | null {
  const raw = process.env.FIREBASE_ADMIN_CREDENTIALS;
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    console.error("FIREBASE_ADMIN_CREDENTIALS is not valid JSON:", e);
    return null;
  }
}

export function getAdminApp(): App | null {
  if (cachedApp) return cachedApp;
  const existing = getApps()[0];
  if (existing) {
    cachedApp = existing;
    return cachedApp;
  }
  const creds = loadCredentials();
  if (!creds) {
    if (!warned) {
      console.warn(
        "[firebaseAdmin] FIREBASE_ADMIN_CREDENTIALS is not set — server-side writes are disabled. " +
          "Trusted operations (e.g. subscription state) will fall back to client writes."
      );
      warned = true;
    }
    return null;
  }
  cachedApp = initializeApp({ credential: cert(creds as Parameters<typeof cert>[0]) });
  return cachedApp;
}

export function getAdminDb(): Firestore | null {
  const app = getAdminApp();
  return app ? getFirestore(app) : null;
}

export function getAdminAuth(): Auth | null {
  const app = getAdminApp();
  return app ? getAuth(app) : null;
}
