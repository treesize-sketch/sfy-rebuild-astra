import { verifiedMember } from "@/server/identity";
import { lookupProduct } from "@/server/barcode";
import { checkRateLimit } from "@/server/rateLimit";
export async function POST(request:Request){
  if(!checkRateLimit(request,{key:"barcode",limit:30,windowMs:60000}).ok)return new Response(null,{status:429});
  if(!await verifiedMember(request))return new Response(null,{status:401});
  try{
    const body=await request.json().catch(()=>null);
    return Response.json({analysis:await lookupProduct(body?.code)});
  }catch{return new Response(null,{status:503});}
}
