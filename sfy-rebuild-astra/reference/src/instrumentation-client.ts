// Sentry — browser init. Catches client-side errors (the bug a member hits on
// their phone that you'd otherwise never see). Disabled until the DSN is set.
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 0.1,
  enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
});

// Lets Sentry tie errors to the page/route the user was on.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
