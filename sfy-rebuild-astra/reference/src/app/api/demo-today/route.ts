import { NextRequest, NextResponse } from "next/server";
import { getBriefModel } from "@/lib/gemini";
import { buildDemoBriefPrompt, parseDemoBrief } from "@/lib/brief";
import { checkRateLimit } from "@/lib/rateLimit";

export const maxDuration = 60;

// Public, no-auth endpoint powering the booth landing "Meet your AI coach" demo.
// Generates a personalized day-one brief live with Gemini.
// Rate-limited because it's unauthenticated and spends Gemini budget per call.
function demoFallbackBrief(firstName: string, goal: string) {
  const name = firstName.trim() || "friend";
  return {
    greeting: `Hey ${name}`,
    headline: "Day one, the SFY way",
    note: `Welcome in — here's the shape of a day built for ${goal || "the long haul"}: move with intention, eat plants first, and bank one small recovery win.`,
    blocks: [
      { label: "Move", text: "Do the short session below — three moves, about 15 minutes, joint-friendly." },
      { label: "Fuel", text: "Build one plate around beans and greens today — half the plate plants, plenty of colour." },
      { label: "Longevity", text: "Hold a single-leg balance for 30 seconds on each side — the simplest test of how well you'll age." },
    ],
    moves: [
      {
        name: "Goblet squat",
        prescription: "3 sets of 8",
        how: "Hold any weight (or nothing) at your chest, sit down and back like into a chair, stand tall — slow and controlled.",
      },
      {
        name: "Incline push-up",
        prescription: "3 sets of 8",
        how: "Hands on a counter or sturdy table, body in one straight line, lower your chest, press away.",
      },
      {
        name: "Single-leg balance",
        prescription: "30 seconds per side",
        how: "Stand near a wall, lift one foot, eyes forward — touch the wall any time you need.",
      },
    ],
    encouragement: "Consistency wins. One good day at a time.",
  };
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, { key: "demo-today", limit: 8, windowMs: 60_000 });
  if (!rl.ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(rl.retryAfter) } });
  }

  const { firstName, goal, age, equipment, context } = (await req.json().catch(() => ({}))) as {
    firstName?: string;
    goal?: string;
    age?: string;
    equipment?: string;
    context?: string;
  };
  const safeFirst = String(firstName || "").slice(0, 40);
  const safeGoal = String(goal || "general fitness").slice(0, 60);
  const safeAge = String(age || "an adult").slice(0, 30);
  const safeEquipment = String(equipment || "").slice(0, 60);
  const safeContext = String(context || "").slice(0, 240);
  const prompt = buildDemoBriefPrompt({
    firstName: safeFirst,
    goal: safeGoal,
    age: safeAge,
    equipment: safeEquipment,
    context: safeContext,
  });
  const model = getBriefModel();

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await model.generateContent(prompt);
      const brief = parseDemoBrief(result.response.text());
      if (brief.note && brief.blocks.length > 0) {
        return NextResponse.json({ brief, source: "live" });
      }
      console.error(`demo-today: empty brief (attempt ${attempt + 1})`);
    } catch (error) {
      console.error(`demo-today error (attempt ${attempt + 1}):`, error);
    }
  }
  // Never hard-fail the booth screen — it's a live demo to strangers.
  return NextResponse.json({ brief: demoFallbackBrief(safeFirst, safeGoal), source: "fallback" });
}
