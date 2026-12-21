import {expect,it,vi} from "vitest";
import {improvementDelta,mergedReadings,validSnapshot} from "@/lib/longevity";
import {LONGEVITY_TESTS} from "@/lib/longevityTests";
import {showAgeGroupCompare} from "@/lib/revealPolish";
import {memberComparisons} from "@/lib/memberComparisons";
import {fallbackYouthspan,snapshotFor,unlockFor} from "@/server/youthspan";

const now=new Date("2026-10-09T00:00:00Z");
const old={chairStandSeconds:9,balanceSeconds:30,legacy:11};
it("longevityRoundTrip keeps untouched readings and scores personal changes in the right direction",()=>{
  expect(mergedReadings(old,{balanceSeconds:0})).toEqual({...old,balanceSeconds:0});
  for(const v of [{age:NaN},{deadHangSeconds:121},{floorSitRise:10.5},{balanceSeconds:61},{score:90},{reactionMs:-2}]){
    expect(mergedReadings(old,v)).toBeNull();
  }
  for(const t of LONGEVITY_TESTS){
    expect(improvementDelta(t,9,7)).toBe(t.better==="lower"?2:-2);
    expect(improvementDelta(t,undefined,7)).toBeNull();
  }
  expect(unlockFor({tierSource:"manual"},old,now)).toEqual({assessmentCompleted:true,programStartDate:"2026-10-02T00:00:00.000Z"});
  expect(unlockFor({assessmentCompleted:true},old,now)).toBeNull();
  expect(unlockFor({},{balanceSeconds:1},now)).toMatchObject({regressionsOn:true,tierSource:"auto"});
});

it("ageCompareOptOut respects dismissal and never infers missing chart inputs or historical weight",()=>{
  const input={finishedSessionCount:1,dismissed:false,birthYear:1980};
  expect(showAgeGroupCompare(input)).toBe(true);
  expect(showAgeGroupCompare({...input,dismissed:true})).toBe(false);
  expect(showAgeGroupCompare({...input,finishedSessionCount:0})).toBe(false);
  expect(showAgeGroupCompare({...input,sex:"prefer_not_to_say"})).toBe(false);
  const record={e1rm:180,weight:150,reps:6,date:now.toISOString()};
  const p={birthYear:1980,weight:150,sex:"female" as const};
  expect(memberComparisons(p,{"Back Squat":record},now)).toEqual([]);
  const r={...record,bodyweightLb:130};
  expect(memberComparisons({...p,sex:"prefer_not_to_say"},{"Back Squat":r},now)).toEqual([]);
  const rows=memberComparisons(p,{"Back Squat":r,"Dead hang":r,"Balance":r},now);
  expect(rows.map(row=>row.name)).toEqual(["Back Squat"]);
  expect(rows[0].result.populationCaveat).toBeTruthy();
});

it("youthspanFallback keeps qualitative coaching and rejects malformed results",async()=>{
  const safe=fallbackYouthspan(old);
  expect(validSnapshot(safe)).toBe(true);
  expect(await snapshotFor(null,old)).toEqual(safe);
  for(const result of [{...safe,score:130},{...safe,drivers:[null]},{...safe,label:"AI"}]){
    const generate=vi.fn(async()=>JSON.stringify(result));
    expect(await snapshotFor(null,old,generate)).toEqual(safe);
    expect(generate).toHaveBeenCalledTimes(2);
  }
  expect((await snapshotFor(null,old,async()=>JSON.stringify({...safe,score:67}))).score).toBe(67);
});
