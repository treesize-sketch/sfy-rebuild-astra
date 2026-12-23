import { mergedReadings } from "@/lib/longevity";
import { LONGEVITY_TESTS } from "@/lib/longevityTests";
import { checkRateLimit } from "@/server/rateLimit";
import { fallbackYouthspan } from "@/server/youthspan";

const markers = new Set(LONGEVITY_TESTS.map(test => test.key));
export async function POST(request:Request) {
  const gate=checkRateLimit(request,{key:"snapshot-score",limit:12,windowMs:600000});
  if(!gate.ok)return new Response(null,{status:429,headers:{"Retry-After":String(gate.retryAfter)}});
  const body=await request.json().catch(()=>null);
  const values=mergedReadings({},body?.inputs);
  if(!values || Object.keys(values).some(key=>!markers.has(key)) ||
     values.chairStandSeconds===0 || values.reactionMs===0)
    return Response.json({error:"Invalid test results"},{status:400});
  // Same fixed scoring bands as the member fallback. No profile access or writes.
  const result=Object.keys(values).length ? fallbackYouthspan(values) : null;
  return Response.json({result},{headers:{"Cache-Control":"no-store"}});
}
