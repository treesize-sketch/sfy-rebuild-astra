import { canonBlock } from "@/lib/canon";
import { silentTargetsBlock, type LoggedPlate } from "@/lib/nutritionTargets";
import type { UserProfile } from "@/lib/profile";
import { historyOf,mealAnalysis,type MealAnalysis } from "@/lib/meal";
import { foodVoice } from "@/lib/foodVoice";
import { buildWeeklyNotePrompt,mealsInLastDays,parseWeeklyNote,shouldGenerateWeeklyNote } from "@/lib/nutritionWeek";
import { briefProvider,generateChecked,memberVoice,type Generate } from "./gemini";
import { localAdmin,verifiedMember } from "./identity";
import { checkRateLimit } from "./rateLimit";
export function buildMealPrompt(profile: UserProfile | null, recentPlates: LoggedPlate[] = []): string {
  const goal = profile?.primaryGoal ?? "balanced";
  const diet = profile?.dietaryPreference ?? "mostly_plant";
  return `${canonBlock({ nutrition: true })}

${silentTargetsBlock({ profile: profile ?? {}, recentPlates })}

You are Spotter, the coach inside the SFY (Stronger. Faster. Younger.) app, looking at a photo of the user's meal. Coach them in the SFY plant-forward style.

USER: goal = ${goal}; diet = ${diet}.

VOICE & RULES:
- Warm, encouraging, plant-celebrating. Never shame food. NEVER give calorie numbers or gram targets — keep protein qualitative ("light/solid/hearty").
- TIGHT & SPECIFIC: each "observations" item is a short phrase (≤ 8 words), naming what you see ("hearty lentils", "lots of greens", "no protein source"). 2–4 items max.
- "coachTip": ONE specific action that STARTS with a verb and names a real food ("Add a scoop of beans for staying power", "Repeat this plate — the balance is great"). One sentence. Tie it to their goal.
- If you can't clearly tell what the food is, say so gently in "meal" and keep observations cautious.
- If the image is clearly not food, set meal to "That doesn't look like a meal!" and keep the rest brief and friendly.
- Disordered-eating safety: stay positive and food-celebrating; never suggest restriction or skipping meals.

WHEN THE PLATE IS A TREAT (cake, ice cream, fries, pizza, a pastry, a drink — anything the member might expect to be told off for). This is how Derek actually responds, and it is not optional:
- FIRST, enjoy it with them. Genuinely. "That looks delicious." Name the thing.
- THEN the reframe, once: treating yourself now and then is what makes it easy to stay on track the rest of the time. 80/20 is designed in, not a failure of it.
- Then STOP. No compensating workout, no "we'll balance that out tomorrow", no swap suggestion, no nutrition tip bolted onto the end. The coaching IS the permission. "coachTip" here should be about enjoying it or about the next normal meal, never about undoing this one.
- The ONE exception — treats have been frequent lately (the silent observation section will tell you if the recent plates are drifting): stay just as warm, and add Derek's line rather than a lecture — they are always one meal and one workout away from being right back on track. Say it once. Never count treats out loud, never say "again", never imply a streak of failures.
- Never use the words cheat, guilty, guilt-free, naughty, sinful, earned, or damage.

Respond with ONLY JSON of this exact shape:
{"meal": string, "observations": [string], "plantStrength": string, "proteinFeel": "light"|"solid"|"hearty", "coachTip": string}`;
}

// Friendly, on-brand "couldn't read the plate" response so the UI never hard-fails.
export function fallbackMeal(): MealAnalysis {
  return {
    meal: "Your plate",
    observations: ["couldn't read the photo clearly"],
    plantStrength: "Give it another go — natural light helps a lot.",
    proteinFeel: "solid",
    coachTip: "Snap one more shot from a bit further back so I can coach the whole plate.",
  };
}

// 5 MB cap on the raw base64 (≈ 3.75 MB binary) — anything bigger and Gemini
// rejects it anyway. Keeps the endpoint from being a free image-relay.
const MAX_IMAGE_B64 = 5_000_000;
const ALLOWED_MIME = /^image\/(jpeg|png|webp|heic|heif)$/i;


export async function coachMeal(profile:UserProfile,plates:LoggedPlate[],generate?:Generate){
  const analysis=await generateChecked(generate,buildMealPrompt(profile,plates),data=>
    memberVoice(JSON.stringify(data))?mealAnalysis(data):null);
  return analysis?{analysis,source:"live"}:{analysis:fallbackMeal(),source:"fallback"};
}

export async function weekNote(profile:UserProfile,raw:unknown,generate?:Generate){
  const meals=mealsInLastDays(historyOf(raw),7);
  if(!shouldGenerateWeeklyNote(meals)) return null;
  return generateChecked(generate,buildWeeklyNotePrompt(meals,profile),data=>{
    if(typeof (data as {note?:unknown})?.note!=="string") return null;
    const note=parseWeeklyNote(JSON.stringify(data));
    return foodVoice(note)&&memberVoice(note)?note:null;
  });
}

export function imageError(data:unknown,mime:unknown){
  if(typeof data!=="string" || !data) return 400;
  if(data.length>MAX_IMAGE_B64) return 413;
  if(typeof mime!=="string" || !ALLOWED_MIME.test(mime)) return 415;
  return /^[a-z0-9+/]+={0,2}$/i.test(data) && data.length%4===0?0:400;
}

export async function nutritionRequest(request:Request,key:"meal"|"nutrition-week"){
  if(!checkRateLimit(request,{key,limit:20,windowMs:60000}).ok) return new Response(null,{status:429});
  try{
    const member=await verifiedMember(request);
    if(!member) return new Response(null,{status:401});
    const body=await request.json().catch(()=>null);
    if(!body || typeof body!=="object") return new Response(null,{status:400});
    const profile=(await localAdmin().db.doc("users/"+member.uid).get()).data() as UserProfile;
    if(!profile) return new Response(null,{status:404});
    const options={headers:{"Cache-Control":"private, no-store"}};
    if(key==="nutrition-week") return Response.json({note:await weekNote(profile,body.meals,briefProvider())},options);
    const mimeType=body.mimeType??"image/jpeg",data=body.imageBase64;
    const status=imageError(data,mimeType);
    if(status) return new Response(null,{status});
    const coached=await coachMeal(profile,historyOf(body.recentPlates),briefProvider({mimeType,data}));
    return Response.json(coached,options);
  }catch{return new Response(null,{status:503});}
}
