import { it,expect } from "vitest";
import { buildEngineSession } from "@/lib/engineSession";
import { isSessionInProgress,isSessionFinished } from "@/lib/sessionDone";
import { finishAll } from "@/lib/finishAll";
import { dayWriter } from "@/stores/saveSession";
import { reopenDay,type SavedSession } from "@/stores/history";

it("reopens partial work and finishes both halves, checklists and intervals only on request",async()=>{
  const original = buildEngineSession(1,0)!.segments;
  const segments = structuredClone(original);
  const pair = segments.find(s=>s.kind==="superset")!;
  Object.assign(pair.a.sets[0],{completed:true,weight:"33.5",actualReps:"8"});
  let saved:SavedSession = {};
  const write = dayWriter({week:9,block:"engine",dayId:0},null,async p=>{saved={...saved,...p};});
  expect((await write({segments,weightUnit:"kg"})).justFinished).toBe(false);
  expect(isSessionInProgress(saved)).toBe(true);
  const restored = reopenDay(original,saved);
  expect(restored.find(s=>s.kind==="superset")!.a.sets[0]).toMatchObject({completed:true,weight:"33.5",actualReps:"8"});
  const all = finishAll(restored);
  expect(isSessionFinished({segments:restored})).toBe(false);
  expect((await write({segments:all,weightUnit:"kg"})).justFinished).toBe(true);
  expect(isSessionFinished({segments:all})).toBe(true);
  expect((await write({segments:all,weightUnit:"kg"})).justFinished).toBe(false);
  all.find(s=>s.kind==="superset")!.b.sets[0].completed=false;
  expect((await write({segments:all,weightUnit:"kg"},true)).finishedAt).toBeNull();
  expect(isSessionInProgress(saved)).toBe(true);
});
