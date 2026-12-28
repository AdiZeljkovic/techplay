"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import type { Card } from "@/lib/feed";
import type { PSlide } from "@/lib/premiere";
import { HeroFrame } from "../premiere/HeroFrame";

/* The Feed ("Okvir", chosen 2026-12-23 out of three whole-page candidates), built from the front page's own parts.
   What the page is stays the portal's: everything published in one stream, a filter by section, and a stream
   that loads on as you scroll. Every story is the Latest card. Nothing here is invented: the stories, their times and the counts are the API's. */
const TYPES: [string, string][] = [["", "Everything"], ["news", "News"], ["reviews", "Reviews"], ["tech", "Hardware"], ["guides", "Guides"]];
const nf = (n: number) => n.toLocaleString("en-GB");

function Story({ a, cls, by, fresh }: { a: Card; cls?: string; by?: boolean; fresh?: boolean }) {
  const cat = a.cat && a.cat !== a.label ? a.cat : "";
  return (
    <a className={`lte__c${cls ? ` ${cls}` : ""}${fresh ? " is-new" : ""}`} href={a.href} style={{ ["--c" as string]: a.field } as CSSProperties}>
      <span className="lte__p">{a.img && <img src={a.img} alt="" loading="lazy" />}{a.score != null && <i className="sc"><b>{a.score.toFixed(1)}</b></i>}</span>
      <span className="lte__x">
        <small className="lte__k"><strong>{a.label}{cat && <i>{cat}</i>}</strong><span>{a.when}</span></small>
        <b>{a.title}</b>
        {by && a.author && <small className="lte__by">{a.avatar && <img src={a.avatar} alt="" width={24} height={24} loading="lazy" />}{a.author}</small>}
      </span>
    </a>
  );
}

export function FeedPage({ first, last, total, type, who, counts }: { first: Card[]; last: number; total: number; type: string; who: string; counts: (number | undefined)[] }) {
  const [items, setItems] = useState(first);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [miss, setMiss] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const old = useRef(new Set(first.map((x) => x.id)));
  const done = page >= last;

  const more = useCallback(async () => {
    if (busy || done) return;
    setBusy(true); setMiss(false);
    try {
      const q = new URLSearchParams({ page: String(page + 1) }); if (type) q.set("type", type);
      const r = await (await fetch(`/api/feed?${q}`)).json();
      if (!r?.items?.length) setMiss(true); else { setItems((x) => [...x, ...r.items.filter((n: Card) => !x.some((o) => o.id === n.id))]); setPage(page + 1); }
    } catch { setMiss(true); } finally { setBusy(false); }
  }, [busy, done, page, type]);

  useEffect(() => {
    const n = end.current;
    if (!n || done || miss) return;
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) more(); }, { rootMargin: "600px 0px" });
    o.observe(n);
    return () => o.disconnect();
  }, [done, miss, more]);

  const url = (t: string) => {
    const q = new URLSearchParams();
    if (t) q.set("type", t);
    if (who === "member") q.set("as", "member");
    const s = q.toString();
    return `/latest${s ? `?${s}` : ""}`;
  };

  if (items.length === 0) return <div className="wrap fnone"><h1>The Feed</h1><p>The feed did not load. <a href="/latest">Try again</a></p></div>;

  /* The front page's hero holds the five newest, the bar under it stays while the stream moves, rows of three and four */
  const pick = items.filter((x) => x.img).slice(0, 5);
  const rest = items.filter((x) => !pick.includes(x));
  const slides: PSlide[] = pick.map((x) => ({ id: x.slug, type: x.label, when: x.when, by: x.author || undefined, avatar: x.avatar, title: x.title, short: x.title, dek: x.dek, art: x.img as string, pos: "50% 30%", color: "#1A1420", field: x.amb, href: x.href, cta: x.label === "Review" ? "Read the review" : x.label === "Guide" ? "Read the guide" : "Read the story", ...(x.score != null ? { score: x.score, word: x.word, tone: x.tone } : {}) }));
  const fresh = (a: Card) => !old.current.has(a.id);
  return (
    <>
      {slides.length > 0 && <div className="top"><HeroFrame slides={slides} /></div>}
      <div className={slides.length > 0 ? "fbar" : "fbar fbar--top"}>
        <div className="wrap fbar__in">
          <h1>The Feed</h1>
          <nav className="fch" aria-label="Filter the feed">{TYPES.map(([t, l], i) => <a key={t} href={url(t)} aria-current={type === t ? "page" : undefined}>{l}{counts[i] != null && <small>{nf(counts[i]!)}</small>}</a>)}</nav>
        </div>
      </div>
      <div className="wrap fbody">
        <h2 className="sr">Stories</h2>
        <div className="fdg fdg--a">{rest.map((a, i) => <Story key={a.id} a={a} cls={i % 7 === 0 ? "is-m is-f" : i % 7 < 3 ? "is-m" : ""} by={i % 7 < 3} fresh={fresh(a)} />)}</div>
        <div className="fend" ref={end} aria-live="polite">
          {miss && <p>That did not load.</p>}
          {!done && <button className="btn" type="button" disabled={busy} onClick={more}>{busy ? "Loading" : miss ? "Try again" : "Load more"}</button>}
          {done && <p>{`That is all ${nf(total)} pieces.`}</p>}
        </div>
      </div>
    </>
  );
}
