"use client";
import { useState, type FormEvent } from "react";

/* The live contact form, field for field and message for message. In this preview it sends nothing, and says so. */
const TOPICS = [["general", "General Inquiry"], ["press", "Press / News Tip"], ["advertising", "Advertising"], ["support", "Technical Support"], ["feedback", "Feedback"]];

export function ContactForm() {
  const [subject, setSubject] = useState(""), [err, setErr] = useState<string | null>(null), [done, setDone] = useState(false);
  const send = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), miss = [["name", "Name"], ["email", "Email"], ["message", "Message"]].filter(([k]) => !String(f.get(k) ?? "").trim()).map(([, l]) => l);
    if (miss.length) { setErr(`${miss.join(", ")} ${miss.length === 1 ? "is" : "are"} required.`); return; }
    if (!subject) { setErr("Pick a subject so we know where to send this."); return; }
    setErr(null); setDone(true);
  };
  if (done) return (
    <div className="cpg__sent" role="status">
      <h3>Ready to send</h3>
      <p>Preview: on the live site this reaches the inbox for {TOPICS.find((t) => t[0] === subject)?.[1]}. Nothing was sent from here.</p>
      <button type="button" className="btn" onClick={() => { setDone(false); setSubject(""); }}>Send another message</button>
    </div>
  );
  return (
    <form className="cpg__form" onSubmit={send} noValidate>
      {err && <p className="cpg__err" role="alert">{err}</p>}
      <div className="cpg__two">
        <label>Name<input name="name" placeholder="John Doe" autoComplete="name" /></label>
        <label>Email<input name="email" type="email" placeholder="john@example.com" autoComplete="email" /></label>
      </div>
      <label>Subject<select name="subject" required value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">Select a topic…</option>{TOPICS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <label>Message<textarea name="message" rows={6} placeholder="How can we help you?" /></label>
      <div className="cpg__send">
        <button type="submit" className="pill">Send message<span className="disc" aria-hidden="true" /></button>
        <p>By sending this message, you agree to our <a className="cpg__inl" href="/privacy">Privacy Policy</a>.</p>
      </div>
    </form>
  );
}
