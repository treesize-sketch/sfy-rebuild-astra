import {afterEach,beforeEach,it,expect,vi} from "vitest";
import {POST} from "@/app/api/contact/route";
import {mailFixture} from "@/server/environment";
import {createRateLimiter} from "@/server/rateLimit";

const state=vi.hoisted(()=>({member:vi.fn(),get:vi.fn(),add:vi.fn(),limit:vi.fn()}));
vi.mock("@/server/identity",()=>({
  verifiedMember:state.member,
  localAdmin:()=>({db:{collection:(name:string)=>name==="messages"?{add:state.add}:{
    doc:(id:string)=>({get:()=>state.get(id)})}}})
}));
vi.mock("@/server/rateLimit",async importOriginal=>({
  ...await importOriginal<typeof import("@/server/rateLimit")>(),checkRateLimit:state.limit
}));
const send=vi.fn();
function post(message=" Hello Derek "){
  return POST(new Request("http://localhost/api/contact",{method:"POST",body:JSON.stringify({
    uid:"fake",email:"coached@example.com",name:"fake",subscriptionStatus:"active",message
  })}));
}
beforeEach(()=>{
  vi.resetAllMocks();
  vi.stubEnv("SFY_MAIL_EMULATOR","http://127.0.0.1:4455");
  vi.stubEnv("COACHING_EMAILS","Coached@Example.com,second.coached@example.com");
  vi.stubEnv("COMP_EMAILS","comp@example.com");
  vi.stubGlobal("fetch",send.mockResolvedValue({ok:true}));
  state.member.mockResolvedValue({uid:"u",email:"member@example.com"});
  state.limit.mockImplementation(createRateLimiter());
  state.get.mockResolvedValue({data:()=>({name:"A"})});
});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});

it("refuses tokenless contact before touching a profile",async()=>{
  state.member.mockResolvedValue(null);
  expect((await post()).status).toBe(401);
  expect(state.get).not.toHaveBeenCalled();
  expect(state.add).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});

it.each([
  [" Coached@Example.com ","none",true],["member@example.com","none",false],
  ["member@example.com","active",true],["comp@example.com","none",true],
  ["member@example.com","trialing",false]
] as const)("uses verified %s and stored %s",async(email,subscriptionStatus,entitled)=>{
  state.member.mockResolvedValue({uid:"u",email});
  state.get.mockResolvedValue({data:()=>({name:"A",subscriptionStatus})});
  const result=await post();
  expect(result.status).toBe(entitled?200:403);
  expect(state.get).toHaveBeenCalledWith("u");
  expect(state.add).toHaveBeenCalledWith({uid:"u",email:email.trim().toLowerCase(),entitled,
    name:"A",message:"Hello Derek",page:"settings",createdAt:expect.any(String)});
  expect(send).toHaveBeenCalledTimes(entitled?1:0);
  if(entitled){
    expect(state.add.mock.invocationCallOrder[0]).toBeLessThan(send.mock.invocationCallOrder[0]);
    expect(send.mock.calls[0][0]).toBe("http://127.0.0.1:4455/emails");
    expect(JSON.parse(send.mock.calls[0][1].body)).toMatchObject({
      reply_to:email.trim().toLowerCase(),subject:"New message from A",text:expect.stringContaining("Hello Derek")});
  }
});
it("ignores public coaching lists and forged billing fields",async()=>{
  vi.stubEnv("NEXT_PUBLIC_COACHING_EMAILS","member@example.com");
  vi.stubEnv("COACHING_EMAILS","");
  expect((await post()).status).toBe(403);
  expect(state.add.mock.calls[0][0].entitled).toBe(false);
  expect(send).not.toHaveBeenCalled();
});
it("persists through email outage and refuses remote fixture destinations",async()=>{
  state.get.mockResolvedValue({data:()=>({subscriptionStatus:"active"})});
  send.mockRejectedValue(new Error("offline"));
  expect(await (await post()).json()).toEqual({ok:true,storedInFirestore:true,emailed:false});
  expect(state.add).toHaveBeenCalledOnce();
  expect(()=>mailFixture({SFY_MAIL_EMULATOR:"https://example.com"})).toThrow();
});
it("does not email on storage failure",async()=>{
  state.get.mockResolvedValue({data:()=>({subscriptionStatus:"active"})});
  state.add.mockRejectedValue(Error("offline"));
  expect((await post()).status).toBe(503);
  expect(send).not.toHaveBeenCalled();
});
it("validates size and limits attempts",async()=>{
  for(const text of ["X","a".repeat(2001),""," ","  X"])expect((await post(text)).status).toBe(400);
  const response=await post();
  expect(response.status).toBe(429);
  expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
  expect(state.add).not.toHaveBeenCalled();
});
