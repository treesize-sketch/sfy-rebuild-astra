import { mailFixture } from "@/server/environment";
import type { leadMetaEvent } from "./metaEvents";

// The M50 fixture records only the event for deduplication. M54 owns matching.
export async function sendMetaConversion(input:{event:ReturnType<typeof leadMetaEvent>}) {
  const base=mailFixture();
  if (!base) return false;
  const response=await fetch(base+"/events", {
    method:"POST",redirect:"error",signal:AbortSignal.timeout(2500),
    headers:{"Content-Type":"application/json"},body:JSON.stringify(input)
  });
  return response.ok;
}
