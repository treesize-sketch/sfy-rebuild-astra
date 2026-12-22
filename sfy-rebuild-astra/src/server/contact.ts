import { canContactCoach } from "@/lib/access";
import { mailFixture } from "./environment";

type Member = {uid:string;email?:string};
type Profile = { name?:string;subscriptionStatus?:Parameters<typeof canContactCoach>[0]["subscriptionStatus"] };
export function contactRecord(member:Member,profile:Profile,message:string,onCoachingList:boolean) {
  const email=member.email?.trim().toLowerCase() ?? "";
  const entitled=canContactCoach({subscriptionStatus:profile.subscriptionStatus,
    onCoachingList});
  return {
    uid:member.uid, email, name:typeof profile.name==="string"?profile.name.slice(0,80):"",
    page:"settings",message,entitled,createdAt:new Date().toISOString()
  };
}

type RecordData=ReturnType<typeof contactRecord>;
export async function emailCoach(record:RecordData){
  const base=mailFixture();
  if(!base||!record.entitled)return false;
  const name=record.name.replace(/[\r\n]+/g," ").trim();
  const response=await fetch(base+"/emails",{
    method:"POST",headers:{"Content-Type":"application/json"},redirect:"error",
    signal:AbortSignal.timeout(5000),
    body:JSON.stringify({
      from:"app@example.test",to:["coach@example.test"],reply_to:record.email||undefined,
      subject:"New message from "+(name||"a member"),
      text:`From: ${name||"(no name)"} <${record.email||"no email"}>\nScreen: settings\n\n${record.message}`
    })
  });
  return response.ok;
}

export async function deliverContact(record:RecordData,store:(data:RecordData)=>Promise<unknown>,send=emailCoach){
  await store(record);
  if(!record.entitled)return {ok:false,storedInFirestore:true,emailed:false,error:"coaching_required"};
  const emailed=await send(record).catch(()=>false);
  return {ok:true,storedInFirestore:true,emailed};
}
