"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useSession } from "@/components/Session";
import { SITE } from "@/lib/api";
import type { Mode } from "./data";

type Props = { mode: Mode; q: Record<string, string>; members: number; wall: string[] };
type Key = "email" | "password" | "username" | "confirm";

const nf = (n: number) => n.toLocaleString("en-GB");
/* The live rules (RegisterRequest): eight or more, both cases, a number and a symbol */
const RULES: [string, (p: string) => boolean][] = [["8 or more characters", (p) => p.length >= 8], ["An uppercase letter", (p) => /[A-Z]/.test(p)], ["A lowercase letter", (p) => /[a-z]/.test(p)], ["A number", (p) => /\d/.test(p)], ["A symbol", (p) => /[^A-Za-z0-9]/.test(p)]];
/* A reset asks less (PasswordResetController: min 8, letters, numbers, symbols) */
const RESET: [string, (p: string) => boolean][] = [RULES[0], ["A letter", (p) => /[A-Za-z]/.test(p)], RULES[3], RULES[4]];
const PATHS: Record<Mode, string> = { login: "/login", register: "/register", forgot: "/forgot-password", reset: "/reset-password", verify: "/verify-email" };
const MODE_OF: Record<string, Mode> = Object.fromEntries(Object.entries(PATHS).map(([m, p]) => [p, m as Mode]));
const mail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

/* Brand marks for the three sign-in providers the live site offers */
const Google = () => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8z" /><path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3a7.2 7.2 0 0 1-10.8-3.8h-4v3.1A12 12 0 0 0 12 24z" /><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8z" /><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1A7.2 7.2 0 0 1 12 4.8z" /></svg>;
const Discord = () => <svg viewBox="0 0 127.14 96.36" width="20" height="16" aria-hidden="true"><path fill="#5865F2" d="M107.7 8.07A105.15 105.15 0 0 0 81.47 0a72.06 72.06 0 0 0-3.36 6.83 97.68 97.68 0 0 0-29.11 0A72.37 72.37 0 0 0 45.64 0a105.09 105.09 0 0 0-26.25 8.09C2.79 32.65-1.71 56.6.54 80.21a105.73 105.73 0 0 0 32.17 16.15 77.11 77.11 0 0 0 6.89-11.11 68.42 68.42 0 0 1-10.85-5.18c.91-.66 1.8-1.34 2.66-2a75.57 75.57 0 0 0 64.32 0c.87.71 1.76 1.39 2.66 2a68.68 68.68 0 0 1-10.87 5.19 77 77 0 0 0 6.89 11.1 105.89 105.89 0 0 0 32.19-16.14c2.64-27.38-4.51-51.11-18.9-72.15zM42.45 65.69C36.18 65.69 31 60 31 53s5-12.74 11.43-12.74S54 46 53.89 53s-5.05 12.69-11.44 12.69zm42.24 0C78.41 65.69 73.25 60 73.25 53s5-12.74 11.44-12.74S96.23 46 96.12 53s-5.04 12.69-11.43 12.69z" /></svg>;
const Shield = () => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="#3AAEF5" strokeWidth="2" strokeLinejoin="round"><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z" /></svg>;
const Tick = () => <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3.5 8.5 3 3 6-7" /></svg>;

/* Signing in and creating an account: one centred form, the way the big platforms do it, over a dimmed wall of real game covers.
   Same fields, rules and messages as the live site. Nothing typed here is sent anywhere. */
export function Auth({ mode: start, q, members, wall }: Props) {
  const { setUser } = useSession();
  const [mode, setMode] = useState<Mode>(q.verification_required ? "verify" : start), [sent, setSent] = useState(false), [wait, setWait] = useState(0);
  const [f, setF] = useState({ email: q.email ?? "", password: "", username: "", confirm: "" }), [err, setErr] = useState<Partial<Record<Key | "form", string>>>({});
  const [show, setShow] = useState<Partial<Record<Key, boolean>>>({}), [name, setName] = useState<"free" | "taken" | "invalid" | "unknown" | "busy" | "">("");
  const first = useRef<HTMLInputElement>(null), opened = useRef(false);

  const set = (k: Key, v: string) => { setF((o) => ({ ...o, [k]: v })); if (err[k]) setErr((e) => ({ ...e, [k]: "" })); };
  const go = (m: Mode, e?: { preventDefault(): void }) => {
    e?.preventDefault(); if (m === mode) return;
    setMode(m); setErr({}); setSent(false); setShow({});
    const s = new URLSearchParams(location.search); ["reset", "error", "verification_required", "verified"].forEach((k) => s.delete(k));
    history.pushState(history.state, "", `${PATHS[m]}${s.size ? `?${s}` : ""}`);
  };

  useEffect(() => { const p = () => { const m = MODE_OF[location.pathname]; if (m) { setMode(m); setErr({}); setSent(false); } }; addEventListener("popstate", p); return () => removeEventListener("popstate", p); }, []);
  /* Focus the first field when the form changes, not on the first load (that would jump past the header for screen readers) */
  useEffect(() => { if (opened.current) first.current?.focus(); opened.current = true; }, [mode]);
  useEffect(() => { if (!wait) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);

  /* Is the username free: asked a beat after typing stops, against the live public profiles */
  useEffect(() => {
    if (mode !== "register" || !f.username) { setName(""); return; }
    if (!/^[A-Za-z0-9_-]{3,32}$/.test(f.username)) { setName("invalid"); return; }
    setName("busy"); const c = new AbortController(), t = setTimeout(async () => { try { setName((await (await fetch(`/api/username?u=${encodeURIComponent(f.username)}`, { signal: c.signal })).json()).state); } catch { /* typing on */ } }, 450);
    return () => { clearTimeout(t); c.abort(); };
  }, [f.username, mode]);

  const R = mode === "reset" ? RESET : RULES;
  const met = R.filter(([, ok]) => ok(f.password)).length, missing = R.filter(([, ok]) => !ok(f.password)).map(([l]) => l.toLowerCase());
  const back = () => { const r = q.redirect && /^\/(?!\/)/.test(q.redirect) && !/^\/(login|register)/.test(q.redirect) ? q.redirect : "/premiere"; return `${r}${r.includes("?") ? "&" : "?"}as=member`; };

  const submit = (e: FormEvent) => {
    e.preventDefault(); const x: Partial<Record<Key, string>> = {};
    if (mode === "login") { if (!f.email.trim()) x.email = "Enter your email address."; else if (!mail(f.email)) x.email = "That doesn't look like an email address."; if (!f.password) x.password = "Enter your password."; }
    if (mode === "register") {
      if (!/^[A-Za-z0-9_-]{3,32}$/.test(f.username)) x.username = f.username.length < 3 ? "Use 3 or more characters." : "Use only letters, numbers, underscores and dashes, up to 32.";
      else if (name === "taken") x.username = "That username is taken. Try another.";
      if (!mail(f.email)) x.email = "Enter an address you can receive email at.";
      if (met < R.length) x.password = `Your password still needs ${missing.join(", ").replace(/, ([^,]*)$/, " and $1")}.`;
      if (!f.confirm) x.confirm = "Enter your password again."; else if (f.confirm !== f.password) x.confirm = "The passwords don't match.";
    }
    if (mode === "forgot" && !mail(f.email)) x.email = "Enter the email address on your account.";
    if (mode === "reset") { if (met < R.length) x.password = `Your password still needs ${missing.join(", ").replace(/, ([^,]*)$/, " and $1")}.`; if (!f.confirm) x.confirm = "Enter your password again."; else if (f.confirm !== f.password) x.confirm = "The passwords don't match."; }
    setErr(x);
    const bad = (Object.keys(x) as Key[]).find((k) => x[k]); if (bad) { document.getElementById(`acc-${bad}`)?.focus(); return; }
    if (mode === "login") { setUser("member"); location.assign(back()); }
    else if (mode === "register") { setMode("verify"); history.pushState(history.state, "", `/verify-email?email=${encodeURIComponent(f.email.trim())}`); }
    else if (mode === "forgot") setSent(true);
    else if (mode === "reset") location.assign("/login?reset=1");
  };

  const field = (k: Key, label: string, type: "email" | "password" | "text", o: { auto: string; aside?: ReactNode; hint?: ReactNode; status?: ReactNode } ) => {
    const pw = type === "password", id = `acc-${k}`, eid = `${id}-err`, hid = `${id}-hint`;
    return (
      <div className={`acc__f${err[k] ? " is-bad" : ""}`}>
        <div className="acc__fl"><label htmlFor={id}>{label}</label>{o.aside}{o.status}</div>
        <div className="acc__in">
          <input id={id} ref={k === (mode === "register" ? "username" : mode === "reset" ? "password" : "email") ? first : undefined} type={pw && show[k] ? "text" : type} value={f[k]} autoComplete={o.auto}
            spellCheck={false} autoCapitalize="none" aria-invalid={!!err[k]} aria-describedby={[err[k] ? eid : "", o.hint ? hid : ""].filter(Boolean).join(" ") || undefined} onChange={(e) => set(k, e.target.value)} />
          {pw && <button type="button" className="acc__eye" aria-pressed={!!show[k]} aria-label={show[k] ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} onClick={() => setShow((s) => ({ ...s, [k]: !s[k] }))}>{show[k] ? "Hide" : "Show"}</button>}
        </div>
        {o.hint && <div id={hid}>{o.hint}</div>}
        {err[k] && <p className="acc__err" id={eid}>{err[k]}</p>}
      </div>
    );
  };
  const rules = (
    <ul className="acc__rules" aria-label="Password requirements">
      {R.map(([l, ok]) => <li key={l} className={ok(f.password) ? "is-on" : ""}><Tick />{l}<span className="sr">{ok(f.password) ? ", done" : ", missing"}</span></li>)}
    </ul>
  );
  const check = <div className="acc__ts" role="note"><span aria-hidden="true" /><p>Security check<small>Cloudflare Turnstile runs here on the live site</small></p></div>;
  const button = (label: string, disabled = false) => <button type="submit" className="pill acc__go" disabled={disabled}>{label}<span className="disc" aria-hidden="true" /></button>;
  const social = (
    <>
      <p className="acc__or"><span>or</span></p>
      <div className="acc__so">
        <a href={`${SITE}/login`} target="_blank" rel="noopener noreferrer"><Google />Google</a>
        <a href={`${SITE}/login`} target="_blank" rel="noopener noreferrer"><Discord />Discord</a>
        <a href={`${SITE}/login`} target="_blank" rel="noopener noreferrer"><Shield />Battle.net</a>
      </div>
    </>
  );
  const note = (t: string) => <p className="acc__pv">Preview: {t}</p>;
  const mailTo = q.email || f.email;
  const solo = mode !== "login" && mode !== "register";
  /* Eight columns of covers, each list doubled so the slow drift loops without a seam */
  const COLS = 8, cols = Array.from({ length: COLS }, (_, i) => wall.filter((_, k) => k % COLS === i));
  return (
    <main id="main" className={`acc acc--${mode}${solo ? " acc--solo" : ""}`}>
      <div className="acc__form">
        <section className="acc__card" aria-labelledby="acc-h">
          {mode === "login" && <form onSubmit={submit} noValidate>
            <header className="acc__hd"><h1 id="acc-h">Sign in to TechPlay</h1><p>Good to see you again.</p></header>
            {q.reset && <p className="acc__msg is-ok" role="status">Your password has been reset. Sign in with the new one.</p>}
            {q.error && <p className="acc__msg is-bad" role="alert">{q.error === "oauth_failed" ? "That sign-in did not complete. Please try again." : q.error === "oauth_expired" ? "That sign-in took too long. Please try again." : decodeURIComponent(q.error)}</p>}
            {field("email", "Email", "email", { auto: "email" })}
            {field("password", "Password", "password", { auto: "current-password", aside: <a className="acc__lk" href="/forgot-password" onClick={(e) => go("forgot", e)}>Forgot password?</a> })}
            {check}
            {button("Sign in")}
            {note("nothing you type leaves this page. Signing in shows the site as the sample member.")}
            {social}
            <p className="acc__sw">New to TechPlay? <a className="acc__lk" href="/register" onClick={(e) => go("register", e)}>Create an account</a></p>
          </form>}

          {mode === "register" && <form onSubmit={submit} noValidate>
            <header className="acc__hd"><h1 id="acc-h">Create your account</h1><p>Free, and it takes about a minute.{members >= 100 && <> {nf(members)} members already have one.</>}</p></header>
            {field("username", "Username", "text", { auto: "username", hint: <p className="acc__hint">Your public name on TechPlay. Letters, numbers, _ and -.</p>,
              status: name && name !== "invalid" ? <span className={`acc__nm is-${name}`} aria-live="polite">{name === "busy" ? "Checking…" : name === "free" ? <><Tick />Available</> : name === "taken" ? "Taken" : "Can't check right now"}</span> : undefined })}
            {field("email", "Email", "email", { auto: "email", hint: <p className="acc__hint">We send a link to confirm it.</p> })}
            {field("password", "Password", "password", { auto: "new-password", hint: <>{rules}<p className="acc__hint">Passwords found in known data breaches are refused.</p></> })}
            {field("confirm", "Confirm password", "password", { auto: "new-password" })}
            {check}
            {button("Create account")}
            {note("no account is made and no email is sent.")}
            {social}
            <p className="acc__sw">Already have an account? <a className="acc__lk" href="/login" onClick={(e) => go("login", e)}>Sign in</a></p>
          </form>}

          {mode === "forgot" && (sent ? <div className="acc__done">
            <header className="acc__hd"><h1 id="acc-h">Check your inbox</h1><p>If that address has an account, a reset link is on its way. It works for 60 minutes. If it hasn&apos;t arrived in a few minutes, look in spam.</p></header>
            {note("nothing was sent.")}
            <p className="acc__sw"><a className="acc__lk" href="/login" onClick={(e) => go("login", e)}>Back to sign in</a></p>
          </div> : <form onSubmit={submit} noValidate>
            <header className="acc__hd"><h1 id="acc-h">Reset your password</h1><p>Enter the email address on your account and we&apos;ll send you a link to choose a new password.</p></header>
            {field("email", "Email", "email", { auto: "email" })}
            {button("Send reset link")}
            <p className="acc__sw"><a className="acc__lk" href="/login" onClick={(e) => go("login", e)}>Back to sign in</a></p>
          </form>)}

          {mode === "reset" && (!q.token || !q.email ? <div className="acc__done">
            <header className="acc__hd"><h1 id="acc-h">This link is incomplete</h1><p>Open the reset link straight from the email. If only part of the address was copied, the code it needs is missing.</p></header>
            <button type="button" className="pill acc__go" onClick={() => go("forgot")}>Request a new link<span className="disc" aria-hidden="true" /></button>
            <p className="acc__sw"><a className="acc__lk" href="/login" onClick={(e) => go("login", e)}>Back to sign in</a></p>
          </div> : <form onSubmit={submit} noValidate>
            <header className="acc__hd"><h1 id="acc-h">Choose a new password</h1><p>For <b>{q.email}</b>. This signs you out on every other device.</p></header>
            {field("password", "New password", "password", { auto: "new-password", hint: rules })}
            {field("confirm", "Confirm password", "password", { auto: "new-password" })}
            {button("Reset password")}
          </form>)}

          {mode === "verify" && (q.verified ? <div className="acc__done">
            <span className="acc__badge is-ok" aria-hidden="true"><Tick /></span>
            <header className="acc__hd"><h1 id="acc-h">Email verified</h1><p>Your account is ready, and the Verified Gamer achievement is yours.</p></header>
            <a className="pill acc__go" href="/premiere?as=member" onClick={() => setUser("member")}>Continue to TechPlay<span className="disc" aria-hidden="true" /></a>
          </div> : <div className="acc__done">
            <span className="acc__badge" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg></span>
            <header className="acc__hd"><h1 id="acc-h">Check your email</h1><p>{mailTo ? <>We sent a confirmation link to <b>{mailTo}</b>.</> : "We sent you a confirmation link."} Open it to finish creating your account.</p></header>
            <button type="button" className="pill pill--r acc__go" disabled={wait > 0} onClick={() => setWait(60)}>{wait ? `Sent. You can resend in ${wait}s` : "Resend the email"}</button>
            {note("no account was made and no email is sent.")}
            <p className="acc__sw">Wrong address? <a className="acc__lk" href="/register" onClick={(e) => go("register", e)}>Start again</a> · <a className="acc__lk" href="/login" onClick={(e) => go("login", e)}>Back to sign in</a></p>
          </div>)}
        </section>
      </div>

      {wall.length >= COLS * 3 && <div className="acc__wall" aria-hidden="true">
        <div className="acc__wall-in">{cols.map((col, i) => <div key={i} className="acc__col"><div>{[...col, ...col].map((src, k) => <img key={k} src={src} alt="" width={264} height={352} loading="lazy" decoding="async" referrerPolicy="no-referrer" />)}</div></div>)}</div>
      </div>}
    </main>
  );
}
