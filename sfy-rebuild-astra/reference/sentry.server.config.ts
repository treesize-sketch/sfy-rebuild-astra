// Sentry — server (Node.js) runtime init. Loaded by src/instrumentation.ts.
// Errors are only sent when NEXT_PUBLIC_SENTRY_DSN is set, so the app runs
// identically with Sentry "off" until you paste your DSN into the env vars.
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  // Capture 10% of transactions for performance data; errors are always captured.
  tracesSampleRate: 0.1,
  enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
});
