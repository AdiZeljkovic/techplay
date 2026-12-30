"use client";
import { useNear } from "@/lib/near";
import { shot } from "@/lib/shot";
import { DisplayAd } from "@/components/ads/AdSense";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Ic } from "@/components/Ic";
import { Icon } from "@/components/ui";
import { Track } from "@/components/Session";
import { say } from "@/lib/client";
import type { GameCard, Q } from "@/lib/games";
import { Peek } from "./Peek";
import { ShelfBtn, statusOf, useShelf, type Seed } from "./Shelf";
import { Dd, PeekCtx, usePeek, type Opt } from "./Tile";

/* The Game Database, "Okvir" (chosen 2026-12-24 out of three candidates), built from the front page's parts and reading the same
   live lists as production: search, the views and the order, genre, platform, era and status with their counts, load more.
     the frame   the featured games in the front page's frame
     the bar     one row that stays: the name, the search, the four filters and what is shown
     the list    every game as the front page's disc, with a rim in the colour of its own cover
   A click on a game opens the quick look. Left out on request (2026-12-24): the random game, most wishlisted, on this day and
   recently viewed. The candidates are in _obrisano/2026-12-24/games-varijante; the page before the redesign is in
   _obrisano/2026-12-28/ciscenje/izvor-prije (Db.tsx).
   A filter page (/games/platform/pc, a genre, a tag, a year, a series) is this same page held to one thing: "heading" names it,
   "fixed" is what every request carries and no control can change, "base" is the page's own address. The control of the held
   thing is not shown, the counts beside the others are left out (they are the whole catalogue's), and one link leads back. */

type Got = { items: GameCard[]; count: number; more: boolean; ok: boolean };
export type StageGame = { slug: string; name: string; src: string; pos: string; field: string; released: string; plats: string; genres: string[]; rating: number | null };
type Mark = "top" | "new" | "soon" | "ahead" | undefined;
type Props = { total: number; genres: Opt[]; platforms: Opt[]; eras: Opt[]; status: Opt[]; init: Q; first: Got; stage: StageGame[]; heading?: string; fixed?: Q; base?: string; page?: number; order?: string };
const NONE: Q = {};

/* What is shown: production's four views and its two plain orders, in one list. id, the name in the list, the word for it, what it asks for. */
const SHOW: [string, string, string, Q][] = [
  ["pop", "Most popular", "Popular", { ordering: "-popularity", status: "" }],
  ["top", "Top rated", "Top rated", { ordering: "-rating", status: "" }],
  ["new", "Newest", "Newest", { ordering: "-released", status: "released" }],
  ["soon", "Upcoming", "Upcoming", { ordering: "released", status: "upcoming" }],
  ["old", "Oldest", "Oldest", { ordering: "released", status: "released" }],
  ["az", "A–Z", "", { ordering: "name" }],
];
const KEYS: (keyof Q)[] = ["search", "genres", "platforms", "era", "status", "ordering"];
/* a page of the list: full rows at every width (eight, six, four or three discs to a row). The page asks for the same number first. */
const PAGE = "24";
/* the list as our own route answers it, or an error to show */
const read = async (r: Response): Promise<Got> => { const d = r.ok ? ((await r.json()) as Got) : null; if (!d?.ok) throw new Error("games"); return d; };
const fmt = (n?: number) => n?.toLocaleString("en-GB") ?? "";
const nice = (s: string) => s.replace(/ \(.*\)$/, "");
const seeds = (l: GameCard[]) => l.map(({ slug, name, cover, soon }) => ({ slug, name, cover, soon }));
/* the catalogue files a game known only by its year on that year's last days: say the year, not a day nobody announced */
const when = (g: GameCard) => (/-12-3[01]$/.test(g.day) ? g.year : g.date);
const still = () => document.documentElement.dataset.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;


/* A game in the list: the front page's disc with the game's cover printed on it, the rim in the cover's own colour.
   The disc under the pointer comes to the top, turns white at the rim and lifts, as the genre discs do.
   Where the list is the top rated, the score sits on the rim as the red disc. */
function Disc({ g, list, mark, z, score }: { g: GameCard; list: Seed[]; mark?: Mark; z: number; score?: boolean }) {
  const go = usePeek(g, list), shelf = useShelf();
  const st = statusOf(shelf[g.slug]);
  const meta = mark === "new" || mark === "soon" || mark === "ahead" ? when(g) : g.year;
  return (
    <li style={{ ["--c" as string]: g.rim, zIndex: z } as CSSProperties}>
      <a data-peek="" href={`/games/${g.slug}`} onClick={go}>
        <span className="gdk__w">
          <span className="gdk__d">{g.cover ? <img src={g.cover} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="gdk__n"><Ic n="games" /></span>}</span>
          {(mark === "top" || score) && g.rating && <i className="sc gdk__sc" aria-label={`Rated ${g.rating}`}><b>{g.rating}</b></i>}
        </span>
        <b>{g.name}</b>
        <small>{st && <span className="gdk__st"><i style={{ background: st[2] }} />{st[1]}</span>}{meta}{g.plats && <i className="gdk__pl">{meta ? " · " : ""}{g.plats}</i>}</small>
      </a>
      <ShelfBtn g={g} />
    </li>
  );
}

/* The front page's frame, holding games. The picture stands whole, the featured games wait beside it,
   and the plate under it carries what a game is known by: its year, where it plays, what it is, and the two ways in. */
function Stage({ items, open }: { items: StageGame[]; open: (g: Seed, list?: Seed[]) => void }) {
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const near = useNear(i, items.length);
  const n = items.length, s = items[i];
  if (!s) return null;
  const go = (k: number) => { const t = (k + n) % n; setI(t); tabs.current[t]?.focus(); };
  const keys = (k: number) => (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); go(k + 1); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); go(k - 1); }
  };
  const hold = { onMouseEnter: () => setHover(true), onMouseLeave: () => setHover(false), onFocusCapture: () => setFocus(true), onBlurCapture: () => setFocus(false) };
  const running = !hover && !focus;
  const today = new Date().toISOString().slice(0, 10), all = items.map(({ slug, name, src, released }) => ({ slug, name, cover: src, soon: released > today }));
  return (
    <div className="hxa gqa" style={{ ["--amb" as string]: s.field } as CSSProperties}>
      <div className="wrap hxa__in">
        <div className="hxa__stage" {...hold}>
          {items.map((x, k) => <a key={x.slug} className={k === i ? "on" : undefined} href={`/games/${x.slug}`} tabIndex={-1} aria-hidden="true"><img src={near(k) ? x.src : undefined} alt="" style={{ objectPosition: x.pos }} {...(k === 0 ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} /></a>)}
        </div>
        <div className="hxa__list" role="tablist" aria-orientation="vertical" aria-label="Featured games" {...hold}>
          {items.map((x, k) => (
            <button key={x.slug} id={`st-${x.slug}`} ref={(el) => { tabs.current[k] = el; }} role="tab" type="button" className="hxa__row" aria-selected={k === i} aria-controls="stage-panel" tabIndex={k === i ? 0 : -1} onClick={() => setI(k)} onKeyDown={keys(k)}>
              <img src={shot(x.src, 384)} alt="" loading="lazy" style={{ objectPosition: x.pos }} />
              <span><small>{[x.released.slice(0, 4), x.plats].filter(Boolean).join(" · ")}{x.rating != null && <i className="sc sc--xs">{x.rating.toFixed(1)}</i>}</small><b>{x.name}</b></span>
              {k === i && <span className="hxa__bar" aria-hidden="true"><i key={x.slug} style={{ animationPlayState: running ? "running" : "paused" }} onAnimationEnd={() => setI((k + 1) % n)} /></span>}
            </button>
          ))}
        </div>
        <div className="hxa__copy" id="stage-panel" role="tabpanel" aria-labelledby={`st-${s.slug}`} key={s.slug} {...hold}>
          <h2 className={s.name.length <= 24 ? "short" : undefined}><a href={`/games/${s.slug}`}>{s.name}</a></h2>
          <p className="hero__by"><span>{s.released.slice(0, 4)}</span>{s.plats && <span>{s.plats}</span>}{s.genres.length > 0 && <span>{s.genres.map((x) => x.trim()).join(", ")}</span>}</p>
          <div className="hero__act">
            <a className="pill" href={`/games/${s.slug}`}>Game page<span className="disc" aria-hidden="true" /></a>
            <button className="track" type="button" onClick={() => open(all[i], all)}><Icon n="play" /><span>Quick look</span></button>
            {s.released > today && <Track slug={s.slug} name={s.name} />}
            {s.rating != null && <span className="sc sc--lg"><b>{s.rating.toFixed(1)}</b></span>}
          </div>
        </div>
      </div>
    </div>
  );
}

/* A shelf on a studio's page: one row of the list's discs that moves sideways (asked 2026-12-24: "s obzirom da su igre,
   koristi dizajn diskova"). A game that has a rating carries it on the rim as the red disc. */
export function Row({ id, title, items, mark }: { id: string; title: string; items: GameCard[]; mark?: Mark }) {
  const row = useRef<HTMLOListElement>(null);
  const list = useMemo(() => seeds(items), [items]);
  const move = (d: number) => { const el = row.current; if (el) el.scrollBy({ left: d * el.clientWidth * 0.86, behavior: still() ? "auto" : "smooth" }); };
  /* the two keys stand only where the row has more than fits: a shelf of three discs has nowhere to move */
  const [long, setLong] = useState(false);
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const see = () => setLong(el.scrollWidth > el.clientWidth + 4);
    see();
    const ro = new ResizeObserver(see);
    ro.observe(el);
    return () => ro.disconnect();
  }, [items.length]);
  if (!items.length) return null;
  return (
    <section className="wrap gq__sh" aria-labelledby={id}>
      <div className="gq__shh">
        <h2 id={id}>{title}</h2>
        {long && <div className="gq__nv"><button className="rnd" type="button" aria-label="Back" onClick={() => move(-1)}><Icon n="left" /></button><button className="rnd" type="button" aria-label="More" onClick={() => move(1)}><Icon n="arrow" /></button></div>}
      </div>
      <ol className="gdk gdk--row" ref={row}>{items.map((g, k) => <Disc key={g.slug} g={g} list={list} mark={mark} z={items.length - k} score />)}</ol>
    </section>
  );
}

export function Catalog(p: Props) {
  const [f, setF] = useState<Q>(p.init);
  const [typed, setTyped] = useState(p.init.search ?? "");
  const [items, setItems] = useState(p.first.items);
  const [count, setCount] = useState(p.first.count);
  const [more, setMore] = useState(p.first.more);
  const [ok, setOk] = useState(p.first.ok);
  const [page, setPage] = useState(p.page ?? 1);
  const [busy, setBusy] = useState(false);
  const [stale, setStale] = useState(false);
  const [stop, setStop] = useState(false);
  const [trail, setTrail] = useState<Seed[]>([]);
  const [from, setFrom] = useState<Seed[]>([]);
  const sheet = useRef<HTMLDialogElement>(null);
  const skip = useRef(true), req = useRef(0), start = useRef(true);
  const fixed = p.fixed ?? NONE, base = p.base ?? "/games", own = p.heading ?? "";

  /* A quick look has its own address, so a game can be shared from the list */
  const open = useCallback((g: Seed, list?: Seed[]) => { setFrom(list ?? []); setTrail([g]); }, []);
  const seen = trail[trail.length - 1];
  useEffect(() => { const s = new URLSearchParams(location.search).get("game"); if (s) setTrail([{ slug: s, name: s.replace(/-/g, " ") }]); }, []);
  useEffect(() => {
    const u = new URL(location.href);
    if ((u.searchParams.get("game") ?? "") === (seen?.slug ?? "")) return;
    if (seen) u.searchParams.set("game", seen.slug); else u.searchParams.delete("game");
    history.replaceState(history.state, "", u);
  }, [seen]);

  const query = useCallback((n: number) => {
    const q = new URLSearchParams();
    for (const [key, val] of Object.entries({ ...f, ...fixed })) if (val) q.set(key, String(val));
    q.set("page", String(n)); q.set("size", PAGE); q.set("rim", "1");
    return q;
  }, [f, fixed]);

  /* The address carries the filters, so any view can be shared. A page keeps the address it was opened with until something changes. */
  useEffect(() => {
    if (start.current) { start.current = false; return; }
    const u = new URLSearchParams(location.search), out = new URLSearchParams();
    for (const key of KEYS) if (f[key] && !(key === "ordering" && f.ordering === p.order)) out.set(key, String(f[key]));
    const seen = u.get("game"); if (seen) out.set("game", seen);
    const qs = out.toString(), to = qs ? `${base}?${qs}` : base;
    if (to !== location.pathname + location.search) history.replaceState(history.state, "", to);
  }, [f, base, p.order]);

  useEffect(() => {
    if (skip.current) { skip.current = false; return; }
    const id = ++req.current;
    setBusy(true); setStale(true); setStop(false);
    fetch(`/api/games?${query(1)}`).then(read).then((r) => { if (id !== req.current) return; setItems(r.items); setCount(r.count); setMore(r.more); setOk(r.ok); setPage(1); }).catch(() => { if (id === req.current) setOk(false); }).finally(() => { if (id === req.current) { setBusy(false); setStale(false); } });
  }, [f, query]);

  useEffect(() => { const t = setTimeout(() => setF((x) => ((x.search ?? "") === typed.trim() ? x : { ...x, search: typed.trim() })), 350); return () => clearTimeout(t); }, [typed]);

  const load = async () => {
    const id = req.current;
    setBusy(true); setStop(false);
    /* a filter changed while this was on its way owns the list now; a page that does not come leaves the games already here */
    try { const r = await fetch(`/api/games?${query(page + 1)}`).then(read); if (id !== req.current) return; setItems((x) => [...x, ...r.items.filter((n) => !x.some((o) => o.slug === n.slug))]); setMore(r.more); setPage(page + 1); } catch { if (id === req.current) { setStop(true); say("The next games did not load. Try again.", "bad"); } } finally { if (id === req.current) setBusy(false); }
  };
  const set = (x: Q) => setF((c) => ({ ...c, ...x }));
  const reset = () => { setTyped(""); setF(p.order ? { ordering: p.order } : {}); };
  /* the page before and the page after have addresses of their own: a reader without scripts and a search engine follow them, everyone else gets the games in place */
  const toPage = (n: number) => { const o = new URLSearchParams(); for (const key of KEYS) if (f[key] && !(key === "ordering" && f.ordering === p.order)) o.set(key, String(f[key])); if (n > 1) o.set("page", String(n)); return o.size ? `${base}?${o}` : base; };

  const ord = f.ordering ?? "-popularity", st = f.status ?? "";
  const shown = ord === "name" ? "az" : ord === "released" ? (st === "upcoming" ? "soon" : "old") : ord === "-released" ? "new" : ord === "-rating" ? "top" : "pop";
  const show = (id: string) => set(SHOW.find((x) => x[0] === id)?.[3] ?? {});
  const active = !!(f.search || f.genres || f.platforms || f.era || st);
  const mark = (f.search ? undefined : shown === "top" || shown === "new" || shown === "soon" ? shown : undefined) as Mark;
  const list = useMemo(() => seeds(items), [items]);
  const chosen = [f.genres, f.platforms, f.era, st].filter(Boolean).length;

  /* what is on screen, said in words for a reader who cannot see the bar */
  const gWord = f.genres ? nice(p.genres.find((o) => o.value === f.genres)?.label ?? f.genres) : "", pWord = f.platforms ?? "", eWord = f.era ? (f.era === "earlier" ? "before 1980" : `the ${f.era}`) : "";
  const said = [SHOW.find((x) => x[0] === shown)?.[2] ?? "", gWord, "games", pWord && `on ${pWord}`, eWord && `from ${eWord}`].filter(Boolean).join(" ");
  const phrase = (own ? `${own}: ` : "") + (f.search ? `“${f.search}”` : said[0].toUpperCase() + said.slice(1));

  /* on a filter page the counts would be the whole catalogue's, so the lists stand without them */
  const plain = (o: Opt[]) => (own ? o.map(({ value, label }) => ({ value, label })) : o);
  const every: [string, string, string, Opt[], (x: string) => void][] = [
    ["Platform", f.platforms ?? "", "All platforms", plain(p.platforms), (x) => set({ platforms: x })],
    ["Genre", f.genres ?? "", "All genres", plain(p.genres.map((o) => ({ ...o, label: nice(o.label) }))), (x) => set({ genres: x })],
    ["Era", f.era ?? "", "All time", plain(p.eras), (x) => set({ era: x })],
    ["Status", st, "Any status", plain(p.status), (x) => set({ status: x })],
  ];
  /* what the page is held to has no control of its own: the page's name says it */
  const groups = every.filter(([n]) => !((n === "Platform" && fixed.platforms) || (n === "Genre" && fixed.genres) || (n === "Era" && fixed.year_from)));
  const orders: Opt[] = SHOW.map(([value, label]) => ({ value, label }));
  /* A page is 24 games and "More games" adds another. Every second page starts a list of its own with a strip above it: 48 fills
     every row at every width, and each list counts its own rows (gdb.css picks the first disc of a row by its place). */
  const PART = 48, parts: GameCard[][] = [];
  for (let k = 0; k < items.length; k += PART) parts.push(items.slice(k, k + PART));

  return (
    <PeekCtx.Provider value={open}>
      <div className={`gdq gdq--a${p.stage.length ? "" : " gdq--bare"}`}>
        <Stage items={p.stage} open={open} />

        <div className="fbar">
          <div className={`wrap fbar__in gq__bar${own ? " is-own" : ""}`}>
            <h1 title={own || undefined}>{own || "Game Database"}</h1>
            <form className="gqs" role="search" onSubmit={(e) => { e.preventDefault(); set({ search: typed.trim() }); }}>
              <Icon n="search" />
              <label className="sr" htmlFor="gq-q">Search games</label>
              <input id="gq-q" type="search" placeholder={own ? `Search in ${own}` : (p.total ? `Search ${fmt(p.total)} games` : "Search games")} value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />
              {typed && <button className="gqs__x" type="button" aria-label="Clear search" onClick={() => { setTyped(""); set({ search: "" }); }}><Icon n="x" /></button>}
            </form>
            <div className="gq__dr">
              {groups.map(([n, val, a, o, pk]) => <Dd key={n} name={n} value={val} all={a} opts={o} onPick={pk} />)}
              <Dd name="Show" value={shown} opts={orders} onPick={show} />
              {active && <button className="gq__rs" type="button" onClick={reset}>Reset</button>}
              {own && <a className="gq__rs gq__all" href="/games">All games</a>}
            </div>
            <button className="btn gq__fb" type="button" onClick={() => sheet.current?.showModal()}>Filters{chosen ? ` (${chosen})` : ""}</button>
          </div>
        </div>

        <div className="wrap fbody gq__body">
          {(p.page ?? 1) > 1 && <p className="gq__up"><a className="btn" href={toPage((p.page ?? 1) - 1)}>Previous games</a></p>}
          <h2 className="sr" id="h-res" aria-live="polite">{phrase}{stale || !ok ? "" : `, ${fmt(count)}`}</h2>
          {!ok ? <p className="em">The games did not load. <button type="button" onClick={() => setF({ ...f })}>Try again</button></p>
            : items.length === 0 ? <div className="em"><b>Nothing matches that</b><p>Try fewer filters, or a different spelling.</p></div>
            : parts.map((part, n) => (
              <Fragment key={part[0].slug}>
                {n > 0 && <aside className="ad gq__mid" aria-label="Advertisement"><DisplayAd slim /></aside>}
                <ol className={`gdk${busy ? " is-busy" : ""}`} aria-labelledby="h-res">{part.map((g, k) => <Disc key={g.slug} g={g} list={list} mark={mark} z={items.length - n * PART - k} />)}</ol>
              </Fragment>
            ))}
          {more && ok && <div className="gq__more"><a className="btn" href={toPage(page + 1)} data-stay="" aria-disabled={busy || undefined} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); if (!busy) load(); }}>{busy ? "Loading" : stop ? "Try again" : "Load more games"}</a></div>}
          <aside className="ad gq__ad" aria-label="Advertisement"><DisplayAd /></aside>
        </div>

        <dialog className="sf" ref={sheet} aria-label="Filters" onClick={(e) => { if (e.target === sheet.current) sheet.current?.close(); }}>
          <div className="sf__h"><h2>Filters</h2><button className="iconbtn" type="button" aria-label="Close" onClick={() => sheet.current?.close()}><Icon n="x" /></button></div>
          <div className="sf__b">
            {[...groups, ["Show", shown, "", orders, show] as [string, string, string, Opt[], (x: string) => void]].map(([n, val, a, o, pk]) => (
              <details key={n}><summary><span>{n}</span><small>{o.find((x) => x.value === val)?.label ?? a}</small></summary>
                {a && <button type="button" aria-pressed={!val} onClick={() => pk("")}>{a}</button>}
                {o.map((x) => <button key={x.value} type="button" aria-pressed={x.value === val} onClick={() => pk(x.value)}><span>{x.label}</span>{x.count != null && <small>{fmt(x.count)}</small>}</button>)}
              </details>
            ))}
          </div>
          <div className="sf__f">{own && <a className="btn" href="/games">All games</a>}{active && <button className="btn" type="button" onClick={reset}>Clear</button>}<button className="cmd" type="button" onClick={() => sheet.current?.close()}>Show {fmt(count)} games</button></div>
        </dialog>

        {seen && <Peek seed={seen} list={from} back={trail.length > 1} onGo={(g) => setTrail((t) => [...t, g])} onJump={(g) => setTrail([g])} onBack={() => setTrail((t) => t.slice(0, -1))} onClose={() => setTrail([])} />}
      </div>
    </PeekCtx.Provider>
  );
}
