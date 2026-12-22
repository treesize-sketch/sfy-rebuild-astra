import {expect,it,vi} from "vitest";
import {onboardingTurn} from "@/server/onboard";
import {POST} from "@/app/api/onboard/route";
const profile={name:"Ada",primaryGoal:"longevity",trainingStatus:"moderate",ageBand:"45-64",
  dietaryPreference:"mostly_plant",timeTier:"efficient",equipmentTier:"home_basic"};
it("retains valid guest answers on outage without trusting arbitrary profile keys",async()=>{
  const turn=await onboardingTurn([],{...profile,ageBand:"x",subscriptionStatus:"active"});
  expect(turn.complete).toBe(false);
  expect(turn.source).toBe("fallback");
  expect(turn.reply).toContain("age band");
  expect(turn.profile).not.toHaveProperty("subscriptionStatus");
  expect(turn.profile.name).toBe("Ada");
});
it("retries unsafe output and refuses premature completion",async()=>{
  const generate=vi.fn().mockResolvedValueOnce(JSON.stringify({profile,complete:true,reply:"AI model"}))
    .mockResolvedValueOnce(JSON.stringify({profile:{},reply:"Great",complete:true}));
  const turn=await onboardingTurn([],{},generate);
  expect(generate).toHaveBeenCalledTimes(2);
  expect(turn.source).toBe("fallback");
  expect(turn.complete).toBe(false);
  expect(generate.mock.calls[0][0]).toContain("SFY METHOD");
});
it("merges conversational answers and keeps only onboarding fields",async()=>{
  const turn=await onboardingTurn([{role:"user",text:"I’m 52"}],{...profile,ageBand:undefined},
    async()=>JSON.stringify({profile:{ageBand:"45-64",subscriptionPlan:"annual"},reply:"All set.",complete:true}));
  expect(turn).toEqual({source:"live",profile,reply:"All set.",complete:true});
});
it("limits malformed public requests too",async()=>{
  for(let i=0;i<=30;i++){
    const res=await POST(new Request("http://localhost/api/onboard",{method:"POST",body:'{"history":[null]}'}));
    expect(res.status).toBe(i===30?429:400);
  }
});
