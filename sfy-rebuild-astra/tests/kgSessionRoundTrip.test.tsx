import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { LogRow } from "@/components/EngineSession";
import { collectLastSets, lookupLastSet } from "@/lib/lastSets";
import { sessionUnit } from "@/lib/weightUnits";
import { reopenDay } from "@/stores/history";
import { classicSegmentsFor } from "@/lib/classicDay";
import { parseDay } from "@/lib/parseSession";

it("keeps kg input verbatim across reopen and converts only the next placeholder", () => {
  const day = classicSegmentsFor(parseDay("### Monday\n- **A. Bench Press** — 3×8"));
  const saved = { segments: structuredClone(day), weightUnit: "kg" as const };
  const row = saved.segments.find(s => s.kind === "exercises");
  if (!row) throw Error("Missing bench");
  Object.assign(row.exercises[0].sets[0], { weight: "50.00", actualReps: "08", completed: true });
  const reopened = reopenDay(day, saved).find(s => s.kind === "exercises");
  expect(reopened?.exercises[0].sets[0]).toMatchObject({ weight: "50.00", actualReps: "08", completed: true });
  expect(sessionUnit(saved, "lb")).toBe("kg");
  const last = lookupLastSet(collectLastSets([{ id: "week2_push_d0", data: saved }]), "Bench Press");
  const set = row.exercises[0].sets[1];
  const html = renderToStaticMarkup(<LogRow set={set} label="Second set" last={last} unit="lb" onChange={() => {}} />);
  expect(html).toContain('placeholder="110"');
  expect(html).toContain('placeholder="08"');
  expect(html.match(/value=""/g)).toHaveLength(2);
  expect(set).toMatchObject({ weight: "", actualReps: "", completed: false });
});
