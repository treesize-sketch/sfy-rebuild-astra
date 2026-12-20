import { checkRateLimit } from "@/server/rateLimit";
import { briefProvider } from "@/server/gemini";
import { parseVoice } from "@/server/parseVoice";

export const maxDuration = 60;
export type { SpokenSet as ParsedSet } from "@/lib/spokenSet";

export async function POST(req: Request) {
  const limit = checkRateLimit(req,{ key:"parse-set",limit:60,windowMs:60000 });
  if (!limit.ok) return Response.json({ error:"Try again shortly." },{ status:429 });
  const data = await req.json().catch(() => null);
  if (!data || typeof data.transcript !== "string" || !data.transcript.trim())
    return Response.json({ error:"no_transcript" },{status:400});
  return Response.json(await parseVoice(data,briefProvider()));
}
