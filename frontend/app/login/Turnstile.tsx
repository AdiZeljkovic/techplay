"use client";
import { useEffect, useRef } from "react";
import Script from "next/script";

declare global { interface Window { turnstile?: { render: (el: HTMLElement, o: Record<string, unknown>) => string; remove: (id: string) => void } } }

/* The API refuses a sign-in or a sign-up without a solved check, unless both sides have it switched off (a dev box) */
export const CHECKED = process.env.NEXT_PUBLIC_TURNSTILE_ENABLED !== "false";
/* The key must be the pair of the one the API verifies with. The fallback keeps sign-up alive if the variable goes missing, and says so. */
const KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "0x4AAAAAACQelqz05sxYB2FD";
if (CHECKED && !process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) console.warn("[turnstile] NEXT_PUBLIC_TURNSTILE_SITE_KEY is not set, using the key compiled in. If it has been rotated, every sign-up is refused.");
/* Long enough for a slow line, short enough that nobody sits in front of a form that will never go */
const GIVE_UP = 15000;

/* Cloudflare Turnstile. Tells the form what it holds: a token, "" while there is none, null when the check cannot load at all
   (a content blocker, a DNS filter), which Cloudflare's own error callback never reports. A token works once: the form remounts
   this with a new key after a refused try. */
export function Turnstile({ put }: { put: (token: string | null) => void }) {
  const box = useRef<HTMLDivElement>(null), id = useRef<string | null>(null), tell = useRef(put), done = useRef(false);
  useEffect(() => { tell.current = put; });
  const fail = () => { if (!done.current) { done.current = true; tell.current(null); } };
  const draw = () => {
    if (!window.turnstile || !box.current || id.current) return;
    try {
      id.current = window.turnstile.render(box.current, {
        sitekey: KEY, theme: "dark", size: "flexible", "error-callback": fail,
        callback: (t: string) => { done.current = true; tell.current(t); },
        "expired-callback": () => { done.current = false; tell.current(""); },
      });
    } catch { fail(); }
  };
  useEffect(() => {
    done.current = false; draw();
    const t = setTimeout(fail, GIVE_UP);
    return () => { clearTimeout(t); if (id.current) { try { window.turnstile?.remove(id.current); } catch { /* already gone */ } id.current = null; } };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- draws once per mount
  }, []);
  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={draw} onError={fail} />
      <div ref={box} className="acc__ts" />
    </>
  );
}
