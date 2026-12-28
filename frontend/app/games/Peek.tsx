"use client";
import "./peek.css";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Icon } from "@/components/ui";
import type { Peeked } from "@/lib/games";
import { ShelfBtn, type Seed } from "./Shelf";
import { SITE } from "./Tile";

/* field: the game's own colour, taken from its cover by /api/game the way a game's page takes its colour */
type Look = Peeked & { field?: string };
const seen = new Map<string, Look>();

/* The quick look: enough of a game to decide, without leaving the list you were browsing.
   Drawn as a card on the game's colour (peek.css): framed picture, the red score disc, darker sheets for the hours and the facts,
   the site's discs for the games like it. What it shows and in what order is unchanged. */
export function Peek({ seed, list, back, onGo, onJump, onBack, onClose }: { seed: Seed; list: Seed[]; back: boolean; onGo: (g: Seed) => void; onJump: (g: Seed) => void; onBack: () => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLHeadingElement>(null);
  const [d, setD] = useState<Look | null | false>(seen.get(seed.slug) ?? null);
  const [m, setM] = useState(0);
  const [film, setFilm] = useState(false);
  const [up, setUp] = useState(false);
  const at = list.findIndex((g) => g.slug === seed.slug);
  const prev = at > 0 ? list[at - 1] : null, next = at >= 0 && at < list.length - 1 ? list[at + 1] : null;

  useEffect(() => { const el = box.current!; if (!el.open) el.showModal(); }, []);
  useEffect(() => {
    setM(0); setFilm(false); setUp(false); scroll.current?.scrollTo(0, 0);
    const hit = seen.get(seed.slug);
    if (hit) { setD(hit); return; }
    setD(null);
    const c = new AbortController();
    fetch(`/api/game?slug=${encodeURIComponent(seed.slug)}`, { signal: c.signal }).then((r) => (r.ok ? r.json() : false)).then((r) => { if (r) seen.set(seed.slug, r); setD(r); }).catch((e) => { if (e.name !== "AbortError") setD(false); });
    return () => c.abort();
  }, [seed.slug]);

  const name = d ? d.name : seed.name;
  const g = { slug: seed.slug, name, cover: d ? d.cover : seed.cover };
  const shots = d ? d.shots : [];
  const shot = shots[m];
  const art = seed.cover?.startsWith("/art/") ? seed.cover : null;
  const tags = d ? [d.when, ...d.genres.split(", ")].filter(Boolean) : [];
  const facts: [string, string][] = d ? [["Developer", d.dev], ["Platforms", d.plats], ["Modes", d.modes], ["Metacritic", d.meta ? String(d.meta) : ""], ["OpenCritic", d.open ? String(d.open) : ""]].filter((f) => f[1]) as [string, string][] : [];

  return (
    <dialog className="ql" ref={box} aria-label={name} style={d && d.field ? ({ ["--c" as string]: d.field } as CSSProperties) : undefined} onClose={onClose}
      onClick={(e) => { if (e.target === box.current) box.current?.close(); }}
      onKeyDown={(e) => { if (e.key === "ArrowLeft" && prev) onJump(prev); if (e.key === "ArrowRight" && next) onJump(next); }}>
      <div className={`ql__bar${up ? " is-up" : ""}`}>
        {back && <button className="ql__k" type="button" aria-label="Back to the previous game" onClick={onBack}><Icon n="left" /></button>}
        <b aria-hidden="true">{name}</b>
        {list.length > 1 && at >= 0 && <>
          <button className="ql__k" type="button" aria-label="Previous game in this list" disabled={!prev} onClick={() => prev && onJump(prev)}><Icon n="chevl" /></button>
          <button className="ql__k" type="button" aria-label="Next game in this list" disabled={!next} onClick={() => next && onJump(next)}><Icon n="chevr" /></button>
        </>}
        <button className="ql__k" type="button" aria-label="Close" onClick={() => box.current?.close()}><Icon n="x" /></button>
      </div>

      <div className="ql__s" ref={scroll} onScroll={() => { const h = head.current, s = scroll.current; if (h && s) setUp(h.getBoundingClientRect().bottom < s.getBoundingClientRect().top + 8); }}>
        {d === false ? <p className="ql__e">This game did not load. Its page may still open.</p> : <>
          <div className={`ql__m${d && !shot && !d.video && !art ? " is-c" : ""}`}>
            {film && d && d.video ? <iframe src={`https://www.youtube-nocookie.com/embed/${d.video}?autoplay=1&rel=0`} title={`${name} trailer`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
              : shot ? <img src={shot.src} alt={`${name}, picture ${m + 1}`} referrerPolicy="no-referrer" />
              : d && d.video ? <img src={`https://i.ytimg.com/vi/${d.video}/hqdefault.jpg`} alt="" referrerPolicy="no-referrer" />
              : art ? <img src={art} alt="" />
              : g.cover ? <img className="ql__c" src={g.cover} alt="" referrerPolicy="no-referrer" /> : null}
            {d && d.video && !film && <button className="ql__p" type="button" onClick={() => setFilm(true)}><i><Icon n="play" /></i>Play trailer</button>}
          </div>
          {shots.length > 1 && <div className="ql__t" role="group" aria-label="Pictures">{shots.map((s, i) => <button key={s.src} type="button" aria-label={`Picture ${i + 1}`} aria-pressed={i === m && !film} onClick={() => { setM(i); setFilm(false); }}><img src={s.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" /></button>)}</div>}
          <div className="ql__b">
            <div className="ql__hd">
              <h2 ref={head}>{name}</h2>
              {d && d.rating && <p className="ql__sc"><span className="ql__sr">Rated </span><b>{d.rating}</b></p>}
            </div>
            {d ? <>
              {tags.length > 0 && <p className="ql__l">{tags.map((t) => <span key={t}>{t}</span>)}</p>}
              {d.text && <p className="ql__x">{d.text}</p>}
              {d.beat.length > 0 && <section aria-labelledby="ql-b"><h3 id="ql-b">Time to beat</h3><ul className="ql__h">{d.beat.map(([l, h]) => <li key={l}><b>{h}<i>h</i></b><small>{l}</small></li>)}</ul>{d.thin && <small className="ql__n">From only a few players so far.</small>}</section>}
              {facts.length > 0 && <dl className="ql__d">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
              {d.like.length > 0 && <section aria-labelledby="ql-y"><h3 id="ql-y">More like this</h3><div className="ql__y">{d.like.map((s) => <button key={s.slug} type="button" onClick={() => onGo(s)}><span className="ql__dc">{s.cover ? <img src={s.cover} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i />}</span><span className="ql__nm">{s.name}</span></button>)}</div></section>}
            </> : <p className="ql__w" role="status">Loading</p>}
          </div>
        </>}
      </div>

      <div className="ql__f">
        <ShelfBtn g={g} kind="bar" />
        <a className="pill" href={`${SITE}/games/${seed.slug}`}>Game page<span className="disc" aria-hidden="true" /></a>
      </div>
    </dialog>
  );
}
