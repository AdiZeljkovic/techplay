"use client";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError, send, why } from "@/lib/client";

/* POST /contact. What the server refuses is said under the field it is about, and nothing typed is lost over it. */
type Field = "name" | "email" | "subject" | "message";
const TOPICS = [["general", "General Inquiry"], ["press", "Press / News Tip"], ["advertising", "Advertising"], ["support", "Technical Support"], ["feedback", "Feedback"]];

export function ContactForm() {
  const [f, setF] = useState({ name: "", email: "", subject: "", message: "" }), [err, setErr] = useState<Partial<Record<Field | "form", string>>>({}), [busy, setBusy] = useState(false), [done, setDone] = useState("");
  const on = (k: Field) => ({ name: k, value: f[k], "aria-invalid": !!err[k], "aria-describedby": err[k] ? `cf-${k}` : undefined, onChange: (e: { target: { value: string } }) => { setF((o) => ({ ...o, [k]: e.target.value })); setErr((o) => ({ ...o, [k]: "", form: "" })); } });
  const bad = (k: Field) => err[k] && <span className="cpg__fe" id={`cf-${k}`} role="alert">{err[k]}</span>;
  /* The help centre sends along the answer that did not help, or what was searched for */
  useEffect(() => {
    const q = new URLSearchParams(location.search); if (q.get("from") !== "help") return;
    const about = q.get("article") ? `About the help answer "${q.get("article")!.slice(0, 120)}":\n\n` : q.get("q") ? `I looked for "${q.get("q")!.slice(0, 100)}" in the help centre.\n\n` : "";
    setF((o) => ({ ...o, subject: o.subject || "support", message: o.message || about }));
  }, []);
  const go = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return;
    const x: Partial<Record<Field, string>> = {}, m = f.message.trim();
    if (!f.name.trim()) x.name = "Enter your name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) x.email = "Enter an address we can answer to.";
    if (!f.subject) x.subject = "Pick a subject so we know where to send this.";
    if (m.length < 10) x.message = "Write at least 10 characters.";
    setErr(x); if (Object.keys(x).length) return;
    setBusy(true);
    try { const r = await send("/contact", { method: "POST", body: { name: f.name.trim(), email: f.email.trim(), subject: f.subject, message: m } }); setDone(r?.message ?? "Your message has been sent."); }
    catch (z) { const s = z instanceof ApiError ? Object.fromEntries(Object.entries(z.errors).map(([k, v]) => [k, v[0]])) : {}; setErr(Object.keys(s).length ? s : { form: why(z) }); }
    setBusy(false);
  };
  if (done) return (
    <div className="cpg__sent" role="status">
      <h3>Message sent</h3>
      <p>{done}</p>
      <button type="button" className="btn" onClick={() => { setDone(""); setF((o) => ({ ...o, subject: "", message: "" })); }}>Send another message</button>
    </div>
  );
  return (
    <form className="cpg__form" onSubmit={go} noValidate>
      {err.form && <p className="cpg__err" role="alert">{err.form}</p>}
      <div className="cpg__two">
        <label>Name<input {...on("name")} placeholder="John Doe" autoComplete="name" maxLength={100} />{bad("name")}</label>
        <label>Email<input {...on("email")} type="email" placeholder="john@example.com" autoComplete="email" maxLength={255} />{bad("email")}</label>
      </div>
      <label>Subject<select {...on("subject")} required><option value="">Select a topic…</option>{TOPICS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>{bad("subject")}</label>
      <label>Message<textarea {...on("message")} rows={6} placeholder="How can we help you?" maxLength={5000} />{bad("message")}</label>
      <div className="cpg__send">
        <button type="submit" className="pill" disabled={busy}>{busy ? "Sending…" : "Send message"}<span className="disc" aria-hidden="true" /></button>
        <p>By sending this message, you agree to our <a className="cpg__inl" href="/privacy">Privacy Policy</a>.</p>
      </div>
    </form>
  );
}
