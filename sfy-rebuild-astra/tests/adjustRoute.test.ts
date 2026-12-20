import { expect, it, vi } from "vitest";
import { POST } from "@/app/api/adjust/route";
import { serveAdjustment } from "@/server/adjust";
import { acceptAdjustment, resetAdjustment } from "@/lib/adjustDay";
import { equipClassic } from "@/stores/equipment";
import { browseSwap } from "@/lib/manualSwap";
import { flattenSegments } from "@/lib/adjustSegments";
import type { ExercisesSegment, SegExercise, Segment } from "@/lib/engineSession";
import { dayWriter } from "@/stores/saveSession";

const row = (name: string): SegExercise => ({ name, logType: "weights", restSec: 45, cues: [],
  sets: [1,2,3].map(() => ({ targetReps: 8, repsLabel: "8", completed: false, actualReps: "", weight: "" })) });
const lifts = (): ExercisesSegment => ({ kind: "exercises", title: "Work", subtitle: "", id: "lifts", durationMin: 12,
  exercises: [{ ...row("Box Jump"), intensity: "Power" }, { ...row("Back Squat"), intensity: "Strength" }, row("Curl")] });
const warm = (): Segment => ({ kind: "checklist", id: "warmup", title: "Warmup", subtitle: "",
  durationMin: 8, items: [{ label: "Bike", done: false }] });
const interval = (): Segment => ({ kind: "interval", id: "bike", title: "Bike", subtitle: "",
  totalDurationMin: 20, phases: [], continuous: true, completed: false, cues: [], modalities: [], intro: "", protocolType: "30_20_10" });
const post = async (data: unknown) => POST(new Request("http://localhost/api/adjust", {
  method: "POST", body: JSON.stringify(data) }));
const time = (segments: Segment[], minutes = 15) => ({ mode: "time", note: minutes + " minutes", segments });

it("rejects invalid bodies and refers before truncation or generation", async () => {
  expect((await post({})).status).toBe(400);
  expect((await post(time([{} as Segment]))).status).toBe(400);
  expect((await post({ note: "a".repeat(270000) })).status).toBe(413);
  const generate = vi.fn();
  const res = await serveAdjustment({ ...time([lifts()]), note: "a".repeat(300) + " chest pain" }, generate);
  expect(await res.json()).toHaveProperty("refer.message");
  expect(generate).not.toHaveBeenCalled();
});

it("preserves classic primaries and core after conversion", async () => {
  const core = { ...lifts(), id: "core2", exercises: [row("Side Plank")] };
  const segments = [warm(), lifts(), core];
  expect(flattenSegments(segments).flat.map(e => e.role)).toEqual(["warmup","power-primary","strength-primary","accessory","core"]);
  const result = await (await post(time(segments))).json();
  expect(result.adjustedSegments.estimatedMinutes).toBeLessThanOrEqual(15);
  expect(result.adjustedSegments.segments[1].exercises.slice(0,2)).toEqual(lifts().exercises.slice(0,2));
  expect(result.adjustedSegments.segments[2].exercises[0].sets).toHaveLength(1);
  expect(result.declined).toEqual([]);
});

it.each([5, 10, 11, 30])("offers a split without changes for %i minutes", async minutes => {
  const segments = [warm(), lifts(), ...(minutes === 30 ? [interval()] : [])];
  const before = structuredClone(segments);
  const result = await (await post(time(segments, minutes))).json();
  expect(Object.keys(result)).toEqual(["split"]);
  expect(segments).toEqual(before);
});

it("retries invalid output, uses the table and remembers refusals", async () => {
  const generate = vi.fn().mockResolvedValue("oops");
  const exercises = flattenSegments([lifts()]).flat;
  const data = { mode: "equipment", note: "dumbbells only", exercises, declined: ["Med Ball"], userProfile: {
    equipmentTier: "home_basic", injuries: [{ region: "shoulder", since: "2026-12-01" }] } };
  const res = await (await serveAdjustment(data, generate)).json();
  expect(generate).toHaveBeenCalledTimes(2);
  expect(generate.mock.calls[0][0]).toMatch(/shoulder/i);
  expect(res.source).toBe("fallback");
  expect(res.adjusted.exercises[1].name).toBe("Goblet Squat");
  expect(res.declined).toEqual(expect.arrayContaining(["Med Ball","Back Squat"]));
  const blocked = await (await post({ ...data, userProfile: { injuries: [{ region: "knee" }] } })).json();
  expect(blocked).toHaveProperty("clarify");
});

it("blocks loss from paired rounds, typed entries and stale confirmation", async () => {
  const a = row("Curl"), b = row("Press");
  b.sets[2].weight = "45";
  const pair: Segment = { kind: "superset", id: "s", title: "Pair", subtitle: "", rounds: 3, restAfterPairSec: 90, a, b };
  const generate = async () => JSON.stringify({ reasoning: "Shorter.", mods: [{ target: "Curl", action: "sets", sets: 1 }] });
  expect(await (await serveAdjustment(time([pair]), generate)).json()).toHaveProperty("split");
  const day = { segments: [pair] };
  const requested = structuredClone(day.segments);
  b.sets[2].completed = true;
  expect(acceptAdjustment(day, requested, requested, [])).toBeNull();
  expect(acceptAdjustment(day, day.segments, requested, [])).toBeNull();
});

it("holds the first snapshot across edits, saves null after reset and carries logs by set", async () => {
  const initial = [warm(), lifts(), interval()];
  const next = structuredClone(initial);
  if (next[0].kind === "checklist") next[0].durationMin = 5;
  const first = acceptAdjustment({ segments: initial }, initial, next, ["Jump"])!;
  const second = acceptAdjustment(first, next, next, ["Row"])!;
  expect(second.declinedMovements).toEqual(["Jump","Row"]);
  const [w,l,i] = second.segments;
  if (w.kind !== "checklist" || l.kind !== "exercises" || i.kind !== "interval") throw Error();
  w.items[0].done = true;
  i.completed = true;
  Object.assign(l.exercises[1].sets[2], { weight: "50", actualReps: "7", completed: true });
  const restored = resetAdjustment(second, new Date(0))!;
  expect(restored.segments[0]).toMatchObject({ durationMin: 8, items: [{ done: true }] });
  expect(restored.segments[2]).toMatchObject({ completed: true });
  expect((restored.segments[1] as ExercisesSegment).exercises[1].sets[2]).toEqual(l.exercises[1].sets[2]);
  expect(second.originalSegments).toEqual(initial);
  const commit = vi.fn();
  const save = dayWriter({ week: 1, block: "push", dayId: 1 }, null, commit);
  await save({ ...restored, weightUnit: "kg" });
  expect(commit.mock.calls[0][0]).toMatchObject({ weightUnit: "kg", injuryCheckedAt: new Date(0).toISOString(), originalSegments: null, declinedMovements: [] });
});

it("blocks reset on changed, missing or ambiguous logged slots", () => {
  for (const change of ["movement","index","duplicate","dose"]) {
    const current = lifts(), original = lifts();
    current.exercises[1].sets[2].actualReps = "5";
    if (change === "movement") current.exercises[1].name = "Goblet Squat";
    if (change === "index") original.exercises[1].sets.pop();
    if (change === "duplicate") original.exercises.push(row("Back Squat"));
    if (change === "dose") original.exercises[1].sets[2].targetReps = 12;
    expect(resetAdjustment({ segments: [current], originalSegments: [original] })).toBeNull();
  }
});

it("offers home return first despite declines, and blocks unsafe or logged returns", async () => {
  const { segments } = equipClassic("test","home_basic",[{ name: "Back Squat", role: "strength-primary",
    coachingCue: "Original", prTracked: true, rest: "90s", sets: row("Back Squat").sets }],null);
  const s = segments.find(s => s.kind === "exercises")!;
  const restore = { segmentId: s.id, name: s.exercises[0].name, index: 0 };
  const declined = ["Back Squat","Squat"];
  expect(restore.name).not.toBe("Back Squat");
  expect(browseSwap({ segments, declinedMovements: declined },restore)?.options[0].name).toBe("Back Squat");
  const data = { segments, restore, declined, mode: "equipment", note: "back to my programmed movement" };
  const res = await (await post(data)).json();
  const changed = res.adjustedSegments.segments.find((v: Segment) => v.id === s.id);
  expect(changed.title).toBe("Back Squat");
  expect(changed.exercises[0]).toMatchObject({ name: "Back Squat", cues: ["Original"], prTracked: true });
  expect(res.declined).toEqual(declined);
  expect(await (await post({ ...data, userProfile: { injuries: [{ region: "knee" }] } })).json()).toHaveProperty("clarify");
  s.exercises[0].sets[0].completed = true;
  expect(await (await post(data)).json()).toHaveProperty("clarify");
});
