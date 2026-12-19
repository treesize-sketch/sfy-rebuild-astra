import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { standardWarmupItems } from "@/lib/mobilityRoutine";
import { buildEngineSession } from "@/lib/engineSession";
import { reconcileChecklists } from "@/lib/classicSegments";

it("uses one guided pass with the exact instructions from each of the seven clips", () => {
  const rows = standardWarmupItems().slice(1);
  const slugs = ["neck", "shoulder-wrist", "hip-knee", "ankle", "cat-cow", "shin-box", "fish-eyed-baby"];
  expect(rows.map(r => r.videoUrl)).toEqual(slugs.map(s => "/demos/mobility/" + s + ".mp4"));
  rows.forEach((row, i) => {
    const captions = readFileSync("public/demos/mobility/" + slugs[i] + ".vtt", "utf8");
    const words = captions.trim().split(/\r?\n\r?\n/).slice(1)
      .flatMap(cue => cue.split(/\r?\n/).slice(2)).join(" ");
    expect(words.length).toBeGreaterThan(30);
    expect(row.note).toBe("Follow the guided clip once. " + words);
  });
});

it("refreshes old warmups without changing saved keys or losing completed rows", () => {
  const authored = buildEngineSession(1, 0)!.segments;
  const saved = structuredClone(authored);
  const warm = saved[0];
  if (warm.kind !== "checklist") throw Error("Missing warmup");
  warm.items.forEach((row, i) => { delete row.note; row.done = i === 2; });
  const restored = reconcileChecklists(authored, saved)[0];
  if (restored.kind !== "checklist") throw Error("Missing warmup");
  expect(restored.items.map(r => [r.label, r.done])).toEqual(warm.items.map(r => [r.label, r.done]));
  expect(restored.items.slice(1).every(r => r.note?.startsWith("Follow the guided clip once."))).toBe(true);
});
