import { readFileSync } from "node:fs";
import { expect,it } from "vitest";
import { POST } from "@/app/api/snapshot-score/route";
import { generateMetadata } from "@/app/snapshot/card/page";
import { cardFields } from "@/lib/snapshotCard";
import { snapshotGapCopy } from "@/lib/snapshotHandoff";
import { buildWeek1Email } from "@/lib/week1Email";

function score(inputs:unknown){
  return POST(new Request("http://localhost/api/snapshot-score",{method:"POST",body:JSON.stringify({inputs})}));
}

it("keeps an empty battery unscored and accepts a measured zero",async()=>{
  expect(await (await score({})).json()).toEqual({result:null});
  expect((await (await score({balanceSeconds:0})).json()).result.score).toBe(45);
  expect((await (await score({balanceSeconds:60})).json()).result.score).toBe(95);
});

it("accepts only the five bounded test fields, without profile, age or free text",async()=>{
  for(const input of [{age:55},{uid:"test"},{balanceSeconds:61},{floorSitRise:11},{chairStandSeconds:0},{reactionMs:-5},{deadHangSeconds:121},null])
    expect((await score(input)).status).toBe(400);
});

it("compares readings with fixed targets in the app and the email",()=>{
  for(const values of [{balanceSeconds:45},{balanceSeconds:2,deadHangSeconds:2},{balanceSeconds:50,deadHangSeconds:10},{balanceSeconds:48,deadHangSeconds:65}]){
    const gap=snapshotGapCopy(values);
    expect(gap).toContain("fixed target");
    for(const age of [25,75]){
      const mail=buildWeek1Email({age,score:65,values,trialUrl:"http://localhost/onboarding"});
      expect(mail.text).toContain(gap);
      expect(mail.text+mail.html).not.toMatch(/for your age|people your age|performs? like age/i);
    }
  }
});

it("uses validated score card data for social previews and ignores malformed labels",async()=>{
  expect(cardFields({age:"56",score:"101",label:"Solid base"})).toEqual({age:"",score:"",label:""});
  expect(cardFields({score:"0",age:"999",label:"untrusted"})).toEqual({score:"0",age:"",label:""});
  const data=await generateMetadata({searchParams:Promise.resolve({age:"55",score:"65",label:"Solid base"})});
  expect(data.title).toContain("65");
  expect(data.robots).toEqual({index:false,follow:true});
  expect(JSON.stringify(data.openGraph)).toContain("/api/og?score=65&age=55");
});

it("does not imply age norms on public surfaces or assign an age equivalent in email",()=>{
  for(const file of ["src/app/about/page.tsx","src/data/faq.ts","public/llms.txt","src/app/snapshot/page.tsx","src/app/snapshot/card/page.tsx"]){
    expect(readFileSync(file,"utf8")).not.toMatch(/age norms|how old your body|people your own age/i);
  }
  const blank=buildWeek1Email({values:{}, score:null, performingAge:49, trialUrl:"http://localhost/onboarding"});
  expect(blank.subject).not.toMatch(/score/i);
  expect(blank.text+blank.html).not.toMatch(/score is|performing like age/i);
});
