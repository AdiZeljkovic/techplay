"use client";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { Gate, useSession } from "@/components/Session";
import { SITE } from "@/lib/api";
import { putShelf, statusOf, useShelf, type Seed } from "./Shelf";
import "./verdict.css";

/* A score out of ten, rated like loot: the top of the scale borrows the site's rarity tiers (7 Rare, 8 Epic, 9 and 10 Legendary).
   Note: production stores reader ratings 1 to 5. This scale is the prototype's proposal and needs the API to follow.
   Prototype only: a verdict lives in this browser, because the prototype never writes to the API. */
const SCALE = [
  ["Unplayable", "Stay away", "#FF3B47", ""],
  ["Awful", "Not worth a minute", "#FF3B47", ""],
  ["Bad", "Not worth your time", "#FF7A59", ""],
  ["Weak", "More misses than hits", "#FF9A4D", ""],
  ["Mixed", "Has its moments", "#F2BC2E", ""],
  ["Decent", "Fine if you like the genre", "#D9CC3A", ""],
  ["Good", "Worth playing", "#58A6FF", "Rare"],
  ["Great", "Easy to recommend", "#B87CFF", "Epic"],
  ["Superb", "One of the best of its kind", "#F5B83D", "Legendary"],
  ["Masterpiece", "Everyone should play it", "#F5B83D", "Legendary"],
] as const;
const AFTER = ["completed", "played", "playing", "dropped"];
type Mine = { n: number; text: string; draft: boolean };
type Book = Record<string, Mine>;
const KEY = "techplay.verdicts10", NONE: Book = {};
const subs = new Set<() => void>();
let book: Book = NONE, ready = false;
const load = () => { if (!ready) { ready = true; try { book = JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { /* private mode */ } } return book; };
const listen = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
function save(slug: string, v: Mine | null) {
  const n = { ...load() };
  if (v) n[slug] = v; else delete n[slug];
  book = n;
  try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* private mode */ }
  subs.forEach((f) => f());
}
function useMine(slug: string) {
  const { user } = useSession();
  const b = useSyncExternalStore(listen, load, () => NONE);
  return user === "member" ? b[slug] : undefined;
}
const word = (n: number) => SCALE[n - 1];

/* What the reader wrote, and the way back into it */
function Card({ v, onEdit, onDrop }: { v: Mine; onEdit: () => void; onDrop: () => void }) {
  return (
    <div className="vrd__m">
      {v.draft && <small>Draft, only you can see it</small>}
      {v.text && <blockquote>{v.text}</blockquote>}
      <div><button className="lnk" type="button" onClick={onEdit}>{v.text ? "Edit your review" : "Write a review"}</button><button className="lnk" type="button" onClick={onDrop}>Remove</button></div>
    </div>
  );
}

function Writer({ g, v, onDone }: { g: Seed; v: Mine; onDone: () => void }) {
  const [text, setText] = useState(v.text);
  const t = text.trim(), short = t.length > 0 && t.length < 10;
  const put = (draft: boolean) => { save(g.slug, { ...v, text: t, draft }); onDone(); };
  return (
    <div className="vrd__f">
      <label htmlFor={`vrd-${g.slug}`}>Say why, if you like</label>
      <textarea id={`vrd-${g.slug}`} rows={3} maxLength={1000} value={text} placeholder={`Why a ${v.n} for ${g.name}?`} onChange={(e) => setText(e.target.value)} />
      <div>
        <button className="cmd cmd--sm" type="button" disabled={short} onClick={() => put(false)}>{t ? "Publish review" : "Just the score"}</button>
        {t.length >= 10 && <button className="btn" type="button" onClick={() => put(true)}>Save draft</button>}
        <small>{short ? "At least 10 characters" : text.length ? `${text.length} of 1000` : ""}</small>
      </div>
    </div>
  );
}

function ShelfAsk({ g }: { g: Seed }) {
  const cur = useShelf()[g.slug]?.status;
  return (
    <div className="vrd__s" role="group" aria-label="Where it sits on your shelf">
      <span>On your shelf as</span>
      {AFTER.map((s) => { const x = statusOf(s)!; return <button key={s} type="button" aria-pressed={cur === s} onClick={() => putShelf(g, cur === s ? null : s)}><i style={{ background: x[2] }} />{x[1]}</button>; })}
    </div>
  );
}

/* Ten rising bars, a power meter: pointing lights every bar up to it, one click sets the score, the rest opens underneath */
function Meter({ g, note, compact }: { g: Seed; note?: string; compact?: boolean }) {
  const { user } = useSession();
  const mine = useMine(g.slug);
  const [hov, setHov] = useState(0), [gate, setGate] = useState(false), [edit, setEdit] = useState(false);
  const last = useRef<HTMLButtonElement | null>(null);
  const shut = useCallback((refocus: boolean) => { setGate(false); if (refocus) last.current?.focus({ preventScroll: true }); }, []);
  const n = hov || mine?.n || 0, w = n ? word(n) : null;
  const pick = (k: number, el: HTMLButtonElement) => {
    last.current = el;
    if (user !== "member") { setGate(true); return; }
    if (mine?.n === k) { save(g.slug, null); setEdit(false); return; }
    save(g.slug, { n: k, text: mine?.text ?? "", draft: mine?.draft ?? false });
    if (!mine && !compact) setEdit(true);
  };
  return (
    <div className={`vrd${compact ? " vrd--c" : ""}${n ? " is-lit" : ""}`} style={w ? { ["--c" as string]: w[2] } : undefined}>
      <div className="vrd__o" aria-live="polite">
        <p className="vrd__n"><b>{n || "?"}</b><small>/10</small></p>
        <div className="vrd__x">
          {w ? <><p><b>{w[0]}</b>{w[3] && <em>{w[3]}</em>}</p><span>{w[1]}</span></> : <><p><b className="vrd__q">Your score</b></p><span>{note ?? "Pick a bar from 1 to 10."}</span></>}
        </div>
        {mine && !hov && <span className="vrd__y">Yours</span>}
      </div>
      <div className="vrd__b" role="group" aria-label={`Score ${g.name} out of 10`} onMouseLeave={() => setHov(0)}>
        {SCALE.map(([l], i) => (
          <button key={l} type="button" aria-label={`${i + 1} out of 10, ${l}`} aria-pressed={mine?.n === i + 1} className={i < n ? "on" : undefined} style={{ ["--h" as string]: i }}
            onMouseEnter={() => setHov(i + 1)} onFocus={() => setHov(i + 1)} onBlur={() => setHov(0)} onClick={(e) => pick(i + 1, e.currentTarget)}>
            <i /><span>{i + 1}</span>
          </button>
        ))}
      </div>
      {mine && compact && <a className="lnk vrd__l" href={`${SITE}/games/${g.slug}#rate`}>{mine.text ? "See your review" : "Write a review"}</a>}
      {mine && !compact && (edit ? <><ShelfAsk g={g} /><Writer g={g} v={mine} onDone={() => setEdit(false)} /></> : <Card v={mine} onEdit={() => setEdit(true)} onDrop={() => save(g.slug, null)} />)}
      {gate && last.current && <Gate name={g.name} from={last.current} onClose={shut} title={`Score ${g.name}`} text="Your score lands on your profile and joins the readers' score. It takes a free account." />}
    </div>
  );
}

export function Verdict({ g, note, compact }: { g: Seed; note?: string; compact?: boolean }) {
  return <Meter g={g} note={note} compact={compact} />;
}
