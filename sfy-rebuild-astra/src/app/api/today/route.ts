import { displayPRName,isTrackedPRName } from "@/lib/prRules";
import { weakestLongevityTest } from "@/lib/longevityTests";
import { historyOf } from "@/lib/meal";
import { checkRateLimit } from "@/server/rateLimit";
import { verifiedMember,localAdmin } from "@/server/identity";
import { dailyCoach } from "@/server/dailyCoach";
import { briefProvider } from "@/server/gemini";
import { parseSessionPointer } from "@/lib/briefSession";
import { absWeekFor } from "@/lib/sessionPlan";
import { programPositionFor,type BlockKey } from "@/lib/program";
import type { UserProfile } from "@/lib/profile";
import type { SavedSession } from "@/stores/history";
import type { CardioEntry } from "@/lib/cardioMaintenance";
export const maxDuration=60;

export async function POST(request:Request) {
  const limit=checkRateLimit(request,{key:"today",limit:30,windowMs:60000});
  if(!limit.ok) return Response.json({error:"Try later"},{status:429});
  try {
    const member=await verifiedMember(request);
    if(!member) return Response.json({error:"Sign in"},{status:401});
    const body=await request.json().catch(()=>null);
    if(!body || typeof body!=="object") return Response.json({error:"Bad input"},{status:400});
    const {db}=localAdmin();
    const [account,game,latest,prs]=await Promise.all([db.doc("users/"+member.uid).get(),db.doc("gamification/"+member.uid).get(),
      db.collection("longevity_tests/"+member.uid+"/sessions").orderBy("takenAt","desc").limit(1).get().catch(()=>null),
      db.doc("workouts/"+member.uid+"/meta/prs").get().catch(()=>null)]);
    const snapshot=latest?.docs[0]?.data();
    if(!account.exists) return Response.json({error:"Missing profile"},{status:404});
    const profile=account.data() as UserProfile;
    const now=new Date();
    const position=programPositionFor(profile,now);
    const pointer=parseSessionPointer(body.session);
    let saved:SavedSession|undefined;
    if(pointer && pointer.blockKey===position.block.key && pointer.weekInBlock===position.weekInBlock){
      const week=absWeekFor(pointer.blockKey as BlockKey,pointer.weekInBlock);
      const id="week"+week+"_"+pointer.blockKey+"_d"+pointer.dayId;
      saved=(await db.doc("workouts/"+member.uid+"/sessions/"+id).get()).data();
    }
    const entries:CardioEntry[]=Array.isArray(body.cardioEntries)?body.cardioEntries.slice(0,40)
      .filter((e:CardioEntry)=>e && ["hiit","liss"].includes(e.kind) && typeof e.date==="string")
      .map((e:CardioEntry)=>({kind:e.kind,date:e.date.slice(0,10)})):[];
    const records:Record<string,{date?:string}>=prs?.get("records")??{};
    const recentPRs=Object.entries(records)
      .filter(([name,r])=>r?.date&&isTrackedPRName(name)).sort(([,a],[,b])=>String(b.date).localeCompare(String(a.date)))
      .slice(0,3).map(([name])=>displayPRName(name));
    const plates=historyOf(body.recentPlates);
    const last=game.data()?.lastDate;
    const elapsed=typeof last==="string"?Math.floor((now.getTime()-Date.parse(last))/86400000):NaN;
    const recent={recentPRs,recentMeals:plates.slice(0,3).map(m=>m.meal),
      daysSinceLastActivity:elapsed>=0?elapsed:undefined,youthspanScore:typeof snapshot?.score==="number"?snapshot.score:undefined,
      weakestMarker:snapshot?.values?weakestLongevityTest(snapshot.values)??undefined:undefined,
      totalCheckIns:game.data()?.totalCheckIns??0,streak:game.data()?.currentStreak??0};
    const brief=await dailyCoach({profile,now,sessionInput:pointer,saved,entries,recent,plates,timeZone:body.timeZone},briefProvider());
    return Response.json({brief},{headers:{"Cache-Control":"private, no-store"}});
  } catch {return Response.json({error:"Brief unavailable"},{status:503});}
}
