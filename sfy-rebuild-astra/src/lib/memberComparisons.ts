import { score } from "./performanceScoring";
import { resolveScoringProfile,liftRatio } from "./scoringProfile";
import { metricForSlug } from "./exerciseMetricMap";
import { demoSlugFor } from "./exerciseVideos";
import type { UserProfile } from "./profile";
import type { PRMap } from "./prs";

export function memberComparisons(profile:Partial<UserProfile>,records:PRMap,now=new Date()){
  const {age,sex}=resolveScoringProfile(profile,now);
  if(age==null||!sex)return [];
  const rows=[];
  for(const [name,r] of Object.entries(records)){
    const metricId=metricForSlug(demoSlugFor(name),profile.trainingStatus);
    if(!metricId||!r.bodyweightLb)continue;
    const value=liftRatio(r.e1rm,r.bodyweightLb);
    if(value==null)continue;
    const result=score({metricId,value,age,sex});
    if(result.category)rows.push({name,result});
  }
  const run=profile.cooperResults?.filter(r=>Number.isFinite(r?.vo2max)).sort((a,b)=>b.recordedAt.localeCompare(a.recordedAt))[0];
  if(run){
    const result=score({metricId:"vo2max",value:run.vo2max,age,sex});
    if(result.category)rows.push({name:"Cooper VO₂",result});
  }
  return rows;
}
