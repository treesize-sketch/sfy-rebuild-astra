"use client";

// Last-resort boundary: catches errors in the root layout itself.
// Replaces the whole document, so it must render its own <html>/<body>
// and can't rely on globals.css — styles are inline.
// Also reports the error to Sentry (no-op until NEXT_PUBLIC_SENTRY_DSN is set).
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #0c4a2a 0%, #072e1c 100%)",
          fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          color: "#fff",
          textAlign: "center",
          padding: 24,
        }}
      >
        <div>
          <div style={{ fontSize: 44 }}>🛠️</div>
          <h2 style={{ fontWeight: 800, fontSize: 22, margin: "12px 0 8px" }}>
            Something went sideways
          </h2>
          <p style={{ opacity: 0.8, fontSize: 15, maxWidth: 340, margin: "0 auto" }}>
            Not your fault, and your data is safe. Tap below to reload.
          </p>
          <button
            onClick={() => reset()}
            style={{
              marginTop: 20,
              background: "#a7f432",
              color: "#062417",
              border: "none",
              borderRadius: 12,
              padding: "14px 28px",
              fontWeight: 800,
              fontSize: 16,
              cursor: "pointer",
            }}
          >
            Reload the app
          </button>
        </div>
      </body>
    </html>
  );
}
