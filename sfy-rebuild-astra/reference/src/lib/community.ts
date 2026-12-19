// community.ts — Firestore data layer for the SFY "tribe" community.
// Adherence is the whole game; connecting similar users is how we drive it.
//
// Two public collections (readable by any signed-in member, written only by the owner):
//   community_members/{uid}  — a minimal public profile so we can match "people like you"
//   community_posts/{id}     — wins / check-ins / intros, with reaction counts
//
// We deliberately query recent docs and filter the "tribe" client-side so Derek
// doesn't have to create Firestore composite indexes for beta.

import {
  collection,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  getDocs,
  query,
  orderBy,
  limit,
  increment,
} from "firebase/firestore";
import { db } from "./firebase";
import type { UserProfile } from "./gemini";
import type { ProgramPosition } from "./program";

export type PostKind = "win" | "checkin" | "intro";

export interface CommunityPost {
  id: string;
  uid: string;
  firstName: string;
  goal: string;
  blockKey: string;
  blockName: string;
  week: number;
  ageBand: string;
  kind: PostKind;
  text: string;
  createdAt: string; // ISO — sorts lexicographically
  reactions: Record<string, number>;
}

export interface CommunityMember {
  uid: string;
  firstName: string;
  goal: string;
  ageBand: string;
  blockKey: string;
  blockName: string;
  week: number;
  joinedAt: string;
  lastActive: string;
}

export const REACTIONS: { key: string; emoji: string; label: string }[] = [
  { key: "cheer", emoji: "🎉", label: "Cheer" },
  { key: "strong", emoji: "💪", label: "Strong" },
  { key: "fire", emoji: "🔥", label: "Fire" },
  { key: "heart", emoji: "💚", label: "Respect" },
];

const firstNameOf = (p?: UserProfile | null) => (p?.name || "").split(" ")[0] || "A member";

/** Upsert the user's public community profile. Call on community page load. */
export async function ensureMember(uid: string, profile: UserProfile | null, pos: ProgramPosition): Promise<void> {
  const now = new Date().toISOString();
  await setDoc(
    doc(db, "community_members", uid),
    {
      uid,
      firstName: firstNameOf(profile),
      goal: profile?.primaryGoal || "balanced",
      ageBand: profile?.ageBand || "30-44",
      blockKey: pos.block.key,
      blockName: pos.block.name,
      week: pos.week,
      joinedAt: now, // setDoc merge keeps the earliest only if we guard; fine for beta
      lastActive: now,
    },
    { merge: true }
  );
}

/** Share a win / check-in / intro to the feed. */
export async function createPost(
  uid: string,
  profile: UserProfile | null,
  pos: ProgramPosition,
  kind: PostKind,
  text: string
): Promise<void> {
  await addDoc(collection(db, "community_posts"), {
    uid,
    firstName: firstNameOf(profile),
    goal: profile?.primaryGoal || "balanced",
    blockKey: pos.block.key,
    blockName: pos.block.name,
    week: pos.week,
    ageBand: profile?.ageBand || "30-44",
    kind,
    text: text.slice(0, 500),
    createdAt: new Date().toISOString(),
    reactions: {},
  });
}

/** Add one reaction to a post (count only; light double-tap guard lives in the UI). */
export async function reactToPost(postId: string, reactionKey: string): Promise<void> {
  await updateDoc(doc(db, "community_posts", postId), {
    [`reactions.${reactionKey}`]: increment(1),
  });
}

/** Most recent posts across the whole community (tribe filtering happens in the UI). */
export async function fetchRecentPosts(max = 60): Promise<CommunityPost[]> {
  const snap = await getDocs(query(collection(db, "community_posts"), orderBy("createdAt", "desc"), limit(max)));
  return snap.docs.map((d) => {
    const data = d.data() as Omit<CommunityPost, "id">;
    return { id: d.id, ...data, reactions: data.reactions || {} };
  });
}

/** Recent members (tribe filtering happens in the UI). */
export async function fetchMembers(max = 60): Promise<CommunityMember[]> {
  const snap = await getDocs(query(collection(db, "community_members"), orderBy("lastActive", "desc"), limit(max)));
  return snap.docs.map((d) => d.data() as CommunityMember);
}

/** "Your tribe" = same primary goal. Falls back to ageBand overlap if goal is thin. */
export function tribeFilter<T extends { goal: string; ageBand: string; uid: string }>(
  items: T[],
  me: { goal: string; ageBand: string; uid: string }
): T[] {
  const sameGoal = items.filter((i) => i.uid !== me.uid && i.goal === me.goal);
  if (sameGoal.length >= 3) return sameGoal;
  // thin tribe — widen to same age band so the feed never feels empty
  const widened = items.filter((i) => i.uid !== me.uid && (i.goal === me.goal || i.ageBand === me.ageBand));
  return widened;
}
