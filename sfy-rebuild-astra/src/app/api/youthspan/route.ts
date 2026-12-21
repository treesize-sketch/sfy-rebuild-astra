import { localAdmin,verifiedMember } from "@/server/identity";
import { checkRateLimit } from "@/server/rateLimit";
import { briefProvider } from "@/server/gemini";
import { snapshotFor,unlockFor } from "@/server/youthspan";
import { mergedReadings,type LongevitySession } from "@/lib/longevity";
import type { UserProfile } from "@/lib/profile";
import { programPositionFor } from "@/lib/program";

export const maxDuration=60;
export async function POST(request:Request){
  const gate=checkRateLimit(request,{key:"youthspan",limit:12,windowMs:600000});
  if(!gate.ok)return new Response(null,{status:429,headers:{"Retry-After":String(gate.retryAfter)}});
  const member=await verifiedMember(request);
  if(!member)return new Response(null,{status:401});
  const body=await request.json().catch(()=>null);
  try{
    const {db}=localAdmin();
    const account=db.doc("users/"+member.uid);
    const history=db.collection("longevity_tests/"+member.uid+"/sessions");
    const newest=history.orderBy("takenAt","desc").limit(1);
    const [accountDoc,prior]=await Promise.all([account.get(),newest.get()]);
    const profile=accountDoc.data() as UserProfile;
    if(!profile)return new Response(null,{status:404});
    const last=prior.docs[0];
    const values=mergedReadings(last?.get("values")??{},body?.inputs);
    if(!values)return new Response(null,{status:400});
    const result=await snapshotFor(profile,values,briefProvider());
    const now=new Date();
    const session:LongevitySession={takenAt:now.toISOString(),week:programPositionFor(profile,now).week,
      values,score:result.score,label:result.label};
    const patch=unlockFor(profile,values,now);
    const target=history.doc();
    const committed=await db.runTransaction(async tx=>{
      const current=await tx.get(account);
      const recent=(await tx.get(newest)).docs[0];
      if(!current.updateTime?.isEqual(accountDoc.updateTime!)||recent?.id!==last?.id||
        (recent && !recent.updateTime.isEqual(last.updateTime)))return false;
      tx.create(target,session);
      if(patch)tx.update(account,patch);
      return true;
    });
    if(!committed)return new Response(null,{status:409});
    return Response.json({result,session,patch},{headers:{"Cache-Control":"private, no-store"}});
  }catch{return new Response(null,{status:503});}
}
