"use client";
import { useCallback, useState } from "react";
import { Gate, useSession } from "@/components/Session";
import { ApiError, refresh, send, useApi, why } from "@/lib/client";
import { SAY } from "@/lib/readers";
import { statusOf, usePut, type Seed } from "./Shelf";
import "./verdict.css";

/* A member's score, one to ten: the scale the API keeps (GameRatingController) and the site's reviews use. The words are SAY's, so
   what stands here is what every page says; the lines are only here. */
const LINE = ["Stay away", "Not worth a minute", "Not worth your time", "More misses than hits", "Has its moments", "Fine if you like the genre", "Worth playing", "Easy to recommend", "One of the best of its kind", "Everyone should play it"];
const AFTER = ["completed", "played", "playing", "dropped"];
export type Mine = { n: number; text: string; draft: boolean };

/* The member's own score for a game. An empty object comes back when there is none. */
export function useMine(slug: string) {
  const { user } = useSession(), path = `/games/${encodeURIComponent(slug)}/ratings`;
  const { data, error, loading, put, reload } = useApi<any>(user === "member" ? `${path}/my` : null);
  const mine: Mine | undefined = user === "member" && data?.rating ? { n: Number(data.rating), text: data.review ?? "", draft: !!data.is_draft } : undefined;
  const [busy, setBusy] = useState(false);
  /* null takes the score and the words away. Throws what the server said. */
  const save = async (v: Mine | null) => {
    setBusy(true);
    try {
      put(v ? await send(path, { method: "POST", body: { rating: v.n, review: v.text || null, is_draft: v.draft } }) : (await send(path, { method: "DELETE" }), {}));
      void refresh("/users/");
    } finally { setBusy(false); }
  };
  return { mine, save, busy, error, loading, reload };
}
type Save = (v: Mine | null) => Promise<void>;

/* What the reader wrote, and the way back into it. Written words are asked about twice before they go. */
function Card({ v, busy, onEdit, onDrop }: { v: Mine; busy: boolean; onEdit: () => void; onDrop: () => void }) {
  const [sure, setSure] = useState(false);
  return (
    <div className="vrd__m">
      {v.draft && <small>Draft, only you can see it</small>}
      {v.text && <blockquote>{v.text}</blockquote>}
      <div>
        <button className="lnk" type="button" disabled={busy} onClick={onEdit}>{v.text ? "Edit your review" : "Write a review"}</button>
        <button className="lnk" type="button" disabled={busy} onBlur={() => setSure(false)} onClick={() => { if (v.text && !sure) setSure(true); else onDrop(); }}>{sure ? "Delete score and review" : "Remove"}</button>
      </div>
    </div>
  );
}

function Writer({ g, v, busy, save, onDone }: { g: Seed; v: Mine; busy: boolean; save: Save; onDone: () => void }) {
  const [text, setText] = useState(v.text), [err, setErr] = useState("");
  const t = text.trim(), short = t.length > 0 && t.length < 10;
  const put = async (draft: boolean) => { setErr(""); try { await save({ ...v, text: t, draft }); onDone(); } catch (e) { setErr((e instanceof ApiError && e.of("review")) || why(e)); } };
  return (
    <div className="vrd__f">
      <label htmlFor={`vrd-${g.slug}`}>Say why, if you like</label>
      <textarea id={`vrd-${g.slug}`} rows={3} maxLength={1000} value={text} placeholder={`Why a ${v.n} for ${g.name}?`} disabled={busy} aria-invalid={!!err} aria-describedby={err ? `vrd-e-${g.slug}` : undefined} onChange={(e) => setText(e.target.value)} />
      {err && <p className="vrd__e" id={`vrd-e-${g.slug}`} role="alert">{err}</p>}
      <div>
        <button className="cmd cmd--sm" type="button" disabled={short || busy} onClick={() => put(false)}>{busy ? "Saving" : t ? "Publish review" : "Just the score"}</button>
        {t.length >= 10 && <button className="btn" type="button" disabled={busy} onClick={() => put(true)}>Save draft</button>}
        <small>{short ? "At least 10 characters" : text.length ? `${text.length} of 1000` : ""}</small>
      </div>
    </div>
  );
}

function ShelfAsk({ g }: { g: Seed }) {
  const { cur, put, busy } = usePut(g);
  return (
    <div className="vrd__s" role="group" aria-label="Where it sits on your shelf">
      <span>On your shelf as</span>
      {AFTER.map((s) => { const x = statusOf(s)!, on = cur?.[0] === s; return <button key={s} type="button" aria-pressed={on} disabled={busy} onClick={() => put(on ? null : s)}><i style={{ background: x[2] }} />{x[1]}</button>; })}
    </div>
  );
}

/* Ten steps in one well: pointing fills it white up to the red one, a click sets the score, the rest opens underneath */
export function Verdict({ g, compact }: { g: Seed; compact?: boolean }) {
  const { user } = useSession(), { mine, save, busy, error, loading, reload } = useMine(g.slug);
  const [hov, setHov] = useState(0), [sent, setSent] = useState(0), [gate, setGate] = useState<HTMLButtonElement | null>(null), [edit, setEdit] = useState(false), [err, setErr] = useState("");
  const shut = useCallback((refocus: boolean) => { if (refocus) gate?.focus({ preventScroll: true }); setGate(null); }, [gate]);
  /* the step just pressed stands lit while the server answers, and goes back if it refuses */
  const n = sent || hov || mine?.n || 0;
  const pick = async (k: number, el: HTMLButtonElement) => {
    if (user !== "member") { setGate(el); return; }
    if (busy || loading || mine?.n === k) return;
    /* without the old answer a new score would overwrite a review nobody can see here */
    if (error) { setErr("Your score did not load. Trying again."); void reload().then(() => setErr("")); return; }
    setErr(""); setSent(k);
    try { await save({ n: k, text: mine?.text ?? "", draft: mine?.draft ?? false }); if (!mine && !compact) setEdit(true); } catch (e) { setErr(why(e)); } finally { setSent(0); }
  };
  const drop = async () => { setErr(""); try { await save(null); setEdit(false); } catch (e) { setErr(why(e)); } };
  return (
    <div className={`vrd${compact ? " vrd--c" : ""}${n ? " is-lit" : ""}`}>
      <div className="vrd__o" aria-live="polite">
        <b className="vrd__n">{n || "?"}</b>
        <p className="vrd__x"><b>{n ? SAY[n] : "Your score"}</b><span>{n ? LINE[n - 1] : "1 is unplayable, 10 is a masterpiece"}</span></p>
        {mine && !hov && !sent && <span className="vrd__y">Yours</span>}
      </div>
      <div className="vrd__b" role="group" aria-label={`Score ${g.name} out of 10`} aria-busy={busy} style={{ ["--n" as string]: n }} onMouseLeave={() => setHov(0)}>
        <i aria-hidden="true" />
        {LINE.map((l, i) => (
          <button key={l} type="button" aria-label={`${i + 1} out of 10, ${SAY[i + 1]}`} aria-pressed={mine?.n === i + 1} aria-disabled={busy} className={i + 1 === n ? "is-at" : i < n ? "on" : undefined}
            onMouseEnter={() => setHov(i + 1)} onFocus={() => setHov(i + 1)} onBlur={() => setHov(0)} onClick={(e) => pick(i + 1, e.currentTarget)}>{i + 1}</button>
        ))}
      </div>
      {err && <p className="vrd__e" role="alert">{err}</p>}
      {mine && compact && <a className="lnk vrd__l" href={`/games/${g.slug}#rate`}>{mine.text ? "See your review" : "Write a review"}</a>}
      {mine && !compact && (edit ? <><ShelfAsk g={g} /><Writer g={g} v={mine} busy={busy} save={save} onDone={() => setEdit(false)} /></> : <Card v={mine} busy={busy} onEdit={() => setEdit(true)} onDrop={drop} />)}
      {gate && <Gate name={g.name} from={gate} onClose={shut} title={`Score ${g.name}`} text="Your score lands on your profile and joins the readers' score. It takes a free account." />}
    </div>
  );
}