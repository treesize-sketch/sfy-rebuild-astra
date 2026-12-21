import { syntheticMember,cleanPost,REACTIONS,tribeFilter,type CommunityMember,type CommunityPost } from "@/lib/community";
import { programPositionFor } from "@/lib/program";
import type { UserProfile } from "@/lib/profile";
import { localAdmin,verifiedMember } from "./identity";
import { communityReview } from "./environment";
import { checkRateLimit } from "./rateLimit";
import { draftIntro,digestFor } from "./communityCoach";
import { briefProvider } from "./gemini";
import { FieldValue } from "firebase-admin/firestore";

export async function communityRequest(request:Request,op:"intro"|"community-digest"|"feed"){
  if(!communityReview(request.headers.get("host")))return new Response(null,{status:404});
  if(!checkRateLimit(request,{key:op,limit:op==="feed"?80:20,windowMs:60000}).ok)return new Response(null,{status:429});
  try{
    const member=await verifiedMember(request);
    if(!member||!syntheticMember(member.email))return new Response(null,{status:403});
    const {uid}=member;
    const {db}=localAdmin();
    const profile=(await db.doc("users/"+uid).get()).data() as UserProfile;
    if(!profile)return new Response(null,{status:404});
    const pos=programPositionFor(profile);
    const self={uid,firstName:profile.name?.trim().split(/\s+/)[0]||"A member",goal:profile.primaryGoal||"balanced",
      ageBand:profile.ageBand||"30-44",blockKey:pos.block.key,blockName:pos.block.name,week:pos.week};
    const reply=(data:unknown)=>Response.json(data,{headers:{"Cache-Control":"private, no-store"}});
    if(op==="intro")return reply({intro:await draftIntro(profile,briefProvider())});
    const body=await request.json().catch(()=>null);
    const roster=db.collection("community_members"),feed=db.collection("community_posts");
    const me=roster.doc(uid);
    const now=new Date().toISOString();
    if(op==="feed" && body?.kind==="intro"){
      const text=cleanPost(body.text);
      if(!text)return new Response(null,{status:400});
      const post=feed.doc();
      await db.runTransaction(async tx=>{
        if((await tx.get(me)).exists)return;
        tx.create(me,{...self,joinedAt:now,lastActive:now});
        tx.create(post,{...self,kind:"intro",text,createdAt:now,reactions:{}});
      });
    }
    if(!(await me.get()).exists){
      const prior=await feed.where("uid","==",uid).where("kind","==","intro").limit(1).get();
      if(prior.empty)return op==="feed" && body?.kind==="read"?reply({introduced:false}):new Response(null,{status:403});
      await me.set({...self,joinedAt:prior.docs[0].get("createdAt")??now,lastActive:now},{merge:true});
    }
    if(op==="feed"){
      if(body?.kind==="win"||body?.kind==="checkin"){
        const text=cleanPost(body.text);
        if(!text)return new Response(null,{status:400});
        await feed.add({...self,kind:body.kind,text,createdAt:now,reactions:{}});
      }else if(body?.kind==="reaction"){
        if(!REACTIONS.some(r=>r.key===body.key)||typeof body.id!=="string"||!body.id||body.id.includes("/"))return new Response(null,{status:400});
        await feed.doc(body.id).update({["reactions."+body.key]:FieldValue.increment(1)});
      }else if(body?.kind!=="read"&&body?.kind!=="intro")return new Response(null,{status:400});
      await me.set({...self,lastActive:now},{merge:true});
    }
    const [people,recent]=await Promise.all([roster.orderBy("lastActive","desc").limit(60).get(),feed.orderBy("createdAt","desc").limit(60).get()]);
    const members=people.docs.map(d=>d.data() as CommunityMember);
    const posts=recent.docs.map(d=>({...d.data(),id:d.id,reactions:d.get("reactions")??{}} as CommunityPost));
    if(op==="community-digest")return reply(await digestFor(profile,tribeFilter(members,self),tribeFilter(posts,self),briefProvider()));
    return reply({introduced:true,members,posts,self});
  }catch{return new Response(null,{status:503});}
}
