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

export function syntheticMember(email?:string|null){
  return !!email && /^[^@\s]+@example\.test$/i.test(email);
}

export function cleanPost(raw:unknown){
  return typeof raw==="string"?raw.trim().slice(0,500):"";
}
