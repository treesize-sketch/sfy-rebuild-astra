import { it,expect,vi } from "vitest";
import { parseVoice } from "@/server/parseVoice";
import { POST } from "@/app/api/parse-set/route";
import { nextSlot } from "@/components/EngineSession";
import type { Segment, SegExercise } from "@/lib/engineSession";

it("uses explicit units and retries invalid replies before falling back", async () => {
  const input = { transcript:"135 pounds for 8",unit:"kg" };
  const generate = vi.fn().mockResolvedValueOnce('{"weight":-1}').mockResolvedValueOnce('{"weight":135,"unit":"kg","reps":8}');
  expect(await parseVoice(input,generate)).toEqual({ set:{weight:61,reps:8}, source:"live" });
  expect(generate).toHaveBeenCalledTimes(2);
  const res = await POST(new Request("http://localhost/api/parse-set",{method:"POST",body:JSON.stringify(input)}));
  expect(await res.json()).toEqual({ set:{weight:61,reps:8}, source:"fallback" });
  expect((await POST(new Request("http://localhost",{method:"POST",body:"{}"}))).status).toBe(400);
});

it("targets the next open half in round order and returns to an unticked correction", () => {
  const row = (name:string):SegExercise => ({ name, cues:[], logType:"weights",restSec:0,
    sets:[1,2].map(() => ({ completed:false, targetReps:8,repsLabel:"8",weight:"",actualReps:"" })) });
  const pair:Segment = { kind:"superset",id:"ss",title:"Pair",subtitle:"",rounds:2,
    restAfterPairSec:90,a:row("A"),b:row("B") };
  for (const name of ["A","B","A","B"]) {
    const slot = nextSlot(pair)!;
    expect(slot.ex.name).toBe(name);
    slot.set.completed = true;
  }
  expect(nextSlot(pair)).toBeUndefined();
  pair.b.sets[0].completed = false;
  expect(nextSlot(pair)).toMatchObject({index:1,i:0});
});
