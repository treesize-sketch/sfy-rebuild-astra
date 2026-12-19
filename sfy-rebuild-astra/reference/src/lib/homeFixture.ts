"use client";

// Dev-only Home previews for the four C-progress states. Production never
// reads the query param. The snapshot is cached so a render does not allocate
// a new object and retrigger every effect.

import { useSyncExternalStore } from "react";
import type { UserProfile } from "./gemini";

export type HomeFixtureId = "onramp-new" | "new-member" | "derek" | "intervals";

export interface HomeFixture {
  id: HomeFixtureId;
  user: { uid: string };
  profile: UserProfile;
  finishedIds: string[];
  startedIds: string[];
  banner: string;
}

const base = {
  name: "Member",
  primaryGoal: "longevity" as const,
  ageBand: "45-64" as const,
  dietaryPreference: "mostly_plant" as const,
  mealPreference: "moderate" as const,
  schedule: "standard" as const,
  timeTier: "efficient" as const,
  skillTier: "foundation" as const,
  equipmentTier: "full_gym" as const,
  interventionLevel: 1 as const,
  subscriptionStatus: "active" as const,
};

function profile(extra: Partial<UserProfile> & Pick<UserProfile, "trainingStatus">): UserProfile {
  return { ...base, ...extra };
}

const FIXTURES: Record<HomeFixtureId, Omit<HomeFixture, "id">> = {
  "onramp-new": {
    user: { uid: "fixture-onramp-new" },
    profile: profile({
      trainingStatus: "light",
      onRamp: true,
      assessmentCompleted: false,
      programStartDate: "2026-10-22T00:00:00.000Z",
    }),
    finishedIds: [],
    startedIds: [],
    banner: "Dev fixture · new on-ramp member · Push Week 1, no Snapshot",
  },
  "new-member": {
    user: { uid: "fixture-new-member" },
    profile: profile({
      trainingStatus: "moderate",
      onRamp: false,
      assessmentCompleted: false,
      programStartDate: "2026-10-22T00:00:00.000Z",
    }),
    finishedIds: [],
    startedIds: [],
    banner: "Dev fixture · new member · Week 0",
  },
  derek: {
    user: { uid: "fixture-derek" },
    profile: profile({
      name: "Derek",
      trainingStatus: "moderate",
      onRamp: false,
      assessmentCompleted: true,
      programStartDate: "2026-09-29T04:00:00.000Z",
    }),
    finishedIds: [],
    startedIds: [],
    banner: "Dev fixture · Derek · calendar says Push Week 3 · Next Up stays on unfinished Push Week 1",
  },
  intervals: {
    user: { uid: "fixture-intervals" },
    profile: profile({
      trainingStatus: "moderate",
      onRamp: false,
      assessmentCompleted: true,
      programStartDate: "2026-10-15T00:00:00.000Z",
      programCursorWeek: 1,
    }),
    finishedIds: ["week1_push_d0", "week1_push_d1", "week1_push_d2"],
    startedIds: [],
    banner: "Dev fixture · this week's lifts are done · Next Up is the interval session",
  },
};

let cached: { key: string; value: HomeFixture | null } | null = null;

export function readHomeFixture(): HomeFixture | null {
  if (process.env.NODE_ENV === "production") return null;
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("homeFixture") ?? "";
  if (cached?.key === raw) return cached.value;
  const id: HomeFixtureId | null =
    raw === "onramp-new" || raw === "new-member" || raw === "derek" || raw === "intervals" ? raw : null;
  const value = id ? { id, ...FIXTURES[id] } : null;
  cached = { key: raw, value };
  return value;
}

export function useHomeFixture(): HomeFixture | null {
  return useSyncExternalStore(() => () => {}, readHomeFixture, () => null);
}
