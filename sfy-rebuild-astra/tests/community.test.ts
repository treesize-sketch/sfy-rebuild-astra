import {it,expect,vi} from "vitest";
import {cleanPost,syntheticMember,tribeFilter,REACTIONS} from "@/lib/community";
import {communityReview} from "@/server/environment";
import {digestFor,draftIntro} from "@/server/communityCoach";
import type {UserProfile} from "@/lib/profile";

const profile={name:"Lee Demo",primaryGoal:"balanced",programCursorWeek:2} as UserProfile;
it("communityPermissions requires local emulators, a loopback host and a synthetic identity",()=>{
  const env={NODE_ENV:"development",FIREBASE_AUTH_EMULATOR_HOST:"127.0.0.1:9099",FIRESTORE_EMULATOR_HOST:"127.0.0.1:8080"};
  expect(communityReview("localhost:3200",env)).toBe(true);
  expect(communityReview("localhost.attacker.test",env)).toBe(false);
  for(const other of [{NODE_ENV:"production"},{VERCEL_ENV:"preview"},{FIRESTORE_EMULATOR_HOST:""}])
    expect(communityReview("localhost",{...env,...other})).toBe(false);
  expect(syntheticMember("member@example.com")).toBe(false);
  expect(syntheticMember("member@example.test")).toBe(true);
});
it("communityFeed widens thin groups and caps posts",()=>{
  const me={goal:"balanced",ageBand:"45-64",uid:"a"};
  const b={...me,uid:"b"},c={...me,uid:"c",goal:"other"};
  expect(tribeFilter([me,b,c],me)).toEqual([b,c]);
  expect(tribeFilter([me,b,c,{...b,uid:"d"},{...b,uid:"e"}],me).map(m=>m.uid)).toEqual(["b","d","e"]);
  expect(cleanPost("  "+"t".repeat(501))).toHaveLength(500);
  expect(cleanPost(null)).toBe("");
  expect(REACTIONS.map(r=>r.key)).toEqual(["cheer","strong","fire","heart"]);
});
it("introRetry keeps drafts editable after malformed output",async()=>{
  const gen=vi.fn().mockResolvedValueOnce('{"intro":"AI"}').mockResolvedValueOnce('{"intro":"Hello from Lee"}');
  expect(await draftIntro(profile,gen)).toBe("Hello from Lee");
  expect(gen).toHaveBeenCalledTimes(2);
  expect(await draftIntro(profile)).toContain("Lee!");
});
it("digestFallback rejects unknown connections and numeric nutrition advice",async()=>{
  const fallback=await digestFor(profile,[],[]);
  expect(fallback.connections).toEqual([]);
  for(const d of [{digest:"Eat 20g protein",connections:[]},{digest:"Go!",connections:[{firstName:"Unknown",why:"Shared goal"}]}]){
    const gen=vi.fn(async()=>JSON.stringify({...d,nudge:"Post a win"}));
    expect(await digestFor(profile,[],[],gen)).toEqual(fallback);
    expect(gen).toHaveBeenCalledTimes(2);
  }
});
