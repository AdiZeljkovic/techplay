"use client";
import { useEffect, useRef } from "react";
import { useSession } from "@/components/Session";
import { send } from "@/lib/client";
import { inside } from "@/lib/inside";
import { landing } from "@/lib/newcomer";

/* The address carries a code that works once, never the token itself (App\Services\SignInHandover). It is traded for the token here */
export function Land() {
  const { signIn } = useSession(), done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const q = new URLSearchParams(location.search), code = q.get("code"), bad = q.get("error");
    let back = "/";
    try { const r = sessionStorage.getItem("tp_back"); sessionStorage.removeItem("tp_back"); back = inside(r) ?? "/"; } catch { /* storage blocked: the front page */ }
    history.replaceState(null, "", "/auth/callback");
    const fail = () => location.replace(`/login?error=${encodeURIComponent(bad ?? "oauth_failed")}`);
    if (!code) return fail();
    void send("/auth/exchange", { method: "POST", body: { code }, quiet: true })
      .then(async (r) => { signIn(r.data.token); location.replace(await landing(back)); }).catch(fail);
  }, [signIn]);
  return <h1 role="status">Signing you in…</h1>;
}