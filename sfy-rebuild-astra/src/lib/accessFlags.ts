"use client";

import { useEffect, useState } from "react";
import type { User } from "firebase/auth";

// Staff flags for the signed-in account, from the server. The admin and
// coaching lists are server-only (src/lib/serverAllowlists.ts) and never reach
// the browser; /api/access-flags verifies the Firebase ID token and answers
// { admin, coaching } for that account. Any failure reads as false.

export interface AccessFlags {
  admin: boolean;
  coaching: boolean;
  /** False until the server has answered for the current user. */
  ready: boolean;
}

/** Asks the server for the signed-in account's flags. Any failure reads as false. */
export async function fetchAccessFlags(user: User): Promise<{ admin: boolean; coaching: boolean }> {
  try {
    const idToken = await user.getIdToken();
    const res = await fetch("/api/access-flags", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
      cache: "no-store",
    });
    if (!res.ok) return { admin: false, coaching: false };
    const data = (await res.json().catch(() => null)) as { admin?: unknown; coaching?: unknown } | null;
    return { admin: data?.admin === true, coaching: data?.coaching === true };
  } catch {
    return { admin: false, coaching: false };
  }
}

export function useAccessFlags(user: User | null): AccessFlags {
  const [answer, setAnswer] = useState<{ uid: string; admin: boolean; coaching: boolean } | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void fetchAccessFlags(user).then((flags) => {
      if (!cancelled) setAnswer({ uid: user.uid, ...flags });
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // An answer only counts for the user it was fetched for.
  if (!user || !answer || answer.uid !== user.uid) return { admin: false, coaching: false, ready: !user };
  return { admin: answer.admin, coaching: answer.coaching, ready: true };
}
