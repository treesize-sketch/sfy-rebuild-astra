import { silentTargetsBlock,type LoggedPlate } from "@/lib/nutritionTargets";
import { programPositionFor } from "@/lib/program";
import { cardioCoachBlock,cardioStatus,type CardioEntry } from "@/lib/cardioMaintenance";
import { applyHomeCoachLines,buildTodayBriefPrompt,fallbackBrief,safeParseBrief,withFirstVisitFocus,type RecentContext } from "@/lib/brief";
import { dropOffSessionLiftSentences,offSessionLifts,resolveBriefSession,weekdayFor } from "@/lib/briefSession";
import { effectiveTimeTier,isOnRamp } from "@/lib/onRamp";
import type { UserProfile } from "@/lib/profile";
import type { SavedSession } from "@/stores/history";
import { generateChecked,memberVoice,type Generate } from "./gemini";

export async function dailyCoach({profile,now,sessionInput,saved,entries,recent,timeZone,plates=[]}:{
  profile:UserProfile;now:Date;sessionInput:unknown;saved?:SavedSession;entries:CardioEntry[];
  plates?:LoggedPlate[];recent:RecentContext;timeZone:unknown
},generate?:Generate){
  const position=programPositionFor(profile,now);
  const onRamp=isOnRamp(profile);
  const dayName=weekdayFor(timeZone, now);
  const resolved=resolveBriefSession(sessionInput,{
    timeTier:effectiveTimeTier(profile,position.week),equipmentTier:profile.equipmentTier,onRamp,regressionsOn:profile.regressionsOn
  });
  const session=resolved && resolved.pointer.blockKey===position.block.key && resolved.pointer.weekInBlock===position.weekInBlock
    ? {...resolved,isToday:resolved.weekday===dayName} : undefined;
  if(session && saved?.segments?.length){
    session.lifts=saved.segments.flatMap(s=>s.kind==="exercises"?s.exercises.map(e=>e.name):s.kind==="superset"?[s.a.name,s.b.name]:[]);
  }
  const block=position.block.key;
  const status=cardioStatus({block,weekInBlock:position.weekInBlock,entries,onRamp,now});
  const context={profile,position,recent};
  const prompt=buildTodayBriefPrompt({...context,dayName,session,coachBlocks:[cardioCoachBlock({status,block}),silentTargetsBlock({profile,recentPlates:plates})]});
  let invalid=false;
  const generated=await generateChecked(generate,prompt,raw=>{
    const brief=safeParseBrief(JSON.stringify(raw));
    if(!brief || !memberVoice(JSON.stringify(brief)) || /\b\d+\s*(g|grams?|kcal|calories?)\b/i.test(JSON.stringify(brief))) return null;
    if(session && offSessionLifts(brief.note, session.lifts).length){
      if(!invalid){invalid=true;return null;}
      brief.note=dropOffSessionLiftSentences(brief.note, session.lifts);
      if(offSessionLifts(brief.note, session.lifts).length) return null;
    }
    if(session && offSessionLifts(JSON.stringify([brief.focus,brief.blocks]),session.lifts).length) return null;
    return brief;
  });
  const brief=withFirstVisitFocus(generated??fallbackBrief(context),{recent,week:position.week});
  return applyHomeCoachLines(brief,{onRamp,position});
}
