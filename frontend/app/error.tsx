"use client";
import "./premiere/premiere.css";
import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

/* A page that could not be built. It says so, and never claims the content does not exist. */
export default function Broke({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("Page failed to render:", error); Sentry.captureException(error, { extra: { digest: error.digest } }); }, [error]);
  return (
    <main className="P lost">
      <h1>That didn&rsquo;t load</h1>
      <p>The page is there, but we could not reach it this time. Trying again usually sorts it.</p>
      <p className="lost__a"><button type="button" className="pill" onClick={reset}>Try again<span className="disc" aria-hidden="true" /></button><a className="btn" href="/">Home</a></p>
      {error.digest && <small>Reference {error.digest}</small>}
    </main>
  );
}