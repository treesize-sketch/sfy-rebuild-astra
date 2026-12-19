import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { requireLocalFirebase } from "./environment";

export function localAdmin() {
  requireLocalFirebase();
  const name = "sfy-local-admin";
  const app = getApps().find(item => item.name === name) ??
    initializeApp({ projectId: "demo-sfy-rebuild" }, name);
  return { auth: getAuth(app), db: getFirestore(app) };
}

export async function verifiedMember(request: Request) {
  const token = /^Bearer ([^\s]+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return null;
  const { auth } = localAdmin();
  try {
    const { uid, email, email_verified } = await auth.verifyIdToken(token);
    return { uid, email: email_verified ? email : undefined };
  } catch {
    return null;
  }
}
