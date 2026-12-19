import { NextRequest, NextResponse } from "next/server";
import { getCoachModel, buildSystemPrompt } from "@/lib/gemini";
import { parseSpotterAction } from "@/lib/spotterActions";
import type { UserProfile, RecentState } from "@/lib/gemini";

// Spotter chat grounds answers in the FULL SFY knowledge bases, so the prompt
// is large and the Gemini call can take a while — give the function room so it
// doesn't hit the platform's default timeout (which surfaces as "failed to get
// response"). Vercel reads this export.
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const { messages, userProfile, recent } = await req.json();
    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json({ error: "No message provided" }, { status: 400 });
    }

    // Tools on: Spotter can navigate, adjust today's workout, or set nutrition level.
    const model = getCoachModel(true);
    const systemPrompt = buildSystemPrompt(userProfile as UserProfile | null, recent as RecentState | undefined);

    // Filter to only user/assistant messages, skip the initial welcome message
    const historyMessages = messages
      .slice(0, -1)
      .filter((m: { role: string; content: string }) => m.role === "user" || m.role === "assistant");

    // Gemini requires the first message to be from the user — drop leading assistant messages
    const firstUserIdx = historyMessages.findIndex((m: { role: string }) => m.role === "user");
    const validHistory = firstUserIdx >= 0 ? historyMessages.slice(firstUserIdx) : [];

    const chat = model.startChat({
      history: validHistory.map((m: { role: string; content: string }) => ({
        role: m.role === "user" ? "user" : "model",
        parts: [{ text: m.content }],
      })),
      systemInstruction: { role: "user", parts: [{ text: systemPrompt }] },
    });

    const lastMessage = messages[messages.length - 1];

    // One quiet retry on a transient failure before giving up.
    let lastErr: unknown = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await chat.sendMessage(lastMessage.content);
        const response = result.response;

        // Function call → validated action the client executes (navigate / adjust / level).
        const calls = response.functionCalls();
        if (calls && calls.length > 0) {
          const action = parseSpotterAction(calls[0].name, calls[0].args);
          let text = "";
          try {
            text = response.text();
          } catch {} // text() can throw when the reply is a pure function call
          if (action) return NextResponse.json({ response: text, action });
          // Invalid args — fall through with whatever text we have.
          if (text) return NextResponse.json({ response: text });
          return NextResponse.json({
            response: "I tried to do that for you but hit a snag — tell me a bit more and I'll try again.",
          });
        }

        // text() throws when the reply was safety-blocked or came back empty —
        // that's a per-message condition (injury/medical topics used to trip it),
        // not a transient outage. Answer like a coach instead of erroring.
        let text = "";
        try {
          text = response.text();
        } catch {
          const finish = response.candidates?.[0]?.finishReason;
          console.error(`Chat: no text in reply (finishReason=${finish ?? "none"}, blockReason=${response.promptFeedback?.blockReason ?? "none"})`);
          return NextResponse.json({
            response:
              "I want to be careful with that one — if this is about a symptom that's worrying you, a medical professional should take a look. For training, tell me the movement and where you feel it, and I'll adjust today's session around it.",
          });
        }
        return NextResponse.json({ response: text });
      } catch (e) {
        lastErr = e;
        console.error(`Chat API error (attempt ${attempt + 1}):`, e);
      }
    }
    throw lastErr;
  } catch (error) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      { error: "Spotter took too long to respond. Give it another try in a moment." },
      { status: 500 }
    );
  }
}
