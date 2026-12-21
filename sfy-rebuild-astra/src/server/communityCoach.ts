import { canonBlock } from "@/lib/canon";
import { programPositionFor } from "@/lib/program";
import type { UserProfile } from "@/lib/profile";
import { foodVoice } from "@/lib/foodVoice";
import { generateChecked,memberVoice,type Generate } from "./gemini";

const GOAL_WORDS: Record<string, string> = {
  longevity: "staying strong and independent for the long haul",
  physique: "building muscle and looking awesome",
  performance: "getting more athletic and powerful",
  fat_loss: "leaning out and feeling lighter",
  balanced: "looking good, feeling good, and living long",
};

function fallbackIntro(profile: UserProfile, week: number, blockName: string): string {
  const name = (profile.name || "").split(" ")[0] || "Hi everyone";
  const goal = GOAL_WORDS[profile.primaryGoal] || "training for the next 40 years";
  const where = week === 0 ? "just getting started with my assessment" : `in ${blockName}, week ${week} of the cycle`;
  return `Hey, I'm ${name}! I'm here for ${goal}. Right now I'm ${where}. Excited to train alongside you all — let's keep each other showing up.`;
}

export async function draftIntro(userProfile:UserProfile,generate?:Generate){
  const pos = programPositionFor(userProfile);
  const name = (userProfile.name || "").split(" ")[0] || "a new member";

  const prompt = `You are helping a member of the SFY (Stronger. Faster. Younger.) plant-forward strength-and-longevity community write a short, friendly self-introduction to post to the community feed. Write it in FIRST PERSON, as if they wrote it themselves.

ABOUT THEM:
- First name: ${name}
- Goal: ${userProfile.primaryGoal} (${GOAL_WORDS[userProfile.primaryGoal] || "training for the long haul"})
- Training status: ${userProfile.trainingStatus}
- Age band: ${userProfile.ageBand}
- Diet: ${userProfile.dietaryPreference}
- Where they are: ${pos.week === 0 ? "just starting — assessment week" : `${pos.block.name}, week ${pos.week} of 22`}

RULES:
- Warm, genuine, a little excited — like introducing yourself to a supportive training group.
- 2–3 short sentences. Open with their name. Say what they're training for and where they're at. End with something inviting (looking forward to it, happy to cheer others on, etc.).
- Plant-positive and encouraging. NEVER mention grams, macros, or calorie numbers. Don't be salesy or robotic.

Respond with ONLY JSON of this exact shape: {"intro": string}`;


  const draft=await generateChecked(generate,prompt,data=>{
    const line=(data as {intro?:string})?.intro;
    return safe(line)&&line.length<=500?line.trim():null;
  });
  return draft??fallbackIntro(userProfile,pos.week,pos.block.name);
}

function safe(text:unknown):text is string{return foodVoice(text)&&memberVoice(text);}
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
  const me = `THIS MEMBER: name=${profile?.name?.split(" ")[0] || "the member"}, goal=${profile?.primaryGoal || "balanced"}, age=${profile?.ageBand || "unknown"}.`;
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


export async function digestFor(profile:UserProfile,members:MemberLite[],posts:PostLite[],generate?:Generate):Promise<CommunityDigest>{
  const names=new Set(members.slice(0,12).map(m=>m.firstName));
  const result=await generateChecked(generate,buildPrompt(profile,members,posts),raw=>{
    const d=raw as CommunityDigest;
    if(!safe(d?.digest)||!safe(d.nudge)||!Array.isArray(d.connections))return null;
    if(!d.connections.every(c=>safe(c?.firstName)&&names.has(c.firstName)&&safe(c.why)))return null;
    return {digest:d.digest,nudge:d.nudge,connections:d.connections.slice(0,3).map(({firstName,why})=>({firstName,why}))};
  });
  return result??{digest:"Your tribe is just getting started — be the first to share a win.",
    connections:[],nudge:"Post your goal so members like you can find you."};
}
