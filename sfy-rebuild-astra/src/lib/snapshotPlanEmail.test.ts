import { describe, expect, it, vi } from "vitest";
import { captureHandoffFields } from "./snapshotCarry";
import {
  PLAN_PATH_EMAIL,
  PLAN_PATH_TAG,
  planPathCaptureBody,
  planPathEmailLooksOff,
  SNAPSHOT_EMAIL_SAVED_KEY,
  sendPlanPathCapture,
  showPlanPathEmailField,
  snapshotEmailAlreadySaved,
  markSnapshotEmailSaved,
} from "./snapshotPlanEmail";


const HANDOFF = "abcdefghijABCDEFGHIJ_-12";

describe("plan-path email source gate", () => {
  it("shows the field only for source=snapshot, and hides it after a results save", () => {
    expect(showPlanPathEmailField({ source: "snapshot", emailAlreadySaved: false })).toBe(true);
    expect(showPlanPathEmailField({ source: "pricing", emailAlreadySaved: false })).toBe(false);
    expect(showPlanPathEmailField({ source: "fb", emailAlreadySaved: false })).toBe(false);
    expect(showPlanPathEmailField({ source: "direct", emailAlreadySaved: false })).toBe(false);
    expect(showPlanPathEmailField({ source: null, emailAlreadySaved: false })).toBe(false);
    expect(showPlanPathEmailField({ source: "snapshot", emailAlreadySaved: true })).toBe(false);

    const storage = {
      data: {} as Record<string, string>,
      getItem(key: string) {
        return this.data[key] ?? null;
      },
      setItem(key: string, value: string) {
        this.data[key] = value;
      },
    };
    expect(snapshotEmailAlreadySaved(storage)).toBe(false);
    markSnapshotEmailSaved(storage);
    expect(snapshotEmailAlreadySaved(storage)).toBe(true);
    expect(showPlanPathEmailField({ source: "snapshot", emailAlreadySaved: snapshotEmailAlreadySaved(storage) })).toBe(
      false
    );
  });

  it("posts a valid email with the handoff and track, and skips a blank", () => {
    expect(planPathCaptureBody({ email: "  ", handoffId: HANDOFF, timeTier: "efficient", eventId: "Lead_abc" })).toBeNull();
    expect(planPathCaptureBody({ email: "not-an-email", handoffId: HANDOFF, timeTier: "efficient", eventId: "Lead_abc" })).toBeNull();
    expect(
      planPathCaptureBody({
        email: "Ada@Example.com",
        handoffId: HANDOFF,
        timeTier: "efficient",
        eventId: "Lead_abc12345",
      })
    ).toEqual({
      email: "ada@example.com",
      path: "plan",
      eventId: "Lead_abc12345",
      handoffId: HANDOFF,
      timeTier: "efficient",
    });
    expect(
      planPathCaptureBody({ email: "ada@example.com", handoffId: "short", timeTier: "nope", eventId: "Lead_abc12345" })
    ).toEqual({
      email: "ada@example.com",
      path: "plan",
      eventId: "Lead_abc12345",
    });
  });

  it("uses the optional question and skippable helper", () => {
    expect(PLAN_PATH_EMAIL.label).toBe("Where should we send your first week? (optional)");
    expect(PLAN_PATH_EMAIL.helper).toBe("Your Week 1 sessions, by email. Skip it if you like.");
    expect(PLAN_PATH_EMAIL.label).not.toMatch(/\u2014|\bAI\b/);
    expect(PLAN_PATH_EMAIL.helper).not.toMatch(/\u2014|\bAI\b/);
  });

  it("validates handoff fields and tags the plan path", () => {
    expect(captureHandoffFields({ age: 54, score: 72, weakArea: "Dead hang" })).toEqual({
      age: 54,
      score: 72,
      weakArea: "Dead hang",
    });
    expect(captureHandoffFields({})).toEqual({ age: null, score: null, weakArea: null });
    expect(PLAN_PATH_TAG).toBe("snapshot-plan-path");
  });

  it("fires the request and does not throw when fetch rejects", () => {
    const fetchImpl = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetchImpl);
    expect(() =>
      sendPlanPathCapture({
        email: "ada@example.com",
        path: "plan",
        eventId: "Lead_abc12345",
        timeTier: "optimal",
      })
    ).not.toThrow();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const init = fetchImpl.mock.calls[0]?.[1];
    expect(init?.keepalive).toBe(true);
    expect(JSON.parse(String(init?.body)).path).toBe("plan");
    vi.unstubAllGlobals();
  });
});

describe("plan-path email field (Critiquito HOLD fixes)", () => {
  it("flags a likely typo quietly, and never for a blank skip", () => {
    expect(planPathEmailLooksOff("")).toBe(false);
    expect(planPathEmailLooksOff("   ")).toBe(false);
    expect(planPathEmailLooksOff("ada@gmail")).toBe(true);
    expect(planPathEmailLooksOff("ada.example.com")).toBe(true);
    expect(planPathEmailLooksOff(" Ada@Example.com ")).toBe(false);
    expect(PLAN_PATH_EMAIL.checkAddress).toBe("That address looks incomplete. Fix it, or leave it blank to skip.");
    for (const text of Object.values(PLAN_PATH_EMAIL)) expect(text).not.toMatch(/[\u2014\u2013]/);
  });

  it("sets the saved flag after a successful plan-path save, and not after a failure", async () => {
    const flush = () => new Promise((r) => setTimeout(r, 0));
    const body = { email: "ada@example.com", path: "plan" as const, eventId: "Lead_abc12345" };
    for (const [ok, expected] of [
      [true, "1"],
      [false, null],
    ] as const) {
      const data: Record<string, string> = {};
      const storage = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
      vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok })));
      sendPlanPathCapture(body, storage);
      await flush();
      expect(storage.getItem(SNAPSHOT_EMAIL_SAVED_KEY)).toBe(expected);
      vi.unstubAllGlobals();
    }
    const data: Record<string, string> = {};
    const storage = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
    sendPlanPathCapture(body, storage);
    await flush();
    expect(storage.getItem(SNAPSHOT_EMAIL_SAVED_KEY)).toBeNull();
    vi.unstubAllGlobals();
  });
});
