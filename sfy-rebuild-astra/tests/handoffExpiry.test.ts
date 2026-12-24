import {describe,expect,it,vi,afterEach} from "vitest";
import {freshSnapshotBackup,handoffRecord} from "@/lib/snapshotCarry";
import {readSnapshotHandoff,readSnapshotHandoffForCapture} from "@/lib/snapshotCarryStore";
const {data}=vi.hoisted(()=>({data:vi.fn()}));
vi.mock("@/server/identity",()=>({localAdmin:()=>({db:{collection:()=>({doc:()=>({get:async()=>({data})})})}})}));
const now=Date.parse("2026-12-23T14:03:00Z");
const week=7*86400000;
const id="abcdefghijABCDEFGHIJ_-12";
afterEach(()=>{vi.useRealTimers();});
describe("seven day Snapshot handoff",()=>{
  it.each([week-1,week,week+1,-1,0,null,"bad","2026-02-30T00:00:00.000Z"])("limits plan emails, public lookup and backup at %s",async delta=>{
    vi.useFakeTimers().setSystemTime(now);
    const at=typeof delta==="number"?new Date(now-delta).toISOString():delta;
    const valid=delta===week-1 || delta===0;
    const row=handoffRecord({age:49,score:0,weakArea:"Dead hang"});
    data.mockReturnValue({...row,createdAt:at,email:"test@example.test"});
    const raw=JSON.stringify({age:49,score:0,at});
    expect(freshSnapshotBackup(raw)).toBe(valid?raw:null);
    expect(await readSnapshotHandoff(id)).toEqual(valid?{age:49,score:0}:null);
    expect(await readSnapshotHandoffForCapture(id)).toEqual(valid?{age:49,score:0,weakArea:"Dead hang"}:null);
  });
  it("ignores old undated and malformed browser backups",()=>{
    for(const raw of ['{"age":40}',"{",null])expect(freshSnapshotBackup(raw)).toBeNull();
  });
});
