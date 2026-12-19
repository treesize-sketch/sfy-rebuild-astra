import { NextRequest, NextResponse } from "next/server";
import { getBriefModel } from "@/lib/gemini";
import { canonBlock } from "@/lib/canon";
import type { UserProfile } from "@/lib/gemini";

export const maxDuration = 60;

// AI "your tribe" digest: looks at who in the community is like this user and what
// they're up to, then writes a warm momentum read + suggested connections. This is
// the adherence engine — connecting similar users so they stick.

interface MemberLite {
  firstName: string;
  goal: string;
  ageBand: string;
  blockName: string;
  week: number;
}
interface PostLite {
  firstName: string;
  kind: string;
  text: string;
}

export interface CommunityDigest {
  digest: string;
  connections: { firstName: string; why: string }[];
  nudge: string;
}

function buildPrompt(profile: UserProfile | null, members: MemberLite[], posts: PostLite[]): string {
  const me = `THIS MEMBER: name=${profile?.name || "the member"}, goal=${profile?.primaryGoal || "balanced"}, age=${profile?.ageBand || "unknown"}.`;
  const tribe = members.length
    ? members.slice(0, 12).map((m) => `- ${m.firstName} (${m.goal}, ${m.ageBand}, ${m.blockName} wk${m.week})`).join("\n")
    : "(no other members matched yet)";
  const activity = posts.length
    ? posts.slice(0, 10).map((p) => `- ${p.firstName} [${p.kind}]: ${p.text}`).join("\n")
    : "(no recent posts yet)";

  return `${canonBlock({})}

You write the "Your Tribe" panel for the SFY community tab. Goal: make this member feel they belong with people like them, and nudge one small social action that drives adherence.

${me}

OTHER MEMBERS LIKE THEM:
${tribe}

RECENT TRIBE ACTIVITY:
${activity}

Write:
- "digest": 2 sentences max on the momentum in their tribe right now. Warm, specific, real (reference real names/activity if present). If the community is brand new, make it inviting, not empty ("You're early — your tribe is just forming").
- "connections": up to 3 real members from the list above who are the best match for this person (similar goal or age or block). Each {firstName, why} — "why" is ONE short, specific reason they'd click (shared goal, same block, close in age). Use ONLY names from the list. If none, return [].
- "nudge": ONE concrete social action to take today, action-first ("Share your Week 1 win to start your tribe", "Cheer Maria's deadlift PR").

Respond with ONLY JSON: {"digest": string, "connections": [{"firstName": string, "why": string}], "nudge": string}`;
}

export async function POST(req: NextRequest) {
  const { profile, members, posts } = (await req.json().catch(() => ({}))) as {
    profile?: UserProfile | null;
    members?: MemberLite[];
    posts?: PostLite[];
  };

  const model = getBriefModel();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await model.generateContent(buildPrompt(profile ?? null, members ?? [], posts ?? []));
      let s = result.response.text().trim();
      if (s.startsWith("```")) s = s.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
      const parsed = JSON.parse(s) as CommunityDigest;
      return NextResponse.json({
        digest: parsed.digest || "Your tribe is just getting started — be the first to post.",
        connections: Array.isArray(parsed.connections) ? parsed.connections.slice(0, 3) : [],
        nudge: parsed.nudge || "Share a quick win to kick things off.",
        source: "live",
      });
    } catch (error) {
      console.error(`community-digest error (attempt ${attempt + 1}):`, error);
    }
  }
  // Graceful fallback so the panel always renders.
  return NextResponse.json({
    digest: "Your tribe is just getting started — be the first to share a win.",
    connections: [],
    nudge: "Post your goal so members like you can find you.",
    source: "fallback",
  });
}
