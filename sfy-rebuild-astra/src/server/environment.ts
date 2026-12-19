type Environment = Readonly<Record<string, string | undefined>>;

// No integrations are active yet. Admit only explicitly verifiable test
// settings. Add each provider's validation with its adapter, before use.
export function assertTestEnvironment(env: Environment) {
  if (env.VERCEL_ENV === "production" || env.VERCEL_TARGET_ENV === "production") {
    throw new Error("Production deployment is disabled for the rebuild.");
  }

  for (const [name, value] of Object.entries(env)) {
    if (!value) continue;
    const key = name.toUpperCase();
    if (key === "STRIPE_SECRET_KEY" && /^sk_test_[a-zA-Z0-9]+$/.test(value)) continue;
    if (key === "NEXT_PUBLIC_FIREBASE_PROJECT_ID" && value === "demo-sfy-rebuild") continue;
    if (key === "NEXT_PUBLIC_APP_URL") {
      const url = new URL(value);
      if (["http:", "https:"].includes(url.protocol) &&
          ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
          !url.username && !url.password) continue;
    }
    if (/^(NEXT_PUBLIC_)?(STRIPE_|FIREBASE_|GOOGLE_|GCLOUD_|GEMINI_|MAILCHIMP_|RESEND_|META_|SENTRY_|APP_URL$)/.test(key)) {
      throw new Error("Unapproved service configuration: " + name);
    }
  }
}
