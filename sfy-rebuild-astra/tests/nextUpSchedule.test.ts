import { expect,it } from "vitest";
import { progressFor } from "@/stores/progress";
import { serveSession } from "@/server/session";
import { trackForWeek } from "@/lib/sessionPlan";

it.each([[1,"push",true,2],[5,"pull",true,3],[22,"retest",false,4]] as const)(
 "uses the actual week %i schedule for the last and next days",async(week,block,onRamp,count)=>{
  const profile={programCursorWeek:week,onRamp};
  const now=new Date();
  const {days}=await (await serveSession(trackForWeek(profile,week,now))).json();
  expect(days).toHaveLength(count);
  const logs=Array.from({length:count},(_,i)=>({id:"week"+week+"_"+block+"_d"+i,data:{finishedAt:"done"}}));
  const before=progressFor(profile,logs.slice(0,-1),[],[],now);
  expect(before.week).toBe(week);
  expect(before.map.weeks[week].expected).toBe(count);
  expect(before.place.pointer?.dayId).toBe(count-1);
  expect(progressFor(profile,logs,[],[],now).week).toBe(week+1);
});
