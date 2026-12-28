"use client";
import { useEffect, useRef } from "react";
import { useSession } from "@/components/Session";
import { landing } from "@/lib/newcomer";

/* The token leaves the address before anything else happens, so it is not kept in the history or sent on as a referrer */
export function Land() {
  const { signIn } = useSession(), done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const q = new URLSearchParams(location.search), token = q.get("token"), bad = q.get("error");
    let back = "/";
    try { const r = sessionStorage.getItem("tp_back"); sessionStorage.removeItem("tp_back"); if (r && /^\/(?![/\\])/.test(r)) back = r; } catch { /* storage blocked: the front page */ }
    history.replaceState(null, "", "/auth/callback");
    if (token) { signIn(token); void landing(back).then((to) => location.replace(to)); } else location.replace(`/login?error=${encodeURIComponent(bad ?? "oauth_failed")}`);
  }, [signIn]);
  return <h1 role="status">Signing you in…</h1>;
}