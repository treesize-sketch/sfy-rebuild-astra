import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { welcomeAuthGate } from "./welcomeAuth";

const PAGE = readFileSync(new URL("../app/welcome/page.tsx", import.meta.url), "utf8");

describe("welcome auth gate", () => {
  it("waits for auth to settle before any signed-out redirect", () => {
    expect(welcomeAuthGate({ authReady: false, hasUser: false, hasSessionId: true })).toBe("wait");
    expect(welcomeAuthGate({ authReady: false, hasUser: true, hasSessionId: true })).toBe("wait");
    expect(welcomeAuthGate({ authReady: true, hasUser: false, hasSessionId: true })).toBe("redirect");
    expect(welcomeAuthGate({ authReady: true, hasUser: true, hasSessionId: false })).toBe("wait");
    expect(welcomeAuthGate({ authReady: true, hasUser: true, hasSessionId: true })).toBe("verify");
  });

  it("wires /welcome to authStateReady and the listener before the redirect", () => {
    const ready = PAGE.indexOf("auth.authStateReady()");
    const listener = PAGE.indexOf("onAuthStateChanged(auth");
    const redirect = PAGE.indexOf('router.push("/onboarding")');
    expect(ready).toBeGreaterThan(-1);
    expect(listener).toBeGreaterThan(ready);
    expect(redirect).toBeGreaterThan(listener);
    expect(PAGE).toContain("welcomeAuthGate");
    expect(PAGE).toContain("user.getIdToken()");
    expect(PAGE).toContain("idToken");
    expect(PAGE).not.toContain("uid: user.uid");
    expect(PAGE).toContain('fireFunnelEvent("trial_started"');
    const gate = PAGE.indexOf("welcomeAuthGate(");
    expect(gate).toBeGreaterThan(-1);
    expect(gate).toBeLessThan(redirect);
  });
});
