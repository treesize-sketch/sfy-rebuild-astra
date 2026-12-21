import { verifiedMember,localAdmin } from "@/server/identity";
import { checkRateLimit } from "@/server/rateLimit";
import { coachChat,chatProvider } from "@/server/chat";
import { readMessages } from "@/lib/chat";
import { historyOf } from "@/lib/meal";
import type { UserProfile } from "@/lib/profile";
import { foodVoice } from "@/lib/foodVoice";
export const maxDuration=60;

export async function POST(request:Request){
  if(!checkRateLimit(request,{key:"chat",limit:30,windowMs:60000}).ok)return new Response(null,{status:429});
  try{
    const member=await verifiedMember(request);
    if(!member)return new Response(null,{status:401});
    const body=await request.json().catch(()=>null);
    const messages=readMessages(body?.messages)?.slice(-40);
    const last=messages?.at(-1);
    if(!messages||last?.role!=="user"||!last.content.trim()||messages.some(m=>m.content.length>8000))
      return new Response(null,{status:400});
    const account=await localAdmin().db.doc("users/"+member.uid).get();
    if(!account.exists)return new Response(null,{status:404});
    const state=body.recent??{};
    const recentPlates=historyOf(state.recentPlates).slice(0,5);
    const recent={
      recentPlates,recentMeals:recentPlates.slice(0,3).map(m=>m.meal),
      recentPRs:Array.isArray(state.recentPRs)?state.recentPRs.slice(0,3).filter(foodVoice):[],
      streak:Number.isSafeInteger(state.streak)?state.streak:undefined,
      daysSinceLastActivity:Number.isSafeInteger(state.daysSinceLastActivity)?state.daysSinceLastActivity:undefined,
      youthspanScore:Number.isFinite(state.youthspanScore)?state.youthspanScore:undefined,
      weakestMarker:foodVoice(state.weakestMarker)?state.weakestMarker:undefined
    };
    const reply=await coachChat(account.data() as UserProfile,recent,last.content,chatProvider(messages));
    return Response.json(reply,{headers:{"Cache-Control":"private, no-store"}});
  }catch{return new Response(null,{status:503});}
}
