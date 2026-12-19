import { readFileSync } from "node:fs";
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

const ONBOARDING = readFileSync(new URL("../app/onboarding/page.tsx", import.meta.url), "utf8");
const CAPTURE = readFileSync(new URL("../app/api/snapshot-capture/route.ts", import.meta.url), "utf8");
const SNAPSHOT = readFileSync(new URL("../app/snapshot/page.tsx", import.meta.url), "utf8");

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

  it("does not wait on the capture before the reveal", () => {
    const pick = ONBOARDING.slice(ONBOARDING.indexOf("const pick ="), ONBOARDING.indexOf("const quizBack"));
    expect(pick).toContain("planPathCaptureBody");
    expect(pick).toContain("sendPlanPathCapture(body)");
    expect(pick).toContain("showPlanPathEmailField");
    expect(pick.indexOf("sendPlanPathCapture(body)")).toBeLessThan(pick.indexOf("if (last) beginReveal()"));
    expect(pick).not.toMatch(/await sendPlanPathCapture|await fetch/);

    // Above the cards, right under "Why we ask": a tap on a card advances at once.
    const field = ONBOARDING.indexOf("PLAN_PATH_EMAIL.label");
    const why = ONBOARDING.indexOf("Why we ask");
    const choices = ONBOARDING.indexOf('className="space-y-3"');
    expect(field).toBeGreaterThan(why);
    expect(field).toBeLessThan(choices);
    expect(ONBOARDING).toContain('choiceStep.key === "equipmentTier"');
    expect(PLAN_PATH_EMAIL.label).toBe("Where should we send your first week? (optional)");
    expect(PLAN_PATH_EMAIL.helper).toBe("Your Week 1 sessions, by email. Skip it if you like.");
    expect(ONBOARDING).toContain("PLAN_PATH_EMAIL.label");
    expect(ONBOARDING).toContain("PLAN_PATH_EMAIL.helper");
    expect(PLAN_PATH_EMAIL.label).not.toMatch(/\u2014|\bAI\b/);
    expect(PLAN_PATH_EMAIL.helper).not.toMatch(/\u2014|\bAI\b/);
  });

  it("looks up the handoff, tags the plan path, and sends Lead after a real save", () => {
    expect(captureHandoffFields({ age: 54, score: 72, weakArea: "Dead hang" })).toEqual({
      age: 54,
      score: 72,
      weakArea: "Dead hang",
    });
    expect(captureHandoffFields({})).toEqual({ age: null, score: null, weakArea: null });
    expect(CAPTURE).toContain("readSnapshotHandoffForCapture");
    expect(CAPTURE).toContain("WEAKAREA_FALLBACK");
    expect(PLAN_PATH_TAG).toBe("snapshot-plan-path");
    expect(CAPTURE).toContain("PLAN_PATH_TAG");
    expect(CAPTURE).toContain('const SNAPSHOT_TAG = "youthspan-snapshot-2026"');
    expect(CAPTURE).toContain("leadMetaEvent");
    const failed = CAPTURE.indexOf("capture_failed");
    const lead = CAPTURE.indexOf("await sendMetaConversion");
    expect(failed).toBeGreaterThan(-1);
    expect(lead).toBeGreaterThan(failed);
    expect(SNAPSHOT).toContain("eventId: newLeadEventId()");
    expect(SNAPSHOT).toContain("markSnapshotEmailSaved");
  });

  it("fires the request and does not throw when fetch rejects", () => {
    const fetchImpl = vi.fn((_input: string, _init?: RequestInit) => Promise.reject(new Error("offline")));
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
  const fieldAt = ONBOARDING.indexOf('id="plan-week-email"');
  const field = ONBOARDING.slice(fieldAt, ONBOARDING.indexOf("/>", fieldAt));
  const pick = ONBOARDING.slice(ONBOARDING.indexOf("const pick ="), ONBOARDING.indexOf("const quizBack"));

  it("uses the light input, the results-card placeholder, and adds no button", () => {
    expect(field).toContain('className="input-light"');
    expect(field).toContain("placeholder={PLAN_PATH_EMAIL.placeholder}");
    expect(PLAN_PATH_EMAIL.placeholder).toBe("you@email.com");
    expect(SNAPSHOT).toContain('placeholder="you@email.com"');
    const block = ONBOARDING.slice(ONBOARDING.indexOf("Why we ask"), ONBOARDING.indexOf('className="space-y-3"'));
    expect(block).not.toMatch(/<button/);
  });

  it("captures what is typed at the moment a card is tapped", () => {
    expect(field).toContain("ref={weekEmailRef}");
    expect(pick).toContain("weekEmailRef.current?.value ?? weekEmail");
    expect(pick).toContain("email: typedEmail,");
    expect(pick.indexOf("typedEmail")).toBeLessThan(pick.indexOf("if (last) beginReveal()"));
  });

  it("flags a likely typo quietly, and never for a blank skip", () => {
    expect(planPathEmailLooksOff("")).toBe(false);
    expect(planPathEmailLooksOff("   ")).toBe(false);
    expect(planPathEmailLooksOff("ada@gmail")).toBe(true);
    expect(planPathEmailLooksOff("ada.example.com")).toBe(true);
    expect(planPathEmailLooksOff(" Ada@Example.com ")).toBe(false);
    expect(PLAN_PATH_EMAIL.checkAddress).toBe("That address looks incomplete. Fix it, or leave it blank to skip.");
    expect(field).toContain("onBlur");
    expect(ONBOARDING).toContain("PLAN_PATH_EMAIL.checkAddress");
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

describe("plan-path email note (no layout shift, Enter dismisses)", () => {
  const fieldAt = ONBOARDING.indexOf('id="plan-week-email"');
  const field = ONBOARDING.slice(fieldAt, ONBOARDING.indexOf("/>", fieldAt));
  const helpAt = ONBOARDING.indexOf('id="plan-week-email-help"');
  const helpLine = ONBOARDING.slice(helpAt, ONBOARDING.indexOf("</p>", helpAt));
  // From the input to the end of the email block, just before the cards.
  const belowField = ONBOARDING.slice(ONBOARDING.indexOf("/>", fieldAt), ONBOARDING.indexOf('choiceStep.key === "ageBand"', fieldAt));

  it("swaps the note into the helper line, which always holds two rows", () => {
    expect(helpAt).toBeGreaterThan(fieldAt);
    expect(helpLine).toContain("weekEmailLooksOff ? PLAN_PATH_EMAIL.checkAddress : PLAN_PATH_EMAIL.helper");
    expect(helpLine).toContain('minHeight: "2.9em"');
    expect(helpLine).toContain("lineHeight: 1.45");
    // One text line between the field and the cards, so nothing is inserted on blur.
    expect(belowField.match(/<p\b/g)?.length).toBe(1);
    expect(belowField).not.toContain('role="status"');
    expect(field).toContain('aria-describedby="plan-week-email-help"');
  });

  it("announces the note politely", () => {
    expect(helpLine).toContain('aria-live="polite"');
  });

  it("Enter/Go blurs the field and does not submit or advance", () => {
    expect(field).toContain("onKeyDown");
    expect(field).toContain('e.key !== "Enter"');
    expect(field).toContain("e.preventDefault()");
    expect(field).toContain("e.currentTarget.blur()");
    expect(field).toContain('enterKeyHint="done"');
    expect(field).not.toMatch(/pick\(|beginReveal|sendPlanPathCapture|setStep|submit\(/);
    expect(belowField).not.toMatch(/<form|onSubmit/);
  });
});
