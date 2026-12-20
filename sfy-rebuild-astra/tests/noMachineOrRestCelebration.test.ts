import { expect, it } from "vitest";
import { aerobicResult } from "@/lib/aerobicResult";
import { cooperVO2, rhrVO2, RHR_ESTIMATE_LABEL } from "@/lib/vo2Estimate";
import { recordCooper } from "@/stores/cooper";
import type { Firestore } from "firebase/firestore";

const run = { modality: "run", durationMinutes: 12, distance: 2400, unit: "m", week: 22 } as const;
const member = { birthYear: 1976, sex: "male" as const };
const date = "2025-09-10", now = new Date("2026-01-01T12:00:00Z");
const prior = { estimate: cooperVO2({ ...run, distance: 1900 }), date };

it.each(["bike","rower","elliptical","ski_erg","swim"] as const)("does not score or persist %s", async modality => {
  const input = { ...run, modality };
  expect(aerobicResult(cooperVO2(input),member,prior,now)).toBeNull();
  await expect(recordCooper({} as Firestore,"a",input)).rejects.toThrow("Unsupported benchmark");
});

it.each([11.99,12.01,20])("declines %i minutes before storage", async durationMinutes => {
  const input = { ...run, durationMinutes };
  expect(cooperVO2(input).celebrationEligible).toBe(false);
  await expect(recordCooper({} as Firestore,"a",input)).rejects.toThrow("Unsupported benchmark");
});

it("keeps pulse estimates labelled and out of comparisons in both directions", () => {
  const pulse = rhrVO2({ age: 50, restingHR: 60 });
  const result = cooperVO2(run);
  expect(aerobicResult(pulse,member,prior,now)).toEqual({ label: RHR_ESTIMATE_LABEL, value: pulse.vo2max, celebration: null });
  expect(aerobicResult(result,member,{ estimate: pulse,date },now)?.celebration).toBeNull();
  expect(aerobicResult(result,{},prior,now)).toMatchObject({ value: 42.4, celebration: null });
  expect(aerobicResult(result,member,prior,now)?.celebration).toBeTruthy();
});
