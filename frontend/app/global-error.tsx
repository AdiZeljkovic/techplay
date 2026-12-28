"use client";
import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

/* The layout itself failed, so nothing of the site's own styles can be counted on here */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("Global error:", error); Sentry.captureException(error, { tags: { boundary: "global" }, extra: { digest: error.digest } }); }, [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeContent: "center", justifyItems: "center", gap: 12, padding: 24, textAlign: "center", background: "#05070A", color: "#E8ECF2", fontFamily: "system-ui, sans-serif" }}>
        <h1 style={{ margin: 0, fontSize: 28 }}>Something went wrong</h1>
        <p style={{ margin: 0, color: "#A9B2BF" }}>The page could not be shown. Trying again usually sorts it.</p>
        <p style={{ display: "flex", gap: 16 }}><button type="button" onClick={reset} style={{ font: "inherit", padding: "10px 18px", border: 0, borderRadius: 8, background: "#DC143C", color: "#fff", cursor: "pointer" }}>Try again</button><a href="/" style={{ color: "#E8ECF2", alignSelf: "center" }}>Home</a></p>
      </body>
    </html>
  );
}