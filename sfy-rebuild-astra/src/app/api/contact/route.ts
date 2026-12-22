import { localAdmin, verifiedMember } from "@/server/identity";
import { contactRecord, deliverContact } from "@/server/contact";
import { hasCoachingException } from "@/lib/serverAllowlists";
import { checkRateLimit } from "@/server/rateLimit";

export async function POST(request:Request) {
  const rate=checkRateLimit(request,{key:"contact",limit:5,windowMs:60000});
  if(!rate.ok)return Response.json({error:"rate_limited"},{status:429,headers:{"Retry-After":String(rate.retryAfter)}});
  try {
    const member=await verifiedMember(request);
    if(!member)return Response.json({error:"invalid_token"},{status:401});
    const data=await request.json().catch(()=>null);
    const message=typeof data?.message==="string"?data.message.trim():"";
    if(message.length<2||message.length>2000)
      return Response.json({error:message.length>2000?"too_long":"empty_message"},{status:400});
    const {db}=localAdmin();
    const profile=(await db.collection("users").doc(member.uid).get()).data();
    const result=await deliverContact(contactRecord(member,profile??{},message,hasCoachingException(member.email)),
      record=>db.collection("messages").add(record));
    return Response.json(result,{status:result.ok?200:403});
  }catch{
    return Response.json({error:"message_delivery_failed"},{status:503});
  }
}
