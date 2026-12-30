"use client";
import { shot } from "@/lib/shot";
import { DisplayAd } from "@/components/ads/AdSense";
import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui";
import { say } from "@/lib/client";
import { Dd, PeekCtx } from "../games/Tile";
import type { House, Land, Tinted } from "./data";
import { the } from "./words";

/* Studios. One thought runs through the page: a studio is its mark and the worlds it made.
     The frame  the front page's frame, holding a studio and not a game: the mark on the studio's colour, beside it the game
                it is known for and up to three more of its best rated games.
     The list   beside the frame, "U boji" (chosen 2026-12-24): a slab in two tones, the mark on a white end and the name
                on the studio's colour.
     The bar    one row: the page's name and the search field. The pick stands right under it, with no heading of its own.
     The pick   the front page's cartridges (the user's idea, 2026-12-23): one studio per cartridge, its game on the label.
     The record every studio as the site's card on the colour of its own mark, with order and country.
   Data as on production: the studio list with search, sort and country, a studio's record and its games.
   Left out on purpose: following a studio (the portal has no such thing), key prompts, sound, every count, and Versus
   (taken off this page at the user's word, 2026-12-24).
   The other candidate for the list (Slike) is in _obrisano/2026-12-24/studios-varijante-3; the page before the redesign
   (the hall, the map with numbers) is in _obrisano/2026-12-28/ciscenje/izvor-prije (Hall.tsx).
   A country's page (/studios/country/jp) is this same page held to one country ("land"): its name is the page's name, the
   frame holds that country's studios, the record cannot leave it, and one link leads back to every country. */

type First = { items: Tinted[]; last: number };
type Props = { houses: House[]; lands: Land[]; first: First; q0: { q: string; sort: string; country: string }; land?: { iso: string; name: string }; down?: boolean };
type Mini = { slug: string; name: string; logo?: string };

const SORTS: [string, string][] = [["games", "Most games"], ["name", "A to Z"], ["founded", "Oldest first"]];
const STATE: Record<string, string> = { defunct: "Closed", merged: "Merged", renamed: "Renamed" };
const paint = (c?: string) => (c ? ({ ["--c" as string]: c } as CSSProperties) : undefined);
/* where a studio works and since when; the year gives way first where there is no room for both */
const Where = ({ s }: { s: { country: string; founded: string } }) => <small>{s.country}{s.founded && <span className="stu__yr">{s.country ? " · " : ""}Since {s.founded}</span>}</small>;

/* A studio's plate: its mark on white, or its first letters when the record has no mark */
const Plate = ({ s, eager }: { s: Mini; eager?: boolean }) => <span className="stp">{s.logo ? <img src={s.logo} alt="" loading={eager ? undefined : "lazy"} referrerPolicy="no-referrer" /> : <b aria-hidden="true">{s.name.slice(0, 2)}</b>}</span>;
const Pic = ({ src, pos, eager }: { src: string; pos: string; eager?: boolean }) => <img src={shot(src, eager ? 1200 : 640)} alt="" referrerPolicy="no-referrer" style={{ objectPosition: pos }} {...(eager ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} />;

/* The front page's frame, holding the houses. What is framed is the studio: its mark, and the games it made. */
function Stage({ items }: { items: House[] }) {
  const open = useContext(PeekCtx);
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const n = items.length, s = items[i];
  if (!s) return null;
  const go = (k: number) => { const t = (k + n) % n; setI(t); tabs.current[t]?.focus(); };
  const keys = (k: number) => (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); go(k + 1); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); go(k - 1); }
  };
  const hold = { onMouseEnter: () => setHover(true), onMouseLeave: () => setHover(false), onFocusCapture: () => setFocus(true), onBlurCapture: () => setFocus(false) };
  const running = !hover && !focus;
  return (
    <div className="hxa sta" style={{ ["--amb" as string]: s.field } as CSSProperties}>
      <div className="wrap hxa__in">
        <div className="hxa__stage" {...hold}>
          {items.map((x, k) => {
            /* one more picture alone would be a thin band, so the second row needs two */
            const more = x.wall.length >= 2 ? x.wall : [];
            return (
              <a key={x.slug} className={`sta__w n${more.length}${k === i ? " on" : ""}`} style={paint(x.field)} href={`/studios/${x.slug}`} tabIndex={-1} aria-hidden="true">
                <span className="sta__l"><Plate s={x} eager /></span>
                <span className="sta__b">{x.art && <Pic src={x.art} pos={x.pos} eager={k === 0} />}</span>
                {more.map((w) => <span key={w.slug} className="sta__s"><Pic src={w.src} pos={w.pos} /></span>)}
              </a>
            );
          })}
        </div>
        <div className="hxa__list" role="tablist" aria-orientation="vertical" aria-label="Studios to know" {...hold}>
          {items.map((x, k) => (
            <button key={x.slug} id={`st-${x.slug}`} ref={(el) => { tabs.current[k] = el; }} role="tab" type="button" className="hxa__row" style={paint(x.field)} aria-selected={k === i} aria-controls="stage-panel" tabIndex={k === i ? 0 : -1} onClick={() => setI(k)} onKeyDown={keys(k)}>
              <span className="stp sta__t">{x.logo ? <img src={x.logo} alt="" referrerPolicy="no-referrer" /> : <b aria-hidden="true">{x.name.slice(0, 2)}</b>}</span>
              <span><Where s={x} /><b>{x.name}</b></span>
              {k === i && <span className="hxa__bar" aria-hidden="true"><i key={x.slug} style={{ animationPlayState: running ? "running" : "paused" }} onAnimationEnd={() => setI((k + 1) % n)} /></span>}
            </button>
          ))}
        </div>
        <div className="hxa__copy" id="stage-panel" role="tabpanel" aria-labelledby={`st-${s.slug}`} key={s.slug} {...hold}>
          <h2 className={s.name.length <= 24 ? "short" : undefined}><a href={`/studios/${s.slug}`}>{s.name}</a></h2>
          <p className="hero__by">
            {s.country && <span>{s.country}</span>}
            {s.founded && <span>Since {s.founded}</span>}
            {s.star.name && <span className="sta__for">{s.known ? "Known for" : "Developer of"} <button className="sta__k" type="button" onClick={() => open({ slug: s.star.slug, name: s.star.name })}>{s.star.name}</button></span>}
          </p>
          <div className="hero__act">
            <a className="pill" href={`/studios/${s.slug}`}>Studio page<span className="disc" aria-hidden="true" /></a>
          </div>
        </div>
      </div>
    </div>
  );
}

/* The pick: the front page's cartridge (.ctg in home.css), one studio on each. The body is the colour of the studio's game,
   the label holds that game's picture, the studio's name and where it works; under the pointer the label turns white. */
const Cart = ({ h }: { h: House }) => (
  <li style={paint(h.field)}>
    <a href={`/studios/${h.slug}`}>
      <span className="ctg__l">
        <span className="ctg__p">{h.art && <Pic src={h.art} pos={h.pos} />}</span>
        <span className="ctg__x"><b>{h.name}</b><Where s={h} /></span>
      </span>
    </a>
  </li>
);

/* One studio of the record: the site's card on the colour of the studio's own mark. No counts. */
const Tile = ({ s }: { s: Tinted }) => (
  <a className="std" style={paint(s.field)} href={`/studios/${s.slug}`}>
    <span className="std__p"><Plate s={s} /></span>
    <span className="std__x"><b>{s.name}</b><small>{[s.country, s.founded, STATE[s.status]].filter(Boolean).join(" · ") || "\u00A0"}</small></span>
  </a>
);

export function Roster(p: Props) {
  const [typed, setTyped] = useState(p.q0.q), [q, setQ] = useState(p.q0.q);
  const [sort, setSort] = useState(p.q0.sort || "games"), [country, setCountry] = useState(p.q0.country);
  const [items, setItems] = useState(p.first.items), [pages, setPages] = useState(p.first.last), [page, setPage] = useState(1);
  const [all, setAll] = useState(false), [busy, setBusy] = useState(false), [fail, setFail] = useState(p.down ?? false), [again, setAgain] = useState(0);
  /* the record opens on twelve cards, eight on a phone: whole rows at every width */
  const [lim, setLim] = useState(12);
  useEffect(() => { const m = matchMedia("(max-width: 760px)"), f = () => setLim(m.matches ? 8 : 12); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  const skip = useRef(true), start = useRef(true), req = useRef(0), dir = useRef<HTMLElement>(null);

  const query = useMemo(() => { const u = new URLSearchParams({ tint: "1" }); if (sort !== "games") u.set("sort", sort); if (q) u.set("search", q); if (country) u.set("country", country); return u.toString(); }, [sort, q, country]);
  useEffect(() => { const t = setTimeout(() => setQ(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);

  /* the record answers to the search field, the country and the order */
  useEffect(() => {
    if (skip.current) { skip.current = false; return; }
    const id = ++req.current;
    setBusy(true); setFail(false);
    fetch(`/api/studios?${query}&page=1`).then((r) => (r.ok ? r.json() : null)).then((r: { items: Tinted[]; last: number; ok?: boolean } | null) => {
      if (id !== req.current) return;
      if (!r || r.ok === false) { setFail(true); return; }
      setItems(r.items); setPages(r.last); setPage(1); setAll(false);
    }).catch(() => { if (id === req.current) setFail(true); }).finally(() => { if (id === req.current) setBusy(false); });
  }, [query, again]);

  /* The address carries the search, the country and the order, so any view can be shared */
  useEffect(() => {
    if (start.current) { start.current = false; return; }
    const out = new URLSearchParams();
    if (q) out.set("q", q);
    if (country && !p.land) out.set("country", country.toLowerCase());
    if (sort !== "games") out.set("sort", sort);
    const s = out.toString(), base = p.land ? `/studios/country/${p.land.iso.toLowerCase()}` : "/studios";
    history.replaceState(history.state, "", s ? `${base}?${s}` : base);
  }, [q, country, sort, p.land]);

  /* a search typed in the bar brings the record into view; only when it is off the screen */
  const reveal = () => requestAnimationFrame(() => { const el = dir.current; if (!el) return; const r = el.getBoundingClientRect(); if (r.top > innerHeight - 220 || r.top < 0) el.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
  useEffect(() => { if (q && !start.current) reveal(); }, [q]);

  const more = async () => {
    /* the first press shows the rest of what is already here; after that each press asks for the next page */
    if (!all) { setAll(true); if (items.length > lim) return; }
    const id = req.current;
    setBusy(true);
    try {
      const a = await fetch(`/api/studios?${query}&page=${page + 1}`), r = a.ok ? ((await a.json()) as { items: Tinted[]; ok?: boolean }) : null;
      if (!r || r.ok === false) throw new Error("studios");
      /* another search owns the list now */
      if (id !== req.current) return;
      setItems((x) => [...x, ...r.items.filter((n) => !x.some((o) => o.slug === n.slug))]); setPage(page + 1);
    } catch { if (id === req.current) say("The next studios did not load. Try again.", "bad"); } finally { if (id === req.current) setBusy(false); }
  };
  /* the frame takes the first five houses that have a picture; the slot under it holds the next four, as on the front page */
  const lead = p.houses.filter((h) => h.art).slice(0, 5);
  const rest = p.houses.filter((h) => h.art && !lead.includes(h)).slice(0, 4);
  const place = p.lands.find((l) => l.iso === country.toUpperCase())?.name ?? "";
  const title = q ? `Studios matching \u201C${q}\u201D` : place && !p.land ? `Studios in ${the(place)}` : "Every studio";
  const shown = all ? items : items.slice(0, lim);
  const canMore = !fail && items.length > 0 && (page < pages || (!all && items.length > lim));

  return (
    <div className={`stu${lead.length ? "" : " stu--bare"}`}>
      <Stage items={lead} />
      <div className="fbar">
        <div className="wrap fbar__in stu__bar">
          <h1>{p.land ? `Game Studios in ${the(p.land.name)}` : "Game Studios"}</h1>
          <div className="stu__q">
            <Icon n="search" /><label className="sr" htmlFor="stu-q">Find a studio</label>
            <input id="stu-q" type="search" placeholder="Find a studio" value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") reveal(); }} />
            {typed && <button className="stu__qx" type="button" aria-label="Clear search" onClick={() => { setTyped(""); setQ(""); }}><Icon n="x" /></button>}
          </div>
        </div>
      </div>
      <div className="wrap fbody stu__body">
        {/* the pick stands right under the bar: the bar's name is its heading */}
        {rest.length > 0 && <section className="stu__sec" aria-labelledby="h-pick">
          <h2 className="sr" id="h-pick">Studios to know</h2>
          <ol className="ctg stc">{rest.map((h) => <Cart key={h.slug} h={h} />)}</ol>
        </section>}

        <aside className="ad stu__ad" aria-label="Advertisement"><DisplayAd slim /></aside>

        <section className="stu__sec stu__dir" aria-labelledby="h-all" ref={dir}>
          <div className="stu__sh">
            <h2 id="h-all" aria-live="polite">{title}</h2>
            <div className="stu__f">
              <div className="stu__ch" role="group" aria-label="Order">{SORTS.map(([k, l]) => <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)}>{l}</button>)}</div>
              {!p.land && <Dd name="Country" value={country.toUpperCase()} all="All countries" opts={p.lands.map((l) => ({ value: l.iso, label: l.name }))} onPick={setCountry} />}
              {(q || (country && !p.land)) && <button className="stu__rs" type="button" onClick={() => { setTyped(""); setQ(""); if (!p.land) setCountry(""); }}>Reset</button>}
              {p.land && <a className="stu__rs" href="/studios">All countries</a>}
            </div>
          </div>
          {fail && <p className="em stu__e">The studio record did not load. <button type="button" onClick={() => setAgain(again + 1)}>Try again</button></p>}
          {!fail && items.length === 0 ? <div className="em stu__e"><b>No studio by that name</b><p>Try fewer letters, or another country.</p></div> : (
            <div className={`stu__ds${busy ? " is-busy" : ""}`}>{shown.map((s) => <Tile key={s.slug} s={s} />)}</div>
          )}
          {canMore && <div className="stu__more"><button className="btn" type="button" disabled={busy} onClick={more}>{busy ? "Loading" : "More studios"}</button></div>}
        </section>

        <aside className="ad stu__ad" aria-label="Advertisement"><DisplayAd /></aside>
      </div>
    </div>
  );
}
