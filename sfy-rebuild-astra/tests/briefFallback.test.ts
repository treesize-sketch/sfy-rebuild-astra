import {it,expect,vi} from "vitest";
import {dailyCoach} from "@/server/dailyCoach";
import type {UserProfile} from "@/lib/profile";

const input={profile:{name:"Casey",programCursorWeek:1,timeTier:"efficient",equipmentTier:"full_gym"} as UserProfile,
  now:new Date("2026-10-05T10:00:00Z"),sessionInput:{blockKey:"push",weekInBlock:1,dayId:0},
  entries:[],recent:{totalCheckIns:3},timeZone:"UTC"};
const result=(note:string)=>JSON.stringify({note,blocks:[{label:"Recovery",text:"Walk."}]});

it("retries before removing the unrelated lift and retains the relevant sentence",async()=>{
  const generate=vi.fn(async()=>result("Bench today. Take your time on the squat."));
  const brief=await dailyCoach(input,generate);
  expect(generate).toHaveBeenCalledTimes(2);
  expect(brief.note).toBe("Take your time on the squat.");
});

it("falls back locally on invalid text, outages and absent configuration",async()=>{
  const fallback=await dailyCoach(input);
  expect(fallback.note).toBeTruthy();
  for(const reply of ["bad",result("Eat 100 grams of protein."),result("The AI picked this."),result("Bench today.")]){
    const generate=vi.fn(async()=>reply);
    expect(await dailyCoach(input,generate)).toEqual(fallback);
    expect(generate).toHaveBeenCalledTimes(2);
  }
  expect(await dailyCoach(input,async()=>{throw Error();})).toEqual(fallback);
});
