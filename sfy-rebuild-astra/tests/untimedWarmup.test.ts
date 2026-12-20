import { expect,it } from "vitest";
import { serveSession } from "@/server/session";
import { serveAdjustment } from "@/server/adjust";
import { trackForWeek } from "@/lib/sessionPlan";
import { equipClassic } from "@/stores/equipment";
import { reopenDay } from "@/stores/history";
import { resetAdjustment } from "@/lib/adjustDay";
import { flattenSegments } from "@/lib/adjustSegments";
import { estimateExerciseMinutes } from "@/lib/adjust";

async function weekOne() {
  const response = await serveSession({...trackForWeek({timeTier:"efficient"},1,new Date()),dayId:0});
  const { session } = await response.json();
  return equipClassic("example","full_gym",session.exercises,null).segments;
}

it("prices an untimed warmup at ten without altering the source or cooldown",async()=>{
  const segments = await weekOne();
  const {flat} = flattenSegments(segments);
  expect(segments[0]).toMatchObject({durationMin:0,id:"warmup"});
  expect(estimateExerciseMinutes(flat[0])).toBe(10);
  expect(estimateExerciseMinutes({...flat[0],coachingCue:"0 min"})).toBe(10);
  expect(estimateExerciseMinutes(flat.at(-1)!)).toBe(0);
  for(const [mode,note] of [["pain","left knee"],["equipment","no barbell"]]){
    const result = await (await serveAdjustment({segments,mode,note})).json();
    expect(result.adjustedSegments.changes.length).toBeGreaterThan(0);
    expect(result.adjustedSegments.segments[0].durationMin).toBe(10);
  }
});

it.each([{ageBand:"65+"},{regressionsOn:true},{injuries:[{region:"knee",since:"2026-01-01"}]}])(
  "enforces the five-minute floor through trim, reload and reset for %j",async userProfile=>{
    const segments = await weekOne();
    for(const minutes of [10,32,35,37,40,50]){
      const result = await (await serveAdjustment({segments,userProfile,mode:"time",note:minutes+" minutes"})).json();
      if(minutes===10){expect(result.split.message).toBeTruthy();continue;}
      const adjusted=result.adjustedSegments;
      expect(adjusted.estimatedMinutes).toBeLessThanOrEqual(minutes);
      const warm=adjusted.segments[0].durationMin;
      expect(warm).toBeGreaterThanOrEqual(5);
      if(minutes===35) expect(warm).toBe(5);
      const saved={segments:adjusted.segments,originalSegments:segments};
      const resumed=reopenDay(segments,saved);
      expect(resumed[0]).toMatchObject({durationMin:warm});
      expect(resetAdjustment({...saved,segments:resumed})?.segments).toEqual(segments);
    }
});
