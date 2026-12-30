"use client";
import { useNear } from "@/lib/near";
import { shot } from "@/lib/shot";
import { DisplayAd } from "@/components/ads/AdSense";
import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Track } from "@/components/Session";
import { Icon } from "@/components/ui";
import type { Cal, Rel } from "@/lib/calendar";
import { monthPath } from "@/lib/months";
import { ShelfBtn } from "../games/Shelf";
import { Dd, PeekCtx, usePeek } from "../games/Tile";
import { DaySheet } from "./DaySheet";

/* The Release Calendar: "Kalendar" (chosen 2026-12-24). The front page's frame stays on top, holding the biggest games still
   to come; each row beside it says the game, where it plays, how far off it is, and carries its date on a leaf.
   Under it one bar in one row: the page's name, the months on one track, platform and genre.
   Then one desk calendar in the day's colour: the month on the dark side, the chosen day's sheet beside it: its first game
   large, the next four as lines, and the whole day one button away. No counts anywhere, and no "Biggest in" section.
   Data as on production: the month, a day's list, platform and genre. The bell sets a reminder, a click opens the quick look.
   The other candidates (Karte, Kartice) are in _obrisano/2026-12-24/calendar-varijante-2. */

export type Feat = { slug: string; name: string; src: string; pos: string; field: string; on: string; plats: string };
type Props = { init: Cal; q0: { platform: string; genre: string }; stage: Feat[]; lead: number; day0: { date: string; games: Rel[] } | null; own?: boolean };

const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const PLATS: [string, string][] = [["pc", "PC"], ["playstation", "PlayStation"], ["xbox", "Xbox"], ["nintendo", "Nintendo"]];
const LONG = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const FULL = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const DULL = "hsl(262 34% 22%)";
const DAY = 5; /* a day on the sheet: one game large and four as lines */
const seeds = (l: Rel[]) => l.map(({ slug, name, cover, soon }) => ({ slug, name, cover, soon }));
const qs = (platform: string, genre: string) => { const u = new URLSearchParams(); if (platform) u.set("platform", platform); if (genre) u.set("genre", genre); return u.toString(); };
const shift = (key: string, n: number) => { const [y, m] = key.split("-").map(Number), d = new Date(Date.UTC(y, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
const short = (on: string) => `${Number(on.slice(8))} ${MON[Number(on.slice(5, 7)) - 1]}`;
const gap = (on: string, today: string) => Math.round((Date.parse(on) - Date.parse(today)) / 864e5);
const away = (on: string, today: string) => { const n = gap(on, today); return n < 0 ? "Out now" : n === 0 ? "Out today" : n === 1 ? "Out tomorrow" : `In ${n} days`; };
/* how far a day of the calendar is from today, in words */
const near = (on: string, today: string) => { const n = gap(on, today); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n === -1 ? "Yesterday" : n > 0 ? `In ${n} days` : `${-n} days ago`; };
const meta = (g: Rel) => [g.plats, g.genres.join(", ")].filter(Boolean).join(" · ");
const paint = (c?: string) => (c ? ({ ["--c" as string]: c } as CSSProperties) : undefined);

/* the front page's calendar leaf */
const Leaf = ({ on }: { on: string }) => <span className="rp__lf" aria-hidden="true"><i>{MON[Number(on.slice(5, 7)) - 1]}</i><b>{Number(on.slice(8))}</b></span>;

/* one action for a game: the bell while it is still to come, the shelf once it is out */
const Act = ({ g }: { g: Rel }) => (g.soon ? <Track slug={g.slug} name={g.name} kind="row" /> : <ShelfBtn g={g} />);

/* the chosen day's first game, large, and the next ones as lines */
function Lead({ g, list }: { g: Rel; list: Rel[] }) {
  const go = usePeek(g, seeds(list)), words = meta(g);
  return (
    <div className="dk__lead">
      <a data-peek="" href={`/games/${g.slug}`} onClick={go}>
        <span className="dk__p">{g.cover && <img src={g.cover} alt="" referrerPolicy="no-referrer" />}</span>
        <span className="dk__x"><b>{g.name}</b>{words && <small>{words}</small>}</span>
      </a>
      <div className="dk__act"><Act g={g} /></div>
    </div>
  );
}
function Row({ g, list }: { g: Rel; list: Rel[] }) {
  const go = usePeek(g, seeds(list)), words = meta(g);
  return (
    <div className="ckr">
      <a data-peek="" href={`/games/${g.slug}`} onClick={go}>{g.cover ? <img src={g.cover} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i />}<span><b>{g.name}</b>{words && <small>{words}</small>}</span></a>
      <Act g={g} />
    </div>
  );
}

/* The front page's frame, holding the biggest games still to come. The picture stands whole, the others wait beside it,
   and the plate under it says when the game lands, where it plays and how far off it is.
   A row here is a release: the game's name first, where it plays and how far off it is under it, and its date on a leaf. */
function Stage({ items, today, lead }: { items: Feat[]; today: string; lead: number }) {
  const open = useContext(PeekCtx);
  const [i, setI] = useState(lead);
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
  const all = items.map(({ slug, name, src, on }) => ({ slug, name, cover: src, soon: on > today }));
  return (
    <div className="hxa cka" style={{ ["--amb" as string]: s.field } as CSSProperties}>
      <div className="wrap hxa__in">
        <div className="hxa__stage" {...hold}>
          {items.map((x, k) => <a key={x.slug} className={k === i ? "on" : undefined} href={`/games/${x.slug}`} tabIndex={-1} aria-hidden="true"><img src={near(k) ? x.src : undefined} alt="" referrerPolicy="no-referrer" style={{ objectPosition: x.pos }} {...(k === lead ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} /></a>)}
        </div>
        <div className="hxa__list" role="tablist" aria-orientation="vertical" aria-label="The biggest games still to come" {...hold}>
          {items.map((x, k) => (
            <button key={x.slug} id={`st-${x.slug}`} ref={(el) => { tabs.current[k] = el; }} role="tab" type="button" className="hxa__row" aria-selected={k === i} aria-controls="stage-panel" tabIndex={k === i ? 0 : -1} onClick={() => setI(k)} onKeyDown={keys(k)}>
              <img src={shot(x.src, 384)} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ objectPosition: x.pos }} />
              <span className="cka__x"><b>{x.name}</b><small>{[x.plats, away(x.on, today)].filter(Boolean).join(" · ")}<span className="sr">, {FULL.format(Date.parse(x.on))}</span></small></span>
              <span className="cka__lf" aria-hidden="true"><i>{MON[Number(x.on.slice(5, 7)) - 1]}</i><em>{Number(x.on.slice(8))}</em></span>
              {k === i && <span className="hxa__bar" aria-hidden="true"><i key={x.slug} style={{ animationPlayState: running ? "running" : "paused" }} onAnimationEnd={() => setI((k + 1) % n)} /></span>}
            </button>
          ))}
        </div>
        <div className="hxa__copy" id="stage-panel" role="tabpanel" aria-labelledby={`st-${s.slug}`} key={s.slug} {...hold}>
          <h2 className={s.name.length <= 24 ? "short" : undefined}><a href={`/games/${s.slug}`}>{s.name}</a></h2>
          <p className="hero__by"><span>{FULL.format(Date.parse(s.on))}</span>{s.plats && <span>{s.plats}</span>}<span>{away(s.on, today)}</span></p>
          <div className="hero__act">
            <a className="pill" href={`/games/${s.slug}`}>Game page<span className="disc" aria-hidden="true" /></a>
            <button className="track" type="button" onClick={() => open(all[i], all)}><Icon n="play" /><span>Quick look</span></button>
            <Track slug={s.slug} name={s.name} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function Almanac(p: Props) {
  const [d, setD] = useState(p.init);
  const [key, setKey] = useState(p.init.month.key);
  const [platform, setPlatform] = useState(p.q0.platform), [genre, setGenre] = useState(p.q0.genre);
  const [busy, setBusy] = useState(false), [fail, setFail] = useState(false), [again, setAgain] = useState(0);
  const [pick, setPick] = useState(""), [day, setDay] = useState("");
  const [lists, setLists] = useState<Record<string, Rel[]>>(() => (p.day0 ? { [`${p.day0.date}|${qs(p.q0.platform, p.q0.genre)}`]: p.day0.games } : {}));
  const [miss, setMiss] = useState("");
  /* which platforms have anything this month, and the list of genres, belong to the month as a whole: a chosen filter does not rewrite them */
  const [facet, setFacet] = useState(() => ({ at: `${p.init.month.key}|${p.q0.genre}`, platforms: p.q0.platform ? [] : p.init.platforms }));
  const [gens, setGens] = useState(p.init.genres);
  const skip = useRef(true), req = useRef(0), start = useRef(true);
  const q = useMemo(() => qs(platform, genre), [platform, genre]);
  const month = p.init.today.slice(0, 7);

  useEffect(() => {
    if (skip.current) { skip.current = false; return; }
    const id = ++req.current;
    setBusy(true); setFail(false);
    const f = new URLSearchParams(q); f.set("month", key);
    fetch(`/api/calendar?${f}`).then((r) => (r.ok ? r.json() : null)).then((r: Cal | null) => {
      if (id !== req.current) return;
      if (!r) { setFail(true); return; }
      setD(r);
      if (!platform) setFacet({ at: `${key}|${genre}`, platforms: r.platforms });
      if (!genre) setGens(r.genres);
    }).catch(() => { if (id === req.current) setFail(true); }).finally(() => { if (id === req.current) setBusy(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, q, again]);

  /* The address carries the month and the filters, so any view can be shared */
  useEffect(() => {
    if (start.current) { start.current = false; return; }
    const out = new URLSearchParams(q);
    const s = out.toString(), to = key !== month || p.own ? monthPath(key) : "/calendar";
    history.replaceState(history.state, "", s ? `${to}?${s}` : to);
  }, [key, q, month, p.own]);

  const sel = pick.startsWith(d.month.key) && d.days.some((x) => x.date === pick && x.games.length) ? pick : d.days.find((x) => x.date >= d.today && x.games.length)?.date ?? d.days.find((x) => x.games.length)?.date ?? "";
  const dkey = `${sel}|${q}`;

  /* the chosen day's first games */
  useEffect(() => {
    if (!sel || lists[dkey] || miss === dkey) return;
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/calendar?date=${sel}&top=12${q ? `&${q}` : ""}`).then((r) => (r.ok ? r.json() : null)).then((r: { games?: Rel[] } | null) => {
        if (!live) return;
        if (!r?.games) { setMiss(dkey); return; }
        setLists((l) => ({ ...l, [dkey]: r.games as Rel[] }));
      }).catch(() => { if (live) setMiss(dkey); });
    }, 120);
    return () => { live = false; clearTimeout(t); };
  }, [sel, q, dkey, lists, miss]);

  const [yy, mm] = d.month.key.split("-").map(Number);
  const first = (new Date(Date.UTC(yy, mm - 1, 1)).getUTCDay() + 6) % 7, size = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  const by = useMemo(() => new Map(d.days.map((x) => [x.date, x])), [d.days]);
  const dates = Array.from({ length: size }, (_, i) => `${d.month.key}-${String(i + 1).padStart(2, "0")}`);
  const has = (date: string) => !!by.get(date)?.games.length;
  const chosen = by.get(sel), list = lists[dkey] ?? chosen?.games ?? [];

  /* the months are one track; when it is narrower than its months, the chosen one is brought into it. Only the track moves, never the page */
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const c = track.current, b = c?.querySelector<HTMLElement>("[aria-current]");
    if (!c || !b || c.scrollWidth <= c.clientWidth) return;
    c.scrollLeft += b.getBoundingClientRect().left - c.getBoundingClientRect().left - (c.clientWidth - b.offsetWidth) / 2;
  }, [key]);

  const filtered = !!(platform || genre), label = `${d.month.label} ${d.month.year}`;
  const base = key < shift(month, -1) ? key : key > shift(month, 4) ? shift(key, -5) : shift(month, -1);
  const known = facet.at === `${d.month.key}|${genre}`;
  const clear = () => { setPlatform(""); setGenre(""); };
  const toToday = () => { setPick(d.today); setKey(month); };
  /* "Today" is offered whenever the sheet shows another day and today has something to show */
  const home = key !== month || (sel !== d.today && has(d.today));
  const more = !!chosen && chosen.total > Math.min(list.length, DAY);
  const rows = list.slice(1, DAY);
  /* a day that holds one game and no more */
  const solo = !!chosen && chosen.total <= 1 && list.length === 1;
  const anything = d.days.some((x) => x.games.length > 0);
  /* a platform with nothing this month is left out of the list; the chosen one always stays */
  const platOpts = PLATS.filter(([k]) => !known || !facet.platforms.length || platform === k || !!facet.platforms.find((o) => o.value === k)?.count).map(([value, l]) => ({ value, label: l }));
  /* the year is said once: on January, and on the first month of the track when it is not this year */
  const yearOn = (m: string, n: number) => m.slice(5) === "01" || (n === 0 && m.slice(0, 4) !== month.slice(0, 4));

  return (
    <div className="ck">
      <Stage items={p.stage} today={d.today} lead={p.lead} />
      <div className="fbar">
        <div className="wrap fbar__in ck__bar">
          <h1>Release Calendar<span className="sr">{!p.own ? ": upcoming games by date" : key < month ? `: games released in ${label}` : `: games coming out in ${label}`}</span></h1>
          <div className="ck__mo">
            <button className="rnd" type="button" aria-label="Previous month" onClick={() => setKey(shift(key, -1))}><Icon n="left" /></button>
            <div className="ck__ch" role="group" aria-label="Months" ref={track}>
              {[0, 1, 2, 3, 4, 5].map((n) => shift(base, n)).map((m, n) => <a key={m} href={monthPath(m)} data-stay="" aria-current={m === key ? "page" : undefined} aria-label={`${MON[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); setKey(m); }}>{MON[Number(m.slice(5)) - 1]}{yearOn(m, n) && <small>{m.slice(0, 4)}</small>}</a>)}
            </div>
            <button className="rnd" type="button" aria-label="Next month" onClick={() => setKey(shift(key, 1))}><Icon n="arrow" /></button>
          </div>
          <div className="ck__fl">
            <Dd name="Platform" value={platform} all="All platforms" opts={platOpts} onPick={setPlatform} />
            <Dd name="Genre" value={genre} all="All genres" opts={gens.map(({ value, label: l }) => ({ value, label: l }))} onPick={setGenre} />
            {filtered && <button className="ck__rs" type="button" aria-label="Reset filters" onClick={clear}>Reset</button>}
          </div>
        </div>
      </div>
      <div className="wrap fbody ck__body">
        {fail && <p className="em ck__e">This month did not load. <button type="button" onClick={() => setAgain(again + 1)}>Try again</button></p>}
        <div className={busy ? "ck__c is-busy" : "ck__c"}>
          {!anything ? (
            <div className="em ck__e">
              <h2 aria-live="polite">Nothing dated in {label} yet</h2>
              <p>Studios announce these dates late. Try another month{filtered && <>, or <button type="button" onClick={clear}>reset the filters</button></>}.{key !== month && <> <button type="button" onClick={toToday}>Back to today</button></>}</p>
            </div>
          ) : (
            <section className="dk" aria-label={`${label}, day by day`}>
              <div className="dk__m">
                <div className="dk__mh">
                  <h2 aria-live="polite">{d.month.label} <span>{d.month.year}</span></h2>
                  {home && <button className="dk__td" type="button" onClick={toToday}>Today</button>}
                </div>
                <div className="dk__g" role="group" aria-label={label}>
                  {WEEK.map((w) => <span key={w} className="dk__w" aria-hidden="true">{w}</span>)}
                  {Array.from({ length: first }, (_, i) => <i key={`e${i}`} aria-hidden="true" />)}
                  {dates.map((date, i) => <button key={date} type="button" className={`${date === d.today ? "is-now" : ""}${date < d.today ? " is-past" : ""}` || undefined} aria-pressed={sel === date} aria-current={date === d.today ? "date" : undefined} disabled={!has(date)} aria-label={`${LONG.format(Date.parse(date))}${has(date) ? "" : ", nothing dated"}`} onClick={() => setPick(date)}>{i + 1}</button>)}
                </div>
              </div>
              {sel && (
                <div className="dk__d">
                  <div className="dk__h">
                    <Leaf on={sel} />
                    <span><b aria-live="polite">{LONG.format(Date.parse(sel))}</b><small>{near(sel, d.today)}</small></span>
                    {more && <button className="pill dk__all" type="button" onClick={() => setDay(sel)}>Everything out on {short(sel)}<span className="disc" aria-hidden="true" /></button>}
                  </div>
                  <div className="dk__b">
                    {list[0] && <Lead g={list[0]} list={list} />}
                    {miss === dkey && !lists[dkey] ? (
                      <div className="dk__in dk__solo"><p><b>The rest of this day did not load</b></p><button className="dk__td" type="button" onClick={() => setMiss("")}>Try again</button></div>
                    ) : rows.length > 0 ? <div className={rows.length < DAY - 1 ? "dk__in is-few" : "dk__in"}>{rows.map((g) => <Row key={g.slug} g={g} list={list} />)}</div> : solo && (
                      <div className="dk__in dk__solo">
                        <p><b>Nothing else is dated for {short(sel)}</b>{filtered && <span>With the filters you chose.</span>}</p>
                        {filtered && <button className="dk__td" type="button" onClick={clear}>Reset filters</button>}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
        {p.own && anything && <aside className="ad ck__ad" aria-label="Advertisement"><DisplayAd slim /></aside>}
        {/* a month's own page also says the month in words: every day that has a release, its first games, and the rest of the day one button away */}
        {p.own && anything && (
          <section className={busy ? "ckl is-busy" : "ckl"} aria-labelledby="ckl-h">
            <h2 id="ckl-h">{key < month ? `Games released in ${label}` : `Games coming out in ${label}`}</h2>
            <ol>
              {d.days.filter((x) => x.games.length).map((x) => (
                <li key={x.date}>
                  <div>
                    <h3>{LONG.format(Date.parse(x.date))}</h3>
                    <ul>{x.games.map((g) => <li key={g.slug}><a href={`/games/${g.slug}`}>{g.name}</a>{g.plats && <small>{g.plats}</small>}</li>)}</ul>
                    {x.total > x.games.length && <button type="button" onClick={() => setDay(x.date)}>All games out on {short(x.date)}</button>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}
        <aside className="ad ck__ad" aria-label="Advertisement"><DisplayAd /></aside>
      </div>

      {day && <DaySheet on={day} q={q} when={near(day, d.today)} onClose={() => setDay("")} />}
    </div>
  );
}
