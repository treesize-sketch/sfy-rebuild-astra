import {it,expect,vi} from "vitest";
import {readFileSync} from "node:fs";
import {chatReply,checkedAction,nextQuestion,readMessages,extractTitle} from "@/lib/chat";
import {coachChat} from "@/server/chat";
import {REFER_MESSAGE} from "@/lib/adjustPlaybook";
import type {UserProfile} from "@/lib/profile";
const profile={name:"Sam",primaryGoal:"balanced",programCursorWeek:1} as UserProfile;

it("queryOnce removes only the question and blocks navigation from chips",()=>{
  const once=nextQuestion("https://localhost/chat?q=Where+now%3F&keep=1#end")!;
  expect(once).toEqual({question:"Where now?",clean:"/chat?keep=1#end"});
  expect(nextQuestion("https://localhost"+once.clean)).toBeNull();
  const a=checkedAction("navigate",{screen:"today"});
  expect(chatReply("Here",a,true)).toEqual({content:"Here",href:null});
  expect(chatReply("",checkedAction("navigate",{screen:"chat"}),false).href).toBeNull();
});
it("chatActionMatrix checks all tools before acting",async()=>{
  for(const [name,args,href] of [
    ["navigate",{screen:"today"},"/dashboard"],
    ["reset_workout",{},"/workout?reset=1"],
    ["adjust_workout",{mode:"time",note:"25 min"},"/workout?adjust=time&note=25%20min"],
    ["set_nutrition_level",{level:2,reason:"You asked for structure."},null],
    ["save_injury",{region:"knee",side:"left"},null],
    ["clear_injury",{region:"all"},null]
  ] as const){
    const reply=await coachChat(profile,{},"help",async()=>JSON.stringify({call:{name,args}}));
    expect(reply.action?.name).toBe(name);
    expect(chatReply("",reply.action,false).href).toBe(href);
  }
  expect(checkedAction("set_nutrition_level",{level:null})).toBeNull();
  expect(checkedAction("adjust_workout",{mode:"pain",note:"x".repeat(201)+" chest pain"})).toBeNull();
  const generate=vi.fn(async()=>JSON.stringify({text:"Eat 45 grams.",call:{name:"reset_workout",args:{}}}));
  expect(await coachChat(profile,{},"chest pain",generate)).toEqual({response:REFER_MESSAGE,action:null});
  expect(generate).not.toHaveBeenCalled();
  expect(await coachChat(profile,{},"Hello",generate)).toMatchObject({unavailable:true,action:null});
  expect(generate).toHaveBeenCalledTimes(2);
});
it("legacyChatResume keeps valid history and derives the title from the first question",()=>{
  const messages=[{role:"assistant",content:"Welcome"},{role:"user",content:"What next?"}];
  expect(extractTitle(readMessages(messages)!)).toBe("What next?");
  expect(readMessages([{role:"system",content:"no"}])).toBeNull();
});
it("the chat page persists injuries from the latest profile and updates the local copy",()=>{
  const page=readFileSync("src/app/chat/page.tsx","utf8");
  expect(page).toContain("await persistInjuryAction(db,uid,action.name,action)");
  expect(page).toContain("mergeProgram(uid,{injuries})");
  const store=readFileSync("src/stores/injuryAction.ts","utf8");
  expect(store).toContain("applyInjuryAction(normalizeInjuries(profile.injuries), action, now)");
  expect(store).toContain("tx.update(ref, { injuries })");
});
