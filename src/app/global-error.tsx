"use client";

// Last-resort boundary: replaces the root layout, so it must render <html>
// and cannot rely on the app's providers or fonts.
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          display: "flex",
          minHeight: "100vh",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          textAlign: "center",
        }}
      >
        <div>
          <h1 style={{ fontSize: 24, marginBottom: 8 }}>Something went wrong</h1>
          <p style={{ color: "#555", marginBottom: 16 }}>
            The app failed to load. Reloading usually fixes it.
          </p>
          <button
            onClick={reset}
            style={{ padding: "8px 16px", borderRadius: 6, border: "1px solid #999" }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
