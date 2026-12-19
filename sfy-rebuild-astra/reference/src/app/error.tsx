"use client";

// Route-level error boundary: a bug on one screen shows this friendly card
// instead of white-screening the app. `reset()` re-renders the failed screen.
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="card-light text-center">
        <div style={{ fontSize: 40 }}>🛠️</div>
        <h2 className="text-xl font-extrabold mt-2" style={{ color: "var(--sfy-ink)" }}>
          That screen hit a snag
        </h2>
        <p className="text-sm muted-ink mt-2">
          Not your fault, and your data is safe. Give it another try — if it keeps
          happening, tap the Feedback button and tell us what you were doing.
        </p>
        {error?.digest && (
          <p className="text-xs muted-ink mt-2" style={{ opacity: 0.6 }}>
            Error ref: {error.digest}
          </p>
        )}
        <button className="btn-dark mt-5" onClick={() => reset()}>
          Try again <span className="arrow">→</span>
        </button>
        <a
          href="/dashboard"
          className="block text-sm font-bold mt-3"
          style={{ color: "var(--sfy-ink)", opacity: 0.7 }}
        >
          Back to Today
        </a>
      </div>
    </div>
  );
}
