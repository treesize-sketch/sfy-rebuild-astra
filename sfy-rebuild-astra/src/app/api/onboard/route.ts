import {checkRateLimit} from "@/server/rateLimit";
import {briefProvider} from "@/server/gemini";
import {onboardingTurn} from "@/server/onboard";

export const maxDuration=60;
export async function POST(request:Request){
  const rate=checkRateLimit(request,{key:"onboard",limit:30,windowMs:60000});
  if(!rate.ok)return Response.json({error:"rate_limited"},{status:429,headers:{"Retry-After":String(rate.retryAfter)}});
  const data=await request.json().catch(()=>null);
  if(!data||!Array.isArray(data.history)||data.history.length>30||
    !data.history.every((m:{role?:unknown;text?:unknown})=>m&&(m.role==="coach"||m.role==="user")&&
      typeof m.text==="string"&&m.text.length<=1200))
    return Response.json({error:"bad_request"},{status:400});
  return Response.json(await onboardingTurn(data.history,data.known,briefProvider()));
}
