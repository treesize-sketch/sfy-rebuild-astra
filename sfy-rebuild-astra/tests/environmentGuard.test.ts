import { afterEach, expect, it, vi } from "vitest";
import { register } from "../src/instrumentation";
import { assertTestEnvironment, readServiceConfig } from "../src/server/environment";

afterEach(() => vi.unstubAllEnvs());

it("allows a production-format local build without secrets", () => {
  expect(() => assertTestEnvironment({ NODE_ENV: "production" })).not.toThrow();
});

it("accepts only explicitly supported test configuration", () => {
  expect(() => assertTestEnvironment({
    STRIPE_SECRET_KEY: "sk_test_fixture",
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-sfy-rebuild",
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
  })).not.toThrow();
});

it.each([
  ["VERCEL_ENV", "production"],
  ["VERCEL_TARGET_ENV", "production"],
  ["VERCEL_TARGET_ENV", "unknown"],
  ["NEXT_PUBLIC_ADMIN_EMAILS", "fixture"],
  ["NEXT_PUBLIC_COMP_EMAILS", "fixture"],
  ["NEXT_PUBLIC_COACHING_EMAILS", "fixture"],
  ["next_public_admin_emails", "fixture"],
  ["STRIPE_SECRET_KEY", "sk_live_fixture"],
  ["stripe_secret_key", "rk_live_fixture"],
  ["NEXT_PUBLIC_FIREBASE_PROJECT_ID", "sfy-coach"],
  ["FIREBASE_ADMIN_CREDENTIALS", "fixture"],
  ["GOOGLE_GEMINI_API_KEY", "fixture"],
  ["NEXT_PUBLIC_APP_URL", "https://localhost.example.org"],
  ["NEXT_PUBLIC_META_PIXEL_ID", "fixture"],
  ["NEXT_PUBLIC_SENTRY_DSN", "fixture"],
])("rejects unsafe %s even in a preview", (key, value) => {
  expect(() => assertTestEnvironment({ VERCEL_ENV: "preview", [key]: value })).toThrow();
});

it.each(["private-value", "http://private-value@localhost", "http://localhost:private-value"])(
  "rejects invalid or credential-bearing URLs without retaining input (%#)", (value) => {
    expect.assertions(3);
    try {
      assertTestEnvironment({ NEXT_PUBLIC_APP_URL: value });
    } catch (error) {
      expect(String(error)).not.toContain("private-value");
      expect(error).not.toHaveProperty("input");
      expect(error).not.toHaveProperty("cause");
    }
  },
);

it("rechecks service settings at startup and again at adapter initialization", () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  expect(register).not.toThrow();
  const approved = readServiceConfig();
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
  expect(register).toThrow(/STRIPE_SECRET_KEY/);
  expect(() => readServiceConfig()).toThrow(/STRIPE_SECRET_KEY/);
  expect(approved.stripeSecretKey).toBe("sk_test_fixture");
});

it("exposes only supported settings and keeps server allowlists private", () => {
  const config = readServiceConfig({ ADMIN_EMAILS: "private", OTHER: "private" });
  expect(Object.isFrozen(config)).toBe(true);
  expect(Object.keys(config)).toEqual(["appUrl", "firebaseProjectId", "stripeSecretKey"]);
});

it("does not print credentials when rejecting configuration", () => {
  expect(() => assertTestEnvironment({ RESEND_API_KEY: "private-value" }))
    .toThrow(/^Unapproved service configuration: RESEND_API_KEY$/);
});
