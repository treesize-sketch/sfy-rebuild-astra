// Next.js instrumentation hook. Boots the right Sentry config per runtime and
// forwards server request errors to Sentry (this is what catches API-route and
// server-component bugs — the invisible ones you can't see today).
import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

export const onRequestError = Sentry.captureRequestError;
