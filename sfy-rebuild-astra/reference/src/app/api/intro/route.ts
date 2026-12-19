import { NextRequest, NextResponse } from "next/server";
import { getBriefModel } from "@/lib/gemini";
import { programPositionFor } from "@/lib/program";
import type { UserProfile } from "@/lib/gemini";

export const maxDuration = 60;

// Drafts a warm, first-person community intro from the member's profile, so the
// "introduce yourself" ice-breaker on the Community tab is one tap, not a blank box.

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

export async function POST(req: NextRequest) {
  const { userProfile } = (await req.json().catch(() => ({}))) as { userProfile?: UserProfile | null };
  if (!userProfile) {
    return NextResponse.json({ error: "no_profile" }, { status: 400 });
  }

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

  try {
    const model = getBriefModel();
    const result = await model.generateContent(prompt);
    let s = result.response.text().trim();
    if (s.startsWith("```")) s = s.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    const parsed = JSON.parse(s) as { intro?: string };
    const intro = (parsed.intro || "").trim();
    if (intro) return NextResponse.json({ intro });
  } catch (error) {
    console.error("intro error:", error);
  }

  return NextResponse.json({ intro: fallbackIntro(userProfile, pos.week, pos.block.name) });
}
