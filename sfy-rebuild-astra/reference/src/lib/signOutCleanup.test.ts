// Sign-out cleanup (2026-10-02). After a member signed out, the private page
// guard pushed /onboarding, which restored the guest blob (complete: true) and
// drew the plan reveal with an old name. On the signed-in to null transition
// the personal keys go; analytics dedupe keys and device-only member data stay.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHECKOUT_PLAN_STORAGE_KEY } from "./checkoutPlan";
import { FUNNEL_ANON_KEY, FUNNEL_UID_KEY } from "./funnelEvents";
import {
  GUEST_ONBOARDING_KEY,
  SIGNED_OUT_PERSONAL_KEYS,
  clearGuestOnboarding,
  clearSignedOutPersonalState,
  guestProgressFromQuiz,
  readGuestOnboarding,
  writeGuestOnboarding,
  type GuestStorage,
} from "./guestOnboarding";
import { SNAPSHOT_STORAGE_KEY } from "./snapshotCarry";

const AUTH = readFileSync(new URL("./auth-context.tsx", import.meta.url), "utf8");

const UID = "memberUid1234567890";

function memory(seed: Record<string, string> = {}): GuestStorage & { dump: Record<string, string> } {
  const dump: Record<string, string> = { ...seed };
  return {
    dump,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(dump, key) ? dump[key] : null;
    },
    setItem(key, value) {
      dump[key] = value;
    },
    removeItem(key) {
      delete dump[key];
    },
  };
}

/** Every localStorage key in the audit that can exist after a member signs out. */
function seededLocal() {
  const local = memory({
    sfy_snapshot: JSON.stringify({ age: 52, score: 71, at: "2026-10-01T12:00:00.000Z" }),
    sfy_checkout_plan: "annual",
    sfy_funnel_uid: UID,
    sfy_funnel_anon: "anon_device_id_1234",
    sfy_meta_fired: JSON.stringify([`FirstSession_${UID}`]),
    [`sfy_first_session_${UID}`]: "2026-10-01T12:00:00.000Z",
    sfy_sess_v14_push_w1_d1_efficient_full_gym: "{}",
    [`sfy_cardio_${UID}`]: "[]",
    [`sfy_ladder_rungs_${UID}`]: "{}",
    [`sfy_today_${UID}_2026-10-2`]: "{}",
    [`sfy_youthspan_${UID}`]: "{}",
    [`sfy_a2hs_${UID}`]: "1",
    [`sfy_blockintro_push_${UID}`]: "1",
    [`sfy_note_seen_workout_${UID}`]: "1",
    [`sfy_tour_seen_${UID}`]: "1",
  });
  writeGuestOnboarding(
    guestProgressFromQuiz({
      name: "test2",
      answers: {
        primaryGoal: "longevity",
        trainingStatus: "light",
        ageBand: "45-64",
        dietaryPreference: "vegan",
        timeTier: "efficient",
        equipmentTier: "home_basic",
      },
      step: 5,
      needName: false,
      complete: true,
    }),
    local
  );
  return local;
}

function seededSession() {
  return memory({
    sfy_funnel_fired: JSON.stringify(["reveal_viewed"]),
    sfy_funnel_source: "fb",
    sfy_funnel_sid: "session_id_1234",
    sfy_meta_fired: JSON.stringify(["StartTrial_cs_test_123"]),
  });
}

const CLEARED = ["sfy_onboarding_guest", "sfy_snapshot", "sfy_checkout_plan", "sfy_funnel_uid"];

const KEPT_LOCAL = [
  "sfy_funnel_anon",
  "sfy_meta_fired",
  `sfy_first_session_${UID}`,
  "sfy_sess_v14_push_w1_d1_efficient_full_gym",
  `sfy_cardio_${UID}`,
  `sfy_ladder_rungs_${UID}`,
  `sfy_today_${UID}_2026-10-2`,
  `sfy_youthspan_${UID}`,
  `sfy_a2hs_${UID}`,
  `sfy_blockintro_push_${UID}`,
  `sfy_note_seen_workout_${UID}`,
  `sfy_tour_seen_${UID}`,
];

describe("clearSignedOutPersonalState", () => {
  it("clears exactly the four personal keys, using the modules' own constants", () => {
    expect([...SIGNED_OUT_PERSONAL_KEYS]).toEqual([
      GUEST_ONBOARDING_KEY,
      SNAPSHOT_STORAGE_KEY,
      CHECKOUT_PLAN_STORAGE_KEY,
      FUNNEL_UID_KEY,
    ]);
    expect([...SIGNED_OUT_PERSONAL_KEYS]).toEqual(CLEARED);
    expect(SIGNED_OUT_PERSONAL_KEYS).not.toContain(FUNNEL_ANON_KEY);
  });

  it("removes the guest blob, Snapshot, plan, and funnel uid, and keeps everything else", () => {
    const local = seededLocal();
    const before = { ...local.dump };
    expect(Object.keys(before)).toEqual(expect.arrayContaining([...CLEARED, ...KEPT_LOCAL]));

    clearSignedOutPersonalState(local);

    for (const key of CLEARED) expect(local.getItem(key), key).toBeNull();
    for (const key of KEPT_LOCAL) expect(local.getItem(key), key).toBe(before[key]);
    expect(Object.keys(local.dump).sort()).toEqual([...KEPT_LOCAL].sort());
  });

  it("leaves the reveal nothing to restore", () => {
    const local = seededLocal();
    expect(readGuestOnboarding(local)?.complete).toBe(true);
    expect(readGuestOnboarding(local)?.name).toBe("test2");
    clearSignedOutPersonalState(local);
    expect(readGuestOnboarding(local)).toBeNull();
  });

  it("never touches sessionStorage dedupe and source keys", () => {
    const session = seededSession();
    const before = { ...session.dump };
    clearSignedOutPersonalState(seededLocal());
    expect(session.dump).toEqual(before);
    // Even handed sessionStorage by mistake, none of its keys are on the list.
    clearSignedOutPersonalState(session);
    expect(session.dump).toEqual(before);
  });

  it("never throws: no storage, no removeItem, or a removeItem that throws", () => {
    expect(() => clearSignedOutPersonalState(null)).not.toThrow();
    expect(() => clearSignedOutPersonalState(undefined)).not.toThrow();
    const noRemove: GuestStorage = { getItem: () => "x", setItem: () => undefined };
    expect(() => clearSignedOutPersonalState(noRemove)).not.toThrow();
    const blocked: GuestStorage = {
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(() => clearSignedOutPersonalState(blocked)).not.toThrow();
  });
});

describe("clearGuestOnboarding", () => {
  it("removes only the guest blob", () => {
    const local = seededLocal();
    clearGuestOnboarding(local);
    expect(local.getItem(GUEST_ONBOARDING_KEY)).toBeNull();
    expect(readGuestOnboarding(local)).toBeNull();
    expect(local.getItem(SNAPSHOT_STORAGE_KEY)).not.toBeNull();
    expect(local.getItem(CHECKOUT_PLAN_STORAGE_KEY)).toBe("annual");
    expect(local.getItem(FUNNEL_UID_KEY)).toBe(UID);
    expect(() => clearGuestOnboarding(null)).not.toThrow();
  });
});

describe("auth-context wiring", () => {
  const listener = AUTH.slice(AUTH.indexOf("onAuthStateChanged(auth"), AUTH.indexOf("return () => {"));
  const signOut = AUTH.slice(AUTH.indexOf("const signOutUser"), AUTH.indexOf("const SERVER_ONLY_FIELDS"));

  it("imports the clear from guestOnboarding", () => {
    expect(AUTH).toContain('import { clearSignedOutPersonalState } from "./guestOnboarding";');
  });

  it("clears on the signed-in to null transition, before user is set to null", () => {
    const guard = listener.indexOf("if (!next && wasSignedIn)");
    const clear = listener.indexOf("clearSignedOutPersonalState(window.localStorage)");
    const track = listener.indexOf("wasSignedIn = !!next;");
    const setUser = listener.indexOf("setUser(next)");
    expect(guard).toBeGreaterThan(-1);
    expect(clear).toBeGreaterThan(guard);
    expect(track).toBeGreaterThan(clear);
    expect(setUser).toBeGreaterThan(track);
    expect(listener.indexOf("setProfile(null)")).toBeGreaterThan(setUser);
    expect(AUTH).toContain("let wasSignedIn = false;");
  });

  it("goes home with a hard redirect after Firebase sign-out", () => {
    const fbSignOut = signOut.indexOf("await firebaseSignOut(auth)");
    const replace = signOut.indexOf('window.location.replace("/")');
    expect(fbSignOut).toBeGreaterThan(-1);
    expect(replace).toBeGreaterThan(fbSignOut);
    expect(AUTH).not.toContain('replace("/onboarding")');
  });
});
