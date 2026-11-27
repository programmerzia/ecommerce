"use client";

/**
 * Last-resort boundary: it replaces the root layout when the layout itself fails, so it carries its own
 * <html> and plain styles (no providers, no Tailwind classes that depend on the theme).
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#f8fafc", color: "#0f172a", margin: 0 }}>
        <div style={{ maxWidth: 480, margin: "15vh auto", padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 22, fontWeight: 800 }}>Something went wrong / কিছু একটা ভুল হয়েছে</h1>
          <p style={{ fontSize: 14, color: "#475569" }}>Please try again in a moment. / একটু পরে আবার চেষ্টা করুন।</p>
          {error.digest && <p style={{ fontSize: 11, fontFamily: "monospace", color: "#94a3b8" }}>Reference: {error.digest}</p>}
          <button onClick={reset} style={{ marginTop: 12, background: "#059669", color: "#fff", border: 0, borderRadius: 8, padding: "10px 18px", fontWeight: 700, cursor: "pointer" }}>
            Try again / আবার চেষ্টা করুন
          </button>
        </div>
      </body>
    </html>
  );
}
