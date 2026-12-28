"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError, send, why } from "@/lib/client";
import { Btn, Hero, Pill } from "../_company/Kit";

/* Signing up: one address, and one mail that confirms it. The server says what happened, and the same words are shown */
export function SignUp({ label = "Sign up" }: { label?: string }) {
  const [email, setEmail] = useState(""), [busy, setBusy] = useState(false), [said, setSaid] = useState(""), [err, setErr] = useState("");
  const go = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setErr("Enter an address you can receive email at."); return; }
    setBusy(true); setErr("");
    try { const r = await send("/newsletter/subscribe", { method: "POST", body: { email: email.trim() } }); setSaid(r?.message ?? "Check your email to confirm it."); } catch (x) { setErr(why(x)); }
    setBusy(false);
  };
  if (said) return <p className="cpg__lede" role="status">{said}</p>;
  return (
    <form className="cpg__find" onSubmit={go} noValidate>
      <label htmlFor="nl-email" className="sr">Your email address</label>
      <input id="nl-email" type="email" name="email" value={email} placeholder="Your email address" autoComplete="email" aria-invalid={!!err} aria-describedby={err ? "nl-err" : undefined} onChange={(e) => { setEmail(e.target.value); setErr(""); }} />
      <button type="submit" className="pill" disabled={busy}>{busy ? "Sending…" : label}<span className="disc" aria-hidden="true" /></button>
      {err && <p className="cpg__err" id="nl-err" role="alert">{err}</p>}
    </form>
  );
}

/* The link in the confirmation mail. The token works once, so it is sent once, also when React mounts the page twice */
export function Confirm({ token }: { token?: string }) {
  const [at, setAt] = useState<{ ok: boolean | null; text: string }>(token ? { ok: null, text: "One moment, we are confirming your address." } : { ok: false, text: "Validation token missing." }), done = useRef(false);
  useEffect(() => {
    if (!token || done.current) return;
    done.current = true;
    send("/newsletter/verify", { method: "POST", body: { token } }).then(
      (r) => { setAt({ ok: true, text: r?.message ?? "Email verified successfully!" }); setTimeout(() => location.assign("/"), 3000); },
      (e) => setAt({ ok: false, text: e instanceof ApiError && e.status === 404 ? "This link is not valid. It may have been used already." : why(e) }));
  }, [token]);
  return (
    <Hero eye="Newsletter" title={at.ok === null ? "Verifying your subscription" : at.ok ? "You’re subscribed" : "Verification failed"} lede={<span role="status">{at.text}</span>} meta={at.ok ? ["Taking you to the front page."] : undefined}>
      <div className="abt__acts"><Pill to={["Back to TechPlay", "/"]} /><Btn to={["Help centre", "/help"]} /></div>
    </Hero>
  );
}
