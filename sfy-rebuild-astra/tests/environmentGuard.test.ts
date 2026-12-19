import { expect, it } from "vitest";
import { assertTestEnvironment } from "../src/server/environment";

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

it("does not print credentials when rejecting configuration", () => {
  expect(() => assertTestEnvironment({ RESEND_API_KEY: "private-value" }))
    .toThrow(/^Unapproved service configuration: RESEND_API_KEY$/);
});
