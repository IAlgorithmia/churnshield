"use client";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="panel">
      <h2>Something went wrong</h2>
      <p className="muted">{error.message}</p>
      <button className="button" onClick={reset} style={{ marginTop: 12 }}>
        Try again
      </button>
    </div>
  );
}
